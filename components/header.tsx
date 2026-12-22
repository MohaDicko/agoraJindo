"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"
import {
  GitFork,
  Home,
  Plus,
  Landmark,
  LogOut,
  UserPlus,
  Shield,
  Lock,
} from "lucide-react"
import { useSession, signOut } from "next-auth/react"
import { getRoleLabel } from "@/lib/treasury-utils"

const navigation = [
  { name: "Accueil", shortName: "Accueil", href: "/", icon: Home },
  { name: "Caisse", shortName: "Caisse", href: "/caisse", icon: Landmark },
  { name: "Arbre familial", shortName: "Arbre", href: "/tree", icon: GitFork },
  { name: "S'inscrire", shortName: "S'inscrire", href: "/inscription", icon: UserPlus },
]

export function Header() {
  const pathname = usePathname()
  const { data: session } = useSession()
  const isAdmin = session?.user?.role === "ADMIN"

  return (
    <>
      <header className="sticky top-0 z-[100] w-full bg-card/95 backdrop-blur-md border-b border-border">
        <div className="container mx-auto px-4">
          <div className="flex h-14 md:h-16 items-center justify-between gap-4">
            {/* Brand + Desktop Navigation */}
            <div className="flex items-center gap-6 h-full">
              <Link href="/" className="flex items-center gap-2.5 shrink-0">
                <div className="h-8 w-8 md:h-9 md:w-9 rounded-xl bg-linear-to-br from-[#1e3a5f] to-[#0f213a] text-white flex items-center justify-center shadow-sm">
                  <GitFork className="h-4 w-4 text-amber-300" />
                </div>
                <span className="font-serif text-base md:text-lg font-bold text-foreground tracking-tight">
                  Agora <span className="text-amber-600">Jindo</span>
                </span>
              </Link>

              {/* Desktop Navigation */}
              <nav className="hidden md:flex items-center gap-1 h-full" aria-label="Navigation principale">
                {navigation.map((item) => {
                  const Icon = item.icon
                  const isActive =
                    pathname === item.href ||
                    (item.href !== "/" && pathname?.startsWith(item.href))
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        "relative h-full inline-flex items-center gap-2 px-3.5 text-sm transition-colors",
                        isActive
                          ? "text-primary font-bold"
                          : "text-muted-foreground font-medium hover:text-foreground"
                      )}
                    >
                      <Icon
                        className={cn(
                          "h-4 w-4",
                          isActive ? "text-primary" : "text-muted-foreground"
                        )}
                      />
                      <span>{item.name}</span>
                      {isActive && (
                        <span className="absolute inset-x-2 bottom-0 h-0.5 bg-primary rounded-full" />
                      )}
                    </Link>
                  )
                })}
              </nav>
            </div>

            {/* Right Admin Action */}
            <div className="flex items-center gap-2">
              {isAdmin && (
                <Link href="/person/new" className="hidden sm:block">
                  <Button size="sm" variant="outline" className="gap-1.5 h-9 px-3 rounded-lg font-semibold">
                    <Plus className="h-4 w-4 text-primary" />
                    <span>Ajouter à l&apos;arbre</span>
                  </Button>
                </Link>
              )}

              {session ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-9 px-2.5 rounded-lg gap-2 font-medium border-border"
                    >
                      <span className="h-6 w-6 rounded-md bg-[#1e3a5f] text-white flex items-center justify-center text-xs font-semibold">
                        {session.user?.name?.[0]?.toUpperCase() || "A"}
                      </span>
                      <span className="hidden sm:inline max-w-28 truncate text-xs font-semibold">
                        {session.user?.name}
                      </span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-60 rounded-xl p-2">
                    <div className="px-3 py-2 space-y-1">
                      <p className="text-sm font-semibold text-foreground truncate">
                        {session.user?.name}
                      </p>
                      <Badge variant="secondary" className="text-[11px] font-medium gap-1">
                        <Shield className="h-3 w-3 text-primary" />
                        {getRoleLabel(session.user?.role)}
                      </Badge>
                    </div>
                    <DropdownMenuSeparator />
                    {isAdmin && (
                      <DropdownMenuItem asChild className="rounded-lg cursor-pointer sm:hidden">
                        <Link href="/person/new" className="flex items-center gap-2">
                          <Plus className="h-4 w-4 text-primary" />
                          <span>Ajouter à l&apos;arbre</span>
                        </Link>
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem
                      onClick={() => signOut({ callbackUrl: "/" })}
                      className="rounded-lg cursor-pointer text-destructive focus:text-destructive"
                    >
                      <LogOut className="h-4 w-4 mr-2" />
                      <span>Déconnexion</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : (
                <Link href="/login">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-9 px-3 rounded-lg font-medium text-muted-foreground hover:text-foreground gap-1.5"
                    title="Connexion Administrateur"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    <span>Admin</span>
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Native-Style Bottom Navigation Bar (Wave / Orange Money UX) */}
      <nav
        aria-label="Navigation mobile"
        className="md:hidden fixed bottom-0 inset-x-0 z-[100] bg-card/98 backdrop-blur-md border-t border-border shadow-[0_-4px_20px_rgba(15,23,42,0.06)] pb-[env(safe-area-inset-bottom)] no-print"
      >
        <div className="grid grid-cols-4 h-16">
          {navigation.map((item) => {
            const Icon = item.icon
            const isActive =
              pathname === item.href ||
              (item.href !== "/" && pathname?.startsWith(item.href))
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 transition-colors active:scale-95",
                  isActive ? "text-primary" : "text-muted-foreground"
                )}
              >
                <span
                  className={cn(
                    "h-7 w-12 rounded-full flex items-center justify-center transition-colors",
                    isActive ? "bg-primary/12 text-primary" : "bg-transparent"
                  )}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <span
                  className={cn(
                    "text-[11px] leading-none",
                    isActive ? "font-bold text-primary" : "font-medium"
                  )}
                >
                  {item.shortName}
                </span>
              </Link>
            )
          })}
        </div>
      </nav>
    </>
  )
}
