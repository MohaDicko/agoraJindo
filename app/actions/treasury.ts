"use server"

import { prisma } from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth-options"
import { z } from "zod"
import {
  ACTIVE_MONTHLY_FEE,
  INACTIVE_MONTHLY_FEE,
  TREASURY_START_MONTH,
  TREASURY_START_YEAR,
  getMemberElapsedContributionMonths,
  isTreasuryManager,
} from "@/lib/treasury-utils"

const registrationThrottle = new Map<string, { count: number; resetAt: number }>()

function checkRegistrationThrottle(key: string): boolean {
  const now = Date.now()
  const entry = registrationThrottle.get(key)
  if (!entry || now > entry.resetAt) {
    registrationThrottle.set(key, { count: 1, resetAt: now + 60_000 })
    return true
  }
  if (entry.count >= 5) return false
  entry.count += 1
  return true
}

const registerSchema = z.object({
  firstName: z.string().trim().min(2, "Le prénom doit contenir au moins 2 caractères."),
  lastName: z.string().trim().min(2, "Le nom doit contenir au moins 2 caractères."),
  email: z.string().trim().email("Adresse email invalide.").toLowerCase(),
  phone: z.string().trim().min(6, "Veuillez indiquer un numéro de téléphone valide."),
  city: z.string().trim().optional().default(""),
  profession: z.string().trim().optional().default(""),
  activityStatus: z.enum(["ACTIVE", "INACTIVE"]),
  personId: z.string().optional().nullable(),
  gender: z.enum(["MALE", "FEMALE"]).optional().default("MALE"),
  birthDate: z.string().optional().default(""),
  birthPlace: z.string().trim().optional().default(""),
  fatherPersonId: z.string().optional().nullable(),
  fatherFullName: z.string().trim().optional().default(""),
  motherPersonId: z.string().optional().nullable(),
  motherFullName: z.string().trim().optional().default(""),
  spousePersonId: z.string().optional().nullable(),
})

const contributionSchema = z.object({
  memberId: z.string().min(1, "Veuillez sélectionner un membre."),
  year: z.coerce.number().int().min(TREASURY_START_YEAR, `Les cotisations démarrent en janvier ${TREASURY_START_YEAR}.`).max(2100),
  month: z.coerce.number().int().min(1).max(12),
  monthsCount: z.coerce.number().int().refine((v) => [1, 3, 6, 12, 24].includes(v), {
    message: "Durée invalide (1, 3, 6, 12 ou 24 mois).",
  }).optional().default(1),
  amount: z.coerce.number().int().min(100, "Le montant doit être positif."),
  paymentMethod: z.enum(["WAVE", "ORANGE_MONEY", "FREE_MONEY", "ESPECES", "VIREMENT", "AUTRE"]),
  reference: z.string().trim().optional().default(""),
  note: z.string().trim().optional().default(""),
  paidAt: z.string().optional(),
})

const familyEventSchema = z.object({
  title: z.string().trim().min(3, "Veuillez indiquer le titre de l'événement."),
  ruleId: z.string().optional().nullable(),
  eventType: z.string().trim().min(2, "Veuillez sélectionner le type d'événement."),
  beneficiaryMemberId: z.string().optional().nullable(),
  beneficiaryName: z.string().trim().min(2, "Veuillez indiquer le nom du bénéficiaire."),
  amount: z.coerce.number().int().min(100, "Le montant décaissé doit être supérieur à 0."),
  eventDate: z.string().min(1, "Veuillez choisir la date de l'événement."),
  paymentMethod: z.enum(["WAVE", "ORANGE_MONEY", "FREE_MONEY", "ESPECES", "VIREMENT", "AUTRE"]),
  reference: z.string().trim().optional().default(""),
  description: z.string().trim().optional().default(""),
  allowUnpaidOverride: z.boolean().optional().default(false),
})

const eventRuleSchema = z.object({
  id: z.string().optional(),
  code: z.string().trim().min(2).max(40),
  label: z.string().trim().min(2, "Le libellé est requis.").max(80),
  amount: z.coerce.number().int().min(0, "Le montant doit être positif ou nul."),
  description: z.string().trim().optional().default(""),
  icon: z.string().trim().optional().default("Gift"),
  isActive: z.boolean().optional().default(true),
})

const reviewMemberSchema = z.object({
  memberId: z.string().trim().min(1, "Identifiant de membre invalide."),
  decision: z.enum(["APPROVE", "REJECT"]),
  role: z.enum(["MEMBER", "TREASURER", "ADMIN"]).optional(),
  activityStatus: z.enum(["ACTIVE", "INACTIVE"]).optional(),
})

