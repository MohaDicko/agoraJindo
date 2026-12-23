import { FamilyTree } from "@/components/tree/family-tree"
export const dynamic = "force-dynamic"
import { Header } from "@/components/header"
import { Button } from "@/components/ui/button"
import { prisma } from "@/lib/prisma"
import { Person } from "@/lib/types"
import { serialize } from "@/lib/utils"
import { UserPlus } from "lucide-react"
import Link from "next/link"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth-options"

export default async function TreePage() {
  const [session, allPersonsData, initialRootData] = await Promise.all([
    getServerSession(authOptions),
    prisma.person.findMany({
      select: {
        id: true,
        firstName: true,
        lastName: true,
        birthDate: true,
        deathDate: true,
        photoUrl: true,
        gender: true,
        fatherId: true,
        motherId: true,
        spouseId: true,
      },
    }),
    prisma.person.findFirst({
      orderBy: { createdAt: "asc" },
    }),
  ])

  const isAdmin = session?.user?.role === "ADMIN"

  let rootPersonData = initialRootData
  if (!rootPersonData && allPersonsData.length > 0) {
    rootPersonData = allPersonsData[0] as unknown as typeof initialRootData
  }

  const persons = allPersonsData.map((p) => ({
    ...p,
    birthDate: isAdmin ? p.birthDate : null,
  })) as unknown as Person[]
  const rootPerson = (rootPersonData
    ? { ...rootPersonData, birthDate: isAdmin ? rootPersonData.birthDate : null }
    : null) as unknown as Person

  const serializedRoot = serialize(rootPerson)
  const serializedPersons = serialize(persons)
  const personsMap = new Map(serializedPersons.map((p) => [p.id, p]))

  if (!serializedRoot) {
    return (
      <div className="flex flex-col h-screen bg-background">
        <Header />
        <div className="flex-1 flex items-center justify-center p-4">
          <p className="text-muted-foreground">
            Aucune donnée généalogique trouvée. Ajoutez des membres pour afficher l&apos;arbre.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col min-h-screen bg-background">
      <Header />
      <div className="bg-amber-500/10 border-b border-amber-500/25 px-4 py-2.5">
        <div className="container mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm">
          <p className="text-foreground">
            Vous n&apos;êtes pas encore dans l&apos;arbre ? <strong>Votre inscription permet de le compléter automatiquement.</strong>
          </p>
          <Link href="/inscription" className="shrink-0">
            <Button size="sm" className="h-8 px-3.5 rounded-lg font-bold bg-amber-500 text-slate-950 hover:bg-amber-400 gap-1.5 w-full sm:w-auto">
              <UserPlus className="h-3.5 w-3.5" />
              S&apos;inscrire
            </Button>
          </Link>
        </div>
      </div>
      <main className="flex-1 overflow-hidden">
        <FamilyTree
          rootPerson={serializedRoot}
          allPersons={personsMap}
          initialGenerations={4}
        />
      </main>
    </div>
  )
}
