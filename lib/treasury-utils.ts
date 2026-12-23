export const TREASURY_START_YEAR = 2027
export const TREASURY_START_MONTH = 1 // Janvier 2027
export const ACTIVE_MONTHLY_FEE = 2000 // F CFA
export const INACTIVE_MONTHLY_FEE = 1000 // F CFA

export const MONTH_NAMES_FR = [
  "Janvier",
  "Février",
  "Mars",
  "Avril",
  "Mai",
  "Juin",
  "Juillet",
  "Août",
  "Septembre",
  "Octobre",
  "Novembre",
  "Décembre",
] as const

export const MONTH_SHORT_FR = [
  "Jan",
  "Fév",
  "Mar",
  "Avr",
  "Mai",
  "Juin",
  "Juil",
  "Aoû",
  "Sep",
  "Oct",
  "Nov",
  "Déc",
] as const

export const PAYMENT_METHODS = [
  { value: "WAVE", label: "Wave", badgeClass: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30" },
  { value: "ORANGE_MONEY", label: "Orange Money", badgeClass: "bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30" },
  { value: "FREE_MONEY", label: "Free Money / Yas", badgeClass: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30" },
  { value: "ESPECES", label: "Espèces", badgeClass: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30" },
  { value: "VIREMENT", label: "Virement bancaire", badgeClass: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30" },
  { value: "AUTRE", label: "Autre", badgeClass: "bg-muted text-muted-foreground border-border" },
] as const

export function formatFCFA(amount: number): string {
  return `${new Intl.NumberFormat("fr-FR").format(Math.round(amount))} F CFA`
}

export function getPaymentMethodMeta(method: string) {
  return (
    PAYMENT_METHODS.find((m) => m.value === method) ||
    PAYMENT_METHODS[PAYMENT_METHODS.length - 1]
  )
}

export function isTreasuryManager(role?: string | null): boolean {
  return role === "ADMIN" || role === "TREASURER"
}

export function getRoleLabel(role?: string | null): string {
  switch (role) {
    case "ADMIN":
      return "Administrateur"
    case "TREASURER":
      return "Trésorier"
    case "MEMBER":
      return "Membre"
    default:
      return "Visiteur"
  }
}

export function getActivityStatusLabel(status: string): string {
  if (status === "EXEMPT") return "Parent / Aîné (Exempté)"
  return status === "INACTIVE" ? "Sans activité" : "En activité"
}

export function getMonthLabel(year: number, month: number): string {
  const name = MONTH_NAMES_FR[month - 1] || `Mois ${month}`
  return `${name} ${year}`
}

export function getMonthsForYear(year: number, startYear = TREASURY_START_YEAR, startMonth = TREASURY_START_MONTH): number[] {
  if (year < startYear) return []
  if (year === startYear) {
    const months: number[] = []
    for (let m = startMonth; m <= 12; m++) months.push(m)
    return months
  }
  return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
}

export function getElapsedContributionMonths(
  startYear = TREASURY_START_YEAR,
  startMonth = TREASURY_START_MONTH,
  referenceDate = new Date()
): Array<{ year: number; month: number; key: string }> {
  const currentYear = referenceDate.getFullYear()
  const currentMonth = referenceDate.getMonth() + 1

  if (currentYear < startYear || (currentYear === startYear && currentMonth < startMonth)) {
    return []
  }

  const result: Array<{ year: number; month: number; key: string }> = []
  let y = startYear
  let m = startMonth

  while (y < currentYear || (y === currentYear && m <= currentMonth)) {
    result.push({ year: y, month: m, key: `${y}-${String(m).padStart(2, "0")}` })
    m++
    if (m > 12) {
      m = 1
      y++
    }
  }
  return result
}

/**
 * Computes the elapsed contribution months specifically for a member,
 * starting at max(officialStart, memberEffectiveDate).
 * Prevents members who join later from inheriting arrears from before they joined.
 */
export function getMemberElapsedContributionMonths(
  startYear = TREASURY_START_YEAR,
  startMonth = TREASURY_START_MONTH,
  memberEffectiveDate?: Date | string | null,
  referenceDate = new Date()
): Array<{ year: number; month: number; key: string }> {
  let effYear = startYear
  let effMonth = startMonth

  if (memberEffectiveDate) {
    const parsed = memberEffectiveDate instanceof Date ? memberEffectiveDate : new Date(memberEffectiveDate)
    if (!Number.isNaN(parsed.getTime())) {
      const mYear = parsed.getFullYear()
      const mMonth = parsed.getMonth() + 1
      if (mYear > effYear || (mYear === effYear && mMonth > effMonth)) {
        effYear = mYear
        effMonth = mMonth
      }
    }
  }

  return getElapsedContributionMonths(effYear, effMonth, referenceDate)
}
