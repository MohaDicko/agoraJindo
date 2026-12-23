import { Header } from "@/components/header"
export const dynamic = "force-dynamic"
import { PersonCard } from "@/components/person-card"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { calculateAge, formatBirthdayDayMonth, getAncestors } from "@/lib/genealogy-utils"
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
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth-options"

export default async function DashboardPage() {
  await ensureTreasuryDefaults()

  const [
    session,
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
    activeMembersWithBirthday,
  ] = await Promise.all([
    getServerSession(authOptions),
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
    prisma.familyMember.findMany({
      where: { status: "ACTIVE", birthDate: { not: null } },
      include: { user: true },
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

  const isAdmin = session?.user?.role === "ADMIN"
  const persons = allPersonsSummary as unknown as Person[]
  const recentlyAdded = recentlyAddedData.map((p) => ({
    ...p,
    birthDate: isAdmin ? p.birthDate : null,
  })) as unknown as Person[]
  const publicPersons = persons.map((p) => ({
    ...p,
    birthDate: isAdmin ? p.birthDate : null,
  })) as unknown as Person[]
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
  const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate())

  const treeBirthdays = persons
    .filter((p) => p.birthDate && !p.deathDate)
    .map((p) => {
      const birth = new Date(p.birthDate!)
      const next = new Date(today.getFullYear(), birth.getMonth(), birth.getDate())
      if (next < todayMidnight) next.setFullYear(today.getFullYear() + 1)
      const daysUntil = Math.round((next.getTime() - todayMidnight.getTime()) / (1000 * 60 * 60 * 24))
      return {
        id: `p-${p.id}`,
        firstName: p.firstName,
        lastName: p.lastName,
        href: `/person/${p.id}`,
        daysUntil,
        birthdayLabel: formatBirthdayDayMonth(birth),
      }
    })

  const memberBirthdays = (activeMembersWithBirthday || [])
    .filter((m) => m.birthDate)
    .map((m) => {
      const birth = new Date(m.birthDate!)
      const next = new Date(today.getFullYear(), birth.getMonth(), birth.getDate())
      if (next < todayMidnight) next.setFullYear(today.getFullYear() + 1)
      const daysUntil = Math.round((next.getTime() - todayMidnight.getTime()) / (1000 * 60 * 60 * 24))
      const nameParts = (m.user.name || "Membre").split(" ")
      return {
        id: `m-${m.id}`,
        firstName: m.firstName || nameParts[0] || "Membre",
        lastName: m.lastName || nameParts.slice(1).join(" "),
        href: m.personId ? `/person/${m.personId}` : "/caisse",
        daysUntil,
        birthdayLabel: formatBirthdayDayMonth(birth),
      }
    })

  const seenNames = new Set<string>()
  const upcomingBirthdays = [...memberBirthdays, ...treeBirthdays]
    .filter((b) => b.daysUntil <= 30)
    .sort((a, b) => a.daysUntil - b.daysUntil)
    .filter((b) => {
      const key = `${b.firstName} ${b.lastName}`.toLowerCase().trim()
      if (seenNames.has(key)) return false
      seenNames.add(key)
      return true
    })
    .slice(0, 5)
    .map((b) => ({
      person: { id: b.id, firstName: b.firstName, lastName: b.lastName },
      href: b.href,
      daysUntil: b.daysUntil,
      birthdayLabel: b.birthdayLabel,
    }))

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="container mx-auto px-4 py-8 md:py-10 space-y-10">
        {/* ================================================== */}
        {/* 1. SITUATION DE LA CAISSE À L'INSTANT T (0 CLIC)   */}
        {/* ================================================== */}
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div className="flex items-center gap-3.5">
            <img
              src="/agora-jindo-logo.jpg"
              alt="Logo Agora Jindo"
              className="h-14 w-14 md:h-16 md:w-16 rounded-full object-cover border border-border bg-white shadow-sm shrink-0"
            />
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-primary">
                Groupe familial {family?.name || "Agora Jindo"} • Temps réel
              </p>
              <h1 className="font-serif text-2xl md:text-4xl font-bold text-foreground tracking-tight mt-0.5">
                Situation de la caisse à l&apos;instant T
              </h1>
            </div>
          </div>
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold w-fit">
              <ShieldCheck className="h-3.5 w-3.5" />
              {activeCotisants} jeune{activeCotisants > 1 ? "s" : ""} cotisant{activeCotisants > 1 ? "s" : ""}
              {pendingCotisants > 0 ? ` • ${pendingCotisants} en attente` : ""}
            </span>
          </div>

          {/* 3 Crystal-Clear Money Totals */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-linear-to-br from-[#1e3a5f] via-[#1a3354] to-[#0f213a] text-white p-6 md:p-7 shadow-md border border-[#2c4c77]/50">
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                Ce qu&apos;il y a en caisse
              </p>
              <p className="font-serif text-4xl font-bold tabular-nums mt-2 text-white">
                {formatFCFA(treasuryBalance)}
              </p>
              <p className="text-xs text-blue-100/80 mt-2">
                Cotisations à partir de janvier 2027
              </p>
            </div>

            <div className="rounded-2xl bg-card border-2 border-blue-600/20 p-6 md:p-7 shadow-xs">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-blue-700">
                  Total des Entrées (+)
                </p>
                <span className="h-9 w-9 rounded-xl bg-blue-600/12 text-blue-700 flex items-center justify-center">
                  <ArrowUpRight className="h-5 w-5" />
                </span>
              </div>
              <p className="font-serif text-3xl md:text-4xl font-bold tabular-nums mt-2 text-blue-700">
                + {formatFCFA(totalCollected)}
              </p>
              <p className="text-xs text-muted-foreground mt-2">
                Cotisations reçues ({contribAgg._count} paiement{contribAgg._count > 1 ? "s" : ""})
              </p>
            </div>

            <div className="rounded-2xl bg-card border-2 border-amber-500/25 p-6 md:p-7 shadow-xs">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-amber-700">
                  Total des Sorties (−)
                </p>
                <span className="h-9 w-9 rounded-xl bg-amber-500/15 text-amber-700 flex items-center justify-center">
                  <ArrowDownRight className="h-5 w-5" />
                </span>
              </div>
              <p className="font-serif text-3xl md:text-4xl font-bold tabular-nums mt-2 text-amber-700">
                − {formatFCFA(totalSpent)}
              </p>
              <p className="text-xs text-muted-foreground mt-2">
                Aides versées ({eventAgg._count} événement{eventAgg._count > 1 ? "s" : ""})
              </p>
            </div>
          </div>

          {/* 3 Big Unmistakable Action Buttons */}
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Link href="/inscription">
                <Button className="w-full h-14 rounded-xl font-bold text-base gap-2.5 bg-amber-500 text-slate-950 hover:bg-amber-400 shadow-sm">
                  <UserPlus className="h-5 w-5" />
                  S&apos;inscrire &amp; rejoindre l&apos;arbre
                </Button>
              </Link>
              <Link href="/tree">
                <Button className="w-full h-14 rounded-xl font-bold text-base gap-2.5 bg-[#1e3a5f] text-white hover:bg-[#162d4b] shadow-sm">
                  <TreePine className="h-5 w-5 text-amber-300" />
                  Voir l&apos;arbre familial
                </Button>
              </Link>
              <Link href="/caisse">
                <Button variant="outline" className="w-full h-14 rounded-xl font-bold text-base gap-2.5 border-2">
                  <Wallet className="h-5 w-5 text-primary" />
                  Toute la caisse &amp; Reçus
                </Button>
              </Link>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground text-center sm:text-left">
              En vous inscrivant, vous contribuez directement à construire et enrichir l&apos;arbre généalogique d&apos;<strong>Agora Jindo</strong>.
            </p>
          </div>
        </section>

        {/* ================================================== */}
        {/* 2. DERNIÈRES ENTRÉES vs DERNIÈRES SORTIES          */}
        {/* ================================================== */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Entrées */}
          <Card className="rounded-2xl border border-border bg-card shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between border-b border-border pb-4">
              <div>
                <CardTitle className="font-serif text-lg font-bold text-blue-700 flex items-center gap-2">
                  <ArrowUpRight className="h-5 w-5" />
                  Dernières Entrées
                </CardTitle>
                <CardDescription>Qui vient de cotiser</CardDescription>
              </div>
              <Link href="/caisse">
                <Button variant="ghost" size="sm" className="text-xs font-semibold gap-1">
                  Tout voir <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </CardHeader>
            <CardContent className="p-0 divide-y divide-border/60">
              {recentContribs.length === 0 ? (
                <div className="py-8 text-center text-sm text-muted-foreground">
                  Aucune cotisation enregistrée pour le moment.
                </div>
              ) : (
                recentContribs.map((c) => (
                  <div key={c.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground truncate">
                        {c.member.user.name || "Membre"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Mois {String(c.month).padStart(2, "0")}/{c.year} •{" "}
                        {new Date(c.paidAt).toLocaleDateString("fr-FR", {
                          day: "2-digit",
                          month: "short",
                        })}
                      </p>
                    </div>
                    <span className="text-sm font-bold tabular-nums text-blue-700 whitespace-nowrap">
                      + {formatFCFA(c.amount)}
                    </span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Sorties */}
          <Card className="rounded-2xl border border-border bg-card shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between border-b border-border pb-4">
              <div>
                <CardTitle className="font-serif text-lg font-bold text-amber-700 flex items-center gap-2">
                  <ArrowDownRight className="h-5 w-5" />
                  Dernières Sorties
                </CardTitle>
                <CardDescription>Ce qui a été dépensé et pour qui</CardDescription>
              </div>
              <Link href="/caisse">
                <Button variant="ghost" size="sm" className="text-xs font-semibold gap-1">
                  Tout voir <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </CardHeader>
            <CardContent className="p-0 divide-y divide-border/60">
              {recentEvents.length === 0 ? (
                <div className="py-8 text-center text-sm text-muted-foreground">
                  Aucune dépense enregistrée pour le moment.
                </div>
              ) : (
                recentEvents.map((e) => (
                  <div key={e.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground truncate">{e.title}</p>
                      <p className="text-xs text-muted-foreground truncate">
                        Pour {e.beneficiaryName} •{" "}
                        {new Date(e.eventDate).toLocaleDateString("fr-FR", {
                          day: "2-digit",
                          month: "short",
                        })}
                      </p>
                    </div>
                    <span className="text-sm font-bold tabular-nums text-amber-700 whitespace-nowrap">
                      − {formatFCFA(e.amount)}
                    </span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </section>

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
              value: oldestLiving
                ? isAdmin
                  ? `${calculateAge(oldestLiving.birthDate, null)} ans`
                  : oldestLiving.firstName
                : "-",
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
                  {upcomingBirthdays.map(({ person, href, daysUntil, birthdayLabel }) => (
                    <Link
                      key={person.id}
                      href={href}
                      className="flex items-center gap-3.5 p-3 rounded-xl border border-border/70 hover:bg-secondary/50 transition-colors"
                    >
                      <div className="h-10 w-10 rounded-lg bg-amber-500/15 text-amber-700 flex items-center justify-center font-semibold text-sm shrink-0">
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
                              daysUntil === 0 ? "bg-rose-500 animate-pulse" : "bg-amber-500"
                            )}
                          />
                          {birthdayLabel} •{" "}
                          {daysUntil === 0 ? "Joyeux anniversaire aujourd'hui !" : `Dans ${daysUntil} jour${daysUntil > 1 ? "s" : ""}`}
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
            <FamilyMapWrapper persons={serialize(publicPersons) as any[]} />
          </div>
        </section>

        {/* Demographic Analytics (Admin only — hides birth decades from visitors) */}
        {isAdmin && (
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
        )}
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
