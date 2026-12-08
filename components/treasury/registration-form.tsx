"use client"

import { useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { registerFamilyMemberAction } from "@/app/actions/treasury"
import { formatFCFA } from "@/lib/treasury-utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"
import {
  Briefcase,
  GraduationCap,
  CheckCircle2,
  Loader2,
  UserPlus,
  Mail,
  Phone,
  MapPin,
  TreePine,
  ArrowRight,
  Clock,
} from "lucide-react"

interface RegistrationFormProps {
  persons: Array<{ id: string; firstName: string; lastName: string }>
  activeFee: number
  inactiveFee: number
  groupName: string
}

export function RegistrationForm({
  persons,
  activeFee,
  inactiveFee,
  groupName,
}: RegistrationFormProps) {
  const [firstName, setFirstName] = useState("")
  const [lastName, setLastName] = useState("")
  const [email, setEmail] = useState("")
  const [phone, setPhone] = useState("")
  const [city, setCity] = useState("")
  const [profession, setProfession] = useState("")
  const [activityStatus, setActivityStatus] = useState<"ACTIVE" | "INACTIVE">("ACTIVE")
  const [personId, setPersonId] = useState<string>("NONE")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  const selectedFee = activityStatus === "ACTIVE" ? activeFee : inactiveFee

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setIsSubmitting(true)

    try {
      const res = await registerFamilyMemberAction({
        firstName,
        lastName,
        email,
        phone,
        city,
        profession,
        activityStatus,
        personId: personId === "NONE" ? null : personId,
      })

      if (!res.success) {
        toast.error(res.error || "Impossible d'envoyer l'inscription.")
      } else {
        toast.success("Inscription enregistrée !")
        setSubmitted(true)
      }
    } catch {
      toast.error("Une erreur inattendue est survenue.")
    } finally {
      setIsSubmitting(false)
    }
  }

  if (submitted) {
    return (
      <div className="py-12 px-4 text-center space-y-6 animate-reveal">
        <div className="mx-auto h-20 w-20 rounded-3xl bg-primary/15 text-primary flex items-center justify-center shadow-lg">
          <CheckCircle2 className="h-10 w-10" />
        </div>
        <div className="space-y-2 max-w-md mx-auto">
          <h2 className="font-serif text-3xl font-black text-foreground">
            Demande envoyée avec succès !
          </h2>
          <p className="text-muted-foreground leading-relaxed">
            Merci <strong>{firstName} {lastName}</strong>. Votre inscription au groupe{" "}
            <strong>{groupName}</strong> ({formatFCFA(selectedFee)} / mois à partir de décembre 2026) est bien enregistrée.
          </p>
        </div>

        <div className="max-w-md mx-auto rounded-2xl bg-amber-500/10 border border-amber-500/25 p-4 text-left flex items-start gap-3">
          <Clock className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="text-sm text-foreground/90">
            <p className="font-bold">Validation en cours</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              L&apos;administrateur ou le trésorier va activer votre accès. Dès validation, vous pourrez vous connecter avec votre email (<strong>{email}</strong>) et le code familial.
            </p>
          </div>
        </div>

        <div className="pt-4 flex flex-col sm:flex-row gap-3 justify-center">
          <Link href="/login">
            <Button size="lg" className="rounded-2xl gap-2 font-bold">
              Aller à la connexion
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="rounded-2xl font-bold"
            onClick={() => {
              setSubmitted(false)
              setFirstName("")
              setLastName("")
              setEmail("")
              setPhone("")
              setCity("")
              setProfession("")
              setPersonId("NONE")
            }}
          >
            Inscrire un autre membre
          </Button>
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-7">
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-[0.2em] text-primary">
          <UserPlus className="h-4 w-4" />
          Formulaire d&apos;adhésion
        </div>
        <h2 className="font-serif text-3xl md:text-4xl font-black text-foreground tracking-tight">
          Inscription Membre
        </h2>
        <p className="text-sm text-muted-foreground">
          Renseignez vos informations et votre situation pour fixer automatiquement votre cotisation mensuelle.
        </p>
      </div>

      {/* Activity Status Selector */}
      <div className="space-y-3">
        <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground">
          Votre situation professionnelle *
        </Label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => setActivityStatus("ACTIVE")}
            className={cn(
              "relative text-left rounded-2xl p-5 border-2 transition-all duration-200 cursor-pointer",
              activityStatus === "ACTIVE"
                ? "border-primary bg-primary/8 shadow-md"
                : "border-border/70 bg-background/60 hover:border-primary/40"
            )}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="h-11 w-11 rounded-xl bg-primary/15 text-primary flex items-center justify-center">
                <Briefcase className="h-5 w-5" />
              </div>
              {activityStatus === "ACTIVE" && (
                <CheckCircle2 className="h-5 w-5 text-primary shrink-0" />
              )}
            </div>
            <p className="font-bold text-base text-foreground mt-3">En activité</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Salarié, indépendant, commerçant, entrepreneur
            </p>
            <p className="text-xl font-black text-primary mt-3 tabular-nums">
              {formatFCFA(activeFee)}
              <span className="text-xs font-semibold text-muted-foreground"> / mois</span>
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActivityStatus("INACTIVE")}
            className={cn(
              "relative text-left rounded-2xl p-5 border-2 transition-all duration-200 cursor-pointer",
              activityStatus === "INACTIVE"
                ? "border-accent bg-accent/12 shadow-md"
                : "border-border/70 bg-background/60 hover:border-accent/50"
            )}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="h-11 w-11 rounded-xl bg-accent/20 text-accent-foreground flex items-center justify-center">
                <GraduationCap className="h-5 w-5" />
              </div>
              {activityStatus === "INACTIVE" && (
                <CheckCircle2 className="h-5 w-5 text-primary shrink-0" />
              )}
            </div>
            <p className="font-bold text-base text-foreground mt-3">Sans activité (½ tarif)</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Étudiant, élève, retraité ou en recherche d&apos;emploi
            </p>
            <p className="text-xl font-black text-foreground mt-3 tabular-nums">
              {formatFCFA(inactiveFee)}
              <span className="text-xs font-semibold text-muted-foreground"> / mois</span>
            </p>
          </button>
        </div>
      </div>

      {/* Identity */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="firstName" className="font-bold text-xs uppercase tracking-wider text-muted-foreground">
            Prénom *
          </Label>
          <Input
            id="firstName"
            required
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            placeholder="Ex : Fatou"
            className="h-12 rounded-xl bg-background/80"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="lastName" className="font-bold text-xs uppercase tracking-wider text-muted-foreground">
            Nom *
          </Label>
          <Input
            id="lastName"
            required
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            placeholder="Ex : Touré"
            className="h-12 rounded-xl bg-background/80"
          />
        </div>
      </div>

      {/* Contact */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="email" className="font-bold text-xs uppercase tracking-wider text-muted-foreground">
            Adresse Email *
          </Label>
          <div className="relative">
            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="prenom.nom@email.com"
              className="h-12 pl-10 rounded-xl bg-background/80"
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="phone" className="font-bold text-xs uppercase tracking-wider text-muted-foreground">
            Téléphone / WhatsApp *
          </Label>
          <div className="relative">
            <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              id="phone"
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+221 77 000 00 00"
              className="h-12 pl-10 rounded-xl bg-background/80"
            />
          </div>
        </div>
      </div>

      {/* Location & Profession */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="city" className="font-bold text-xs uppercase tracking-wider text-muted-foreground">
            Ville / Pays de résidence
          </Label>
          <div className="relative">
            <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              id="city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Ex : Dakar, Thiès, Paris..."
              className="h-12 pl-10 rounded-xl bg-background/80"
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="profession" className="font-bold text-xs uppercase tracking-wider text-muted-foreground">
            Profession / Domaine
          </Label>
          <Input
            id="profession"
            value={profession}
            onChange={(e) => setProfession(e.target.value)}
            placeholder={activityStatus === "ACTIVE" ? "Ex : Comptable, Enseignant..." : "Ex : Étudiant, Retraité..."}
            className="h-12 rounded-xl bg-background/80"
          />
        </div>
      </div>

      {/* Optional link to Family Tree */}
      {persons.length > 0 && (
        <div className="space-y-2">
          <Label className="font-bold text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <TreePine className="h-3.5 w-3.5 text-primary" />
            Votre fiche dans l&apos;arbre généalogique (optionnel)
          </Label>
          <Select value={personId} onValueChange={setPersonId}>
            <SelectTrigger className="h-12 rounded-xl bg-background/80">
              <SelectValue placeholder="Sélectionner votre nom si déjà présent dans l'arbre" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="NONE">Je ne suis pas encore dans l&apos;arbre / Lier plus tard</SelectItem>
              {persons.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.firstName} {p.lastName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Commitment Summary */}
      <div className="rounded-2xl bg-primary/6 border border-primary/20 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-primary">
            Récapitulatif de votre cotisation
          </p>
          <p className="text-sm text-foreground mt-0.5">
            Début en <strong>Décembre 2026</strong> • Statut :{" "}
            <strong>{activityStatus === "ACTIVE" ? "En activité" : "Sans activité"}</strong>
          </p>
        </div>
        <div className="text-left sm:text-right">
          <p className="text-2xl font-black text-primary tabular-nums">{formatFCFA(selectedFee)}</p>
          <p className="text-[11px] font-semibold text-muted-foreground">par mois</p>
        </div>
      </div>

      <Button
        type="submit"
        disabled={isSubmitting}
        className="w-full h-14 rounded-2xl text-base font-black shadow-premium hover:scale-[1.01] active:scale-[0.99] transition-all"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="h-5 w-5 mr-2 animate-spin" />
            Enregistrement en cours...
          </>
        ) : (
          <>
            <UserPlus className="h-5 w-5 mr-2" />
            Soumettre mon inscription
          </>
        )}
      </Button>
    </form>
  )
}
