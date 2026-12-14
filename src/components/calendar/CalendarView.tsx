import { useTransition, lazy, Suspense, useMemo, useRef, useState } from "react"
import {
  addDays,
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  getDay,
  getISOWeek,
  eachWeekOfInterval,
  addMonths,
  subMonths,
  isToday,
} from "date-fns"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { useDrag } from "@use-gesture/react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useEntriesInRange, useSettings } from "@/db/hooks"
import { groupEntriesByDate, getRemainingDayMinutes } from "@/lib/flex"
import { cn } from "@/lib/utils"
import { Loading } from "@/components/shared/Loading"
import { hapticTap } from "@/lib/haptics"
import { useI18n } from "@/hooks/use-i18n"
import {
  formatLocaleDate,
  getDateFnsLocale,
  getLocalizedWeekdays,
} from "@/lib/date-locale"

const DayEntrySheet = lazy(() => import("./DayEntrySheet"))

const COLOR_WORK = "#10b981"
const COLOR_FLEX = "#3b82f6"
const COLOR_MISSING = "#ef4444"

function getDotStyle(colors: string[]): React.CSSProperties {
  if (colors.length === 0) return { background: "transparent" }
  if (colors.length === 1) return { background: colors[0] }
  if (colors.length === 2)
    return {
      background: `linear-gradient(45deg, ${colors[0]} 50%, ${colors[1]} 50%)`,
    }
  return {
    background: `linear-gradient(45deg, ${colors[0]} 33.3%, ${colors[1]} 33.3%, ${colors[1]} 66.6%, ${colors[2]} 66.6%)`,
  }
}

const LEGEND_ENTRIES: Array<{ colors: string[]; key: string }> = [
  { colors: [COLOR_WORK], key: "legendFullWork" },
  { colors: [COLOR_WORK, COLOR_FLEX], key: "legendWorkAndFlex" },
  { colors: [COLOR_FLEX], key: "legendFullFlex" },
  { colors: [COLOR_FLEX], key: "legendTimeOff" },
  { colors: [COLOR_MISSING], key: "legendIncomplete" },
  { colors: [COLOR_FLEX, COLOR_MISSING], key: "legendFlexIncomplete" },
  {
    colors: [COLOR_WORK, COLOR_FLEX, COLOR_MISSING],
    key: "legendAllIncomplete",
  },
]

