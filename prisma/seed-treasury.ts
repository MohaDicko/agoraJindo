import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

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
    amount: 25000,
    description: "Participation familiale à l'occasion d'un baptême.",
    icon: "Baby",
  },
  {
    code: "DECES",
    label: "Décès / Soutien deuil",
    amount: 75000,
    description: "Assistance solidaire en cas de décès d'un membre ou d'un proche parent.",
    icon: "Flower2",
  },
  {
    code: "HOSPITALISATION",
    label: "Maladie / Hospitalisation",
    amount: 30000,
    description: "Aide médicale d'urgence en cas d'hospitalisation d'un membre.",
    icon: "Stethoscope",
  },
  {
    code: "NAISSANCE",
    label: "Naissance",
    amount: 20000,
    description: "Cadeau de bienvenue pour un nouveau-né dans la famille.",
    icon: "Sparkles",
  },
  {
    code: "AUTRE",
    label: "Autre événement",
    amount: 15000,
    description: "Soutien exceptionnel validé par le bureau familial.",
    icon: "Gift",
  },
]

async function main() {
  console.log("Initialisation de la caisse familiale Agora Jindo...")

  // 1. Paramètres de la caisse
  await prisma.treasurySetting.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      groupName: "Agora Jindo",
      startYear: 2026,
      startMonth: 12,
      activeFee: 2000,
      inactiveFee: 1000,
      currency: "F CFA",
    },
  })

  // 2. Barème des événements par défaut
  for (const rule of DEFAULT_EVENT_RULES) {
    await prisma.eventBenefitRule.upsert({
      where: { code: rule.code },
      update: {},
      create: rule,
    })
  }

  // 3. Famille principale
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

  // 4. Vérifier / créer un compte Admin/Trésorier par défaut si absent
  let adminUser = await prisma.user.findUnique({
    where: { email: "admin@agorajindo.com" },
  })
  if (!adminUser) {
    adminUser = await prisma.user.create({
      data: {
        name: "Amadou Touré (Trésorier)",
        email: "admin@agorajindo.com",
      },
    })
  }

  const adminMember = await prisma.familyMember.upsert({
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
      phone: "+221 77 450 12 00",
      city: "Dakar",
      profession: "Ingénieur & Trésorier",
      validatedAt: new Date(),
    },
  })

  // 5. Membres de démonstration si la caisse est encore vide
  const existingContributions = await prisma.contribution.count()
  if (existingContributions === 0) {
    const sampleMembers = [
      {
        name: "Fatou Diallo",
        email: "fatou.diallo@agorajindo.com",
        activityStatus: "ACTIVE",
        monthlyFee: 2000,
        phone: "+221 77 312 45 89",
        city: "Dakar",
        profession: "Pharmacienne",
        status: "ACTIVE",
        role: "MEMBER",
        paidDec: true,
        method: "WAVE",
        ref: "WV-202612-001",
      },
      {
        name: "Moussa Touré",
        email: "moussa.toure@agorajindo.com",
        activityStatus: "ACTIVE",
        monthlyFee: 2000,
        phone: "+221 76 890 11 23",
        city: "Thiès",
        profession: "Commerçant",
        status: "ACTIVE",
        role: "MEMBER",
        paidDec: true,
        method: "ORANGE_MONEY",
        ref: "OM-202612-014",
      },
      {
        name: "Aïssatou Bâ",
        email: "aissatou.ba@agorajindo.com",
        activityStatus: "INACTIVE",
        monthlyFee: 1000,
        phone: "+221 70 445 67 12",
        city: "Saint-Louis",
        profession: "Étudiante en Master",
        status: "ACTIVE",
        role: "MEMBER",
        paidDec: true,
        method: "WAVE",
        ref: "WV-202612-022",
      },
      {
        name: "Ibrahima Sow",
        email: "ibrahima.sow@agorajindo.com",
        activityStatus: "ACTIVE",
        monthlyFee: 2000,
        phone: "+221 77 601 98 34",
        city: "Dakar",
        profession: "Architecte",
        status: "ACTIVE",
        role: "TREASURER",
        paidDec: true,
        method: "ESPECES",
        ref: "ESP-202612-003",
      },
      {
        name: "Mariama Ndiaye",
        email: "mariama.ndiaye@agorajindo.com",
        activityStatus: "INACTIVE",
        monthlyFee: 1000,
        phone: "+221 78 214 55 90",
        city: "Kaolack",
        profession: "Sans activité",
        status: "ACTIVE",
        role: "MEMBER",
        paidDec: false,
        method: "ESPECES",
        ref: "",
      },
      {
        name: "Ousmane Kane",
        email: "ousmane.kane@agorajindo.com",
        activityStatus: "ACTIVE",
        monthlyFee: 2000,
        phone: "+221 77 992 10 44",
        city: "Ziguinchor",
        profession: "Enseignant",
        status: "PENDING",
        role: "MEMBER",
        paidDec: false,
        method: "WAVE",
        ref: "",
      },
    ]

    // Cotisation de l'admin pour Décembre 2026
    await prisma.contribution.upsert({
      where: {
        memberId_year_month: {
          memberId: adminMember.id,
          year: 2026,
          month: 12,
        },
      },
      update: {},
      create: {
        memberId: adminMember.id,
        year: 2026,
        month: 12,
        amount: 2000,
        paymentMethod: "WAVE",
        reference: "WV-202612-000",
        note: "Lancement officiel des cotisations - Décembre 2026",
        paidAt: new Date("2026-12-02T10:00:00Z"),
        recordedById: adminUser.id,
      },
    })

    for (const s of sampleMembers) {
      const user = await prisma.user.upsert({
        where: { email: s.email },
        update: { name: s.name },
        create: { email: s.email, name: s.name },
      })

      const member = await prisma.familyMember.upsert({
        where: {
          userId_familyId: { userId: user.id, familyId: family.id },
        },
        update: {},
        create: {
          userId: user.id,
          familyId: family.id,
          role: s.role,
          status: s.status,
          activityStatus: s.activityStatus,
          monthlyFee: s.monthlyFee,
          phone: s.phone,
          city: s.city,
          profession: s.profession,
          validatedAt: s.status === "ACTIVE" ? new Date("2026-12-01T09:00:00Z") : null,
          validatedById: s.status === "ACTIVE" ? adminUser.id : null,
        },
      })

      if (s.paidDec) {
        await prisma.contribution.upsert({
          where: {
            memberId_year_month: {
              memberId: member.id,
              year: 2026,
              month: 12,
            },
          },
          update: {},
          create: {
            memberId: member.id,
            year: 2026,
            month: 12,
            amount: s.monthlyFee,
            paymentMethod: s.method,
            reference: s.ref,
            note: "Cotisation de Décembre 2026",
            paidAt: new Date("2026-12-05T14:30:00Z"),
            recordedById: adminUser.id,
          },
        })
      }
    }

    // Exemple d'événement soutenu pour illustrer la transparence des dépenses
    const baptemeRule = await prisma.eventBenefitRule.findUnique({
      where: { code: "BAPTEME" },
    })

    const existingEvents = await prisma.familyEvent.count()
    if (existingEvents === 0) {
      await prisma.familyEvent.create({
        data: {
          title: "Baptême du fils de Moussa Touré",
          ruleId: baptemeRule?.id ?? null,
          eventType: "Baptême",
          beneficiaryName: "Moussa Touré",
          amount: 5000,
          eventDate: new Date("2026-12-06T12:00:00Z"),
          paymentMethod: "WAVE",
          reference: "DEC-202612-001",
          description: "Participation symbolique d'ouverture (acompte baptême) remise en main propre.",
          recordedById: adminUser.id,
        },
      })
    }
  }

  console.log("✅ Caisse familiale Agora Jindo initialisée avec succès !")
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
