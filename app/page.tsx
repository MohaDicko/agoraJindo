import { Header } from "@/components/header"
export const dynamic = "force-dynamic"
import { PersonCard } from "@/components/person-card"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { calculateAge, getAncestors } from "@/lib/genealogy-utils"
import {
  Users,
  TreePine,
  Calendar,
  Clock,
  ArrowRight,
  History,
  Plus,
  Wallet,
  ShieldCheck,
  UserPlus,
  Award,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-react"
import Link from "next/link"
import { prisma } from "@/lib/prisma"
import { ensureTreasuryDefaults } from "@/lib/ensure-treasury-defaults"
import { formatFCFA } from "@/lib/treasury-utils"
import { Person } from "@/lib/types"
import { cn, serialize } from "@/lib/utils"
import { DashboardCharts } from "@/components/dashboard-charts"
import { FamilyMapWrapper } from "@/components/family-map-wrapper"

export default async function DashboardPage() {
  await ensureTreasuryDefaults()

  const [
    totalMembers,
    rootPersonData,
    recentlyAddedData,
    allPersonsSummary,
    familyData,
    contribAgg,
    eventAgg,
    activeCotisants,
    pendingCotisants,
    recentContribs,
    recentEvents,
  ] = await Promise.all([
    prisma.person.count(),
    prisma.person.findFirst({
      orderBy: { createdAt: "asc" },
      select: { id: true, firstName: true, lastName: true, birthDate: true, deathDate: true },
    }),
    prisma.person.findMany({
      take: 3,
      orderBy: { createdAt: "desc" },
    }),
    prisma.person.findMany({
      select: {
        id: true,
        firstName: true,
        lastName: true,
        birthDate: true,
        deathDate: true,
        fatherId: true,
        motherId: true,
        spouseId: true,
        gender: true,
      },
    }),
    prisma.family.findFirst(),
    prisma.contribution.aggregate({ _sum: { amount: true }, _count: true }),
    prisma.familyEvent.aggregate({ _sum: { amount: true }, _count: true }),
    prisma.familyMember.count({ where: { status: "ACTIVE" } }),
    prisma.familyMember.count({ where: { status: "PENDING" } }),
    prisma.contribution.findMany({
      take: 4,
      orderBy: { paidAt: "desc" },
      include: { member: { include: { user: true } } },
    }),
    prisma.familyEvent.findMany({
      take: 3,
      orderBy: { eventDate: "desc" },
    }),
  ])

  const recentMovements = [
    ...recentContribs.map((c) => ({
      id: `c-${c.id}`,
      kind: "IN" as const,
      label: c.member.user.name || "Membre",
      detail: `Cotisation ${String(c.month).padStart(2, "0")}/${c.year}`,
      amount: c.amount,
      date: c.paidAt,
    })),
    ...recentEvents.map((e) => ({
      id: `e-${e.id}`,
      kind: "OUT" as const,
      label: e.title,
      detail: `Pour ${e.beneficiaryName}`,
      amount: e.amount,
      date: e.eventDate,
    })),
  ]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 5)

  const totalCollected = contribAgg._sum.amount ?? 0
  const totalSpent = eventAgg._sum.amount ?? 0
  const treasuryBalance = totalCollected - totalSpent

  if (totalMembers === 0) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container mx-auto px-4 py-16 text-center max-w-lg">
          <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <h1 className="text-3xl font-serif font-semibold mb-3">Bienvenue sur Agora Jindo</h1>
          <p className="text-muted-foreground mb-6">
            Votre arbre généalogique est encore vide. Commencez par ajouter le premier membre ou accédez à la caisse familiale.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link href="/caisse">
              <Button size="lg" variant="outline" className="gap-2 rounded-lg">
                <Wallet className="h-4 w-4" />
                Caisse familiale
              </Button>
            </Link>
            <Link href="/person/new">
              <Button size="lg" className="gap-2 rounded-lg">
                <Plus className="h-4 w-4" />
                Ajouter le premier membre
              </Button>
            </Link>
          </div>
        </main>
      </div>
    )
  }

  const persons = allPersonsSummary as unknown as Person[]
  const recentlyAdded = recentlyAddedData as unknown as Person[]
  const rootPerson = (rootPersonData || persons[0]) as unknown as Person
  const family = familyData

  const personsMap = new Map(persons.map((p) => [p.id, p]))
  const ancestorsByGen = rootPerson ? getAncestors(rootPerson, personsMap, 7) : new Map()
  const totalGenerations = ancestorsByGen.size

  const livingMembers = persons.filter((p) => !p.deathDate && p.birthDate)
  const sortedByAge = [...livingMembers].sort((a, b) => {
    const ageA = calculateAge(a.birthDate, null) || 0
    const ageB = calculateAge(b.birthDate, null) || 0
    return ageB - ageA
  })
  const oldestLiving = sortedByAge[0]

  const today = new Date()
  const upcomingBirthdays = persons
    .filter((p) => p.birthDate && !p.deathDate)
    .map((p) => {
      const birth = new Date(p.birthDate!)
      const nextBirthday = new Date(today.getFullYear(), birth.getMonth(), birth.getDate())
      if (nextBirthday < today) {
        nextBirthday.setFullYear(today.getFullYear() + 1)
      }
      const daysUntil = Math.ceil((nextBirthday.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
      return { person: p, daysUntil }
    })
    .filter(({ daysUntil }) => daysUntil <= 30)
    .sort((a, b) => a.daysUntil - b.daysUntil)
    .slice(0, 5)

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="container mx-auto px-4 py-8 md:py-10 space-y-10">
        {/* Top Overview & Treasury Summary */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Family Overview */}
          <div className="lg:col-span-7 rounded-2xl border border-border bg-card p-7 md:p-9 flex flex-col justify-between gap-6 shadow-sm">
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                Groupe familial {family?.name || "Agora Jindo"}
              </p>
              <h1 className="font-serif text-3xl md:text-5xl font-semibold text-foreground tracking-tight leading-tight">
                Suivi des cotisations et mémoire familiale
              </h1>
              <p className="text-sm md:text-base text-muted-foreground max-w-xl leading-relaxed">
                Consultez l&apos;état de la caisse en temps réel, les sommes versées pour les événements familiaux et l&apos;arbre généalogique complet.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <Link href="/caisse">
                <Button className="w-full h-12 px-4 rounded-xl font-bold gap-2 text-sm">
                  <Wallet className="h-4 w-4" />
                  Voir la caisse
                </Button>
              </Link>
              <Link href="/tree">
                <Button variant="outline" className="w-full h-12 px-4 rounded-xl font-bold gap-2 text-sm">
                  <TreePine className="h-4 w-4 text-primary" />
                  Arbre familial
                </Button>
              </Link>
              <Link href="/inscription">
                <Button variant="outline" className="w-full h-12 px-4 rounded-xl font-bold gap-2 text-sm">
                  <UserPlus className="h-4 w-4 text-amber-600" />
                  M&apos;inscrire
                </Button>
              </Link>
            </div>
          </div>

          {/* Live Treasury Card */}
          <div className="lg:col-span-5 rounded-2xl bg-linear-to-br from-[#1e3a5f] via-[#1a3354] to-[#0f213a] text-white p-7 md:p-9 flex flex-col justify-between gap-6 shadow-md border border-[#2c4c77]/50">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-white/12 text-xs font-semibold uppercase tracking-wider text-amber-300">
                  <ShieldCheck className="h-4 w-4" />
                  Caisse en temps réel
                </span>
                <span className="text-xs text-blue-100/80">Depuis déc. 2026</span>
              </div>
              <div>
                <p className="text-xs text-blue-100/80">Solde disponible</p>
                <p className="font-serif text-4xl md:text-5xl font-semibold tabular-nums mt-1 text-white">
                  {formatFCFA(treasuryBalance)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 pt-4 border-t border-white/15 text-xs">
              <div>
                <p className="text-blue-100/75">Encaissé</p>
                <p className="font-semibold text-sm tabular-nums mt-0.5 text-sky-200">
                  {formatFCFA(totalCollected)}
                </p>
              </div>
              <div>
                <p className="text-blue-100/75">Dépensé</p>
                <p className="font-semibold text-sm tabular-nums mt-0.5 text-amber-200">
                  {formatFCFA(totalSpent)}
                </p>
              </div>
              <div>
                <p className="text-blue-100/75">Cotisants</p>
                <p className="font-semibold text-sm tabular-nums mt-0.5 text-white">
                  {activeCotisants} actifs{pendingCotisants > 0 ? ` (+${pendingCotisants})` : ""}
                </p>
              </div>
            </div>

            <Link href="/caisse" className="w-full">
              <Button className="w-full h-10 rounded-lg bg-amber-500 text-slate-950 hover:bg-amber-400 font-semibold gap-2 shadow-sm">
                Consulter le journal détaillé
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </section>

        {/* Zero-Click Recent Money Movements */}
        <Card className="rounded-2xl border border-border bg-card shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between border-b border-border pb-4">
            <div>
              <CardTitle className="font-serif text-xl font-semibold">
                Derniers mouvements de la caisse
              </CardTitle>
              <CardDescription>
                Aperçu direct des dernières cotisations reçues et aides versées
              </CardDescription>
            </div>
            <Link href="/caisse">
              <Button variant="outline" size="sm" className="rounded-lg font-semibold gap-1.5">
                Tout voir
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="p-0 divide-y divide-border/60">
            {recentMovements.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                Aucun mouvement enregistré pour le moment.
              </div>
            ) : (
              recentMovements.map((m) => (
                <div
                  key={m.id}
                  className="px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-muted/30 transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={cn(
                        "h-9 w-9 rounded-xl flex items-center justify-center shrink-0",
                        m.kind === "IN"
                          ? "bg-blue-600/12 text-blue-700"
                          : "bg-amber-500/15 text-amber-700"
                      )}
                    >
                      {m.kind === "IN" ? (
                        <ArrowUpRight className="h-4 w-4" />
                      ) : (
                        <ArrowDownRight className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground truncate">{m.label}</p>
                      <p className="text-xs text-muted-foreground truncate">
                        {m.detail} •{" "}
                        {new Date(m.date).toLocaleDateString("fr-FR", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </p>
                    </div>
                  </div>
                  <p
                    className={cn(
                      "text-sm sm:text-base font-bold tabular-nums whitespace-nowrap",
                      m.kind === "IN" ? "text-blue-700" : "text-amber-700"
                    )}
                  >
                    {m.kind === "IN" ? "+" : "−"} {formatFCFA(m.amount)}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Key Stats with Colored Icon Badges */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              label: "Membres dans l'arbre",
              value: totalMembers,
              Icon: Users,
              iconBg: "bg-blue-600/12 text-blue-700 dark:text-blue-400",
            },
            {
              label: "Générations",
              value: totalGenerations,
              Icon: History,
              iconBg: "bg-orange-600/12 text-orange-700 dark:text-orange-400",
            },
            {
              label: "Doyen de la famille",
              value: oldestLiving ? `${calculateAge(oldestLiving.birthDate, null)} ans` : "-",
              Icon: Award,
              iconBg: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
            },
            {
              label: "Anniversaires (30 j)",
              value: upcomingBirthdays.length,
              Icon: Clock,
              iconBg: "bg-rose-500/12 text-rose-700 dark:text-rose-400",
            },
          ].map((stat, i) => (
            <Card key={i} className="rounded-xl border border-border bg-card shadow-xs hover:border-primary/30 transition-colors">
              <CardContent className="p-5 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">{stat.label}</p>
                  <p className="text-2xl md:text-3xl font-serif font-semibold text-foreground tabular-nums mt-1">
                    {stat.value}
                  </p>
                </div>
                <div className={cn("h-11 w-11 rounded-xl flex items-center justify-center shrink-0", stat.iconBg)}>
                  <stat.Icon className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Recently Added & Birthdays */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2 rounded-2xl border border-border bg-card shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between border-b border-border pb-4">
              <div>
                <CardTitle className="font-serif text-xl font-semibold">
                  Membres ajoutés récemment
                </CardTitle>
                <CardDescription>Dernières fiches enregistrées dans l&apos;arbre</CardDescription>
              </div>
              <Link href="/members">
                <Button variant="ghost" size="sm" className="gap-1.5 font-medium">
                  Tout voir
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </CardHeader>
            <CardContent className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {recentlyAdded.map((person) => (
                  <PersonCard
                    key={person.id}
                    person={person}
                    variant="compact"
                    className="border border-border bg-background/60 shadow-none"
                  />
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-2xl border border-border bg-card shadow-sm">
            <CardHeader className="border-b border-border pb-4">
              <CardTitle className="font-serif text-xl font-semibold flex items-center gap-2">
                <Calendar className="h-5 w-5 text-primary" />
                Anniversaires à venir
              </CardTitle>
              <CardDescription>Dans les 30 prochains jours</CardDescription>
            </CardHeader>
            <CardContent className="p-5">
              {upcomingBirthdays.length > 0 ? (
                <div className="space-y-3">
                  {upcomingBirthdays.map(({ person, daysUntil }) => (
                    <Link
                      key={person.id}
                      href={`/person/${person.id}`}
                      className="flex items-center gap-3.5 p-3 rounded-xl border border-border/70 hover:bg-secondary/50 transition-colors"
                    >
                      <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center font-semibold text-sm shrink-0">
                        {person.firstName[0]}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-foreground truncate">
                          {person.firstName} {person.lastName}
                        </p>
                        <p className="text-xs text-muted-foreground flex items-center gap-1.5 mt-0.5">
                          <span
                            className={cn(
                              "h-1.5 w-1.5 rounded-full",
                              daysUntil === 0 ? "bg-red-500" : "bg-primary"
                            )}
                          />
                          {daysUntil === 0 ? "Aujourd'hui" : `Dans ${daysUntil} jour${daysUntil > 1 ? "s" : ""}`}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="text-center py-10 text-sm text-muted-foreground">
                  Aucun anniversaire prévu dans les 30 prochains jours.
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Featured Elder */}
        {oldestLiving && (
          <section className="rounded-2xl border border-border bg-card overflow-hidden shadow-sm">
            <div className="grid grid-cols-1 lg:grid-cols-12">
              <div className="lg:col-span-8 p-7 md:p-10 flex flex-col justify-center space-y-4">
                <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                  Doyen de la famille
                </span>
                <h2 className="font-serif text-3xl md:text-4xl font-semibold text-foreground tracking-tight">
                  {oldestLiving.firstName} {oldestLiving.lastName}
                </h2>
                <p className="text-base text-muted-foreground leading-relaxed max-w-2xl">
                  {oldestLiving.biography ||
                    `${oldestLiving.firstName} ${oldestLiving.lastName} est actuellement le membre le plus âgé de notre arbre familial.`}
                </p>
                <div className="pt-2">
                  <Link href={`/person/${oldestLiving.id}`}>
                    <Button variant="outline" className="rounded-lg gap-2 font-semibold">
                      Consulter sa fiche
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                </div>
              </div>
              <div
                className="lg:col-span-4 min-h-[240px] bg-muted"
                style={{
                  backgroundImage: `url(${
                    oldestLiving.photoUrl ||
                    "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&q=80&w=1000"
                  })`,
                  backgroundSize: "cover",
                  backgroundPosition: "center 20%",
                }}
              />
            </div>
          </section>
        )}

        {/* Geographic Origins Map */}
        <section className="space-y-4">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-foreground">
              Origines géographiques
            </h2>
            <p className="text-sm text-muted-foreground">
              Répartition des lieux de naissance et de résidence des membres
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-3 shadow-sm overflow-hidden">
            <FamilyMapWrapper persons={serialize(persons) as any[]} />
          </div>
        </section>

        {/* Demographic Analytics */}
        <section className="space-y-4 pb-8">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-foreground">
              Statistiques démographiques
            </h2>
            <p className="text-sm text-muted-foreground">
              Répartition des âges et générations de la famille
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-5 md:p-8 shadow-sm">
            <DashboardCharts persons={serialize(persons) as any} />
          </div>
        </section>
      </main>

      <footer className="py-8 border-t border-border bg-card/50">
        <div className="container mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-foreground">
          <span className="font-semibold text-foreground">Agora Jindo</span>
          <span>Caisse familiale solidaire &amp; Arbre généalogique</span>
        </div>
      </footer>
    </div>
  )
}
