import { PrismaAdapter } from "@auth/prisma-adapter"
import { NextAuthOptions } from "next-auth"
import { prisma } from "@/lib/prisma"
import { ensureTreasuryDefaults } from "@/lib/ensure-treasury-defaults"
import CredentialsProvider from "next-auth/providers/credentials"

export const authOptions: NextAuthOptions = {
    adapter: PrismaAdapter(prisma),
    session: {
        strategy: "jwt",
    },
    pages: {
        signIn: "/login",
    },
    providers: [
        CredentialsProvider({
            name: "Code Familial",
            credentials: {
                code: { label: "Code d'invitation", type: "text" },
                email: { label: "Email", type: "email" },
            },
            async authorize(credentials) {
                if (!credentials?.code || !credentials?.email) {
                    return null
                }

                await ensureTreasuryDefaults()

                // 1. Vérifier si le code correspond à une famille existante
                const family = await prisma.family.findUnique({
                    where: { inviteCode: credentials.code },
                    include: { members: { include: { user: true } } }
                })

                if (!family) {
                    return null
                }

                // 2. Vérifier si l'utilisateur avec cet email est membre de cette famille
                const membership = family.members.find(
                    (m) => m.user.email?.toLowerCase() === credentials.email.toLowerCase()
                )

                if (membership && membership.user) {
                    if (membership.status === "PENDING") {
                        throw new Error("PENDING_APPROVAL")
                    }
                    if (membership.status === "SUSPENDED") {
                        throw new Error("SUSPENDED")
                    }
                    return {
                        id: membership.user.id,
                        email: membership.user.email,
                        name: membership.user.name,
                        image: membership.user.image
                    }
                }

                // Cas spécial : Admin principal (mohadicko95@gmail.com) ou démo
                const inputEmail = credentials.email.toLowerCase()
                if (
                    inputEmail === "mohadicko95@gmail.com" ||
                    (credentials.code === "DICKO2026" && inputEmail === "mohamed@dicko.com") ||
                    credentials.code === "DEMO123"
                ) {
                    const isOwnerAdmin = inputEmail === "mohadicko95@gmail.com"
                    let user = await prisma.user.findUnique({
                        where: { email: inputEmail }
                    })

                    if (!user) {
                        user = await prisma.user.create({
                            data: {
                                email: inputEmail,
                                name: isOwnerAdmin ? "Mohamed Dicko (Admin)" : inputEmail.split("@")[0],
                            }
                        })
                    }

                    await prisma.familyMember.upsert({
                        where: {
                            userId_familyId: { userId: user.id, familyId: family.id }
                        },
                        update: isOwnerAdmin ? { role: "ADMIN", status: "ACTIVE" } : {},
                        create: {
                            userId: user.id,
                            familyId: family.id,
                            role: isOwnerAdmin || credentials.code === "DICKO2026" ? "ADMIN" : "MEMBER",
                            status: "ACTIVE",
                            activityStatus: "ACTIVE",
                            monthlyFee: 2000,
                            validatedAt: new Date(),
                        }
                    })

                    return {
                        id: user.id,
                        email: user.email,
                        name: user.name,
                    }
                }

                return null
            },
        }),
    ],
    callbacks: {
        async session({ session, token }) {
            if (session.user && token.sub) {
                session.user.id = token.sub

                const membership = await prisma.familyMember.findFirst({
                    where: { userId: token.sub, status: "ACTIVE" }
                })

                session.user.role = membership?.role || "VIEWER"
                session.user.memberId = membership?.id
            }
            return session
        },
    },
}