const updateMemberProfileSchema = z.object({
  memberId: z.string().trim().min(1, "Identifiant de membre invalide."),
  activityStatus: z.enum(["ACTIVE", "INACTIVE", "EXEMPT"]),
  role: z.enum(["MEMBER", "TREASURER", "ADMIN"]).optional(),
})

const idSchema = z.string().trim().min(1, "Identifiant requis.")

// 1. Inscription publique d'un membre via /inscription (en attente de validation Admin/Trésorier)
export async function registerFamilyMemberAction(rawInput: z.infer<typeof registerSchema>) {
  try {
    const parsed = registerSchema.safeParse(rawInput)
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues.map((i) => i.message).join(" "),
      }
    }

    const data = parsed.data
    if (!checkRegistrationThrottle(data.email)) {
      return {
        success: false,
        error: "Trop de tentatives. Veuillez patienter une minute avant de réessayer.",
      }
    }

    const linkedPersonIds = [
      data.personId,
      data.fatherPersonId,
      data.motherPersonId,
      data.spousePersonId,
    ].filter((id): id is string => Boolean(id && id.trim()))

    if (linkedPersonIds.length > 0) {
      const uniqueIds = Array.from(new Set(linkedPersonIds))
      const foundCount = await prisma.person.count({ where: { id: { in: uniqueIds } } })
      if (foundCount !== uniqueIds.length) {
        return {
          success: false,
          error: "Un des membres familiaux sélectionnés (parent/conjoint/fiche) est introuvable.",
        }
      }
    }

    const fullName = `${data.firstName} ${data.lastName}`.trim()

    let family = await prisma.family.findFirst()
    if (!family) {
      family = await prisma.family.create({
        data: {
          name: "Agora Jindo",
          description: "Groupe familial — Généalogie & Caisse Solidaire",
          inviteCode: "DEMO123",
        },
      })
    }

    const existingUser = await prisma.user.findUnique({
      where: { email: data.email },
      include: { memberships: true },
    })

    if (existingUser) {
      const existingMembership = existingUser.memberships.find((m) => m.familyId === family!.id)
      if (existingMembership) {
        if (existingMembership.status === "PENDING") {
          return {
            success: false,
            error: "Une demande d'inscription avec cet email est déjà en attente de validation.",
          }
        }
        return {
          success: false,
          error: "Cet email est déjà inscrit dans le groupe familial. Connectez-vous directement.",
        }
      }
    }

    const settings = await prisma.treasurySetting.findUnique({ where: { id: "default" } })
    const monthlyFee =
      data.activityStatus === "ACTIVE"
        ? settings?.activeFee ?? ACTIVE_MONTHLY_FEE
        : settings?.inactiveFee ?? INACTIVE_MONTHLY_FEE

    const user =
      existingUser ??
      (await prisma.user.create({
        data: {
          name: fullName,
          email: data.email,
        },
      }))

    let parsedBirthDate: Date | null = null
    if (data.birthDate) {
      const raw = data.birthDate.trim()
      const dmyMatch = raw.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/)
      const yearMatch = raw.match(/^(\d{4})$/)
      if (dmyMatch) {
        const day = Number(dmyMatch[1])
        const month = Number(dmyMatch[2])
        const year = Number(dmyMatch[3])
        if (month >= 1 && month <= 12 && day >= 1 && day <= 31 && year >= 1900 && year <= 2100) {
          parsedBirthDate = new Date(Date.UTC(year, month - 1, day))
        }
      } else if (yearMatch) {
        const year = Number(yearMatch[1])
        if (year >= 1900 && year <= 2100) {
          parsedBirthDate = new Date(Date.UTC(year, 0, 1))
        }
      } else {
        const d = new Date(raw)
        if (!Number.isNaN(d.getTime())) parsedBirthDate = d
      }
    }

    await prisma.familyMember.create({
      data: {
        userId: user.id,
        familyId: family.id,
        role: "MEMBER",
        status: "PENDING",
        activityStatus: data.activityStatus,
        monthlyFee,
        phone: data.phone,
        city: data.city || null,
        profession: data.profession || null,
        personId: data.personId || null,
        firstName: data.firstName,
        lastName: data.lastName,
        gender: data.gender,
        birthDate: parsedBirthDate,
        birthPlace: data.birthPlace || data.city || null,
        fatherPersonId: data.fatherPersonId || null,
        fatherFullName: data.fatherFullName || null,
        motherPersonId: data.motherPersonId || null,
        motherFullName: data.motherFullName || null,
        spousePersonId: data.spousePersonId || null,
      },
    })

    revalidatePath("/caisse")
    revalidatePath("/")

    return {
      success: true,
      message: "Votre inscription a bien été enregistrée ! Elle est en attente de validation par l'administrateur ou le trésorier.",
    }
  } catch (error) {
    console.error("registerFamilyMemberAction error:", error)
    return {
      success: false,
      error: "Impossible d'enregistrer votre inscription pour le moment.",
    }
  }
}

