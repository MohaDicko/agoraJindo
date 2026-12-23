import { prisma } from "@/lib/prisma"

const DEFAULT_EVENT_RULES = [
  {
    code: "MARIAGE",
    label: "Mariage",
    amount: 50000,
    description: "Soutien financier de la famille lors du mariage d'un membre.",
    icon: "Heart",
  },
  {
    code: "BAPTEME",
    label: "Baptême",
    amount: 50000,
    description: "Participation familiale à l'occasion d'un baptême.",
    icon: "Baby",
  },
  {
    code: "DECES",
    label: "Décès / Soutien deuil",
    amount: 50000,
    description: "Assistance solidaire en cas de décès d'un membre ou d'un proche parent.",
    icon: "Flower2",
  },
  {
    code: "HOSPITALISATION",
    label: "Maladie / Hospitalisation",
    amount: 0,
    description: "Aide médicale en cas de maladie ou d'hospitalisation (montant à saisir selon le cas).",
    icon: "Stethoscope",
  },
]

let initialized = false

/**
 * Ensures initial treasury settings, event rules, family group, and admin account
 * exist on a freshly provisioned production database (e.g. Vercel + Neon/Supabase).
 */
export async function ensureTreasuryDefaults() {
  if (initialized) return

  try {
    const existing = await prisma.treasurySetting.findUnique({
      where: { id: "default" },
    })

    if (existing) {
      // Ensure official fixed rates (Mariage, Baptême, Décès = 50 000 F CFA) are synced
      await prisma.eventBenefitRule.updateMany({
        where: { code: { in: ["MARIAGE", "BAPTEME", "DECES"] } },
        data: { amount: 50000 },
      })
      // Reset old default 30 000 on HOSPITALISATION to 0 (montant à saisir)
      await prisma.eventBenefitRule.updateMany({
        where: { code: "HOSPITALISATION", amount: 30000 },
        data: {
          amount: 0,
          description: "Aide médicale en cas de maladie ou d'hospitalisation (montant à saisir selon le cas).",
        },
      })
      // Remove deprecated rules (NAISSANCE, AUTRE)
      await prisma.eventBenefitRule.deleteMany({
        where: { code: { in: ["NAISSANCE", "AUTRE"] } },
      })
      // Ensure official start date (Janvier 2027) is synced
      await prisma.treasurySetting.updateMany({
        where: { id: "default", startYear: 2026, startMonth: 12 },
        data: { startYear: 2027, startMonth: 1 },
      })
      initialized = true
      return
    }

    await prisma.treasurySetting.upsert({
      where: { id: "default" },
      update: {},
      create: {
        id: "default",
        groupName: "Agora Jindo",
        startYear: 2027,
        startMonth: 1,
        activeFee: 2000,
        inactiveFee: 1000,
        currency: "F CFA",
      },
    })

    for (const rule of DEFAULT_EVENT_RULES) {
      await prisma.eventBenefitRule.upsert({
        where: { code: rule.code },
        update: {},
        create: rule,
      })
    }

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

    const adminUser = await prisma.user.upsert({
      where: { email: "mohadicko95@gmail.com" },
      update: {},
      create: {
        name: "Mohamed Dicko (Admin)",
        email: "mohadicko95@gmail.com",
      },
    })

    await prisma.familyMember.upsert({
      where: {
        userId_familyId: { userId: adminUser.id, familyId: family.id },
      },
      update: {
        role: "ADMIN",
        status: "ACTIVE",
      },
      create: {
        userId: adminUser.id,
        familyId: family.id,
        role: "ADMIN",
        status: "ACTIVE",
        activityStatus: "ACTIVE",
        monthlyFee: 2000,
        city: "Dakar",
        profession: "Administrateur & Trésorier",
        validatedAt: new Date(),
      },
    })

    initialized = true
  } catch (error) {
    console.error("ensureTreasuryDefaults error:", error)
  }
}
