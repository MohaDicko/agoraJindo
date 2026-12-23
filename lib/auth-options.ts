import { PrismaAdapter } from "@auth/prisma-adapter"
import { NextAuthOptions } from "next-auth"
import { prisma } from "@/lib/prisma"
import { ensureTreasuryDefaults } from "@/lib/ensure-treasury-defaults"
import CredentialsProvider from "next-auth/providers/credentials"
import { createHash, timingSafeEqual } from "crypto"

function safeEqual(a: string, b: string): boolean {
    const hashA = createHash("sha256").update(a).digest()
    const hashB = createHash("sha256").update(b).digest()
    return timingSafeEqual(hashA, hashB)
}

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

                const expectedAdminEmail = (process.env.ADMIN_EMAIL || "mohadicko95@gmail.com").toLowerCase().trim()
                const expectedAdminCode = process.env.ADMIN_ACCESS_CODE?.trim()

                if (!expectedAdminCode) {
                    console.error("[auth] ADMIN_ACCESS_CODE environment variable is missing.")
                    return null
                }

                // Unique compte Administrateur autorisé (vérification à temps constant)
                if (safeEqual(inputEmail, expectedAdminEmail) && safeEqual(inputCode, expectedAdminCode)) {
                    let family = await prisma.family.findFirst()
                    if (!family) {
                        family = await prisma.family.create({
                            data: {
                                name: "Agora Jindo",
                                description: "Groupe familial — Généalogie & Caisse Solidaire",
                                inviteCode: process.env.FAMILY_INVITE_CODE || "AGORA-JINDO",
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