export function CalendarView() {
  const { t, locale } = useI18n()
  const [opening, startOpening] = useTransition()
  const [currentMonth, setCurrentMonth] = useState(new Date())
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [legendOpen, setLegendOpen] = useState(false)

  const settings = useSettings()
  const monthStart = startOfMonth(currentMonth)
  const monthEnd = endOfMonth(currentMonth)
  const entries = useEntriesInRange(
    format(addDays(monthStart, -1), "yyyy-MM-dd"),
    format(addDays(monthEnd, 1), "yyyy-MM-dd")
  )
  const days = useMemo(
    () =>
      eachDayOfInterval({
        start: startOfMonth(currentMonth),
        end: endOfMonth(currentMonth),
      }).map((day) => ({
        day,
        dateStr: format(day, "yyyy-MM-dd"),
        label: formatLocaleDate(day, "PPPP", locale),
      })),
    [currentMonth, locale]
  )
  const weekdays = useMemo(() => getLocalizedWeekdays(locale), [locale])
  const weekStartsOn = getDateFnsLocale(locale).options?.weekStartsOn ?? 1

  const startDayOfWeek = getDay(monthStart)
  const emptyDays = (startDayOfWeek - weekStartsOn + 7) % 7

  const markers = useMemo(() => {
    const byDate = new Map<string, string[]>()
    if (!entries) return byDate
    for (const [date, dayEntries] of groupEntriesByDate(entries)) {
      const work = dayEntries.some(
        (e) => e.type === "manual" || e.type === "timer"
      )
      const flex = dayEntries.some((e) => e.type === "flex")
      if (!work && !flex) continue
      const complete = getRemainingDayMinutes(dayEntries, settings) === 0
      const colors = []
      if (work && (complete || flex)) colors.push(COLOR_WORK)
      if (flex) colors.push(COLOR_FLEX)
      if (!complete) colors.push(COLOR_MISSING)
      byDate.set(date, colors)
    }
    return byDate
  }, [entries, settings])

  function fullFlexDay(day: Date) {
    const colors = markers.get(format(day, "yyyy-MM-dd"))
    return colors?.length === 1 && colors[0] === COLOR_FLEX
  }

  const calendarArea = useRef<HTMLDivElement>(null)
  useDrag(
    ({ last, movement: [mx], velocity: [vx], direction: [dx] }) => {
      if (!last) return
      const swipe = Math.abs(mx) > 60 || vx > 0.4
      if (!swipe) return
      hapticTap()
      setCurrentMonth(
        dx > 0 ? subMonths(currentMonth, 1) : addMonths(currentMonth, 1)
      )
    },
    { target: calendarArea, axis: "x", filterTaps: true }
  )

  return (
    <div className="view-enter flex min-h-0 flex-1 overflow-hidden">
      <div
        className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden px-4 pt-6"
        ref={calendarArea}
      >
        <div className="flex items-center justify-between">
          <Button
            variant="ghost"
            size="icon"
            className="size-11"
            onPointerDown={hapticTap}
            onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
          >
            <ChevronLeft />
          </Button>
          <h2 className="text-lg font-semibold tracking-tight">
            {formatLocaleDate(currentMonth, "LLLL yyyy", locale)}
          </h2>
          <Button
            variant="ghost"
            size="icon"
            className="size-11"
            onPointerDown={hapticTap}
            onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
          >
            <ChevronRight />
          </Button>
        </div>

        <div className="min-h-0 overflow-y-auto p-0.5">
          <div
            className={cn(
              "relative grid gap-1",
              settings.showWeekNumbers
                ? "grid-cols-[2rem_repeat(7,minmax(0,1fr))]"
                : "grid-cols-7"
            )}
          >
            {settings.showWeekNumbers && (
              <>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 right-0 col-start-1 col-end-2 w-px bg-border/60"
                />
                <span className="py-1 pr-1 text-center text-xs font-medium text-muted-foreground">
                  {t("calendar.weekShort")}
                </span>
                {eachWeekOfInterval(
                  { start: monthStart, end: monthEnd },
                  { weekStartsOn }
                ).map((week, index) => (
                  <span
                    key={week.getTime()}
                    style={{ gridRow: index + 2, gridColumn: 1 }}
                    className="self-start py-2 pr-1 text-center text-sm leading-5 text-muted-foreground tabular-nums"
                  >
                    <span aria-hidden="true">{getISOWeek(week)}</span>
                    <span className="sr-only">
                      {t("timer.weekNumber", { week: getISOWeek(week) })}
                    </span>
                  </span>
                ))}
              </>
            )}
            {weekdays.map((day) => (
              <div
                key={day}
                className="py-1 text-center text-xs font-medium text-muted-foreground"
              >
                {day}
              </div>
            ))}

            {Array.from({ length: emptyDays }).map((_, i) => (
              <div key={`empty-${i}`} />
            ))}

            {days.map(({ day, dateStr, label }) => {
              const colors = markers.get(dateStr) ?? []
              const fullFlex = colors.length === 1 && colors[0] === COLOR_FLEX
              const joinsPrevious = fullFlex && fullFlexDay(addDays(day, -1))
              const joinsNext = fullFlex && fullFlexDay(addDays(day, 1))
              const today = isToday(day)

              return (
                <button
                  key={dateStr}
                  aria-label={label}
                  onClick={() => startOpening(() => setSelectedDate(dateStr))}
                  className={cn(
                    "relative flex flex-col items-center gap-0.5 rounded-lg py-2 transition-[color,background-color,scale] motion-safe:active:scale-95",
                    today && "bg-primary/10",
                    selectedDate === dateStr && "ring-2 ring-primary"
                  )}
                >
                  <span
                    className={cn("text-sm tabular-nums", today && "font-bold")}
                  >
                    {day.getDate()}
                  </span>
                  <span
                    className="relative flex h-2 w-full justify-center"
                    aria-hidden="true"
                  >
                    {(joinsPrevious || joinsNext) && (
                      <span
                        className={cn(
                          "absolute top-1/2 h-0.5 -translate-y-1/2 opacity-65",
                          joinsPrevious ? "-left-0.5" : "left-1/2",
                          joinsNext ? "-right-0.5" : "right-1/2"
                        )}
                        style={{ backgroundColor: COLOR_FLEX }}
                      />
                    )}
                    <span
                      className="relative size-2 rounded-full"
                      style={getDotStyle(colors)}
                    />
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        <div className="flex shrink-0 justify-center">
          <button
            className="min-h-11 px-3 text-xs text-muted-foreground underline-offset-2 hover:text-muted-foreground hover:underline"
            onClick={() => setLegendOpen(true)}
          >
            {t("calendar.legendLink")}
          </button>
        </div>

        <Dialog open={legendOpen} onOpenChange={setLegendOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t("calendar.legendTitle")}</DialogTitle>
            </DialogHeader>
            <div className="flex flex-col gap-4 pt-1">
              {LEGEND_ENTRIES.map(({ colors, key }) => (
                <div key={key} className="flex items-center gap-4">
                  {key === "legendTimeOff" ? (
                    <span
                      aria-hidden="true"
                      className="relative flex h-2 w-7 shrink-0 items-center justify-between"
                      style={{ color: COLOR_FLEX }}
                    >
                      <span className="absolute inset-x-0 h-0.5 bg-current opacity-65" />
                      <span className="size-2 rounded-full bg-current" />
                      <span className="size-2 rounded-full bg-current" />
                    </span>
                  ) : (
                    <span
                      className="size-7 shrink-0 rounded-full"
                      style={getDotStyle(colors)}
                    />
                  )}
                  <span className="text-sm text-muted-foreground">
                    {t(`calendar.${key}`)}
                  </span>
                </div>
              ))}
            </div>
          </DialogContent>
        </Dialog>

        {opening && <Loading />}
        <Suspense fallback={null}>
          {selectedDate && (
            <DayEntrySheet
              key={`${selectedDate}:${settings.defaultStartTime}:${settings.defaultEndTime}`}
              date={selectedDate}
              onClose={() => setSelectedDate(null)}
            />
          )}
        </Suspense>
      </div>
    </div>
  )
}
