import { useMemo, useState } from "react"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import type { WorkEntry } from "@/db"
import { Loading } from "@/components/shared/Loading"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ClockInput } from "@/components/ui/clock-input"
import { DayDetail, type EditResult } from "./DayDetail"
import {
  useFlexBeforeDate,
  useEntriesForDate,
  useSettings,
  addWorkEntry,
  updateWorkEntry,
} from "@/db/hooks"
import {
  getDailyFlexUsed,
  getDailyWorkedMinutes,
  getRemainingDayMinutes,
} from "@/lib/flex"
import {
  dateTimeToIso,
  formatDuration,
  hasOverlap,
  roundDuration,
} from "@/lib/time"
import { hapticSuccess, hapticTap } from "@/lib/haptics"
import { useI18n } from "@/hooks/use-i18n"
import { useToast } from "@/hooks/use-toast"
import { formatLocaleDate } from "@/lib/date-locale"

interface DayEntrySheetProps {
  date: string
  onClose: () => void
}

export default function DayEntrySheet(props: DayEntrySheetProps) {
  const settings = useSettings()
  const entries = useEntriesForDate(props.date)
  const openingFlex = useFlexBeforeDate(props.date, settings)
  if (!entries) return <Loading />
  return <DayEditor {...props} entries={entries} openingFlex={openingFlex} />
}