// 2. Valider ou refuser une inscription en attente (Admin / Trésorier)
export async function reviewMemberRegistrationAction(rawInput: z.infer<typeof reviewMemberSchema>) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !isTreasuryManager(session.user.role)) {
      return { success: false, error: "Action réservée à l'administrateur ou au trésorier." }
    }

    const parsed = reviewMemberSchema.safeParse(rawInput)
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues.map((i) => i.message).join(" "),
      }
    }
    const input = parsed.data

    const member = await prisma.familyMember.findUnique({
      where: { id: input.memberId },
      include: { user: true },
    })
    if (!member) {
      return { success: false, error: "Membre introuvable." }
    }

    if (input.decision === "REJECT") {
      await prisma.familyMember.delete({ where: { id: input.memberId } })
      revalidatePath("/caisse")
      revalidatePath("/")
      return { success: true, message: "Demande d'inscription refusée et supprimée." }
    }

    const settings = await prisma.treasurySetting.findUnique({ where: { id: "default" } })
    const nextActivity = input.activityStatus ?? (member.activityStatus as "ACTIVE" | "INACTIVE")
    const monthlyFee =
      nextActivity === "ACTIVE"
        ? settings?.activeFee ?? ACTIVE_MONTHLY_FEE
        : settings?.inactiveFee ?? INACTIVE_MONTHLY_FEE
    const nextRole =
      session.user.role === "ADMIN" && input.role ? input.role : "MEMBER"

    await prisma.$transaction(async (tx) => {
      let resolvedPersonId = member.personId

      if (!resolvedPersonId) {
        const nameParts = (member.user.name || "").trim().split(/\s+/)
        const firstName = member.firstName || nameParts[0] || "Membre"
        const lastName =
          member.lastName ||
          (nameParts.length > 1 ? nameParts.slice(1).join(" ") : "Agora Jindo")

        let resolvedFatherId = member.fatherPersonId || null
        if (!resolvedFatherId && member.fatherFullName) {
          const fParts = member.fatherFullName.trim().split(/\s+/)
          const fFirst = fParts[0] || member.fatherFullName
          const fLast = fParts.length > 1 ? fParts.slice(1).join(" ") : lastName
          const existingFather = await tx.person.findFirst({
            where: {
              firstName: { equals: fFirst, mode: "insensitive" },
              lastName: { equals: fLast, mode: "insensitive" },
              gender: "MALE",
            },
            select: { id: true },
          })
          if (existingFather) {
            resolvedFatherId = existingFather.id
          } else {
            const createdFather = await tx.person.create({
              data: {
                firstName: fFirst,
                lastName: fLast,
                gender: "MALE",
                createdById: session.user.id,
              },
            })
            resolvedFatherId = createdFather.id
          }
        }

        let resolvedMotherId = member.motherPersonId || null
        if (!resolvedMotherId && member.motherFullName) {
          const mParts = member.motherFullName.trim().split(/\s+/)
          const mFirst = mParts[0] || member.motherFullName
          const mLast = mParts.length > 1 ? mParts.slice(1).join(" ") : lastName
          const existingMother = await tx.person.findFirst({
            where: {
              firstName: { equals: mFirst, mode: "insensitive" },
              lastName: { equals: mLast, mode: "insensitive" },
              gender: "FEMALE",
            },
            select: { id: true },
          })
          if (existingMother) {
            resolvedMotherId = existingMother.id
          } else {
            const createdMother = await tx.person.create({
              data: {
                firstName: mFirst,
                lastName: mLast,
                gender: "FEMALE",
                spouseId: resolvedFatherId,
                createdById: session.user.id,
              },
            })
            resolvedMotherId = createdMother.id
            if (resolvedFatherId) {
              await tx.person.updateMany({
                where: { id: resolvedFatherId, spouseId: null },
                data: { spouseId: resolvedMotherId },
              })
            }
          }
        }

        const createdPerson = await tx.person.create({
          data: {
            firstName,
            lastName,
            gender: member.gender || "MALE",
            birthDate: member.birthDate,
            birthPlace: member.birthPlace || member.city,
            occupation: member.profession,
            fatherId: resolvedFatherId,
            motherId: resolvedMotherId,
            spouseId: member.spousePersonId || null,
            createdById: session.user.id,
          },
        })

        if (member.spousePersonId) {
          await tx.person.updateMany({
            where: { id: member.spousePersonId, spouseId: null },
            data: { spouseId: createdPerson.id },
          })
        }

        resolvedPersonId = createdPerson.id
      }

      await tx.familyMember.update({
        where: { id: input.memberId },
        data: {
          status: "ACTIVE",
          role: nextRole,
          activityStatus: nextActivity,
          monthlyFee,
          personId: resolvedPersonId,
          validatedAt: new Date(),
          validatedById: session.user.id,
        },
      })
    })

    revalidatePath("/caisse")
    revalidatePath("/")
    revalidatePath("/tree")
    revalidatePath("/members")
    revalidatePath("/search")

    return {
      success: true,
      message: "Membre validé, activé et ajouté à l'arbre généalogique !",
    }
  } catch (error) {
    console.error("reviewMemberRegistrationAction error:", error)
    return { success: false, error: "Erreur lors de la validation du membre." }
  }
}

