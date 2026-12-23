import { prisma } from "@/lib/prisma"
import { ensureTreasuryDefaults } from "@/lib/ensure-treasury-defaults"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth-options"
import { Header } from "@/components/header"
import {
  TreasuryDashboardClient,
  type SerializedMember,
  type SerializedContribution,
  type SerializedFamilyEvent,
} from "@/components/treasury/treasury-dashboard-client"
import {
  ACTIVE_MONTHLY_FEE,
  INACTIVE_MONTHLY_FEE,
  TREASURY_START_MONTH,
  TREASURY_START_YEAR,
  getElapsedContributionMonths,
  isTreasuryManager,
} from "@/lib/treasury-utils"

export const dynamic = "force-dynamic"

export default async function CaissePage() {
  await ensureTreasuryDefaults()

  const [session, settings, rawMembers, rawContributions, rawEvents, rawRules] = await Promise.all([
    getServerSession(authOptions),
    prisma.treasurySetting.findUnique({ where: { id: "default" } }),
    prisma.familyMember.findMany({
      include: { user: true },
      orderBy: [{ status: "asc" }, { joinedAt: "asc" }],
    }),
    prisma.contribution.findMany({
      include: {
        member: { include: { user: true } },
        recordedBy: true,
      },
      orderBy: { paidAt: "desc" },
    }),
    prisma.familyEvent.findMany({
      include: {
        recordedBy: true,
      },
      orderBy: { eventDate: "desc" },
    }),
    prisma.eventBenefitRule.findMany({
      orderBy: { amount: "desc" },
    }),
  ])

  const canManage = isTreasuryManager(session?.user?.role)

  const members: SerializedMember[] = rawMembers
    .filter((m) => canManage || m.status === "ACTIVE")
    .map((m) => ({
      id: m.id,
      userId: m.userId,
      name: m.user.name || "Membre",
      email: canManage ? m.user.email || "" : "",
      role: m.role,
      status: m.status,
      activityStatus: m.activityStatus,
      monthlyFee: m.monthlyFee,
      phone: canManage ? m.phone : null,
      city: m.city,
      profession: m.profession,
      joinedAt: m.joinedAt.toISOString(),
      validatedAt: m.validatedAt ? m.validatedAt.toISOString() : null,
    }))

  const contributions: SerializedContribution[] = rawContributions.map((c) => ({
    id: c.id,
    memberId: c.memberId,
    memberName: c.member.user.name || "Membre",
    memberActivityStatus: c.member.activityStatus,
    year: c.year,
    month: c.month,
    amount: c.amount,
    paymentMethod: c.paymentMethod,
    reference: c.reference,
    note: c.note,
    paidAt: c.paidAt.toISOString(),
    recordedByName: c.recordedBy.name || "Trésorier",
  }))

  const events: SerializedFamilyEvent[] = rawEvents.map((e) => ({
    id: e.id,
    title: e.title,
    eventType: e.eventType,
    beneficiaryName: e.beneficiaryName,
    amount: e.amount,
    eventDate: e.eventDate.toISOString(),
    paymentMethod: e.paymentMethod,
    reference: e.reference,
    description: e.description,
    recordedByName: e.recordedBy.name || "Trésorier",
  }))

  const rules = rawRules.map((r) => ({
    id: r.id,
    code: r.code,
    label: r.label,
    amount: r.amount,
    description: r.description,
    icon: r.icon,
    isActive: r.isActive,
  }))

  const elapsedMonths = getElapsedContributionMonths(
    settings?.startYear ?? TREASURY_START_YEAR,
    settings?.startMonth ?? TREASURY_START_MONTH
  )

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto px-4 py-8 md:py-12">
        <TreasuryDashboardClient
          groupName={settings?.groupName || "Agora Jindo"}
          currentUserRole={session?.user?.role || "VIEWER"}
          currentMemberId={session?.user?.memberId || null}
          activeFee={settings?.activeFee ?? ACTIVE_MONTHLY_FEE}
          inactiveFee={settings?.inactiveFee ?? INACTIVE_MONTHLY_FEE}
          members={members}
          contributions={contributions}
          events={events}
          rules={rules}
          elapsedMonths={elapsedMonths}
        />
      </main>
    </div>
  )
}
