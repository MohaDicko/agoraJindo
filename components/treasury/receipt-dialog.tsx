"use client"

import { toast } from "sonner"
import { formatFCFA, getPaymentMethodMeta } from "@/lib/treasury-utils"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { CheckCircle2, Copy, Printer, ShieldCheck } from "lucide-react"

export interface ReceiptItem {
  id: string
  kind: "IN" | "OUT"
  date: string
  title: string
  actor: string
  badge: string
  amount: number
  paymentMethod: string
  reference: string | null
  note: string | null
  validator: string
}

interface ReceiptDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  item: ReceiptItem | null
  groupName: string
}

export function ReceiptDialog({ open, onOpenChange, item, groupName }: ReceiptDialogProps) {
  if (!item) return null

  const pm = getPaymentMethodMeta(item.paymentMethod)
  const formattedDate = new Date(item.date).toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  })

  function copyWhatsAppSummary() {
    if (!item) return
    const lines = [
      `*REÇU OFFICIEL — ${groupName.toUpperCase()}*`,
      `Opération : ${item.kind === "IN" ? "Cotisation reçue" : "Décaissement événement"}`,
      `Libellé : ${item.title}`,
      `Concerne : ${item.actor}`,
      `Montant : ${formatFCFA(item.amount)}`,
      `Moyen : ${pm.label}`,
      item.reference ? `Référence : ${item.reference}` : null,
      `Date : ${formattedDate}`,
      `Validé par : ${item.validator}`,
    ]
      .filter(Boolean)
      .join("\n")

    navigator.clipboard.writeText(lines)
    toast.success("Résumé du reçu copié pour WhatsApp !")
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md rounded-3xl">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <img
              src="/agora-jindo-logo.jpg"
              alt="Logo Agora Jindo"
              className="h-11 w-11 rounded-full object-cover border border-border bg-white shrink-0"
            />
            <div>
              <DialogTitle className="font-serif text-xl font-bold flex items-center gap-2">
                Reçu Officiel — {groupName}
              </DialogTitle>
              <DialogDescription className="mt-0.5">
                Justificatif certifié de la caisse familiale.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="rounded-2xl border border-dashed border-border bg-muted/30 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-dashed border-border">
            <Badge
              variant="outline"
              className="rounded-full font-bold border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 gap-1"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {item.kind === "IN" ? "Encaissement validé" : "Décaissement validé"}
            </Badge>
            <span className="text-xs font-mono font-semibold text-muted-foreground">
              #{item.reference || item.id.slice(-8).toUpperCase()}
            </span>
          </div>

          <div className="text-center py-2">
            <p className="text-[11px] font-mono font-semibold uppercase tracking-widest text-muted-foreground">
              Montant certifié
            </p>
            <p className="font-mono text-3xl sm:text-4xl font-bold text-foreground tabular-nums mt-1">
              {formatFCFA(item.amount)}
            </p>
          </div>

          <div className="space-y-2 text-xs font-mono pt-3 border-t border-dashed border-border">
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">Objet</span>
              <span className="font-bold text-right">{item.title}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">
                {item.kind === "IN" ? "Membre" : "Bénéficiaire"}
              </span>
              <span className="font-semibold text-right">{item.actor}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">Moyen de paiement</span>
              <span className="font-semibold text-right">{pm.label}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">Date</span>
              <span className="font-semibold text-right">{formattedDate}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">Validé par</span>
              <span className="font-semibold text-right">{item.validator}</span>
            </div>
            {item.note && (
              <div className="pt-2 border-t border-border/40 text-xs text-muted-foreground italic">
                Note : &ldquo;{item.note}&rdquo;
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="flex-col sm:flex-row gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={copyWhatsAppSummary}
            className="rounded-xl font-bold gap-2 flex-1"
          >
            <Copy className="h-4 w-4" />
            Copier (WhatsApp)
          </Button>
          <Button
            type="button"
            onClick={() => window.print()}
            className="rounded-xl font-bold gap-2 flex-1"
          >
            <Printer className="h-4 w-4" />
            Imprimer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
