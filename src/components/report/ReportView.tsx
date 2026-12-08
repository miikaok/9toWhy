import { lazy, Suspense, useMemo, useState } from "react"
import { format, startOfWeek, endOfWeek, addMonths, subMonths } from "date-fns"
import { ChevronLeft, ChevronRight, Download } from "lucide-react"
import { motion } from "framer-motion"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { db } from "@/db"
import { Button } from "@/components/ui/button"
import { MonthSummary } from "./MonthSummary"
import { DailyBreakdown } from "./DailyBreakdown"
import { useEntriesInRange, useEntriesForMonth, useSettings } from "@/db/hooks"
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
  const [currentMonth, setCurrentMonth] = useState(new Date())
  const [graphsOpen, setGraphsOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [exportError, setExportError] = useState(false)
  const settings = useSettings()
  const entries = useEntriesForMonth(
    currentMonth.getFullYear(),
    currentMonth.getMonth() + 1
  )

  const days = useMemo(() => {
    return Array.from(groupEntriesByDate(entries), ([date, rows]) =>
      getDaySummary(date, rows, settings)
    )
      .filter((day) => day.hasEntries)
      .sort((a, b) => b.date.localeCompare(a.date))
  }, [entries, settings])

  const totalMinutes = days.reduce((sum, d) => sum + d.workedMinutes, 0)
  const daysWorked = days.length
  const averageMinutes =
    daysWorked > 0 ? Math.round(totalMinutes / daysWorked) : 0
  const weeklyTargetMinutes = settings.totalWorkMinutes * 5
  const weekOptions = { locale: getDateFnsLocale(locale) }
  const weeklyEntries = useEntriesInRange(
    format(startOfWeek(currentMonth, weekOptions), "yyyy-MM-dd"),
    format(endOfWeek(currentMonth, weekOptions), "yyyy-MM-dd")
  )
  const weeklyWorkedMinutes = useMemo(
    () => getDailyWorkedMinutes(weeklyEntries),
    [weeklyEntries]
  )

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
    <motion.div
      key="report"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden px-4 pt-6"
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
      <div className="flex shrink-0 flex-col gap-2">
        <Button
          className="min-h-11 w-full"
          variant="secondary"
          onPointerDown={hapticTap}
          onClick={() => setGraphsOpen(true)}
        >
          {t("report.showGraphs")}
        </Button>
        <Button
          className="min-h-11 w-full"
          variant="outline"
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
      <Suspense fallback={null}>
        <ReportGraphsDrawer open={graphsOpen} onOpenChange={setGraphsOpen} />
      </Suspense>
    </motion.div>
  )
}