// 3. Mettre à jour le statut d'activité (2000 F / 1000 F) ou le rôle d'un membre
export async function updateMemberTreasuryProfileAction(rawInput: z.infer<typeof updateMemberProfileSchema>) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !isTreasuryManager(session.user.role)) {
      return { success: false, error: "Action réservée à l'administrateur ou au trésorier." }
    }

    const parsed = updateMemberProfileSchema.safeParse(rawInput)
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues.map((i) => i.message).join(" "),
      }
    }
    const input = parsed.data

    const monthlyFee =
      input.activityStatus === "EXEMPT"
        ? 0
        : input.activityStatus === "ACTIVE"
        ? ACTIVE_MONTHLY_FEE
        : INACTIVE_MONTHLY_FEE
    const updateData: { activityStatus: string; monthlyFee: number; role?: string } = {
      activityStatus: input.activityStatus,
      monthlyFee,
    }

    if (input.role && session.user.role === "ADMIN") {
      updateData.role = input.role
    }

    await prisma.familyMember.update({
      where: { id: input.memberId },
      data: updateData,
    })

    revalidatePath("/caisse")
    revalidatePath("/")

    return { success: true, message: "Profil cotisant mis à jour." }
  } catch (error) {
    console.error("updateMemberTreasuryProfileAction error:", error)
    return { success: false, error: "Impossible de mettre à jour ce membre." }
  }
}

