"use client"

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { formatFCFA } from "@/lib/treasury-utils"
import { TrendingUp, PieChart as PieChartIcon } from "lucide-react"

interface MonthlyFlowPoint {
  label: string
  entrees: number
  sorties: number
}

interface EventBreakdownPoint {
  name: string
  value: number
}

interface TreasuryChartsProps {
  monthlyFlow: MonthlyFlowPoint[]
  eventBreakdown: EventBreakdownPoint[]
}

const PIE_COLORS = [
  "#1e3a5f", // Royal Navy
  "#d97706", // Warm Gold
  "#c2410c", // Terracotta
  "#0369a1", // Sapphire Blue
  "#7c3aed", // Plum
  "#be123c", // Crimson
]

export function TreasuryCharts({ monthlyFlow, eventBreakdown }: TreasuryChartsProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Monthly Cashflow */}
      <Card className="lg:col-span-7 glass border-border/50 rounded-[2rem] shadow-premium">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle className="font-serif text-2xl font-black flex items-center gap-2.5">
                <TrendingUp className="h-5 w-5 text-primary" />
                Flux Financiers Mensuels
              </CardTitle>
              <CardDescription className="mt-1">
                Comparaison des cotisations encaissées et des aides décaissées (F CFA)
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-4">
          {monthlyFlow.length === 0 ? (
            <div className="h-72 flex items-center justify-center text-sm text-muted-foreground">
              Aucune donnée mensuelle enregistrée pour le moment.
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyFlow} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                  <YAxis
                    tick={{ fontSize: 12 }}
                    tickFormatter={(v) => `${Math.round(v / 1000)}k`}
                  />
                  <Tooltip
                    formatter={(value: number, name: string) => [
                      formatFCFA(value),
                      name === "entrees" ? "Cotisations reçues" : "Dépenses événements",
                    ]}
                    contentStyle={{
                      borderRadius: "1rem",
                      border: "1px solid rgba(0,0,0,0.08)",
                      boxShadow: "0 10px 25px rgba(0,0,0,0.08)",
                    }}
                  />
                  <Legend
                    formatter={(value) =>
                      value === "entrees" ? "Cotisations reçues" : "Dépenses événements"
                    }
                  />
                  <Bar
                    dataKey="entrees"
                    fill="#1e3a5f"
                    radius={[10, 10, 0, 0]}
                    maxBarSize={42}
                  />
                  <Bar
                    dataKey="sorties"
                    fill="#d97706"
                    radius={[10, 10, 0, 0]}
                    maxBarSize={42}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Expenses by Event Type */}
      <Card className="lg:col-span-5 glass border-border/50 rounded-[2rem] shadow-premium">
        <CardHeader className="pb-2">
          <CardTitle className="font-serif text-2xl font-black flex items-center gap-2.5">
            <PieChartIcon className="h-5 w-5 text-accent" />
            Dépenses par Événement
          </CardTitle>
          <CardDescription className="mt-1">
            Répartition transparente des sommes versées aux membres
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4">
          {eventBreakdown.length === 0 ? (
            <div className="h-72 flex flex-col items-center justify-center text-center px-4 text-sm text-muted-foreground">
              <p className="font-semibold text-foreground/80">Aucune dépense enregistrée</p>
              <p className="text-xs mt-1">
                Dès qu&apos;un événement familial (mariage, baptême, décès...) est financé, sa part apparaît ici.
              </p>
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={eventBreakdown}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="45%"
                    innerRadius={52}
                    outerRadius={84}
                    paddingAngle={4}
                  >
                    {eventBreakdown.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: number) => [formatFCFA(value), "Montant versé"]}
                    contentStyle={{
                      borderRadius: "1rem",
                      border: "1px solid rgba(0,0,0,0.08)",
                    }}
                  />
                  <Legend verticalAlign="bottom" height={36} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
