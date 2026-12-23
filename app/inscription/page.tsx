import { prisma } from "@/lib/prisma"
import { ensureTreasuryDefaults } from "@/lib/ensure-treasury-defaults"
import { RegistrationForm } from "@/components/treasury/registration-form"
import { Header } from "@/components/header"
import { formatFCFA, ACTIVE_MONTHLY_FEE, INACTIVE_MONTHLY_FEE } from "@/lib/treasury-utils"
import { ShieldCheck, Calendar, HeartHandshake, TreePine, Coins } from "lucide-react"
import Link from "next/link"

export const dynamic = "force-dynamic"

export default async function InscriptionPage() {
  await ensureTreasuryDefaults()

  const [settings, rules, persons] = await Promise.all([
    prisma.treasurySetting.findUnique({ where: { id: "default" } }),
    prisma.eventBenefitRule.findMany({
      where: { isActive: true },
      orderBy: { amount: "desc" },
      take: 4,
    }),
    prisma.person.findMany({
      select: { id: true, firstName: true, lastName: true, gender: true },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    }),
  ])

  const groupName = settings?.groupName || "Agora Jindo"
  const activeFee = settings?.activeFee ?? ACTIVE_MONTHLY_FEE
  const inactiveFee = settings?.inactiveFee ?? INACTIVE_MONTHLY_FEE

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />

      <main className="flex-1 container mx-auto px-4 py-8 md:py-12">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Panel: Rules & Transparency */}
          <div className="lg:col-span-5 rounded-2xl bg-linear-to-br from-[#1e3a5f] to-[#0f213a] text-white p-7 md:p-9 shadow-md border border-[#2c4c77]/50 space-y-7">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-white/10 text-xs font-semibold tracking-wide">
                <TreePine className="h-4 w-4 text-amber-300" />
                {groupName}
              </div>

              <h1 className="font-serif text-3xl md:text-4xl font-semibold leading-tight tracking-tight">
                Inscription des jeunes cotisants
              </h1>
              <p className="text-white/80 text-sm leading-relaxed">
                Ce formulaire est destiné aux jeunes du groupe familial qui cotisent. Les parents et aînés figurant dans l&apos;arbre généalogique ne cotisent pas.
              </p>
            </div>

            <div className="space-y-3.5">
              <div className="flex items-start gap-3.5 p-4 rounded-xl bg-white/8 border border-white/10">
                <Calendar className="h-5 w-5 text-amber-300 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-sm">Démarrage : Janvier 2027</p>
                  <p className="text-xs text-white/75 mt-0.5">
                    Les cotisations mensuelles commencent officiellement en janvier 2027.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5 p-4 rounded-xl bg-white/8 border border-white/10">
                <Coins className="h-5 w-5 text-amber-300 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-sm">Tarifs solidaires</p>
                  <p className="text-xs text-white/75 mt-0.5 tabular-nums">
                    • En activité : <strong className="text-white">{formatFCFA(activeFee)} / mois</strong>
                    <br />• Sans activité : <strong className="text-white">{formatFCFA(inactiveFee)} / mois</strong>
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5 p-4 rounded-xl bg-white/8 border border-white/10">
                <ShieldCheck className="h-5 w-5 text-amber-300 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-sm">Validation par le bureau</p>
                  <p className="text-xs text-white/75 mt-0.5">
                    Votre demande est vérifiée par l&apos;administrateur ou le trésorier avant activation de votre accès.
                  </p>
                </div>
              </div>
            </div>

            {rules.length > 0 && (
              <div className="pt-4 border-t border-white/15 space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-white/75">
                  <HeartHandshake className="h-4 w-4 text-amber-300" />
                  Aides prévues par événement
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {rules.map((r) => (
                    <div
                      key={r.id}
                      className="rounded-lg bg-black/20 border border-white/10 px-3 py-2"
                    >
                      <p className="text-xs text-white/75 truncate">{r.label}</p>
                      <p className="text-sm font-semibold tabular-nums text-white mt-0.5">
                        {r.amount > 0 ? formatFCFA(r.amount) : "Montant à définir"}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-2 text-xs text-white/75">
              Déjà inscrit et validé ?{" "}
              <Link href="/login" className="font-semibold text-white underline underline-offset-4">
                Se connecter
              </Link>
            </div>
          </div>

          {/* Right Panel: Form */}
          <div className="lg:col-span-7 rounded-2xl bg-card p-6 md:p-9 shadow-sm border border-border">
            <RegistrationForm
              persons={persons}
              activeFee={activeFee}
              inactiveFee={inactiveFee}
              groupName={groupName}
            />
          </div>
        </div>
      </main>
    </div>
  )
}
