import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { calculateAge, formatDateFr } from "@/lib/genealogy-utils"
import type { Person } from "@/lib/types"
import { Calendar, MapPin, Briefcase } from "lucide-react"
import Link from "next/link"

interface PersonCardProps {
  person: Person
  variant?: "default" | "compact" | "detailed"
  className?: string
  showLink?: boolean
}

export function PersonCard({ person, variant = "default", className, showLink = true }: PersonCardProps) {
  const age = calculateAge(person.birthDate, person.deathDate)
  const isDeceased = !!person.deathDate
  const initials = `${person.firstName[0] || ""}${person.lastName[0] || ""}`.toUpperCase()

  const content = (
    <Card
      className={cn(
        "group rounded-xl border border-border bg-card shadow-none hover:border-primary/40 hover:shadow-sm transition-all",
        className,
      )}
    >
      <CardContent className={cn("flex gap-4", variant === "compact" ? "p-4" : "p-6")}>
        <Avatar
          className={cn(
            "border border-border shrink-0",
            variant === "compact" ? "h-12 w-12 rounded-lg" : "h-16 w-16 rounded-xl",
          )}
        >
          <AvatarImage
            src={person.photoUrl || undefined}
            alt={`${person.firstName} ${person.lastName}`}
            className="object-cover"
          />
          <AvatarFallback className="text-sm font-semibold bg-secondary text-foreground rounded-lg">
            {initials}
          </AvatarFallback>
        </Avatar>

        <div className="flex-1 min-w-0 flex flex-col justify-center gap-2">
          <div>
            <h3
              className={cn(
                "font-serif font-semibold text-foreground tracking-tight leading-snug truncate group-hover:text-primary transition-colors",
                variant === "compact" ? "text-base" : "text-xl",
              )}
            >
              {person.firstName} {person.lastName}
            </h3>
            {person.birthName && person.birthName !== person.lastName && (
              <p className="text-xs text-muted-foreground truncate">
                Né(e) {person.birthName}
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {person.birthDate && (
              <Badge variant="secondary" className="gap-1.5 py-0.5 px-2 rounded-md text-[11px] font-medium">
                <Calendar className="h-3 w-3 text-muted-foreground" />
                {formatDateFr(person.birthDate)}
              </Badge>
            )}
            {age !== null && (
              <Badge variant="outline" className="py-0.5 px-2 rounded-md text-[11px] font-medium">
                {isDeceased ? `Décédé(e) à ${age} ans` : `${age} ans`}
              </Badge>
            )}
          </div>

          {variant === "detailed" && (
            <div className="pt-2 space-y-1.5 border-t border-border/60 mt-1 text-xs text-muted-foreground">
              {person.birthPlace && (
                <div className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{person.birthPlace}</span>
                </div>
              )}
              {person.occupation && (
                <div className="flex items-center gap-1.5">
                  <Briefcase className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{person.occupation}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )

  if (!showLink) return content

  return (
    <Link href={`/person/${person.id}`} className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-xl">
      {content}
    </Link>
  )
}
