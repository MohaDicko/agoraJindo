"use server"

import { prisma } from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth-options"
import { z } from "zod"

const addMediaSchema = z.object({
    personId: z.string().trim().min(1, "Identifiant de personne requis."),
    url: z
        .string()
        .trim()
        .min(1, "URL du média requise.")
        .max(2_200_000, "Média trop volumineux.")
        .refine(
            (val) => /^https?:\/\//i.test(val) || /^data:image\/(png|jpe?g|webp|gif);base64,/i.test(val),
            "URL invalide : seuls les liens http(s):// ou images encodées sont autorisés."
        ),
    type: z.enum(["IMAGE", "DOCUMENT", "VIDEO"]).or(z.string().trim().min(1).max(30)),
    title: z.string().trim().max(120).optional(),
    description: z.string().trim().max(500).optional(),
    date: z.coerce.date().optional(),
})

export async function addMediaAction(personId: string, data: {
    url: string
    type: string
    title?: string
    description?: string
    date?: Date
}) {
    const session = await getServerSession(authOptions)
    if (!session || !session.user || (session as any).user.role !== "ADMIN") {
        return { success: false, error: "Action réservée à l'administrateur." }
    }

    const parsed = addMediaSchema.safeParse({ personId, ...data })
    if (!parsed.success) {
        return {
            success: false,
            error: parsed.error.issues.map((i) => i.message).join(" "),
        }
    }

    const valid = parsed.data

    try {
        const media = await prisma.media.create({
            data: {
                url: valid.url,
                type: valid.type,
                title: valid.title,
                description: valid.description,
                date: valid.date,
                personId: valid.personId,
            }
        })
        revalidatePath(`/person/${valid.personId}`)
        return { success: true, media }
    } catch (error) {
        console.error("Error adding media:", error)
        return { success: false, error: "Erreur lors de l'ajout du média" }
    }
}

export async function deleteMediaAction(mediaId: string, personId: string) {
    const session = await getServerSession(authOptions)
    // Only contributors or admins can delete media. Let's say only ADMIN for deletion to be safe, or just contributors.
    // Let's go with Admin/Member for media delete too.
    if (!session || !session.user || (session as any).user.role !== "ADMIN") {
        return { success: false, error: "Action réservée à l'administrateur." }
    }

    try {
        await prisma.media.delete({
            where: { id: mediaId }
        })
        revalidatePath(`/person/${personId}`)
        return { success: true }
    } catch (error) {
        console.error("Error deleting media:", error)
        return { success: false, error: "Erreur lors de la suppression du média" }
    }
}