// 4. Enregistrer une cotisation mensuelle (Trésorier / Admin uniquement)
export async function recordContributionAction(rawInput: z.infer<typeof contributionSchema>) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !isTreasuryManager(session.user.role)) {
      return { success: false, error: "Seul le trésorier ou l'administrateur peut enregistrer un paiement." }
    }

    const parsed = contributionSchema.safeParse(rawInput)
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues.map((i) => i.message).join(" "),
      }
    }

    const data = parsed.data
    if (data.year === TREASURY_START_YEAR && data.month < TREASURY_START_MONTH) {
      return {
        success: false,
        error: "Les cotisations commencent officiellement en janvier 2027.",
      }
    }

    const member = await prisma.familyMember.findUnique({ where: { id: data.memberId } })
    if (!member || member.status !== "ACTIVE") {
      return {
        success: false,
        error: "Ce membre est introuvable ou n'est pas encore actif.",
      }
    }
    if (member.activityStatus === "EXEMPT" || member.monthlyFee <= 0) {
      return {
        success: false,
        error: "Ce membre est exempté de cotisation (Parent / Aîné).",
      }
    }
    if (data.amount !== member.monthlyFee) {
      return {
        success: false,
        error: `Le montant mensuel attendu pour ce membre est de ${member.monthlyFee.toLocaleString("fr-FR")} F CFA.`,
      }
    }

    const paidAtDate = data.paidAt ? new Date(data.paidAt) : new Date()
    if (Number.isNaN(paidAtDate.getTime())) {
      return {
        success: false,
        error: "La date de paiement est invalide.",
      }
    }

    // Compute consecutive months (1, 3, 6, 12 or 24 months)
    const count = data.monthsCount ?? 1
    const targetPeriods: Array<{ year: number; month: number }> = []
    let curY = data.year
    let curM = data.month
    for (let i = 0; i < count; i++) {
      targetPeriods.push({ year: curY, month: curM })
      curM++
      if (curM > 12) {
        curM = 1
        curY++
      }
    }

    const existingList = await prisma.contribution.findMany({
      where: {
        memberId: data.memberId,
        OR: targetPeriods.map((p) => ({ year: p.year, month: p.month })),
      },
      select: { year: true, month: true },
    })
    const existingSet = new Set(existingList.map((e) => `${e.year}-${e.month}`))
    const toCreate = targetPeriods.filter((p) => !existingSet.has(`${p.year}-${p.month}`))

    if (toCreate.length === 0) {
      return {
        success: false,
        error:
          count === 1
            ? "La cotisation de ce membre est déjà enregistrée pour ce mois."
            : "Tous les mois de cette période sont déjà payés pour ce membre.",
      }
    }

    const periodNote =
      count > 1
        ? `${data.note ? data.note + " — " : ""}Paiement groupé (${count} mois)`
        : data.note || null

    await prisma.$transaction(
      toCreate.map((p, idx) =>
        prisma.contribution.create({
          data: {
            memberId: data.memberId,
            year: p.year,
            month: p.month,
            amount: data.amount,
            paymentMethod: data.paymentMethod,
            reference: data.reference
              ? count > 1
                ? `${data.reference}-${idx + 1}`
                : data.reference
              : null,
            note: periodNote,
            paidAt: paidAtDate,
            recordedById: session.user.id,
          },
        })
      )
    )

    revalidatePath("/caisse")
    revalidatePath("/")

    const skipped = targetPeriods.length - toCreate.length
    const totalPaid = toCreate.length * data.amount
    return {
      success: true,
      message:
        toCreate.length === 1
          ? "Cotisation enregistrée et publiée en temps réel !"
          : `${toCreate.length} mois enregistrés (${totalPaid.toLocaleString("fr-FR")} F CFA)${
              skipped > 0 ? ` — ${skipped} mois déjà payé(s) ignoré(s)` : ""
            } !`,
    }
  } catch (error) {
    console.error("recordContributionAction error:", error)
    return { success: false, error: "Erreur lors de l'enregistrement de la cotisation." }
  }
}

// 5. Supprimer une cotisation (en cas d'erreur de saisie — Trésorier / Admin)
export async function deleteContributionAction(contributionId: string) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !isTreasuryManager(session.user.role)) {
      return { success: false, error: "Action réservée au trésorier ou à l'administrateur." }
    }

    const parsedId = idSchema.safeParse(contributionId)
    if (!parsedId.success) {
      return { success: false, error: "Identifiant de cotisation invalide." }
    }

    await prisma.contribution.delete({ where: { id: parsedId.data } })
    revalidatePath("/caisse")
    revalidatePath("/")

    return { success: true, message: "Cotisation supprimée." }
  } catch (error) {
    console.error("deleteContributionAction error:", error)
    return { success: false, error: "Impossible de supprimer cette cotisation." }
  }
}

