"use client"

import { useState, useMemo } from "react"
import { toast } from "sonner"
import {
  reviewMemberRegistrationAction,
  updateMemberTreasuryProfileAction,
  deleteContributionAction,
  deleteFamilyEventAction,
} from "@/app/actions/treasury"
import {
  formatFCFA,
  getActivityStatusLabel,
  getMemberElapsedContributionMonths,
  getMonthLabel,
  getMonthsForYear,
  getPaymentMethodMeta,
  getRoleLabel,
  isTreasuryManager,
  MONTH_SHORT_FR,
  TREASURY_START_MONTH,
  TREASURY_START_YEAR,
} from "@/lib/treasury-utils"
import { TreasuryCharts } from "./treasury-charts"
import { ReceiptDialog, type ReceiptItem } from "./receipt-dialog"
import {
  RecordContributionDialog,
  RecordEventDialog,
  EventRuleDialog,
  type EventRuleOption,
} from "./treasury-dialogs"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"
import {
  Wallet,
  ArrowUpRight,
  ArrowDownRight,
  Users,
  Plus,
  HeartHandshake,
  CheckCircle2,
  Clock,
  Search,
  Share2,
  Printer,
  ShieldCheck,
  Edit3,
  Trash2,
  UserCheck,
  UserX,
  Briefcase,
  GraduationCap,
  Download,
  Receipt,
  Banknote,
  Calendar,
  FileSpreadsheet,
  Heart,
  Baby,
  Flower2,
  Stethoscope,
  Sparkles,
  Gift,
} from "lucide-react"

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.82 14.07c-.24.68-1.41 1.3-1.95 1.38-.5.07-1.13.1-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.8-4.17-4.95-4.36-.14-.19-1.18-1.57-1.18-3 0-1.43.75-2.13 1.01-2.42.26-.29.58-.36.77-.36.19 0 .38.01.55.01.18 0 .42-.07.65.5.24.58.82 2 .89 2.15.07.14.12.31.02.5-.1.19-.14.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.3-.13.59.17.29.75 1.24 1.61 2.01 1.11.99 2.04 1.3 2.33 1.44.29.14.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.38-.24.65-.14.26.1 1.68.79 1.97.94.29.14.48.22.55.34.07.12.07.69-.17 1.37z" />
    </svg>
  )
}

