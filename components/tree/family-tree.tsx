"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import * as f3 from "family-chart"
import "family-chart/styles/family-chart.css"
import { toPng } from "html-to-image"
import { toast } from "sonner"
import type { Person } from "@/lib/types"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  ArrowDownUp,
  ArrowLeftRight,
  Download,
  ExternalLink,
  Maximize2,
  Users,
} from "lucide-react"

interface FamilyTreeProps {
  rootPerson: Person
  allPersons: Map<string, Person>
  initialGenerations?: number
}

function buildFamilyChartData(persons: Person[]): f3.Data {
  const childrenByParent = new Map<string, Set<string>>()
  const spousesByPerson = new Map<string, Set<string>>()

  for (const p of persons) {
    if (p.fatherId) {
      if (!childrenByParent.has(p.fatherId)) childrenByParent.set(p.fatherId, new Set())
      childrenByParent.get(p.fatherId)!.add(p.id)
    }
    if (p.motherId) {
      if (!childrenByParent.has(p.motherId)) childrenByParent.set(p.motherId, new Set())
      childrenByParent.get(p.motherId)!.add(p.id)
    }
    if (p.spouseId) {
      if (!spousesByPerson.has(p.id)) spousesByPerson.set(p.id, new Set())
      spousesByPerson.get(p.id)!.add(p.spouseId)

      if (!spousesByPerson.has(p.spouseId)) spousesByPerson.set(p.spouseId, new Set())
      spousesByPerson.get(p.spouseId)!.add(p.id)
    }
    // Also infer spouse relationship if two people share a child
    if (p.fatherId && p.motherId) {
      if (!spousesByPerson.has(p.fatherId)) spousesByPerson.set(p.fatherId, new Set())
      spousesByPerson.get(p.fatherId)!.add(p.motherId)
      if (!spousesByPerson.has(p.motherId)) spousesByPerson.set(p.motherId, new Set())
      spousesByPerson.get(p.motherId)!.add(p.fatherId)
    }
  }

  return persons.map((p) => {
    const parents: string[] = []
    if (p.fatherId) parents.push(p.fatherId)
    if (p.motherId) parents.push(p.motherId)

    const birthYear = p.birthDate ? new Date(p.birthDate).getFullYear() : null
    const deathYear = p.deathDate ? new Date(p.deathDate).getFullYear() : null
    const lifeSpan = birthYear
      ? deathYear
        ? `${birthYear} – ${deathYear}`
        : `Né(e) en ${birthYear}`
      : ""

    const gender: "M" | "F" = p.gender === "FEMALE" ? "F" : "M"

    return {
      id: p.id,
      data: {
        gender,
        "first name": p.firstName,
        "last name": p.lastName,
        birthday: lifeSpan,
        avatar: p.photoUrl || undefined,
      },
      rels: {
        parents,
        spouses: Array.from(spousesByPerson.get(p.id) || []),
        children: Array.from(childrenByParent.get(p.id) || []),
      },
    }
  })
}

