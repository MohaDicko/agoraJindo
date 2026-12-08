"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { SearchCommand } from "@/components/search-command"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"
import {
  Search,
  Menu,
  GitFork,
  LayoutDashboard,
  Users,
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
  { name: "Accueil", href: "/", icon: LayoutDashboard },
  { name: "Caisse", href: "/caisse", icon: Landmark },
  { name: "Arbre", href: "/tree", icon: GitFork },
  { name: "Membres", href: "/members", icon: Users },
  { name: "Recherche", href: "/search", icon: Search },
]

export function Header() {
  const pathname = usePathname()
  const { data: session } = useSession()
  const isAdmin = session?.user?.role === "ADMIN"

  return (
    <header className="sticky top-0 z-[100] w-full bg-card/95 backdrop-blur-md border-b border-border">
      <div className="container mx-auto px-4">
        <div className="flex h-16 items-center justify-between gap-6">
          {/* Brand + Primary Navigation */}
          <div className="flex items-center gap-8 h-full">
            <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
              <div className="h-9 w-9 rounded-xl bg-linear-to-br from-[#1e3a5f] to-[#0f213a] text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
                <GitFork className="h-4 w-4 text-amber-300" />
              </div>
              <div className="leading-none">
                <span className="font-serif text-lg font-semibold text-foreground tracking-tight">
                  Agora <span className="text-amber-600">Jindo</span>
                </span>
              </div>
            </Link>

            {/* Desktop Colored Icon Tabs */}
            <nav className="hidden lg:flex items-center gap-1 h-full" aria-label="Navigation principale">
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
                      "relative h-full inline-flex items-center gap-2 px-3 text-sm transition-colors",
                      isActive
                        ? "text-primary font-semibold"
                        : "text-muted-foreground font-medium hover:text-foreground"
                    )}
                  >
                    <span
                      className={cn(
                        "h-7 w-7 rounded-lg inline-flex items-center justify-center transition-colors",
                        isActive
                          ? "bg-primary/12 text-primary"
                          : "bg-transparent text-muted-foreground group-hover:text-foreground"
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span>{item.name}</span>
                    {isActive && (
                      <span className="absolute inset-x-2 bottom-0 h-0.5 bg-primary rounded-full" />
                    )}
                  </Link>
                )
              })}
            </nav>
          </div>

          {/* Right Utilities & Actions */}
          <div className="flex items-center gap-2.5">
            <div className="hidden xl:block">
              <SearchCommand />
            </div>

            {isAdmin && (
              <Link href="/person/new" className="hidden sm:block">
                <Button size="sm" variant="outline" className="gap-1.5 h-9 px-3 rounded-lg font-medium">
                  <Plus className="h-4 w-4 text-primary" />
                  <span className="hidden md:inline">Ajouter à l&apos;arbre</span>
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
                    <span className="h-6 w-6 rounded-md bg-slate-900 text-white flex items-center justify-center text-xs font-semibold">
                      {session.user?.name?.[0]?.toUpperCase() || "A"}
                    </span>
                    <span className="hidden md:inline max-w-28 truncate text-xs font-semibold">
                      {session.user?.name}
                    </span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-64 rounded-xl p-2">
                  <div className="px-3 py-2 space-y-1">
                    <p className="text-sm font-semibold text-foreground truncate">
                      {session.user?.name}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      {session.user?.email}
                    </p>
                    <Badge variant="secondary" className="text-[11px] font-medium mt-1 gap-1">
                      <Shield className="h-3 w-3 text-primary" />
                      {getRoleLabel(session.user?.role)}
                    </Badge>
                  </div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild className="rounded-lg cursor-pointer">
                    <Link href="/caisse" className="flex items-center gap-2.5">
                      <Landmark className="h-4 w-4 text-primary" />
                      <span>Caisse familiale</span>
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild className="rounded-lg cursor-pointer">
                    <Link href="/inscription" className="flex items-center gap-2.5">
                      <UserPlus className="h-4 w-4 text-muted-foreground" />
                      <span>Formulaire d&apos;inscription</span>
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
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
              <div className="flex items-center gap-2">
                <Link href="/inscription">
                  <Button size="sm" className="h-9 px-3.5 rounded-lg font-semibold gap-1.5">
                    <UserPlus className="h-4 w-4" />
                    <span className="hidden sm:inline">S&apos;inscrire</span>
                  </Button>
                </Link>
                <Link href="/login">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-9 px-2.5 rounded-lg font-medium text-muted-foreground hover:text-foreground gap-1.5"
                    title="Connexion Administrateur"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    <span className="hidden md:inline">Login</span>
                  </Button>
                </Link>
              </div>
            )}

            {/* Mobile Menu */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild className="lg:hidden">
                <Button variant="outline" size="icon" className="h-9 w-9 rounded-lg" aria-label="Menu">
                  <Menu className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64 rounded-xl p-2 mt-2">
                <div className="p-1 mb-2">
                  <SearchCommand />
                </div>
                {navigation.map((item) => {
                  const Icon = item.icon
                  const isActive = pathname === item.href
                  return (
                    <DropdownMenuItem
                      key={item.href}
                      asChild
                      className={cn("rounded-lg py-2.5", isActive && "bg-secondary font-semibold")}
                    >
                      <Link href={item.href} className="flex items-center gap-2.5">
                        <Icon className={cn("h-4 w-4", isActive ? "text-primary" : "text-muted-foreground")} />
                        <span>{item.name}</span>
                      </Link>
                    </DropdownMenuItem>
                  )
                })}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>
    </header>
  )
}
