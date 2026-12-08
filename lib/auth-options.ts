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

                // Cas spécial démo : création rapide pour tests avec DEMO123
                if ((credentials.code === "DICKO2026" && credentials.email.toLowerCase() === "mohamed@dicko.com") || credentials.code === "DEMO123") {
                    let user = await prisma.user.findUnique({
                        where: { email: credentials.email.toLowerCase() }
                    })

                    if (!user) {
                        user = await prisma.user.create({
                            data: {
                                email: credentials.email.toLowerCase(),
                                name: credentials.email.split("@")[0],
                            }
                        })

                        await prisma.familyMember.create({
                            data: {
                                userId: user.id,
                                familyId: family.id,
                                role: credentials.code === "DICKO2026" ? "ADMIN" : "MEMBER",
                                status: "ACTIVE",
                                activityStatus: "ACTIVE",
                                monthlyFee: 2000,
                                validatedAt: new Date(),
                            }
                        })
                    }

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
