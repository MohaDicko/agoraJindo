"use server"

import { prisma } from "@/lib/prisma"
import { Person } from "@/lib/types"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth-options"

export async function searchPeopleAction(query: string): Promise<Person[]> {
    if (!query || query.length < 2) return []

    const [session, results] = await Promise.all([
        getServerSession(authOptions),
        prisma.person.findMany({
            where: {
                OR: [
                    { firstName: { contains: query } },
                    { lastName: { contains: query } },
                    { birthPlace: { contains: query } },
                ],
            },
            take: 10,
            orderBy: { lastName: 'asc' },
        }),
    ])

    const isAdmin = session?.user?.role === "ADMIN"

    return results.map((p) => ({
        ...p,
        birthDate: isAdmin ? p.birthDate : null,
    })) as unknown as Person[]
}
