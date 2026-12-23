import { describe, it, expect, vi, beforeEach } from "vitest"
import { getServerSession } from "next-auth"
import { prisma } from "@/lib/prisma"

vi.mock("next-auth", () => ({
  getServerSession: vi.fn(),
}))

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}))

vi.mock("@/lib/auth-options", () => ({
  authOptions: {},
}))

vi.mock("@/lib/prisma", () => ({
  prisma: {
    person: {
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      delete: vi.fn(),
    },
    media: {
      create: vi.fn(),
      delete: vi.fn(),
    },
    lifeEvent: {
      create: vi.fn(),
    },
    familyMember: {
      findUnique: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    contribution: {
      findMany: vi.fn(),
      create: vi.fn(),
      delete: vi.fn(),
    },
    familyEvent: {
      create: vi.fn(),
      delete: vi.fn(),
    },
    eventBenefitRule: {
      update: vi.fn(),
      upsert: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}))

import { createPersonAction, deletePersonAction } from "./people"
import { updatePersonAction } from "./update-person"
import { addMediaAction, deleteMediaAction } from "./media"
import { addLifeEventAction } from "./life-events"
import {
  reviewMemberRegistrationAction,
  updateMemberTreasuryProfileAction,
  recordContributionAction,
  deleteContributionAction,
  recordFamilyEventAction,
  deleteFamilyEventAction,
  upsertEventBenefitRuleAction,
} from "./treasury"

const mockGetServerSession = getServerSession as unknown as ReturnType<typeof vi.fn>

describe("Security & RBAC — Server Actions", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("blocks unauthenticated users (VIEWER) from all mutating genealogy & treasury actions", async () => {
    mockGetServerSession.mockResolvedValue(null)

    const results = await Promise.all([
      createPersonAction({ firstName: "Ali", lastName: "Dicko", gender: "MALE" }),
      updatePersonAction("p1", { firstName: "Hacker" }),
      deletePersonAction("p1"),
      addMediaAction("p1", { url: "https://example.com/a.jpg", type: "IMAGE" }),
      deleteMediaAction("m1", "p1"),
      addLifeEventAction("p1", { type: "BIRTH", title: "Test", date: new Date() }),
      reviewMemberRegistrationAction({ memberId: "mem1", decision: "APPROVE" }),
      updateMemberTreasuryProfileAction({ memberId: "mem1", activityStatus: "ACTIVE" }),
      recordContributionAction({
        memberId: "mem1",
        year: 2027,
        month: 1,
        monthsCount: 1,
        amount: 2000,
        paymentMethod: "WAVE",
        reference: "",
        note: "",
      }),
      deleteContributionAction("c1"),
      recordFamilyEventAction({
        title: "Mariage test",
        eventType: "MARIAGE",
        beneficiaryName: "Ali",
        amount: 50000,
        eventDate: "2027-02-01",
        paymentMethod: "WAVE",
        reference: "",
        description: "",
        allowUnpaidOverride: false,
      }),
      deleteFamilyEventAction("e1"),
      upsertEventBenefitRuleAction({
        code: "MARIAGE",
        label: "Mariage",
        amount: 50000,
        description: "",
        icon: "Gift",
        isActive: true,
      }),
    ])

    for (const res of results) {
      expect(res.success).toBe(false)
      expect(res.error).toBeTruthy()
    }
    expect(prisma.person.create).not.toHaveBeenCalled()
    expect(prisma.contribution.create).not.toHaveBeenCalled()
    expect(prisma.familyEvent.create).not.toHaveBeenCalled()
  })

  it("blocks standard MEMBER role from admin/treasury privileges", async () => {
    mockGetServerSession.mockResolvedValue({
      user: { id: "u-member", role: "MEMBER", memberId: "mem-1" },
    })

    const r1 = await createPersonAction({ firstName: "Ali", lastName: "Dicko", gender: "MALE" })
    const r2 = await recordContributionAction({
      memberId: "mem-1",
      year: 2027,
      month: 1,
      monthsCount: 1,
      amount: 2000,
      paymentMethod: "WAVE",
      reference: "",
      note: "",
    })
    const r3 = await reviewMemberRegistrationAction({
      memberId: "mem-2",
      decision: "APPROVE",
      role: "ADMIN",
    })
    const r4 = await upsertEventBenefitRuleAction({
      code: "MARIAGE",
      label: "Mariage",
      amount: 999999,
      description: "",
      icon: "Gift",
      isActive: true,
    })

    expect(r1.success).toBe(false)
    expect(r2.success).toBe(false)
    expect(r3.success).toBe(false)
    expect(r4.success).toBe(false)
  })

  it("prevents TREASURER from escalating privileges to ADMIN or editing benefit rules", async () => {
    mockGetServerSession.mockResolvedValue({
      user: { id: "u-treasurer", role: "TREASURER", memberId: "mem-tr" },
    })

    // TREASURER cannot edit event benefit rules (ADMIN only)
    const ruleRes = await upsertEventBenefitRuleAction({
      code: "MARIAGE",
      label: "Mariage",
      amount: 100000,
      description: "",
      icon: "Gift",
      isActive: true,
    })
    expect(ruleRes.success).toBe(false)

    // TREASURER cannot promote a member to ADMIN via updateMemberTreasuryProfileAction
    ;(prisma.familyMember.update as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({})
    await updateMemberTreasuryProfileAction({
      memberId: "mem-1",
      activityStatus: "ACTIVE",
      role: "ADMIN",
    })
    expect(prisma.familyMember.update).toHaveBeenCalledWith({
      where: { id: "mem-1" },
      data: { activityStatus: "ACTIVE", monthlyFee: 2000 }, // role omitted!
    })
  })
})

describe("Business Logic — Cotisations & Éligibilité", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockGetServerSession.mockResolvedValue({
      user: { id: "u-admin", role: "ADMIN", memberId: "mem-admin" },
    })
  })

  it("rejects contributions prior to January 2027", async () => {
    const res = await recordContributionAction({
      memberId: "mem-1",
      year: 2026,
      month: 12,
      monthsCount: 1,
      amount: 2000,
      paymentMethod: "WAVE",
      reference: "",
      note: "",
    })
    expect(res.success).toBe(false)
    expect(res.error).toMatch(/2027/)
  })

  it("rejects invalid contribution durations (only 1, 3, 6, 12, 24 allowed)", async () => {
    const res = await recordContributionAction({
      memberId: "mem-1",
      year: 2027,
      month: 1,
      monthsCount: 5 as unknown as 1,
      amount: 2000,
      paymentMethod: "WAVE",
      reference: "",
      note: "",
    })
    expect(res.success).toBe(false)
    expect(res.error).toMatch(/Durée invalide/i)
  })

  it("blocks benefit payout when member has unpaid elapsed months (unless overridden)", async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2027-03-15T12:00:00Z")) // Jan, Feb, Mar 2027 elapsed

    ;(prisma.familyMember.findUnique as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: "mem-late",
      activityStatus: "ACTIVE",
      monthlyFee: 2000,
      contributions: [{ year: 2027, month: 1 }], // Feb & Mar missing
    })

    const blockedRes = await recordFamilyEventAction({
      title: "Mariage Moussa",
      eventType: "MARIAGE",
      beneficiaryMemberId: "mem-late",
      beneficiaryName: "Moussa Dicko",
      amount: 50000,
      eventDate: "2027-03-15",
      paymentMethod: "WAVE",
      reference: "",
      description: "",
      allowUnpaidOverride: false,
    })

    expect(blockedRes.success).toBe(false)
    expect(blockedRes.error).toMatch(/pas à jour/i)
    expect(prisma.familyEvent.create).not.toHaveBeenCalled()

    vi.useRealTimers()
  })

  it("allows benefit payout for EXEMPT parents/elders even with 0 contributions", async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2027-03-15T12:00:00Z"))

    ;(prisma.familyMember.findUnique as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: "mem-parent",
      activityStatus: "EXEMPT",
      monthlyFee: 0,
      contributions: [],
    })
    ;(prisma.familyEvent.create as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({ id: "ev-1" })

    const okRes = await recordFamilyEventAction({
      title: "Baptême petit-fils",
      eventType: "BAPTEME",
      beneficiaryMemberId: "mem-parent",
      beneficiaryName: "Papa Dicko",
      amount: 50000,
      eventDate: "2027-03-15",
      paymentMethod: "ESPECES",
      reference: "",
      description: "",
      allowUnpaidOverride: false,
    })

    expect(okRes.success).toBe(true)
    expect(prisma.familyEvent.create).toHaveBeenCalledTimes(1)

    vi.useRealTimers()
  })
})
