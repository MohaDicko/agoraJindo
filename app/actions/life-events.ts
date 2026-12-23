"use server"

import { prisma } from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth-options"
import { z } from "zod"

const addLifeEventSchema = z.object({
    personId: z.string().trim().min(1, "Identifiant de personne requis."),
    type: z.string().trim().min(1, "Type d'événement requis.").max(40),
    title: z.string().trim().min(2, "Le titre doit contenir au moins 2 caractères.").max(120),
    description: z.string().trim().max(1000).optional(),
    date: z.coerce.date(),
    place: z.string().trim().max(120).optional(),
})

export async function addLifeEventAction(personId: string, data: {
    type: string
    title: string
    description?: string
    date: Date
    place?: string
}) {
    const session = await getServerSession(authOptions)
    if (!session || !session.user || (session as any).user.role !== "ADMIN") {
        return { success: false, error: "Action réservée à l'administrateur." }
    }

    const parsed = addLifeEventSchema.safeParse({ personId, ...data })
    if (!parsed.success) {
        return {
            success: false,
            error: parsed.error.issues.map((i) => i.message).join(" "),
        }
    }

    const valid = parsed.data

    try {
        const event = await prisma.lifeEvent.create({
            data: {
                type: valid.type,
                title: valid.title,
                description: valid.description,
                date: valid.date,
                place: valid.place,
                personId: valid.personId,
            }
        })
        revalidatePath(`/person/${valid.personId}`)
        return { success: true, event }
    } catch (error) {
        console.error("Error adding life event:", error)
        return { success: false, error: "Erreur lors de l'ajout de l'événement" }
    }
}
