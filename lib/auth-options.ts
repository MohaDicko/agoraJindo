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

                const inputEmail = credentials.email.toLowerCase().trim()
                const inputCode = credentials.code.trim()

                // Unique compte Administrateur autorisé (indépendant du code famille en base)
                if (inputEmail === "mohadicko95@gmail.com" && inputCode === "DEMO123") {
                    let family = await prisma.family.findFirst()
                    if (!family) {
                        family = await prisma.family.create({
                            data: {
                                name: "Agora Jindo",
                                description: "Groupe familial — Généalogie & Caisse Solidaire",
                                inviteCode: "DEMO123",
                            }
                        })
                    }

                    let user = await prisma.user.findUnique({
                        where: { email: inputEmail }
                    })

                    if (!user) {
                        user = await prisma.user.create({
                            data: {
                                email: inputEmail,
                                name: "Mohamed Dicko (Admin)",
                            }
                        })
                    }

                    await prisma.familyMember.upsert({
                        where: {
                            userId_familyId: { userId: user.id, familyId: family.id }
                        },
                        update: { role: "ADMIN", status: "ACTIVE" },
                        create: {
                            userId: user.id,
                            familyId: family.id,
                            role: "ADMIN",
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
