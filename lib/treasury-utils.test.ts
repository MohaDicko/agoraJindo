import { describe, it, expect } from "vitest"
import {
  TREASURY_START_YEAR,
  TREASURY_START_MONTH,
  ACTIVE_MONTHLY_FEE,
  INACTIVE_MONTHLY_FEE,
  MONTH_NAMES_FR,
  MONTH_SHORT_FR,
  PAYMENT_METHODS,
  formatFCFA,
  getPaymentMethodMeta,
  isTreasuryManager,
  getRoleLabel,
  getActivityStatusLabel,
  getMonthLabel,
  getMonthsForYear,
  getElapsedContributionMonths,
} from "./treasury-utils"

describe("treasury-utils constants", () => {
  it("defines expected Agora Jindo treasury defaults", () => {
    expect(TREASURY_START_YEAR).toBe(2026)
    expect(TREASURY_START_MONTH).toBe(12)
    expect(ACTIVE_MONTHLY_FEE).toBe(2000)
    expect(INACTIVE_MONTHLY_FEE).toBe(1000)
    expect(MONTH_NAMES_FR).toHaveLength(12)
    expect(MONTH_SHORT_FR).toHaveLength(12)
    expect(PAYMENT_METHODS).toHaveLength(6)
  })
})

describe("formatFCFA", () => {
  it("formats integer amounts with F CFA suffix", () => {
    expect(formatFCFA(0)).toBe("0 F CFA")
    expect(formatFCFA(1000)).toMatch(/^1[\s\u202f]000 F CFA$/)
    expect(formatFCFA(25000)).toMatch(/^25[\s\u202f]000 F CFA$/)
  })

  it("rounds fractional amounts", () => {
    expect(formatFCFA(1999.6)).toMatch(/^2[\s\u202f]000 F CFA$/)
    expect(formatFCFA(1000.4)).toMatch(/^1[\s\u202f]000 F CFA$/)
  })
})

describe("getPaymentMethodMeta", () => {
  it("returns matching metadata for known payment methods", () => {
    expect(getPaymentMethodMeta("WAVE").label).toBe("Wave")
    expect(getPaymentMethodMeta("ORANGE_MONEY").label).toBe("Orange Money")
    expect(getPaymentMethodMeta("FREE_MONEY").label).toBe("Free Money / Yas")
    expect(getPaymentMethodMeta("ESPECES").label).toBe("Espèces")
    expect(getPaymentMethodMeta("VIREMENT").label).toBe("Virement bancaire")
    expect(getPaymentMethodMeta("AUTRE").label).toBe("Autre")
  })

  it("falls back to AUTRE for unknown payment methods", () => {
    expect(getPaymentMethodMeta("CRYPTO").value).toBe("AUTRE")
    expect(getPaymentMethodMeta("").value).toBe("AUTRE")
  })
})

describe("isTreasuryManager", () => {
  it("returns true only for ADMIN and TREASURER", () => {
    expect(isTreasuryManager("ADMIN")).toBe(true)
    expect(isTreasuryManager("TREASURER")).toBe(true)
  })

  it("returns false for MEMBER, VIEWER, null, or undefined", () => {
    expect(isTreasuryManager("MEMBER")).toBe(false)
    expect(isTreasuryManager("VIEWER")).toBe(false)
    expect(isTreasuryManager(null)).toBe(false)
    expect(isTreasuryManager(undefined)).toBe(false)
    expect(isTreasuryManager("")).toBe(false)
  })
})

describe("getRoleLabel", () => {
  it("maps roles to French labels", () => {
    expect(getRoleLabel("ADMIN")).toBe("Administrateur")
    expect(getRoleLabel("TREASURER")).toBe("Trésorier")
    expect(getRoleLabel("MEMBER")).toBe("Membre")
    expect(getRoleLabel("VIEWER")).toBe("Visiteur")
    expect(getRoleLabel(null)).toBe("Visiteur")
    expect(getRoleLabel(undefined)).toBe("Visiteur")
  })
})

describe("getActivityStatusLabel", () => {
  it("returns Sans activité for INACTIVE and En activité otherwise", () => {
    expect(getActivityStatusLabel("INACTIVE")).toBe("Sans activité")
    expect(getActivityStatusLabel("ACTIVE")).toBe("En activité")
  })
})

describe("getMonthLabel", () => {
  it("returns French month name with year", () => {
    expect(getMonthLabel(2026, 12)).toBe("Décembre 2026")
    expect(getMonthLabel(2027, 1)).toBe("Janvier 2027")
    expect(getMonthLabel(2027, 8)).toBe("Août 2027")
  })

  it("handles out-of-range months gracefully", () => {
    expect(getMonthLabel(2027, 13)).toBe("Mois 13 2027")
    expect(getMonthLabel(2027, 0)).toBe("Mois 0 2027")
  })
})

describe("getMonthsForYear", () => {
  it("returns empty array before start year (2026)", () => {
    expect(getMonthsForYear(2025)).toEqual([])
  })

  it("returns only December [12] for start year 2026", () => {
    expect(getMonthsForYear(2026)).toEqual([12])
  })

  it("returns all 12 months for years after 2026", () => {
    expect(getMonthsForYear(2027)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
  })

  it("supports custom start year and start month", () => {
    expect(getMonthsForYear(2028, 2028, 10)).toEqual([10, 11, 12])
  })
})

describe("getElapsedContributionMonths", () => {
  it("returns only December 2026 when reference date is before December 2026", () => {
    const res = getElapsedContributionMonths(2026, 12, new Date(2026, 5, 15))
    expect(res).toEqual([{ year: 2026, month: 12, key: "2026-12" }])
  })

  it("returns December 2026 when reference date is in December 2026", () => {
    const res = getElapsedContributionMonths(2026, 12, new Date(2026, 11, 7))
    expect(res).toEqual([{ year: 2026, month: 12, key: "2026-12" }])
  })

  it("returns all months from December 2026 through the reference month across years", () => {
    const res = getElapsedContributionMonths(2026, 12, new Date(2027, 2, 10))
    expect(res).toEqual([
      { year: 2026, month: 12, key: "2026-12" },
      { year: 2027, month: 1, key: "2027-01" },
      { year: 2027, month: 2, key: "2027-02" },
      { year: 2027, month: 3, key: "2027-03" },
    ])
  })

  it("handles multi-year spans accurately", () => {
    const res = getElapsedContributionMonths(2026, 12, new Date(2028, 0, 5))
    expect(res).toHaveLength(14)
    expect(res[0]).toEqual({ year: 2026, month: 12, key: "2026-12" })
    expect(res[res.length - 1]).toEqual({ year: 2028, month: 1, key: "2028-01" })
  })
})
