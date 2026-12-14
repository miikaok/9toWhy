import { memo } from "react"
import { VirtualRows } from "@/components/shared/VirtualRows"
import { DurationDisplay } from "@/components/shared/DurationDisplay"
import type { WorkEntry } from "@/db"
import { useI18n } from "@/hooks/use-i18n"
import { formatLocaleDate } from "@/lib/date-locale"

export default memo(function TodayEntries({
  dayEntryRows,
}: {
  dayEntryRows: WorkEntry[]
}) {
  const { t, locale } = useI18n()
  return (
    <VirtualRows
      rows={dayEntryRows}
      estimatedHeight={20}
      className="max-h-24 border-t border-border pt-2 pr-1"
    >
      {(row) => (
        <div className="flex items-center justify-between pb-1 text-xs">
          <span className="truncate text-muted-foreground">
            {formatLocaleDate(new Date(row.startTime), "HH:mm", locale)}–
            {formatLocaleDate(new Date(row.endTime), "HH:mm", locale)} ·{" "}
            {t(`entryType.${row.type}`)}
          </span>
          <DurationDisplay
            minutes={row.duration}
            className="shrink-0 text-foreground/90"
          />
        </div>
      )}
    </VirtualRows>
  )
})
