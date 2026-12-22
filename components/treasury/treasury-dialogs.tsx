"use client"

import { useState, useEffect } from "react"
import { toast } from "sonner"
import {
  recordContributionAction,
  recordFamilyEventAction,
  upsertEventBenefitRuleAction,
} from "@/app/actions/treasury"
import {
  MONTH_NAMES_FR,
  PAYMENT_METHODS,
  TREASURY_START_YEAR,
  formatFCFA,
} from "@/lib/treasury-utils"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Loader2, Coins, HeartHandshake, Settings2 } from "lucide-react"

export interface MemberOption {
  id: string
  name: string
  email: string
  activityStatus: string
  monthlyFee: number
  missingMonthsCount?: number
}

export interface EventRuleOption {
  id: string
  code: string
  label: string
  amount: number
  description: string | null
  icon: string
  isActive: boolean
}

// ==================================================
// 1. Dialog : Enregistrer une cotisation (Trésorier/Admin)
// ==================================================
interface RecordContributionDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  members: MemberOption[]
  defaultMemberId?: string
  defaultYear?: number
  defaultMonth?: number
}

export function RecordContributionDialog({
  open,
  onOpenChange,
  members,
  defaultMemberId,
  defaultYear = 2026,
  defaultMonth = 12,
}: RecordContributionDialogProps) {
  const [memberId, setMemberId] = useState(defaultMemberId || members[0]?.id || "")
  const [year, setYear] = useState(defaultYear)
  const [month, setMonth] = useState(defaultMonth)
  const [monthsCount, setMonthsCount] = useState<number>(1)
  const [amount, setAmount] = useState(2000)
  const [paymentMethod, setPaymentMethod] = useState<"WAVE" | "ORANGE_MONEY" | "FREE_MONEY" | "ESPECES" | "VIREMENT" | "AUTRE">("WAVE")
  const [reference, setReference] = useState("")
  const [note, setNote] = useState("")
  const [paidAt, setPaidAt] = useState(() => new Date().toISOString().slice(0, 10))
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (open) {
      const targetId = defaultMemberId || members[0]?.id || ""
      setMemberId(targetId)
      setYear(defaultYear)
      setMonth(defaultYear === TREASURY_START_YEAR ? 12 : defaultMonth)
      setMonthsCount(1)
      const found = members.find((m) => m.id === targetId)
      if (found) setAmount(found.monthlyFee)
      setReference("")
      setNote("")
    }
  }, [open, defaultMemberId, defaultYear, defaultMonth, members])

  function handleMemberChange(id: string) {
    setMemberId(id)
    const found = members.find((m) => m.id === id)
    if (found) setAmount(found.monthlyFee)
  }

  function handleYearChange(yStr: string) {
    const y = Number(yStr)
    setYear(y)
    if (y === TREASURY_START_YEAR && month < 12) {
      setMonth(12)
    }
  }

  const availableMonths =
    year === TREASURY_START_YEAR
      ? [{ value: 12, label: "Décembre" }]
      : MONTH_NAMES_FR.map((label, idx) => ({ value: idx + 1, label }))

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await recordContributionAction({
        memberId,
        year,
        month,
        monthsCount,
        amount,
        paymentMethod,
        reference,
        note,
        paidAt,
      })
      if (!res.success) {
        toast.error(res.error || "Erreur lors de l'enregistrement.")
      } else {
        toast.success(res.message || "Cotisation enregistrée !")
        onOpenChange(false)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg rounded-3xl">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl font-black flex items-center gap-2">
            <Coins className="h-5 w-5 text-primary" />
            Enregistrer une cotisation
          </DialogTitle>
          <DialogDescription>
            Le montant s&apos;ajuste automatiquement selon le statut du membre (2 000 F en activité, 1 000 F sans activité).
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <Label>Membre cotisant *</Label>
            <Select value={memberId} onValueChange={handleMemberChange}>
              <SelectTrigger className="h-11 rounded-xl">
                <SelectValue placeholder="Choisir un membre" />
              </SelectTrigger>
              <SelectContent>
                {members.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.name} — {formatFCFA(m.monthlyFee)} ({m.activityStatus === "ACTIVE" ? "En activité" : "Sans activité"})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Année *</Label>
              <Select value={String(year)} onValueChange={handleYearChange}>
                <SelectTrigger className="h-11 rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[2026, 2027, 2028, 2029, 2030].map((y) => (
                    <SelectItem key={y} value={String(y)}>
                      {y}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Mois concerné *</Label>
              <Select value={String(month)} onValueChange={(v) => setMonth(Number(v))}>
                <SelectTrigger className="h-11 rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {availableMonths.map((m) => (
                    <SelectItem key={m.value} value={String(m.value)}>
                      {m.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Durée payée *</Label>
            <div className="grid grid-cols-5 gap-1.5">
              {[
                { value: 1, label: "1 mois" },
                { value: 3, label: "3 mois" },
                { value: 6, label: "6 mois" },
                { value: 12, label: "1 an" },
                { value: 24, label: "2 ans" },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setMonthsCount(opt.value)}
                  className={`h-10 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    monthsCount === opt.value
                      ? "bg-primary text-primary-foreground border-primary shadow-xs"
                      : "bg-background border-border text-foreground hover:border-primary/50"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <p className="text-xs font-semibold text-primary pt-1 tabular-nums">
              Total à encaisser : {monthsCount} × {formatFCFA(amount)} = {formatFCFA(monthsCount * amount)}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="contrib-amount">Tarif mensuel (F CFA) *</Label>
              <Input
                id="contrib-amount"
                type="number"
                min={100}
                step={500}
                required
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value))}
                className="h-11 rounded-xl font-bold tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Moyen de paiement *</Label>
              <Select
                value={paymentMethod}
                onValueChange={(v) => setPaymentMethod(v as typeof paymentMethod)}
              >
                <SelectTrigger className="h-11 rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAYMENT_METHODS.map((pm) => (
                    <SelectItem key={pm.value} value={pm.value}>
                      {pm.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="contrib-date">Date de réception</Label>
              <Input
                id="contrib-date"
                type="date"
                value={paidAt}
                onChange={(e) => setPaidAt(e.target.value)}
                className="h-11 rounded-xl"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="contrib-ref">Référence / Reçu</Label>
              <Input
                id="contrib-ref"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="Ex : WV-202612-045"
                className="h-11 rounded-xl"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="contrib-note">Note (optionnelle)</Label>
            <Input
              id="contrib-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ex : Payé en main propre lors de la réunion"
              className="h-11 rounded-xl"
            />
          </div>

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="rounded-xl">
              Annuler
            </Button>
            <Button type="submit" disabled={loading || !memberId} className="rounded-xl font-bold">
              {loading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Valider l&apos;encaissement
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ==================================================
// 2. Dialog : Décaisser pour un événement familial
// ==================================================
interface RecordEventDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  members: MemberOption[]
  rules: EventRuleOption[]
  currentBalance: number
}

export function RecordEventDialog({
  open,
  onOpenChange,
  members,
  rules,
  currentBalance,
}: RecordEventDialogProps) {
  const activeRules = rules.filter((r) => r.isActive)
  const [ruleId, setRuleId] = useState(activeRules[0]?.id || "CUSTOM")
  const [eventType, setEventType] = useState(activeRules[0]?.label || "Mariage")
  const [title, setTitle] = useState("")
  const [beneficiaryMemberId, setBeneficiaryMemberId] = useState("NONE")
  const [beneficiaryName, setBeneficiaryName] = useState("")
  const [amount, setAmount] = useState(activeRules[0]?.amount || 25000)
  const [eventDate, setEventDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [paymentMethod, setPaymentMethod] = useState<"WAVE" | "ORANGE_MONEY" | "FREE_MONEY" | "ESPECES" | "VIREMENT" | "AUTRE">("WAVE")
  const [reference, setReference] = useState("")
  const [description, setDescription] = useState("")
  const [allowUnpaidOverride, setAllowUnpaidOverride] = useState(false)
  const [loading, setLoading] = useState(false)

  const selectedBeneficiary =
    beneficiaryMemberId !== "NONE"
      ? members.find((m) => m.id === beneficiaryMemberId) || null
      : null
  const beneficiaryMissing = selectedBeneficiary?.missingMonthsCount ?? 0
  const isBeneficiaryLate =
    selectedBeneficiary !== null &&
    selectedBeneficiary.monthlyFee > 0 &&
    selectedBeneficiary.activityStatus !== "EXEMPT" &&
    beneficiaryMissing > 0

  function handleRuleChange(id: string) {
    setRuleId(id)
    const found = rules.find((r) => r.id === id)
    if (found) {
      setEventType(found.label)
      setAmount(found.amount)
    }
  }

  function handleBeneficiaryMemberChange(id: string) {
    setBeneficiaryMemberId(id)
    const found = members.find((m) => m.id === id)
    if (found) {
      setBeneficiaryName(found.name)
      if (!title) {
        setTitle(`${eventType} de ${found.name}`)
      }
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await recordFamilyEventAction({
        title,
        ruleId: ruleId === "CUSTOM" ? null : ruleId,
        eventType,
        beneficiaryMemberId: beneficiaryMemberId === "NONE" ? null : beneficiaryMemberId,
        beneficiaryName,
        amount,
        eventDate,
        paymentMethod,
        reference,
        description,
        allowUnpaidOverride,
      })
      if (!res.success) {
        toast.error(res.error || "Erreur lors de l'enregistrement.")
      } else {
        toast.success(res.message || "Dépense enregistrée !")
        setTitle("")
        setBeneficiaryName("")
        setReference("")
        setDescription("")
        onOpenChange(false)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg rounded-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl font-black flex items-center gap-2">
            <HeartHandshake className="h-5 w-5 text-accent" />
            Enregistrer une dépense d&apos;événement
          </DialogTitle>
          <DialogDescription>
            Solde actuel disponible en caisse :{" "}
            <strong className="text-foreground tabular-nums">{formatFCFA(currentBalance)}</strong>
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <Label>Type d&apos;événement (barème officiel) *</Label>
            <Select value={ruleId} onValueChange={handleRuleChange}>
              <SelectTrigger className="h-11 rounded-xl">
                <SelectValue placeholder="Choisir un événement" />
              </SelectTrigger>
              <SelectContent>
                {activeRules.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.label} — {formatFCFA(r.amount)}
                  </SelectItem>
                ))}
                <SelectItem value="CUSTOM">Autre événement personnalisé</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Bénéficiaire (membre inscrit)</Label>
            <Select value={beneficiaryMemberId} onValueChange={handleBeneficiaryMemberChange}>
              <SelectTrigger className="h-11 rounded-xl">
                <SelectValue placeholder="Sélectionner un membre ou saisir manuellement" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="NONE">Saisir le nom manuellement</SelectItem>
                {members.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.name} {(m.missingMonthsCount ?? 0) === 0 ? "✓ À jour" : `⚠️ ${m.missingMonthsCount} mois en retard`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedBeneficiary && (
              <div
                className={`mt-2 rounded-xl px-3.5 py-2.5 text-xs border ${
                  isBeneficiaryLate
                    ? "bg-amber-500/10 border-amber-500/40 text-amber-800 dark:text-amber-300"
                    : "bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300"
                }`}
              >
                {isBeneficiaryLate ? (
                  <div className="space-y-2">
                    <p className="font-bold">
                      ⚠️ Non éligible automatiquement : {beneficiaryMissing} mois de cotisation à régulariser.
                    </p>
                    <label className="flex items-center gap-2 cursor-pointer font-medium">
                      <input
                        type="checkbox"
                        checked={allowUnpaidOverride}
                        onChange={(e) => setAllowUnpaidOverride(e.target.checked)}
                        className="rounded"
                      />
                      Dérogation exceptionnelle Admin (forcer le décaissement)
                    </label>
                  </div>
                ) : (
                  <p className="font-bold">
                    ✓ Membre à jour dans ses cotisations — Éligible à cette aide !
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="ev-benef">Nom du bénéficiaire *</Label>
              <Input
                id="ev-benef"
                required
                value={beneficiaryName}
                onChange={(e) => setBeneficiaryName(e.target.value)}
                placeholder="Ex : Moussa Touré"
                className="h-11 rounded-xl"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ev-amount">Montant versé (F CFA) *</Label>
              <Input
                id="ev-amount"
                type="number"
                min={100}
                step={500}
                required
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value))}
                className="h-11 rounded-xl font-bold tabular-nums"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ev-title">Intitulé de l&apos;événement *</Label>
            <Input
              id="ev-title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex : Mariage de Moussa Touré à Thiès"
              className="h-11 rounded-xl"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="ev-date">Date de l&apos;événement *</Label>
              <Input
                id="ev-date"
                type="date"
                required
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="h-11 rounded-xl"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Mode de versement *</Label>
              <Select
                value={paymentMethod}
                onValueChange={(v) => setPaymentMethod(v as typeof paymentMethod)}
              >
                <SelectTrigger className="h-11 rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAYMENT_METHODS.map((pm) => (
                    <SelectItem key={pm.value} value={pm.value}>
                      {pm.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ev-ref">Référence de transfert / reçu</Label>
            <Input
              id="ev-ref"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="Ex : WV-OUT-202612-004"
              className="h-11 rounded-xl"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ev-desc">Détails / Justification (visible par tous les membres)</Label>
            <Textarea
              id="ev-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Précisez les circonstances ou le mode de remise pour une transparence totale..."
              className="rounded-xl"
            />
          </div>

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="rounded-xl">
              Annuler
            </Button>
            <Button type="submit" disabled={loading} className="rounded-xl font-bold bg-accent text-accent-foreground hover:bg-accent/90">
              {loading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Enregistrer la dépense
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ==================================================
// 3. Dialog : Configurer un montant du Barème (Admin)
// ==================================================
interface EventRuleDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  rule?: EventRuleOption | null
}

export function EventRuleDialog({ open, onOpenChange, rule }: EventRuleDialogProps) {
  const [label, setLabel] = useState("")
  const [amount, setAmount] = useState(25000)
  const [description, setDescription] = useState("")
  const [allowUnpaidOverride, setAllowUnpaidOverride] = useState(false)
  const [loading, setLoading] = useState(false)

  const selectedBeneficiary =
    beneficiaryMemberId !== "NONE"
      ? members.find((m) => m.id === beneficiaryMemberId) || null
      : null
  const beneficiaryMissing = selectedBeneficiary?.missingMonthsCount ?? 0
  const isBeneficiaryLate =
    selectedBeneficiary !== null &&
    selectedBeneficiary.monthlyFee > 0 &&
    selectedBeneficiary.activityStatus !== "EXEMPT" &&
    beneficiaryMissing > 0

  useEffect(() => {
    if (open) {
      setLabel(rule?.label || "")
      setAmount(rule?.amount ?? 25000)
      setDescription(rule?.description || "")
    }
  }, [open, rule])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await upsertEventBenefitRuleAction({
        id: rule?.id,
        code: rule?.code || label,
        label,
        amount,
        description,
        icon: rule?.icon || "Gift",
        isActive: true,
      })
      if (!res.success) {
        toast.error(res.error || "Erreur de sauvegarde.")
      } else {
        toast.success(res.message || "Barème mis à jour !")
        onOpenChange(false)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md rounded-3xl">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl font-black flex items-center gap-2">
            <Settings2 className="h-5 w-5 text-primary" />
            {rule ? `Modifier : ${rule.label}` : "Ajouter un événement au barème"}
          </DialogTitle>
          <DialogDescription>
            Définissez la somme arrêtée par la famille pour cet événement.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <Label htmlFor="rule-label">Type d&apos;événement *</Label>
            <Input
              id="rule-label"
              required
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Ex : Mariage, Baptême, Tabaski..."
              className="h-11 rounded-xl"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="rule-amount">Montant arrêté (F CFA) *</Label>
            <Input
              id="rule-amount"
              type="number"
              min={0}
              step={1000}
              required
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
              className="h-11 rounded-xl font-bold tabular-nums"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="rule-desc">Conditions / Description</Label>
            <Textarea
              id="rule-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex : Versé à tout membre à jour de ses cotisations..."
              className="rounded-xl"
            />
          </div>

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="rounded-xl">
              Annuler
            </Button>
            <Button type="submit" disabled={loading} className="rounded-xl font-bold">
              {loading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Enregistrer le barème
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
