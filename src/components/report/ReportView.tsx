import { useTransition, lazy, Suspense, useMemo, useState } from "react"
import {
  format,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  addMonths,
  subMonths,
} from "date-fns"
import { ChevronLeft, ChevronRight, Download } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { db } from "@/db"
import { Loading } from "@/components/shared/Loading"
import { Button } from "@/components/ui/button"
import { MonthSummary } from "./MonthSummary"
import { DailyBreakdown } from "./DailyBreakdown"
import { useEntriesInRange, useSettings } from "@/db/hooks"
import {
  getDailyWorkedMinutes,
  getDaySummary,
  groupEntriesByDate,
} from "@/lib/flex"
import { hapticTap } from "@/lib/haptics"
import { useI18n } from "@/hooks/use-i18n"
import { formatLocaleDate, getDateFnsLocale } from "@/lib/date-locale"

const ReportGraphsDrawer = lazy(() =>
  import("./ReportGraphsDrawer").then((m) => ({
    default: m.ReportGraphsDrawer,
  }))
)

export function ReportView() {
  const { locale, t } = useI18n()
  const [opening, startOpening] = useTransition()
  const [currentMonth, setCurrentMonth] = useState(new Date())
  // Defer Recharts until first open. Keep the chosen period across closes.
  const [graphsOpen, setGraphsOpen] = useState<boolean | null>(null)
  const [exportOpen, setExportOpen] = useState(false)
  const [exportError, setExportError] = useState(false)
  const settings = useSettings()
  const weekOptions = { locale: getDateFnsLocale(locale) }
  const weekStart = format(startOfWeek(currentMonth, weekOptions), "yyyy-MM-dd")
  const weekEnd = format(endOfWeek(currentMonth, weekOptions), "yyyy-MM-dd")
  const monthStart = format(startOfMonth(currentMonth), "yyyy-MM-dd")
  const monthEnd = format(endOfMonth(currentMonth), "yyyy-MM-dd")
  // The selected week may include days outside the report month.
  const entries = useEntriesInRange(
    weekStart < monthStart ? weekStart : monthStart,
    weekEnd > monthEnd ? weekEnd : monthEnd
  )
  const days = useMemo(() => {
    if (!entries) return []
    const monthly = entries.filter(
      (row) => row.date >= monthStart && row.date <= monthEnd
    )
    return Array.from(groupEntriesByDate(monthly), ([date, rows]) =>
      getDaySummary(date, rows, settings)
    )
      .filter((day) => day.hasEntries)
      .sort((a, b) => b.date.localeCompare(a.date))
  }, [entries, settings, monthStart, monthEnd])

  const weeklyWorkedMinutes = useMemo(
    () =>
      getDailyWorkedMinutes(
        entries?.filter(
          (row) => row.date >= weekStart && row.date <= weekEnd
        ) ?? []
      ),
    [entries, weekStart, weekEnd]
  )
  const totalMinutes = days.reduce((sum, d) => sum + d.workedMinutes, 0)
  const daysWorked = days.length
  const averageMinutes =
    daysWorked > 0 ? Math.round(totalMinutes / daysWorked) : 0
  const weeklyTargetMinutes = settings.totalWorkMinutes * 5

  async function downloadReport(all: boolean) {
    try {
      const { exportAllHours, exportMonthReport } = await import("@/lib/excel")
      if (all) {
        const rows = await db.workEntries.orderBy("date").toArray()
        exportAllHours(
          rows,
          [
            t("report.excelColDate"),
            t("report.excelColStart") + " (UTC)",
            t("report.excelColEnd") + " (UTC)",
            t("report.entryType"),
            t("report.durationMinutes"),
            t("report.note"),
          ],
          t("report.excelSheetName"),
          {
            manual: t("entryType.manual"),
            timer: t("entryType.timer"),
            flex: t("entryType.flex"),
            import: t("entryType.import"),
          }
        )
      } else {
        const labels = {
          title: t("report.excelTitle"),
          sheetName: t("report.excelSheetName"),
          colDate: t("report.excelColDate"),
          colStart: t("report.excelColStart"),
          colEnd: t("report.excelColEnd"),
          colBreaks: t("report.excelColBreaks"),
          colWorked: t("report.excelColWorked"),
          colFlexApplied: t("report.excelColFlexApplied"),
          colTarget: t("report.excelColTarget"),
          colBalance: t("report.excelColBalance"),
          rowMonthlyTotal: t("report.excelRowMonthlyTotal"),
          rowDaysWorked: t("report.excelRowDaysWorked"),
          rowTargetPerDay: t("report.excelRowTargetPerDay"),
        }
        exportMonthReport(days, settings, currentMonth, locale, labels)
      }
      setExportOpen(false)
    } catch {
      setExportError(true)
    }
  }

  return (
    <div className="view-enter flex min-h-0 flex-1 flex-col gap-4 overflow-hidden px-4 pt-6">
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

      {entries ? (
        <>
          <MonthSummary
            totalMinutes={totalMinutes}
            averageMinutes={averageMinutes}
            daysWorked={daysWorked}
            weeklyWorkedMinutes={weeklyWorkedMinutes}
            weeklyTargetMinutes={weeklyTargetMinutes}
          />

          <div className="min-h-0 flex-1">
            <DailyBreakdown days={days} settings={settings} />
          </div>
        </>
      ) : (
        <div className="flex-1" aria-busy="true" />
      )}
      <div className="flex shrink-0 flex-col gap-2">
        <Button
          className="min-h-11 w-full"
          variant="secondary"
          onPointerDown={hapticTap}
          onClick={() => startOpening(() => setGraphsOpen(true))}
        >
          {t("report.showGraphs")}
        </Button>
        <Button
          className="min-h-11 w-full"
          variant="outline"
          disabled={!entries}
          onPointerDown={hapticTap}
          onClick={() => {
            setExportError(false)
            setExportOpen(true)
          }}
        >
          <Download className="size-4" />
          {t("report.exportExcel")}
        </Button>
      </div>
      <Dialog open={exportOpen} onOpenChange={setExportOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("report.exportExcel")}</DialogTitle>
          </DialogHeader>
          <Button variant="outline" onClick={() => void downloadReport(false)}>
            {formatLocaleDate(currentMonth, "LLLL yyyy", locale)}
          </Button>
          <Button onClick={() => void downloadReport(true)}>
            {t("report.exportAll")}
          </Button>
          {exportError && (
            <p role="alert" className="text-sm text-destructive">
              {t("settings.data.exportError")}
            </p>
          )}
        </DialogContent>
      </Dialog>
      {opening && <Loading />}
      <Suspense fallback={null}>
        {graphsOpen !== null && (
          <ReportGraphsDrawer open={graphsOpen} onOpenChange={setGraphsOpen} />
        )}
      </Suspense>
    </div>
  )
}
