import type React from "react"
import type { Metadata, Viewport } from "next"
import { Manrope, JetBrains_Mono } from "next/font/google"
import { Analytics } from "@vercel/analytics/next"
import { SessionProvider } from "@/components/providers/session-provider"
import { QueryProvider } from "@/components/providers/query-provider"
import { Toaster } from "sonner"
import "./globals.css"

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
})

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
  display: "swap",
})

export const metadata: Metadata = {
  title: "Agora Jindo — Caisse Familiale & Généalogie",
  description:
    "Plateforme de gestion transparente des cotisations familiales, aides aux événements et arbre généalogique d'Agora Jindo.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Agora Jindo",
  },
  icons: {
    icon: [{ url: "/agora-jindo-logo.jpg" }],
    shortcut: "/agora-jindo-logo.jpg",
    apple: "/agora-jindo-logo.jpg",
  },
  openGraph: {
    title: "Agora Jindo — Caisse Familiale & Généalogie",
    description: "Suivez en temps réel l'état de la caisse, les cotisations, les aides et l'arbre familial.",
    images: [{ url: "/agora-jindo-logo.jpg", width: 1024, height: 1024, alt: "Logo Agora Jindo" }],
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "Agora Jindo — Caisse Familiale & Généalogie",
    description: "Suivi transparent des cotisations et arbre généalogique d'Agora Jindo.",
    images: ["/agora-jindo-logo.jpg"],
  },
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf8f5" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1120" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 2,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="fr"
      className={`${manrope.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body className="font-sans antialiased bg-background text-foreground">
        <SessionProvider>
          <QueryProvider>
            {children}
            <Toaster richColors position="top-right" />
          </QueryProvider>
        </SessionProvider>
        <Analytics />
      </body>
    </html>
  )
}
