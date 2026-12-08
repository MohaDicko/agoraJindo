import { FamilyTree } from "@/components/tree/family-tree"
export const dynamic = "force-dynamic"
import { Header } from "@/components/header"
import { prisma } from "@/lib/prisma"
import { Person } from "@/lib/types"
import { serialize } from "@/lib/utils"

export default async function TreePage() {
  const [allPersonsData, initialRootData] = await Promise.all([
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

  let rootPersonData = initialRootData
  if (!rootPersonData && allPersonsData.length > 0) {
    rootPersonData = allPersonsData[0] as unknown as typeof initialRootData
  }

  const persons = allPersonsData as unknown as Person[]
  const rootPerson = rootPersonData as unknown as Person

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