export function FamilyTree({ rootPerson, allPersons }: FamilyTreeProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const chartRef = useRef<ReturnType<typeof f3.createChart> | null>(null)
  const [focusedId, setFocusedId] = useState<string>(rootPerson.id)
  const [orientation, setOrientation] = useState<"vertical" | "horizontal">("vertical")
  const [isExporting, setIsExporting] = useState(false)

  const personsList = useMemo(() => {
    const list = Array.from(allPersons.values())
    return list.sort((a, b) =>
      `${a.lastName} ${a.firstName}`.localeCompare(`${b.lastName} ${b.firstName}`, "fr")
    )
  }, [allPersons])

  const chartData = useMemo(() => buildFamilyChartData(personsList), [personsList])

  const focusedPerson = allPersons.get(focusedId) || rootPerson

  useEffect(() => {
    const el = containerRef.current
    if (!el || chartData.length === 0) return

    el.innerHTML = ""

    const chart = f3
      .createChart(el, chartData)
      .setTransitionTime(500)
      .setCardXSpacing(250)
      .setCardYSpacing(155)
      .setShowSiblingsOfMain(true)

    if (orientation === "horizontal") {
      chart.setOrientationHorizontal()
    } else {
      chart.setOrientationVertical()
    }

    const card = chart
      .setCardHtml()
      .setStyle("imageCircleRect")
      .setCardDisplay([["first name", "last name"], ["birthday"]])
      .setOnHoverPathToMain()

    card.setOnCardClick((e: MouseEvent, d: { data: { id: string } }) => {
      card.onCardClickDefault(e, d as never)
      if (d?.data?.id) {
        setFocusedId(d.data.id)
      }
    })

    chart.updateMainId(focusedId)
    chart.updateTree({ initial: true, tree_position: "fit" })
    chartRef.current = chart

    return () => {
      el.innerHTML = ""
      chartRef.current = null
    }
  }, [chartData, orientation])

  function handleSelectFocus(personId: string) {
    setFocusedId(personId)
    if (chartRef.current) {
      chartRef.current.updateMainId(personId)
      chartRef.current.updateTree({ tree_position: "main_to_middle" })
    }
  }

  function handleFitView() {
    if (chartRef.current) {
      chartRef.current.updateTree({ tree_position: "fit" })
    }
  }

  async function handleExportPng() {
    if (!containerRef.current) return
    setIsExporting(true)
    try {
      const dataUrl = await toPng(containerRef.current, {
        backgroundColor: "#faf8f5",
        pixelRatio: 2,
      })
      const link = document.createElement("a")
      link.download = `arbre-genealogique-agora-jindo.png`
      link.href = dataUrl
      link.click()
      toast.success("Arbre généalogique exporté en PNG HD !")
    } catch {
      toast.error("Impossible d'exporter l'image de l'arbre.")
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] w-full bg-background">
      {/* Clean Top Toolbar */}
      <div className="border-b border-border bg-card px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <span className="h-8 w-8 rounded-lg bg-emerald-500/12 text-primary flex items-center justify-center">
              <Users className="h-4 w-4" />
            </span>
            <span>{personsList.length} membres</span>
          </div>

          <div className="h-5 w-px bg-border hidden sm:block" />

          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground hidden md:inline">
              Centrer sur :
            </span>
            <Select value={focusedId} onValueChange={handleSelectFocus}>
              <SelectTrigger className="w-52 h-9 rounded-lg text-sm font-medium bg-background">
                <SelectValue placeholder="Choisir un membre" />
              </SelectTrigger>
              <SelectContent>
                {personsList.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.firstName} {p.lastName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Link href={`/person/${focusedPerson.id}`}>
            <Button variant="outline" size="sm" className="h-9 rounded-lg gap-1.5 font-medium">
              <ExternalLink className="h-3.5 w-3.5 text-primary" />
              Fiche de {focusedPerson.firstName}
            </Button>
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-border bg-background p-0.5">
            <Button
              type="button"
              size="sm"
              variant={orientation === "vertical" ? "default" : "ghost"}
              onClick={() => setOrientation("vertical")}
              className="h-8 px-3 rounded-md text-xs font-semibold gap-1.5"
            >
              <ArrowDownUp className="h-3.5 w-3.5" />
              Vertical
            </Button>
            <Button
              type="button"
              size="sm"
              variant={orientation === "horizontal" ? "default" : "ghost"}
              onClick={() => setOrientation("horizontal")}
              className="h-8 px-3 rounded-md text-xs font-semibold gap-1.5"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              Horizontal
            </Button>
          </div>

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleFitView}
            className="h-9 rounded-lg gap-1.5 text-xs font-semibold"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            Ajuster
          </Button>

          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={isExporting}
            onClick={handleExportPng}
            className="h-9 rounded-lg gap-1.5 text-xs font-semibold"
          >
            <Download className="h-3.5 w-3.5 text-primary" />
            {isExporting ? "Export..." : "PNG HD"}
          </Button>
        </div>
      </div>

      {/* Family-Chart Canvas */}
      <div className="relative flex-1 w-full overflow-hidden bg-[#faf8f5] dark:bg-[#0b1120]">
        <div
          ref={containerRef}
          id="FamilyChart"
          className="f3 w-full h-full"
          style={
            {
              "--female-color": "#be185d",
              "--male-color": "#047857",
              "--genderless-color": "#475569",
              "--background-color": "transparent",
              "--text-color": "#0f172a",
            } as React.CSSProperties
          }
        />
      </div>
    </div>
  )
}