function DayEditor({
  date,
  onClose,
  entries,
  openingFlex,
}: DayEntrySheetProps & {
  entries: WorkEntry[]
  openingFlex: number | undefined
}) {
  const { t, locale } = useI18n()
  const settings = useSettings()
  const [customStartTime, setCustomStartTime] = useState<string | null>(null)
  const [customEndTime, setCustomEndTime] = useState<string | null>(null)
  const [note, setNote] = useState("")
  const { showToast, toast } = useToast()
  const startTime = customStartTime ?? settings.defaultStartTime
  const endTime = customEndTime ?? settings.defaultEndTime

  const dateLabel = useMemo(
    () =>
      formatLocaleDate(new Date(`${date}T00:00:00`), "cccc, d LLLL", locale),
    [date, locale]
  )
  const visibleEntries = useMemo(
    () => entries.filter((e) => e.type !== "import"),
    [entries]
  )
  const worked = getDailyWorkedMinutes(entries)
  const workedNonFlex = getDailyWorkedMinutes(
    entries.filter((e) => e.type !== "flex")
  )
  const workedFlex = getDailyFlexUsed(entries, settings)
  const remaining = getRemainingDayMinutes(entries, settings)
  const importedThisDay = entries
    .filter((e) => e.type === "import")
    .reduce((sum, e) => sum + e.duration, 0)
  const spendableDuration = remaining
  const canUseFlex = spendableDuration > 0
  const canAutoFill = entries.length > 0 && remaining > 0

  const showOverlapWarning = () => {
    showToast(t("calendar.overlapToast"))
  }

  const handleAddManual = async () => {
    const start = dateTimeToIso(date, startTime)
    const end = dateTimeToIso(date, endTime)
    const rawMinutes =
      (new Date(end).getTime() - new Date(start).getTime()) / 60000
    const rounded = roundDuration(
      Math.max(rawMinutes, 0),
      settings.roundToMinutes
    )
    if (rounded <= 0) {
      showToast(t("calendar.invalidRangeToast"))
      return
    }
    if (hasOverlap(start, end, entries)) {
      showOverlapWarning()
      return
    }
    hapticSuccess()
    await addWorkEntry({
      date,
      startTime: start,
      endTime: end,
      duration: rounded,
      type: "manual",
      note,
    })
    setNote("")
  }

  const handleUseFlex = async () => {
    const start = dateTimeToIso(date, startTime)
    const end = dateTimeToIso(date, endTime)
    if (hasOverlap(start, end, entries)) {
      showOverlapWarning()
      return
    }
    const rawMinutes =
      (new Date(end).getTime() - new Date(start).getTime()) / 60000
    const requestedDuration = roundDuration(
      Math.max(rawMinutes, 0),
      settings.roundToMinutes
    )
    if (requestedDuration <= 0) {
      showToast(t("calendar.invalidRangeToast"))
      return
    }
    hapticSuccess()
    await addWorkEntry({
      date,
      startTime: start,
      endTime: end,
      duration: requestedDuration,
      type: "flex",
      note: t("calendar.usedFlexNote"),
    })
  }

  const handleAutoFillFlex = async () => {
    if (remaining <= 0) return
    const duration = remaining
    const latestEndMs = entries.reduce((latest, entry) => {
      const ms = new Date(entry.endTime).getTime()
      return ms > latest ? ms : latest
    }, 0)
    const startMs =
      latestEndMs > 0 ? latestEndMs : new Date(`${date}T00:00:00`).getTime()
    const startIso = new Date(startMs).toISOString()
    const endIso = new Date(startMs + duration * 60000).toISOString()
    hapticSuccess()
    await addWorkEntry({
      date,
      startTime: startIso,
      endTime: endIso,
      duration,
      type: "flex",
      note: t("calendar.autoFilledFlexNote"),
    })
  }

  const handleSaveEdit = async (
    id: number,
    startIso: string,
    endIso: string
  ): Promise<EditResult> => {
    const rawMinutes =
      (new Date(endIso).getTime() - new Date(startIso).getTime()) / 60000
    const rounded = roundDuration(
      Math.max(rawMinutes, 0),
      settings.roundToMinutes
    )
    if (rounded <= 0) {
      showToast(t("calendar.invalidRangeToast"))
      return "invalid"
    }
    if (hasOverlap(startIso, endIso, entries, id)) {
      showOverlapWarning()
      return "overlap"
    }
    hapticSuccess()
    await updateWorkEntry(id, {
      startTime: startIso,
      endTime: endIso,
      duration: rounded,
    })
    return "ok"
  }

  return (
    <Drawer
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DrawerContent className="mx-auto flex h-[78svh] w-full max-w-md flex-col overflow-hidden">
        <DrawerHeader className="shrink-0">
          <DrawerTitle>{dateLabel}</DrawerTitle>
          <DrawerDescription>{t("calendar.manageEntries")}</DrawerDescription>
        </DrawerHeader>

        {/* Fixed controls — never scroll */}
        <div className="flex shrink-0 flex-col gap-3 px-4">
          <div className="flex items-start gap-2">
            <div className="flex flex-1 flex-col gap-1">
              <label className="text-xs text-muted-foreground">
                {t("calendar.start")}
              </label>
              <ClockInput
                label={t("calendar.start")}
                value={startTime}
                onChange={setCustomStartTime}
              />
            </div>
            <div className="flex flex-1 flex-col gap-1">
              <label className="text-xs text-muted-foreground">
                {t("calendar.end")}
              </label>
              <ClockInput
                label={t("calendar.end")}
                value={endTime}
                onChange={setCustomEndTime}
              />
            </div>
          </div>
          <Input
            placeholder={t("calendar.optionalNote")}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <div className="flex gap-2">
            <Button
              className="flex-1"
              onClick={handleAddManual}
              onPointerDown={hapticTap}
            >
              {t("calendar.addEntry")}
            </Button>
            <Button
              className="flex-1"
              variant="secondary"
              disabled={!canUseFlex}
              onClick={handleUseFlex}
              onPointerDown={hapticTap}
            >
              {t("calendar.useFlexTime")}
            </Button>
          </div>
          {canAutoFill && (
            <Button
              variant="outline"
              onClick={handleAutoFillFlex}
              onPointerDown={hapticTap}
            >
              {t("calendar.autoFillFlex")}
            </Button>
          )}

          {/* Flex info row */}
          <div className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
            <span>
              {t("calendar.availableFlex", {
                value:
                  openingFlex === undefined
                    ? "…"
                    : formatDuration(openingFlex + importedThisDay, locale),
              })}
            </span>
            <span className="text-muted-foreground/60">·</span>
            <span>
              {t("calendar.spendableNow", {
                value: formatDuration(Math.max(spendableDuration, 0), locale),
              })}
            </span>
          </div>
        </div>

        {/* Entry list — scrolls */}
        <div className="min-h-0 flex-1 px-4 py-2">
          <DayDetail entries={visibleEntries} onSaveEdit={handleSaveEdit} />
        </div>

        {/* Summary strip — fixed above footer */}
        {entries.length > 0 && (
          <div className="shrink-0 border-t border-border/40 px-4 py-3">
            <div className="flex items-center justify-around text-xs">
              <div className="flex flex-col items-center gap-0.5">
                <span className="text-muted-foreground">
                  {t("calendar.summaryWorked", { value: "" })
                    .trim()
                    .replace(/\s*:?\s*$/, "")}
                </span>
                <span className="font-semibold text-foreground">
                  {formatDuration(workedNonFlex, locale)}
                </span>
              </div>
              {workedFlex > 0 && (
                <>
                  <span className="text-border">|</span>
                  <div className="flex flex-col items-center gap-0.5">
                    <span className="text-muted-foreground">
                      {t("calendar.summaryFlex", { value: "" })
                        .trim()
                        .replace(/\s*:?\s*$/, "")}
                    </span>
                    <span className="font-semibold text-amber-400">
                      {formatDuration(workedFlex, locale)}
                    </span>
                  </div>
                  <span className="text-border">|</span>
                  <div className="flex flex-col items-center gap-0.5">
                    <span className="text-muted-foreground">
                      {t("calendar.summaryTotal", { value: "" })
                        .trim()
                        .replace(/\s*:?\s*$/, "")}
                    </span>
                    <span className="font-semibold text-foreground">
                      {formatDuration(worked, locale)}
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        <DrawerFooter className="shrink-0 pt-0">
          <Button variant="outline" onClick={onClose}>
            {t("calendar.close")}
          </Button>
        </DrawerFooter>
      </DrawerContent>
      {toast}
    </Drawer>
  )
}