// 6. Enregistrer une dépense / décaissement pour un événement familial (Trésorier / Admin)
export async function recordFamilyEventAction(rawInput: z.infer<typeof familyEventSchema>) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !isTreasuryManager(session.user.role)) {
      return { success: false, error: "Seul le trésorier ou l'administrateur peut enregistrer une dépense." }
    }

    const parsed = familyEventSchema.safeParse(rawInput)
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues.map((i) => i.message).join(" "),
      }
    }

    const data = parsed.data
    const parsedEventDate = new Date(data.eventDate)
    if (Number.isNaN(parsedEventDate.getTime())) {
      return { success: false, error: "La date de l'événement est invalide." }
    }

    // Verify sufficient treasury balance before disbursement
    const [inAgg, outAgg, settings] = await Promise.all([
      prisma.contribution.aggregate({ _sum: { amount: true } }),
      prisma.familyEvent.aggregate({ _sum: { amount: true } }),
      prisma.treasurySetting.findUnique({ where: { id: "default" } }),
    ])
    const currentBalance = (inAgg._sum.amount ?? 0) - (outAgg._sum.amount ?? 0)
    if (data.amount > currentBalance) {
      return {
        success: false,
        error: `Solde insuffisant en caisse (${currentBalance.toLocaleString("fr-FR")} F CFA disponibles pour ${data.amount.toLocaleString("fr-FR")} F CFA demandés).`,
      }
    }

    // Eligibility check: contributor must be up-to-date since joining (max(start, validatedAt))
    if (data.beneficiaryMemberId && !data.allowUnpaidOverride) {
      const benefMember = await prisma.familyMember.findUnique({
        where: { id: data.beneficiaryMemberId },
        include: { contributions: { select: { year: true, month: true } } },
      })
      if (benefMember && benefMember.monthlyFee > 0 && benefMember.activityStatus !== "EXEMPT") {
        const elapsed = getMemberElapsedContributionMonths(
          settings?.startYear ?? TREASURY_START_YEAR,
          settings?.startMonth ?? TREASURY_START_MONTH,
          benefMember.validatedAt || benefMember.joinedAt
        )
        const paidKeys = new Set(
          benefMember.contributions.map((c) => `${c.year}-${String(c.month).padStart(2, "0")}`)
        )
        const missingCount = elapsed.filter((m) => !paidKeys.has(m.key)).length
        if (missingCount > 0) {
          return {
            success: false,
            error: `Ce membre n'est pas à jour (${missingCount} mois à régulariser). Il doit être à jour dans ses cotisations pour bénéficier de cette aide.`,
          }
        }
      }
    }

    await prisma.familyEvent.create({
      data: {
        title: data.title,
        ruleId: data.ruleId || null,
        eventType: data.eventType,
        beneficiaryMemberId: data.beneficiaryMemberId || null,
        beneficiaryName: data.beneficiaryName,
        amount: data.amount,
        eventDate: parsedEventDate,
        paymentMethod: data.paymentMethod,
        reference: data.reference || null,
        description: data.description || null,
        recordedById: session.user.id,
      },
    })

    revalidatePath("/caisse")
    revalidatePath("/")

    return { success: true, message: "Dépense d'événement enregistrée dans le journal transparent !" }
  } catch (error) {
    console.error("recordFamilyEventAction error:", error)
    return { success: false, error: "Erreur lors de l'enregistrement de la dépense." }
  }
}

// 7. Supprimer une dépense d'événement (Admin / Trésorier)
export async function deleteFamilyEventAction(eventId: string) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !isTreasuryManager(session.user.role)) {
      return { success: false, error: "Action réservée au trésorier ou à l'administrateur." }
    }

    const parsedId = idSchema.safeParse(eventId)
    if (!parsedId.success) {
      return { success: false, error: "Identifiant de dépense invalide." }
    }

    await prisma.familyEvent.delete({ where: { id: parsedId.data } })
    revalidatePath("/caisse")
    revalidatePath("/")

    return { success: true, message: "Dépense supprimée." }
  } catch (error) {
    console.error("deleteFamilyEventAction error:", error)
    return { success: false, error: "Impossible de supprimer cette dépense." }
  }
}

// 8. Ajouter ou modifier une règle du barème des événements (Admin uniquement)
export async function upsertEventBenefitRuleAction(rawInput: z.infer<typeof eventRuleSchema>) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || session.user.role !== "ADMIN") {
      return { success: false, error: "La modification du barème est réservée à l'administrateur." }
    }

    const parsed = eventRuleSchema.safeParse(rawInput)
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues.map((i) => i.message).join(" "),
      }
    }

    const data = parsed.data
    const normalizedCode = data.code
      .toUpperCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^A-Z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")

    if (!normalizedCode) {
      return { success: false, error: "Le code de la règle est invalide." }
    }

    if (data.id) {
      await prisma.eventBenefitRule.update({
        where: { id: data.id },
        data: {
          label: data.label,
          amount: data.amount,
          description: data.description || null,
          icon: data.icon || "Gift",
          isActive: data.isActive,
        },
      })
    } else {
      await prisma.eventBenefitRule.upsert({
        where: { code: normalizedCode },
        update: {
          label: data.label,
          amount: data.amount,
          description: data.description || null,
          icon: data.icon || "Gift",
          isActive: data.isActive,
        },
        create: {
          code: normalizedCode,
          label: data.label,
          amount: data.amount,
          description: data.description || null,
          icon: data.icon || "Gift",
          isActive: data.isActive,
        },
      })
    }

    revalidatePath("/caisse")
    return { success: true, message: "Barème des événements mis à jour !" }
  } catch (error) {
    console.error("upsertEventBenefitRuleAction error:", error)
    return { success: false, error: "Erreur lors de la sauvegarde du barème." }
  }
}