function getEventIconConfig(iconName: string) {
  switch (iconName) {
    case "Heart":
      return { Icon: Heart, badgeClass: "bg-rose-500/12 text-rose-600 dark:text-rose-400" }
    case "Baby":
      return { Icon: Baby, badgeClass: "bg-sky-500/12 text-sky-600 dark:text-sky-400" }
    case "Flower2":
      return { Icon: Flower2, badgeClass: "bg-indigo-500/12 text-indigo-600 dark:text-indigo-400" }
    case "Stethoscope":
      return { Icon: Stethoscope, badgeClass: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400" }
    case "Sparkles":
      return { Icon: Sparkles, badgeClass: "bg-amber-500/15 text-amber-600 dark:text-amber-400" }
    default:
      return { Icon: Gift, badgeClass: "bg-teal-500/12 text-teal-600 dark:text-teal-400" }
  }
}

export interface SerializedMember {
  id: string
  userId: string
  name: string
  email: string
  role: string
  status: string
  activityStatus: string
  monthlyFee: number
  phone: string | null
  city: string | null
  profession: string | null
  joinedAt: string
  validatedAt: string | null
}

export interface SerializedContribution {
  id: string
  memberId: string
  memberName: string
  memberActivityStatus: string
  year: number
  month: number
  amount: number
  paymentMethod: string
  reference: string | null
  note: string | null
  paidAt: string
  recordedByName: string
}

export interface SerializedFamilyEvent {
  id: string
  title: string
  eventType: string
  beneficiaryName: string
  amount: number
  eventDate: string
  paymentMethod: string
  reference: string | null
  description: string | null
  recordedByName: string
}

interface TreasuryDashboardClientProps {
  groupName: string
  currentUserRole: string
  currentMemberId?: string | null
  activeFee: number
  inactiveFee: number
  members: SerializedMember[]
  contributions: SerializedContribution[]
  events: SerializedFamilyEvent[]
  rules: EventRuleOption[]
  elapsedMonths: Array<{ year: number; month: number; key: string }>
}

export function TreasuryDashboardClient({
  groupName,
  currentUserRole,
  currentMemberId,
  activeFee,
  inactiveFee,
  members,
  contributions,
  events,
  rules,
  elapsedMonths,
}: TreasuryDashboardClientProps) {
  const canManage = isTreasuryManager(currentUserRole)
  const isAdmin = currentUserRole === "ADMIN"

  // Dialog states
  const [contribDialogOpen, setContribDialogOpen] = useState(false)
  const [contribPreset, setContribPreset] = useState<{
    memberId?: string
    year?: number
    month?: number
  }>({})
  const [eventDialogOpen, setEventDialogOpen] = useState(false)
  const [ruleDialogOpen, setRuleDialogOpen] = useState(false)
  const [editingRule, setEditingRule] = useState<EventRuleOption | null>(null)
  const [receiptOpen, setReceiptOpen] = useState(false)
  const [selectedReceipt, setSelectedReceipt] = useState<ReceiptItem | null>(null)

  // Filters & active tab
  const [activeTab, setActiveTab] = useState<string>("journal")
  const [ledgerFilter, setLedgerFilter] = useState<"ALL" | "IN" | "OUT">("ALL")
  const [ledgerSearch, setLedgerSearch] = useState("")
  const [selectedYear, setSelectedYear] = useState<number>(TREASURY_START_YEAR)
  const [memberSearch, setMemberSearch] = useState("")
  const [activityFilter, setActivityFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL")
  const [busyId, setBusyId] = useState<string | null>(null)

  const activeMembers = useMemo(() => members.filter((m) => m.status === "ACTIVE"), [members])
  const cotisantMembers = useMemo(
    () => activeMembers.filter((m) => m.monthlyFee > 0 && m.activityStatus !== "EXEMPT"),
    [activeMembers]
  )
  const pendingMembers = useMemo(() => members.filter((m) => m.status === "PENDING"), [members])

  const totalCollected = useMemo(
    () => contributions.reduce((sum, c) => sum + c.amount, 0),
    [contributions]
  )
  const totalSpent = useMemo(() => events.reduce((sum, e) => sum + e.amount, 0), [events])
  const currentBalance = totalCollected - totalSpent

  const activeWorkingCount = activeMembers.filter((m) => m.activityStatus === "ACTIVE").length
  const inactiveWorkingCount = activeMembers.filter((m) => m.activityStatus === "INACTIVE").length
  const expectedMonthlyTotal = activeMembers.reduce((sum, m) => sum + m.monthlyFee, 0)

  // Contribution lookup map: memberId -> Set("YYYY-MM")
  const paidLookup = useMemo(() => {
    const map = new Map<string, Map<string, SerializedContribution>>()
    for (const c of contributions) {
      const key = `${c.year}-${String(c.month).padStart(2, "0")}`
      if (!map.has(c.memberId)) map.set(c.memberId, new Map())
      map.get(c.memberId)!.set(key, c)
    }
    return map
  }, [contributions])

  // Unified real-time ledger (Entries + Expenses)
  const unifiedLedger = useMemo(() => {
    const inItems = contributions.map((c) => ({
      id: `in-${c.id}`,
      rawId: c.id,
      kind: "IN" as const,
      date: c.paidAt,
      title: `Cotisation ${getMonthLabel(c.year, c.month)}`,
      actor: c.memberName,
      badge: getActivityStatusLabel(c.memberActivityStatus),
      amount: c.amount,
      paymentMethod: c.paymentMethod,
      reference: c.reference,
      note: c.note,
      validator: c.recordedByName,
    }))

    const outItems = events.map((e) => ({
      id: `out-${e.id}`,
      rawId: e.id,
      kind: "OUT" as const,
      date: e.eventDate,
      title: e.title,
      actor: `Bénéficiaire : ${e.beneficiaryName}`,
      badge: e.eventType,
      amount: e.amount,
      paymentMethod: e.paymentMethod,
      reference: e.reference,
      note: e.description,
      validator: e.recordedByName,
    }))

    return [...inItems, ...outItems]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .filter((item) => {
        if (ledgerFilter !== "ALL" && item.kind !== ledgerFilter) return false
        if (!ledgerSearch.trim()) return true
        const q = ledgerSearch.toLowerCase()
        return (
          item.title.toLowerCase().includes(q) ||
          item.actor.toLowerCase().includes(q) ||
          item.badge.toLowerCase().includes(q) ||
          (item.reference || "").toLowerCase().includes(q) ||
          (item.note || "").toLowerCase().includes(q)
        )
      })
  }, [contributions, events, ledgerFilter, ledgerSearch])

  // Charts data
  const monthlyFlow = useMemo(() => {
    const map = new Map<string, { label: string; entrees: number; sorties: number }>()
    for (const m of elapsedMonths) {
      map.set(m.key, {
        label: `${MONTH_SHORT_FR[m.month - 1]} ${m.year}`,
        entrees: 0,
        sorties: 0,
      })
    }
    for (const c of contributions) {
      const key = `${c.year}-${String(c.month).padStart(2, "0")}`
      if (!map.has(key)) {
        map.set(key, {
          label: `${MONTH_SHORT_FR[c.month - 1]} ${c.year}`,
          entrees: 0,
          sorties: 0,
        })
      }
      map.get(key)!.entrees += c.amount
    }
    for (const e of events) {
      const d = new Date(e.eventDate)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
      if (!map.has(key)) {
        map.set(key, {
          label: `${MONTH_SHORT_FR[d.getMonth()]} ${d.getFullYear()}`,
          entrees: 0,
          sorties: 0,
        })
      }
      map.get(key)!.sorties += e.amount
    }
    return Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([, val]) => val)
  }, [contributions, events, elapsedMonths])

  const eventBreakdown = useMemo(() => {
    const map = new Map<string, number>()
    for (const e of events) {
      map.set(e.eventType, (map.get(e.eventType) || 0) + e.amount)
    }
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }))
  }, [events])

  // Filtered members for monthly grid (cotisants uniquement — les parents/exemptés ne cotisent pas)
  const filteredActiveMembers = useMemo(() => {
    return cotisantMembers.filter((m) => {
      if (activityFilter !== "ALL" && m.activityStatus !== activityFilter) return false
      if (!memberSearch.trim()) return true
      const q = memberSearch.toLowerCase()
      return (
        m.name.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        (m.city || "").toLowerCase().includes(q)
      )
    })
  }, [cotisantMembers, activityFilter, memberSearch])

  const yearMonths = useMemo(() => getMonthsForYear(selectedYear), [selectedYear])

  function copyRegistrationLink() {
    const url = `${window.location.origin}/inscription`
    navigator.clipboard.writeText(url)
    toast.success("Lien d'inscription copié ! Partagez-le sur le groupe WhatsApp familial.")
  }

  function openQuickContribution(memberId: string, year: number, month: number) {
    setContribPreset({ memberId, year, month })
    setContribDialogOpen(true)
  }

  async function handleReviewMember(memberId: string, decision: "APPROVE" | "REJECT") {
    setBusyId(memberId)
    try {
      const res = await reviewMemberRegistrationAction({ memberId, decision })
      if (!res.success) toast.error(res.error)
      else toast.success(res.message)
    } finally {
      setBusyId(null)
    }
  }

  async function handleActivityStatusChange(
    member: SerializedMember,
    nextStatus: "ACTIVE" | "INACTIVE" | "EXEMPT"
  ) {
    setBusyId(member.id)
    try {
      const res = await updateMemberTreasuryProfileAction({
        memberId: member.id,
        activityStatus: nextStatus,
      })
      if (!res.success) toast.error(res.error)
      else toast.success(`${member.name} : ${getActivityStatusLabel(nextStatus)}`)
    } finally {
      setBusyId(null)
    }
  }

  async function handleRoleChange(member: SerializedMember, role: "MEMBER" | "TREASURER" | "ADMIN") {
    setBusyId(member.id)
    try {
      const res = await updateMemberTreasuryProfileAction({
        memberId: member.id,
        activityStatus: member.activityStatus as "ACTIVE" | "INACTIVE" | "EXEMPT",
        role,
      })
      if (!res.success) toast.error(res.error)
      else toast.success(`Rôle de ${member.name} mis à jour : ${getRoleLabel(role)}`)
    } finally {
      setBusyId(null)
    }
  }

  async function handleDeleteLedgerItem(kind: "IN" | "OUT", rawId: string) {
    if (!confirm("Confirmer la suppression de cette écriture financière ?")) return
    setBusyId(rawId)
    try {
      const res =
        kind === "IN"
          ? await deleteContributionAction(rawId)
          : await deleteFamilyEventAction(rawId)
      if (!res.success) toast.error(res.error)
      else toast.success(res.message)
    } finally {
      setBusyId(null)
    }
  }

  const memberOptions = cotisantMembers.map((m) => {
    const memberPaid = paidLookup.get(m.id)
    const memberElapsed = getMemberElapsedContributionMonths(
      TREASURY_START_YEAR,
      TREASURY_START_MONTH,
      m.validatedAt || m.joinedAt
    )
    const paidCount = memberPaid
      ? memberElapsed.filter((em) => memberPaid.has(em.key)).length
      : 0
    return {
      id: m.id,
      name: m.name,
      email: m.email,
      activityStatus: m.activityStatus,
      monthlyFee: m.monthlyFee,
      missingMonthsCount: Math.max(0, memberElapsed.length - paidCount),
    }
  })

  // Current period collection progress
  const latestMonth = elapsedMonths[elapsedMonths.length - 1] || {
    year: TREASURY_START_YEAR,
    month: TREASURY_START_MONTH,
    key: "2027-01",
  }
  const latestMonthCollected = contributions
    .filter((c) => c.year === latestMonth.year && c.month === latestMonth.month)
    .reduce((sum, c) => sum + c.amount, 0)
  const latestMonthRate =
    expectedMonthlyTotal > 0
      ? Math.min(100, Math.round((latestMonthCollected / expectedMonthlyTotal) * 100))
      : 0

  // Logged-in member personal status ("Ma Situation")
  const currentMember = useMemo(
    () => (currentMemberId ? members.find((m) => m.id === currentMemberId) || null : null),
    [currentMemberId, members]
  )
  const myElapsedMonths = useMemo(() => {
    if (!currentMember) return elapsedMonths
    return getMemberElapsedContributionMonths(
      TREASURY_START_YEAR,
      TREASURY_START_MONTH,
      currentMember.validatedAt || currentMember.joinedAt
    )
  }, [currentMember, elapsedMonths])
  const myPaidMap = currentMember ? paidLookup.get(currentMember.id) : undefined
  const myPaidMonthsCount = useMemo(() => {
    if (!currentMember || !myPaidMap) return 0
    return myElapsedMonths.filter((m) => myPaidMap.has(m.key)).length
  }, [currentMember, myPaidMap, myElapsedMonths])
  const myMissingMonthsCount = Math.max(0, myElapsedMonths.length - myPaidMonthsCount)
  const myTotalPaid = useMemo(() => {
    if (!currentMember) return 0
    return contributions
      .filter((c) => c.memberId === currentMember.id)
      .reduce((sum, c) => sum + c.amount, 0)
  }, [currentMember, contributions])

  function exportLedgerCsv() {
    const headers = [
      "Date",
      "Type",
      "Libelle",
      "Membre / Beneficiaire",
      "Categorie / Statut",
      "Montant (F CFA)",
      "Moyen de paiement",
      "Reference",
      "Valide par",
      "Note",
    ]
    const rows = unifiedLedger.map((item) => [
      new Date(item.date).toLocaleDateString("fr-FR"),
      item.kind === "IN" ? "Entree" : "Sortie",
      item.title,
      item.actor,
      item.badge,
      String(item.kind === "IN" ? item.amount : -item.amount),
      getPaymentMethodMeta(item.paymentMethod).label,
      item.reference || "",
      item.validator,
      item.note || "",
    ])
    const csvContent =
      "\uFEFF" +
      [headers, ...rows]
        .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(";"))
        .join("\r\n")
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `agora-jindo-caisse-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
    toast.success("Export Excel/CSV téléchargé !")
  }

  function buildWhatsAppReminderUrl(member: SerializedMember, missingLabels: string[]) {
    if (!member.phone) return null
    const cleanPhone = member.phone.replace(/[^\d]/g, "")
    if (cleanPhone.length < 8) return null
    const text = `Bonjour ${member.name.split(" ")[0]}, petit rappel fraternel pour la caisse familiale ${groupName} : il reste ${missingLabels.join(", ")} (${formatFCFA(member.monthlyFee)}/mois). Merci pour votre solidarité !`
    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`
  }

  return (
    <div className="space-y-8">
      {/* ================================================== */}
      {/* HERO FINANCIAL BANNER                              */}
      {/* ================================================== */}
      <section className="rounded-2xl bg-linear-to-br from-[#1e3a5f] via-[#1a3354] to-[#0f213a] text-white p-7 md:p-10 shadow-md border border-[#2c4c77]/50">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div className="space-y-4 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-white/10 text-xs font-semibold uppercase tracking-wider text-amber-300">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                Transparence Totale • Temps Réel
              </span>
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/20 border border-white/10 text-xs font-semibold">
                <Calendar className="h-3.5 w-3.5" />
                À partir de Janvier 2027
              </span>
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-[0.25em] text-white/70">
                Solde Actuel Disponible — {groupName}
              </p>
              <h1 className="font-serif text-5xl sm:text-6xl md:text-7xl font-black tracking-tight tabular-nums mt-1">
                {formatFCFA(currentBalance)}
              </h1>
              <p className="text-sm sm:text-base text-white/80 mt-2">
                Tarifs mensuels : <strong className="text-white">{formatFCFA(activeFee)}</strong> (en activité) •{" "}
                <strong className="text-white">{formatFCFA(inactiveFee)}</strong> (sans activité) • Potentiel mensuel :{" "}
                <strong className="text-white tabular-nums">{formatFCFA(expectedMonthlyTotal)}</strong>
              </p>

              {/* Current Month Collection Progress */}
              <div className="mt-5 max-w-md rounded-2xl bg-black/20 border border-white/15 p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-white/85">
                    Collecte {getMonthLabel(latestMonth.year, latestMonth.month)}
                  </span>
                  <span className="tabular-nums text-amber-300">
                    {formatFCFA(latestMonthCollected)} / {formatFCFA(expectedMonthlyTotal)} ({latestMonthRate}%)
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-amber-400 transition-all duration-500"
                    style={{ width: `${latestMonthRate}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-3 no-print">
            {canManage && (
              <>
                <Button
                  size="lg"
                  onClick={() => {
                    setContribPreset({ year: TREASURY_START_YEAR, month: TREASURY_START_MONTH })
                    setContribDialogOpen(true)
                  }}
                  className="h-13 px-6 rounded-2xl bg-white text-primary hover:bg-white/90 font-black shadow-xl gap-2"
                >
                  <Banknote className="h-5 w-5" />
                  Encaisser une cotisation
                </Button>
                <Button
                  size="lg"
                  onClick={() => setEventDialogOpen(true)}
                  className="h-13 px-6 rounded-2xl bg-accent text-accent-foreground hover:bg-accent/90 font-black shadow-xl gap-2"
                >
                  <HeartHandshake className="h-5 w-5" />
                  Décaisser (Événement)
                </Button>
              </>
            )}
            <Button
              size="lg"
              variant="outline"
              onClick={exportLedgerCsv}
              className="h-13 px-5 rounded-2xl bg-white/10 hover:bg-white/20 text-white border-white/25 font-bold gap-2"
            >
              <Download className="h-4 w-4" />
              Excel / CSV
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={copyRegistrationLink}
              className="h-13 px-5 rounded-2xl bg-white/10 hover:bg-white/20 text-white border-white/25 font-bold gap-2"
            >
              <Share2 className="h-4 w-4" />
              Lien d&apos;inscription
            </Button>
            <Button
              size="icon"
              variant="outline"
              onClick={() => window.print()}
              title="Imprimer le bilan financier"
              aria-label="Imprimer le bilan financier"
              className="h-13 w-13 rounded-2xl bg-white/10 hover:bg-white/20 text-white border-white/25"
            >
              <Printer className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </section>

      {/* Admin Alert Banner for Pending Registrations */}
      {canManage && pendingMembers.length > 0 && (
        <section className="rounded-2xl border-2 border-amber-500/40 bg-amber-500/10 p-4 md:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="h-10 w-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
              <Clock className="h-5 w-5" />
            </span>
            <div>
              <p className="font-bold text-sm sm:text-base text-foreground">
                {pendingMembers.length} inscription{pendingMembers.length > 1 ? "s" : ""} en attente de votre validation
              </p>
              <p className="text-xs text-muted-foreground">
                En validant, le membre est activé et ajouté automatiquement à l&apos;arbre généalogique.
              </p>
            </div>
          </div>
          <Button
            size="sm"
            onClick={() => setActiveTab("membres")}
            className="rounded-xl bg-amber-500 text-slate-950 hover:bg-amber-400 font-bold gap-1.5 shrink-0"
          >
            <UserCheck className="h-4 w-4" />
            Voir et valider
          </Button>
        </section>
      )}

      {/* ================================================== */}
      {/* PERSONAL MEMBER STATUS ("MA SITUATION")            */}
      {/* ================================================== */}
      {currentMember && (
        <section className="rounded-2xl border border-border/70 bg-card/90 p-5 md:p-6 shadow-premium flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-bold text-base text-foreground">
                Ma situation — {currentMember.name}
              </p>
              <Badge
                variant="outline"
                className={cn(
                  "rounded-full text-xs font-bold",
                  myMissingMonthsCount === 0
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                    : "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                )}
              >
                {myMissingMonthsCount === 0
                  ? "À jour de cotisation"
                  : `${myMissingMonthsCount} mois à régulariser`}
              </Badge>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Statut : <strong className="text-foreground">{getActivityStatusLabel(currentMember.activityStatus)}</strong> (
              <strong className="tabular-nums">{formatFCFA(currentMember.monthlyFee)}/mois</strong>) •{" "}
              <strong className="tabular-nums">{myPaidMonthsCount}/{myElapsedMonths.length}</strong> mois réglés depuis Janvier 2027
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-left md:text-right">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Mon total versé
              </p>
              <p className="font-serif text-2xl font-black text-primary tabular-nums">
                {formatFCFA(myTotalPaid)}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* ================================================== */}
      {/* 4 KPI CARDS                                        */}
      {/* ================================================== */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <Card className="glass rounded-2xl border-border/50 shadow-premium">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">
                Total Encaissé
              </p>
              <div className="h-10 w-10 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                <ArrowUpRight className="h-5 w-5" />
              </div>
            </div>
            <p className="text-3xl font-serif font-black text-foreground tabular-nums mt-3">
              {formatFCFA(totalCollected)}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {contributions.length} cotisation{contributions.length > 1 ? "s" : ""} validée{contributions.length > 1 ? "s" : ""}
            </p>
          </CardContent>
        </Card>

        <Card className="glass rounded-2xl border-border/50 shadow-premium">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">
                Total Dépensé
              </p>
              <div className="h-10 w-10 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-400 flex items-center justify-center">
                <ArrowDownRight className="h-5 w-5" />
              </div>
            </div>
            <p className="text-3xl font-serif font-black text-foreground tabular-nums mt-3">
              {formatFCFA(totalSpent)}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {events.length} événement{events.length > 1 ? "s" : ""} financé{events.length > 1 ? "s" : ""}
            </p>
          </CardContent>
        </Card>

        <Card className="glass rounded-2xl border-border/50 shadow-premium">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">
                Membres Actifs
              </p>
              <div className="h-10 w-10 rounded-xl bg-primary/15 text-primary flex items-center justify-center">
                <Users className="h-5 w-5" />
              </div>
            </div>
            <p className="text-3xl font-serif font-black text-foreground tabular-nums mt-3">
              {activeMembers.length}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {activeWorkingCount} en activité • {inactiveWorkingCount} sans activité
            </p>
          </CardContent>
        </Card>

        <Card className="glass rounded-2xl border-border/50 shadow-premium">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">
                Inscriptions en attente
              </p>
              <div className="h-10 w-10 rounded-xl bg-accent/20 text-accent-foreground flex items-center justify-center">
                <Clock className="h-5 w-5" />
              </div>
            </div>
            <p className="text-3xl font-serif font-black text-foreground tabular-nums mt-3">
              {pendingMembers.length}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {pendingMembers.length > 0
                ? "En attente de validation Admin/Trésorier"
                : "Toutes les demandes sont traitées"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* ================================================== */}
      {/* MAIN TABS                                          */}
      {/* ================================================== */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="h-auto p-1.5 rounded-2xl bg-muted/60 border border-border/60 flex flex-wrap gap-1 w-full lg:w-fit">
          <TabsTrigger value="journal" className="rounded-xl px-5 py-3 text-sm font-bold gap-2">
            <Wallet className="h-4 w-4" />
            État de l&apos;argent
          </TabsTrigger>
          <TabsTrigger value="suivi" className="rounded-xl px-5 py-3 text-sm font-bold gap-2">
            <FileSpreadsheet className="h-4 w-4" />
            Qui a payé ?
          </TabsTrigger>
          <TabsTrigger value="evenements" className="rounded-xl px-5 py-3 text-sm font-bold gap-2">
            <HeartHandshake className="h-4 w-4" />
            Aides &amp; Événements
          </TabsTrigger>
          <TabsTrigger value="membres" className="rounded-xl px-5 py-3 text-sm font-bold gap-2">
            <Users className="h-4 w-4" />
            Membres
            {pendingMembers.length > 0 && (
              <Badge className="ml-1 bg-amber-500 text-white hover:bg-amber-600 rounded-full px-2 py-0 text-[10px]">
                {pendingMembers.length}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: JOURNAL EN DIRECT + GRAPHIQUES */}
        <TabsContent value="journal" className="space-y-6">
          <TreasuryCharts monthlyFlow={monthlyFlow} eventBreakdown={eventBreakdown} />

          <Card className="glass rounded-2xl border-border/50 shadow-premium">
            <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/40 pb-5">
              <div>
                <CardTitle className="font-serif text-2xl font-black flex items-center gap-2.5">
                  <ShieldCheck className="h-6 w-6 text-primary" />
                  Journal de Transparence en Direct
                </CardTitle>
                <CardDescription className="mt-1">
                  Historique intégral de chaque franc entré et sorti de la caisse familiale.
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative w-full sm:w-64">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    value={ledgerSearch}
                    onChange={(e) => setLedgerSearch(e.target.value)}
                    placeholder="Rechercher membre, événement, réf..."
                    className="pl-9 h-10 rounded-xl bg-background/80"
                  />
                </div>
                <div className="flex rounded-xl border border-border/60 bg-background/70 p-1">
                  {(
                    [
                      { id: "ALL", label: "Tout" },
                      { id: "IN", label: "Entrées" },
                      { id: "OUT", label: "Sorties" },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setLedgerFilter(f.id)}
                      className={cn(
                        "px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer",
                        ledgerFilter === f.id
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {unifiedLedger.length === 0 ? (
                <div className="py-14 text-center text-muted-foreground text-sm">
                  Aucune écriture ne correspond à votre filtre.
                </div>
              ) : (
                <div className="divide-y divide-border/40">
                  {unifiedLedger.map((item) => {
                    const pm = getPaymentMethodMeta(item.paymentMethod)
                    return (
                      <div
                        key={item.id}
                        className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-muted/20 transition-colors"
                      >
                        <div className="flex items-start gap-4">
                          <div
                            className={cn(
                              "h-11 w-11 rounded-2xl flex items-center justify-center shrink-0 mt-0.5",
                              item.kind === "IN"
                                ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                                : "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                            )}
                          >
                            {item.kind === "IN" ? (
                              <ArrowUpRight className="h-5 w-5" />
                            ) : (
                              <ArrowDownRight className="h-5 w-5" />
                            )}
                          </div>
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-bold text-foreground">{item.title}</p>
                              <Badge variant="outline" className="text-[11px] rounded-full">
                                {item.badge}
                              </Badge>
                              <Badge variant="outline" className={cn("text-[11px] rounded-full border", pm.badgeClass)}>
                                {pm.label}
                              </Badge>
                            </div>
                            <p className="text-sm text-muted-foreground">
                              <span className="font-semibold text-foreground/85">{item.actor}</span>
                              {" • "}
                              {new Date(item.date).toLocaleDateString("fr-FR", {
                                day: "2-digit",
                                month: "long",
                                year: "numeric",
                              })}
                              {item.reference ? ` • Réf: ${item.reference}` : ""}
                            </p>
                            {item.note && (
                              <p className="text-xs text-muted-foreground italic">&ldquo;{item.note}&rdquo;</p>
                            )}
                            <p className="text-[11px] text-muted-foreground/80">
                              Validé par : <span className="font-semibold">{item.validator}</span>
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-2 pl-15 sm:pl-0">
                          <p
                            className={cn(
                              "text-lg font-black tabular-nums whitespace-nowrap mr-1",
                              item.kind === "IN"
                                ? "text-emerald-700 dark:text-emerald-400"
                                : "text-amber-700 dark:text-amber-400"
                            )}
                          >
                            {item.kind === "IN" ? "+" : "−"} {formatFCFA(item.amount)}
                          </p>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setSelectedReceipt(item)
                              setReceiptOpen(true)
                            }}
                            aria-label="Voir le reçu officiel"
                            className="h-9 px-3 rounded-xl text-xs font-bold gap-1.5"
                          >
                            <Receipt className="h-3.5 w-3.5" />
                            Reçu
                          </Button>
                          {canManage && (
                            <Button
                              size="icon"
                              variant="ghost"
                              disabled={busyId === item.rawId}
                              onClick={() => handleDeleteLedgerItem(item.kind, item.rawId)}
                              title="Supprimer cette écriture"
                              aria-label="Supprimer cette écriture"
                              className="h-9 w-9 rounded-xl text-muted-foreground hover:text-destructive"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 2: SUIVI MENSUEL PAR MEMBRE */}
        <TabsContent value="suivi" className="space-y-5">
          <Card className="glass rounded-2xl border-border/50 shadow-premium">
            <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/40 pb-5">
              <div>
                <CardTitle className="font-serif text-2xl font-black">
                  Grille des Cotisations — Année {selectedYear}
                </CardTitle>
                <CardDescription className="mt-1">
                  Démarrage officiel en <strong>Janvier 2027</strong>. Vert = Payé, Orange = En attente.
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative w-full sm:w-56">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    placeholder="Filtrer un membre..."
                    className="pl-9 h-10 rounded-xl bg-background/80"
                  />
                </div>
                <Select
                  value={activityFilter}
                  onValueChange={(v) => setActivityFilter(v as typeof activityFilter)}
                >
                  <SelectTrigger className="w-44 h-10 rounded-xl bg-background/80">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Tous les statuts</SelectItem>
                    <SelectItem value="ACTIVE">En activité (2 000 F)</SelectItem>
                    <SelectItem value="INACTIVE">Sans activité (1 000 F)</SelectItem>
                  </SelectContent>
                </Select>
                <Select
                  value={String(selectedYear)}
                  onValueChange={(v) => setSelectedYear(Number(v))}
                >
                  <SelectTrigger className="w-28 h-10 rounded-xl bg-background/80 font-bold">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[2027, 2028, 2029, 2030].map((y) => (
                      <SelectItem key={y} value={String(y)}>
                        {y}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border/50 bg-muted/30 text-left">
                    <th className="py-4 px-5 font-black text-xs uppercase tracking-wider text-muted-foreground">
                      Membre
                    </th>
                    <th className="py-4 px-4 font-black text-xs uppercase tracking-wider text-muted-foreground">
                      Statut / Tarif
                    </th>
                    {yearMonths.map((m) => (
                      <th
                        key={m}
                        className="py-4 px-3 text-center font-black text-xs uppercase tracking-wider text-muted-foreground"
                      >
                        {MONTH_SHORT_FR[m - 1]}
                      </th>
                    ))}
                    <th className="py-4 px-5 text-right font-black text-xs uppercase tracking-wider text-muted-foreground">
                      Total ({selectedYear})
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40">
                  {filteredActiveMembers.length === 0 ? (
                    <tr>
                      <td
                        colSpan={yearMonths.length + 3}
                        className="py-12 text-center text-sm text-muted-foreground"
                      >
                        Aucun membre actif ne correspond à votre recherche.
                      </td>
                    </tr>
                  ) : (
                    filteredActiveMembers.map((member) => {
                      const memberPaidMap = paidLookup.get(member.id)
                      let yearTotal = 0
                      for (const m of yearMonths) {
                        const c = memberPaidMap?.get(`${selectedYear}-${String(m).padStart(2, "0")}`)
                        if (c) yearTotal += c.amount
                      }

                      return (
                        <tr key={member.id} className="hover:bg-muted/20 transition-colors">
                          <td className="py-4 px-5">
                            <p className="font-bold text-foreground">{member.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {member.city || member.email}
                            </p>
                          </td>
                          <td className="py-4 px-4 whitespace-nowrap">
                            <Badge
                              variant="outline"
                              className={cn(
                                "rounded-full text-[11px] font-bold gap-1",
                                member.activityStatus === "ACTIVE"
                                  ? "border-primary/30 bg-primary/10 text-primary"
                                  : "border-accent/40 bg-accent/15 text-foreground"
                              )}
                            >
                              {member.activityStatus === "ACTIVE" ? (
                                <Briefcase className="h-3 w-3" />
                              ) : (
                                <GraduationCap className="h-3 w-3" />
                              )}
                              {formatFCFA(member.monthlyFee)}/mois
                            </Badge>
                          </td>
                          {yearMonths.map((m) => {
                            const key = `${selectedYear}-${String(m).padStart(2, "0")}`
                            const paid = memberPaidMap?.get(key)
                            return (
                              <td key={m} className="py-4 px-2 text-center">
                                {paid ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedReceipt({
                                        id: paid.id,
                                        kind: "IN",
                                        date: paid.paidAt,
                                        title: `Cotisation ${getMonthLabel(paid.year, paid.month)}`,
                                        actor: paid.memberName,
                                        badge: getActivityStatusLabel(paid.memberActivityStatus),
                                        amount: paid.amount,
                                        paymentMethod: paid.paymentMethod,
                                        reference: paid.reference,
                                        note: paid.note,
                                        validator: paid.recordedByName,
                                      })
                                      setReceiptOpen(true)
                                    }}
                                    title={`Voir le reçu : ${formatFCFA(paid.amount)} (${getPaymentMethodMeta(paid.paymentMethod).label})`}
                                    aria-label={`Télécharger le reçu de ${member.name} pour ${getMonthLabel(paid.year, paid.month)}`}
                                    className="inline-flex items-center justify-center gap-1 h-8 px-2.5 rounded-full bg-emerald-500/15 hover:bg-primary hover:text-primary-foreground text-emerald-700 dark:text-emerald-400 text-[11px] font-bold transition-colors cursor-pointer"
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    <span>Reçu</span>
                                  </button>
                                ) : canManage ? (
                                  <button
                                    type="button"
                                    onClick={() => openQuickContribution(member.id, selectedYear, m)}
                                    title={`Encaisser ${MONTH_SHORT_FR[m - 1]} ${selectedYear} pour ${member.name}`}
                                    className="inline-flex items-center justify-center h-8 px-2.5 rounded-full bg-amber-500/15 hover:bg-primary hover:text-primary-foreground text-amber-700 dark:text-amber-400 text-[11px] font-bold transition-colors cursor-pointer"
                                  >
                                    + Payer
                                  </button>
                                ) : (
                                  <span
                                    title="Non encore payé"
                                    className="inline-flex items-center justify-center h-8 w-8 rounded-full bg-muted text-muted-foreground/60"
                                  >
                                    <Clock className="h-3.5 w-3.5" />
                                  </span>
                                )}
                              </td>
                            )
                          })}
                          <td className="py-4 px-5 text-right font-black tabular-nums text-foreground whitespace-nowrap">
                            <div className="flex items-center justify-end gap-2">
                              <span>{formatFCFA(yearTotal)}</span>
                              {canManage && (() => {
                                const missingLabels = yearMonths
                                  .filter((m) => !memberPaidMap?.has(`${selectedYear}-${String(m).padStart(2, "0")}`))
                                  .map((m) => `${MONTH_SHORT_FR[m - 1]} ${selectedYear}`)
                                const waUrl = missingLabels.length > 0
                                  ? buildWhatsAppReminderUrl(member, missingLabels.slice(0, 3))
                                  : null
                                if (!waUrl) return null
                                return (
                                  <a
                                    href={waUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title={`Envoyer un rappel WhatsApp à ${member.name}`}
                                    aria-label={`Rappel WhatsApp pour ${member.name}`}
                                    className="inline-flex items-center justify-center h-8 w-8 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500 hover:text-white transition-colors"
                                  >
                                    <WhatsAppIcon className="h-4 w-4" />
                                  </a>
                                )
                              })()}
                            </div>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: ÉVÉNEMENTS SOUTENUS & BARÈME OFFICIEL */}
        <TabsContent value="evenements" className="space-y-6">
          {/* Official Benefit Scale */}
          <Card className="glass rounded-2xl border-border/50 shadow-premium">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/40 pb-5">
              <div>
                <CardTitle className="font-serif text-2xl font-black">
                  Barème Officiel des Aides Familiales
                </CardTitle>
                <CardDescription className="mt-1">
                  Sommes arrêtées d&apos;un commun accord pour soutenir chaque membre lors des grands événements.
                </CardDescription>
              </div>
              {isAdmin && (
                <Button
                  onClick={() => {
                    setEditingRule(null)
                    setRuleDialogOpen(true)
                  }}
                  className="rounded-xl font-bold gap-2"
                >
                  <Plus className="h-4 w-4" />
                  Ajouter un événement
                </Button>
              )}
            </CardHeader>
            <CardContent className="p-6">
              {rules.length === 0 ? (
                <div className="py-10 text-center text-sm text-muted-foreground">
                  Aucune règle définie dans le barème pour le moment.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {rules.map((rule) => {
                    const { Icon, badgeClass } = getEventIconConfig(rule.icon)
                    return (
                      <div
                        key={rule.id}
                        className="rounded-2xl border border-border/70 bg-card p-5 flex flex-col justify-between gap-4 hover:border-primary/40 hover:shadow-sm transition-all"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <div className={cn("h-10 w-10 rounded-xl flex items-center justify-center shrink-0", badgeClass)}>
                                <Icon className="h-5 w-5" />
                              </div>
                              <p className="font-bold text-lg text-foreground">{rule.label}</p>
                            </div>
                            {isAdmin && (
                              <Button
                                size="icon"
                                variant="ghost"
                                aria-label={`Modifier ${rule.label}`}
                                onClick={() => {
                                  setEditingRule(rule)
                                  setRuleDialogOpen(true)
                                }}
                                className="h-8 w-8 rounded-lg text-muted-foreground hover:text-primary"
                              >
                                <Edit3 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                          {rule.description && (
                            <p className="text-xs text-muted-foreground mt-2.5 leading-relaxed">
                              {rule.description}
                            </p>
                          )}
                        </div>
                        <div className="pt-3 border-t border-border/50 flex items-baseline justify-between">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                            {rule.amount > 0 ? "Montant arrêté" : "Montant"}
                          </span>
                          <span className="text-xl font-serif font-black text-primary tabular-nums">
                            {rule.amount > 0 ? formatFCFA(rule.amount) : "À saisir"}
                          </span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Funded Events History */}
          <Card className="glass rounded-2xl border-border/50 shadow-premium">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/40 pb-5">
              <div>
                <CardTitle className="font-serif text-2xl font-black">
                  Événements Financés par la Caisse ({events.length})
                </CardTitle>
                <CardDescription className="mt-1">
                  Détail de toutes les sorties d&apos;argent : au profit de qui, pour quel événement et à quelle date.
                </CardDescription>
              </div>
              {canManage && (
                <Button
                  onClick={() => setEventDialogOpen(true)}
                  className="rounded-xl font-bold bg-accent text-accent-foreground hover:bg-accent/90 gap-2"
                >
                  <Plus className="h-4 w-4" />
                  Nouveau décaissement
                </Button>
              )}
            </CardHeader>
            <CardContent className="p-6">
              {events.length === 0 ? (
                <div className="py-12 text-center text-muted-foreground text-sm">
                  Aucun événement n&apos;a encore fait l&apos;objet d&apos;un décaissement.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {events.map((ev) => {
                    const pm = getPaymentMethodMeta(ev.paymentMethod)
                    return (
                      <div
                        key={ev.id}
                        className="rounded-2xl border border-border/60 bg-background/70 p-5 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <Badge className="rounded-full bg-accent/20 text-foreground hover:bg-accent/25 mb-2">
                              {ev.eventType}
                            </Badge>
                            <h3 className="font-bold text-base text-foreground">{ev.title}</h3>
                            <p className="text-sm text-muted-foreground">
                              Bénéficiaire : <strong className="text-foreground">{ev.beneficiaryName}</strong>
                            </p>
                          </div>
                          <p className="text-xl font-black text-amber-700 dark:text-amber-400 tabular-nums whitespace-nowrap">
                            − {formatFCFA(ev.amount)}
                          </p>
                        </div>

                        {ev.description && (
                          <p className="text-xs text-muted-foreground bg-muted/40 rounded-xl p-3">
                            {ev.description}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/40 text-xs text-muted-foreground">
                          <span>
                            {new Date(ev.eventDate).toLocaleDateString("fr-FR", {
                              day: "2-digit",
                              month: "long",
                              year: "numeric",
                            })}{" "}
                            • {pm.label}
                            {ev.reference ? ` • Réf: ${ev.reference}` : ""}
                          </span>
                          <span>Par {ev.recordedByName}</span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 4: MEMBRES & VALIDATIONS */}
        <TabsContent value="membres" className="space-y-6">
          {/* Pending Registrations */}
          {pendingMembers.length > 0 && (
            <Card className="rounded-2xl border-2 border-amber-500/40 bg-amber-500/5 shadow-premium">
              <CardHeader>
                <CardTitle className="font-serif text-2xl font-black flex items-center gap-2.5 text-amber-800 dark:text-amber-300">
                  <Clock className="h-6 w-6" />
                  Inscriptions en attente de validation ({pendingMembers.length})
                </CardTitle>
                <CardDescription>
                  Nouveaux membres inscrits via le formulaire public <code>/inscription</code>.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {pendingMembers.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-2xl bg-background border border-border/60 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-bold text-base">{m.name}</p>
                        <Badge variant="outline" className="rounded-full text-xs">
                          {getActivityStatusLabel(m.activityStatus)} ({formatFCFA(m.monthlyFee)}/mois)
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {m.email} • {m.phone || "Tél. non renseigné"}
                        {m.city ? ` • ${m.city}` : ""}
                        {m.profession ? ` • ${m.profession}` : ""}
                      </p>
                    </div>

                    {canManage ? (
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          disabled={busyId === m.id}
                          onClick={() => handleReviewMember(m.id, "APPROVE")}
                          className="rounded-xl font-bold gap-1.5"
                        >
                          <UserCheck className="h-4 w-4" />
                          Valider & Activer
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === m.id}
                          onClick={() => handleReviewMember(m.id, "REJECT")}
                          className="rounded-xl font-bold text-destructive hover:text-destructive gap-1.5"
                        >
                          <UserX className="h-4 w-4" />
                          Refuser
                        </Button>
                      </div>
                    ) : (
                      <Badge variant="secondary" className="rounded-full">
                        En attente du bureau
                      </Badge>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Active Members Directory */}
          <Card className="glass rounded-2xl border-border/50 shadow-premium">
            <CardHeader className="border-b border-border/40 pb-5">
              <CardTitle className="font-serif text-2xl font-black">
                Membres Cotisants Actifs ({activeMembers.length})
              </CardTitle>
              <CardDescription>
                Liste transparente des membres, de leur statut d&apos;activité et de leur cotisation mensuelle.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0 divide-y divide-border/40">
              {activeMembers.length === 0 ? (
                <div className="py-12 text-center text-sm text-muted-foreground">
                  Aucun membre cotisant actif pour le moment.
                </div>
              ) : (
                activeMembers.map((m) => (
                <div
                  key={m.id}
                  className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-muted/20 transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-foreground">{m.name}</p>
                      <Badge variant="secondary" className="rounded-full text-[11px] font-bold">
                        {getRoleLabel(m.role)}
                      </Badge>
                      <Badge
                        variant="outline"
                        className={cn(
                          "rounded-full text-[11px] font-bold",
                          m.activityStatus === "ACTIVE"
                            ? "border-primary/30 text-primary bg-primary/8"
                            : "border-accent/40 text-foreground bg-accent/15"
                        )}
                      >
                        {getActivityStatusLabel(m.activityStatus)} — {formatFCFA(m.monthlyFee)}/mois
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {m.email}
                      {m.phone ? ` • ${m.phone}` : ""}
                      {m.city ? ` • ${m.city}` : ""}
                      {m.profession ? ` • ${m.profession}` : ""}
                    </p>
                  </div>

                  {canManage && (
                    <div className="flex flex-wrap items-center gap-2">
                      <Select
                        value={m.activityStatus}
                        disabled={busyId === m.id}
                        onValueChange={(val) =>
                          handleActivityStatusChange(m, val as "ACTIVE" | "INACTIVE" | "EXEMPT")
                        }
                      >
                        <SelectTrigger className="w-52 h-9 rounded-xl text-xs font-bold">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ACTIVE">En activité (2 000 F/mois)</SelectItem>
                          <SelectItem value="INACTIVE">Sans activité (1 000 F/mois)</SelectItem>
                          <SelectItem value="EXEMPT">Parent / Aîné (Exempté - 0 F)</SelectItem>
                        </SelectContent>
                      </Select>
                      {isAdmin && (
                        <Select
                          value={m.role}
                          onValueChange={(val) =>
                            handleRoleChange(m, val as "MEMBER" | "TREASURER" | "ADMIN")
                          }
                        >
                          <SelectTrigger className="w-36 h-9 rounded-xl text-xs font-bold">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="MEMBER">Membre</SelectItem>
                            <SelectItem value="TREASURER">Trésorier</SelectItem>
                            <SelectItem value="ADMIN">Administrateur</SelectItem>
                          </SelectContent>
                        </Select>
                      )}
                    </div>
                  )}
                </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Dialogs */}
      {canManage && (
        <>
          <RecordContributionDialog
            open={contribDialogOpen}
            onOpenChange={setContribDialogOpen}
            members={memberOptions}
            defaultMemberId={contribPreset.memberId}
            defaultYear={contribPreset.year}
            defaultMonth={contribPreset.month}
          />
          <RecordEventDialog
            open={eventDialogOpen}
            onOpenChange={setEventDialogOpen}
            members={memberOptions}
            rules={rules}
            currentBalance={currentBalance}
          />
        </>
      )}
      {isAdmin && (
        <EventRuleDialog
          open={ruleDialogOpen}
          onOpenChange={setRuleDialogOpen}
          rule={editingRule}
        />
      )}
      <ReceiptDialog
        open={receiptOpen}
        onOpenChange={setReceiptOpen}
        item={selectedReceipt}
        groupName={groupName}
      />
    </div>
  )
}
