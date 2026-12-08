import { useEffect, useMemo, useState } from "react"
import {
  addDays,
  eachDayOfInterval,
  eachMonthOfInterval,
  format,
  getDay,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  XAxis,
  YAxis,
} from "recharts"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { useAllEntries, useSettings } from "@/db/hooks"
import {
  getDailyWorkedMinutes,
  netDayFlexBalance,
  groupEntriesByDate,
} from "@/lib/flex"
import { useI18n } from "@/hooks/use-i18n"
import { formatLocaleDate, getDateFnsLocale } from "@/lib/date-locale"
import { useTimeGradientColors } from "@/hooks/use-time-gradient"

interface ReportGraphsDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function ReportGraphsDrawer({
  open,
  onOpenChange,
}: ReportGraphsDrawerProps) {
  const { t, locale } = useI18n()
  const settings = useSettings()
  const allEntries = useAllEntries()
  const gradientColors = useTimeGradientColors()
  const todayDate = useMemo(() => new Date(), [])
  const [months, setMonths] = useState<3 | 6 | 12>(12)
  const [interactionsEnabled, setInteractionsEnabled] = useState(!open)

  const [prevOpen, setPrevOpen] = useState(open)
  if (open !== prevOpen) {
    setPrevOpen(open)
    setInteractionsEnabled(!open)
  }

  useEffect(() => {
    if (!open) return
    const timer = setTimeout(() => setInteractionsEnabled(true), 260)
    return () => clearTimeout(timer)
  }, [open])

  const periodStart = useMemo(
    () => startOfMonth(subMonths(todayDate, months - 1)),
    [todayDate, months]
  )
  const firstDate = format(periodStart, "yyyy-MM-dd")
  const today = format(todayDate, "yyyy-MM-dd")
  const byDate = useMemo(() => groupEntriesByDate(allEntries), [allEntries])
  const periodDays = useMemo(
    () =>
      new Map(
        [...byDate].filter(([date]) => date >= firstDate && date <= today)
      ),
    [byDate, firstDate, today]
  )

  const monthChartData = useMemo(() => {
    const monthStarts = eachMonthOfInterval({
      start: periodStart,
      end: startOfMonth(todayDate),
    })

    const totals = new Map<string, number>()
    for (const [date, entries] of periodDays) {
      const month = date.slice(0, 7)
      totals.set(
        month,
        (totals.get(month) ?? 0) + getDailyWorkedMinutes(entries)
      )
    }
    return monthStarts.map((monthDate) => {
      const trackedMinutes = totals.get(format(monthDate, "yyyy-MM")) ?? 0
      return {
        month: formatLocaleDate(monthDate, "LLL", locale),
        hours: Number((trackedMinutes / 60).toFixed(1)),
      }
    })
  }, [locale, periodDays, periodStart, todayDate])

  const weekdayChartData = useMemo(() => {
    const dateLocale = getDateFnsLocale(locale)
    const weekdayTotals = Array.from({ length: 7 }, () => ({
      totalMinutes: 0,
      count: 0,
    }))

    for (const [date, dayEntries] of periodDays) {
      const workedMinutes = getDailyWorkedMinutes(dayEntries)
      if (workedMinutes <= 0) continue
      const dayIndex = getDay(new Date(`${date}T00:00:00`))
      weekdayTotals[dayIndex].totalMinutes += workedMinutes
      weekdayTotals[dayIndex].count += 1
    }

    const weekStart = startOfWeek(new Date(), { locale: dateLocale })
    return Array.from({ length: 7 }).map((_, offset) => {
      const dayDate = addDays(weekStart, offset)
      const dayIndex = getDay(dayDate)
      const totalMinutes = weekdayTotals[dayIndex].totalMinutes
      const count = weekdayTotals[dayIndex].count
      const averageMinutes = count > 0 ? totalMinutes / count : 0

      return {
        day: formatLocaleDate(dayDate, "EEE", locale),
        avgHours: Number((averageMinutes / 60).toFixed(1)),
      }
    })
  }, [periodDays, locale])

  const flexLineData = useMemo(() => {
    let openingBalance = 0
    for (const [date, entries] of byDate) {
      if (date < firstDate)
        openingBalance += netDayFlexBalance(entries, settings)
    }
    const range = eachDayOfInterval({
      start: periodStart,
      end: todayDate,
    })
    const points: Array<{ date: string; flexHours: number }> = []
    range.reduce((runningFlex, day) => {
      const date = format(day, "yyyy-MM-dd")
      const nextFlex =
        runningFlex + netDayFlexBalance(byDate.get(date) ?? [], settings)
      points.push({
        date,
        flexHours: Number((nextFlex / 60).toFixed(2)),
      })
      return nextFlex
    }, openingBalance)
    return points
  }, [byDate, firstDate, periodStart, settings, todayDate])

  const monthChartConfig = {
    hours: {
      label: t("report.hours"),
      color: gradientColors.from,
    },
  } satisfies ChartConfig

  const weekdayChartConfig = {
    avgHours: {
      label: t("report.average"),
      color: gradientColors.to,
    },
  } satisfies ChartConfig

  const flexLineConfig = {
    flexHours: {
      label: t("report.flex"),
      color: gradientColors.from,
    },
  } satisfies ChartConfig

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="mx-auto flex h-[82svh] w-full max-w-md flex-col overflow-hidden">
        <DrawerHeader className="shrink-0 text-left">
          <DrawerTitle>{t("report.graphsTitle")}</DrawerTitle>
          <DrawerDescription>{t("report.graphsDescription")}</DrawerDescription>
          <div
            className="mt-1 flex gap-1 rounded-xl bg-muted p-1"
            role="group"
            aria-label={t("report.period")}
          >
            {([3, 6, 12] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={months === value}
                className="min-h-10 flex-1 rounded-lg text-sm font-medium text-muted-foreground aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-sm"
                onClick={() => setMonths(value)}
              >
                {new Intl.NumberFormat(locale, {
                  style: "unit",
                  unit: "month",
                  unitDisplay: "long",
                }).format(value)}
              </button>
            ))}
          </div>
        </DrawerHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-[calc(env(safe-area-inset-bottom)+12px)]">
          <div
            className={`flex flex-col gap-3 pt-2 ${
              interactionsEnabled ? "" : "pointer-events-none"
            }`}
          >
            <Card className="bg-card/65 backdrop-blur-sm">
              <CardHeader>
                <CardTitle>{t("report.hoursPerMonth")}</CardTitle>
              </CardHeader>
              <CardContent>
                <ChartContainer
                  config={monthChartConfig}
                  className="aspect-auto! h-52 w-full"
                >
                  <BarChart data={monthChartData}>
                    <CartesianGrid vertical={false} />
                    <XAxis dataKey="month" tickLine={false} axisLine={false} />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      width={32}
                      tickFormatter={(value) => `${value}h`}
                    />
                    <ChartTooltip
                      cursor={false}
                      content={
                        <ChartTooltipContent
                          formatter={(value) => `${value}h`}
                        />
                      }
                    />
                    <Bar dataKey="hours" fill="var(--color-hours)" radius={4} />
                  </BarChart>
                </ChartContainer>
              </CardContent>
            </Card>

            <Card className="bg-card/65 backdrop-blur-sm">
              <CardHeader>
                <CardTitle>{t("report.hoursByDayAverage")}</CardTitle>
              </CardHeader>
              <CardContent>
                <ChartContainer
                  config={weekdayChartConfig}
                  className="aspect-auto! h-52 w-full"
                >
                  <BarChart data={weekdayChartData}>
                    <CartesianGrid vertical={false} />
                    <XAxis dataKey="day" tickLine={false} axisLine={false} />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      width={32}
                      tickFormatter={(value) => `${value}h`}
                    />
                    <ChartTooltip
                      cursor={false}
                      content={
                        <ChartTooltipContent
                          formatter={(value) => `${value}h`}
                        />
                      }
                    />
                    <Bar
                      dataKey="avgHours"
                      fill="var(--color-avgHours)"
                      radius={4}
                    />
                  </BarChart>
                </ChartContainer>
              </CardContent>
            </Card>

            <Card className="bg-card/65 backdrop-blur-sm">
              <CardHeader>
                <CardTitle>{t("report.flexEvolution")}</CardTitle>
              </CardHeader>
              <CardContent>
                <ChartContainer
                  config={flexLineConfig}
                  className="aspect-auto! h-56 w-full"
                >
                  <LineChart data={flexLineData}>
                    <CartesianGrid vertical={false} />
                    <XAxis
                      dataKey="date"
                      tickLine={false}
                      axisLine={false}
                      minTickGap={28}
                      tickFormatter={(value) => {
                        const date = new Date(`${value}T00:00:00`)
                        return date.getDate() === 1
                          ? formatLocaleDate(date, "LLL", locale)
                          : ""
                      }}
                    />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      width={36}
                      tickFormatter={(value) => `${value}h`}
                    />
                    <ChartTooltip
                      cursor={false}
                      content={
                        <ChartTooltipContent
                          labelFormatter={(value) =>
                            formatLocaleDate(
                              new Date(`${String(value)}T00:00:00`),
                              "P",
                              locale
                            )
                          }
                          formatter={(value) => `${value}h`}
                        />
                      }
                    />
                    <Line
                      type="monotone"
                      dataKey="flexHours"
                      stroke="var(--color-flexHours)"
                      strokeWidth={2}
                      dot={false}
                    />
                  </LineChart>
                </ChartContainer>
              </CardContent>
            </Card>
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  )
}
