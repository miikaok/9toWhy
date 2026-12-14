import { useMemo, useState } from "react"
import { Loading } from "@/components/shared/Loading"
import { VirtualRows } from "@/components/shared/VirtualRows"
import {
  Plus,
  TrendingUp,
  TrendingDown,
  PackageOpen,
  Trash2,
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  useAllEntries,
  useSettings,
  addWorkEntry,
  deleteWorkEntry,
} from "@/db/hooks"
import {
  getDailyFlex,
  getDailyFlexUsed,
  getFullDaysOff,
  groupEntriesByDate,
  todayDateString,
} from "@/lib/flex"
import { DurationDisplay } from "@/components/shared/DurationDisplay"
import { formatDurationShort } from "@/lib/time"
import { hapticError, hapticSuccess, hapticTap } from "@/lib/haptics"
import { useI18n } from "@/hooks/use-i18n"
import { formatLocaleDate } from "@/lib/date-locale"
import { cn } from "@/lib/utils"

interface BankTransaction {
  id: string
  kind: "earned" | "used" | "imported"
  timestamp: string
  minutes: number
  entryId?: number
}

export function BankView() {
  const { t, locale } = useI18n()
  const settings = useSettings()
  const entries = useAllEntries()

  const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null)

  const transactions = useMemo<BankTransaction[]>(() => {
    if (!entries) return []
    const byDate = groupEntriesByDate(entries)
    const list: BankTransaction[] = []

    for (const [date, dayEntries] of byDate) {
      const earned = getDailyFlex(dayEntries, settings)
      if (earned > 0) {
        list.push({
          id: `earned-${date}`,
          kind: "earned",
          timestamp: `${date}T23:59:59`,
          minutes: earned,
        })
      }

      const used = getDailyFlexUsed(dayEntries, settings)
      const flexEntries = dayEntries.filter((entry) => entry.type === "flex")
      if (used > 0) {
        list.push({
          id: `used-${date}`,
          kind: "used",
          timestamp: flexEntries[flexEntries.length - 1].startTime,
          minutes: -used,
        })
      }

      for (const entry of dayEntries) {
        if (entry.type === "import") {
          list.push({
            id: `import-${entry.id}`,
            kind: "imported",
            timestamp: entry.startTime,
            minutes: entry.duration,
            entryId: entry.id,
          })
        }
      }
    }

    return list.sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    )
  }, [entries, settings])

  const totalAvailableFlex = useMemo(
    () => transactions.reduce((sum, tx) => sum + tx.minutes, 0),
    [transactions]
  )
  if (!entries) return <Loading />
  const fullDaysOff = getFullDaysOff(totalAvailableFlex, settings)

  const isPositive = totalAvailableFlex >= 0

  const txLabel = (kind: BankTransaction["kind"]) => {
    if (kind === "earned") return t("bank.earnedFromWork")
    if (kind === "imported") return t("bank.importedFlex")
    return t("bank.usedFlex")
  }

  return (
    <div className="view-enter flex min-h-0 flex-1 flex-col gap-4 overflow-hidden px-4 pt-6">
      {/* Balance summary card */}
      <Card className="bg-card/65 backdrop-blur-sm">
        <CardContent className="flex flex-col items-center gap-3 py-2">
          {/* Balance label */}
          <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
            {t("bank.availableFlex")}
          </p>

          {/* Large balance number */}
          <p
            className={cn(
              "text-5xl font-bold tracking-tight tabular-nums",
              isPositive
                ? "text-emerald-500 dark:text-emerald-400"
                : "text-destructive"
            )}
          >
            {formatDurationShort(totalAvailableFlex, locale)}
          </p>

          {/* Days-off pill */}
          <div className="flex items-center gap-1.5 rounded-full bg-muted/70 px-3.5 py-1.5">
            <span className="text-xs text-muted-foreground">
              {t("bank.fullDaysOff")}
            </span>
            <span className="text-xs font-semibold tabular-nums">
              {t("bank.daysCount", { count: fullDaysOff })}
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Transactions card */}
      <Card className="flex min-h-0 flex-1 flex-col bg-card/65 backdrop-blur-sm">
        <CardHeader>
          <CardTitle>{t("bank.transactions")}</CardTitle>
        </CardHeader>
        <CardContent className="min-h-0 flex-1">
          {transactions.length === 0 ? (
            <p className="grid h-full place-items-center text-center text-sm text-muted-foreground">
              {t("bank.noTransactions")}
            </p>
          ) : (
            <VirtualRows
              rows={transactions}
              estimatedHeight={60}
              className="h-full pr-2"
            >
              {(tx, index) => (
                <div
                  className={cn(
                    "py-2.5",
                    index < transactions.length - 1 &&
                      "border-b border-border/40"
                  )}
                >
                  <div className="flex items-center gap-3">
                    <TxIcon kind={tx.kind} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm leading-tight font-medium">
                        {txLabel(tx.kind)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatLocaleDate(new Date(tx.timestamp), "PP", locale)}
                      </p>
                    </div>
                    <DurationDisplay
                      minutes={tx.minutes}
                      className={cn(
                        "text-sm font-semibold tabular-nums",
                        tx.minutes >= 0
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-destructive"
                      )}
                    />
                    {tx.kind === "imported" && tx.entryId !== undefined && (
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={t("bank.deleteImport")}
                        className="size-8 shrink-0 text-muted-foreground/60 hover:text-destructive"
                        onPointerDown={hapticTap}
                        onClick={() => setPendingDeleteId(tx.entryId!)}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </VirtualRows>
          )}
        </CardContent>
      </Card>

      <ImportFlex totalAvailableFlex={totalAvailableFlex} />

      {/* Delete imported flex confirm dialog */}
      <Dialog
        open={pendingDeleteId !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDeleteId(null)
        }}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("bank.deleteImportTitle")}</DialogTitle>
            <DialogDescription>{t("bank.deleteImportBody")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setPendingDeleteId(null)}>
              {t("calendar.cancel")}
            </Button>
            <Button
              variant="destructive"
              onPointerDown={hapticTap}
              onClick={() => {
                void deleteWorkEntry(pendingDeleteId!)
                hapticSuccess()
                setPendingDeleteId(null)
              }}
            >
              {t("calendar.delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function TxIcon({ kind }: { kind: BankTransaction["kind"] }) {
  if (kind === "used")
    return (
      <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-destructive/10">
        <TrendingDown className="size-3.5 text-destructive" />
      </div>
    )
  if (kind === "imported")
    return (
      <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10">
        <PackageOpen className="size-3.5 text-primary" />
      </div>
    )
  return (
    <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-emerald-500/10">
      <TrendingUp className="size-3.5 text-emerald-500" />
    </div>
  )
}

function ImportFlex({ totalAvailableFlex }: { totalAvailableFlex: number }) {
  const { t, locale } = useI18n()
  const [importOpen, setImportOpen] = useState(false)
  const [importHours, setImportHours] = useState("")
  const [importMinutes, setImportMinutes] = useState("")
  const [direction, setDirection] = useState<"add" | "subtract">("add")
  const [importError, setImportError] = useState(false)
  const unsignedMinutes = Number(importHours) * 60 + Number(importMinutes)
  const validDuration =
    [importHours, importMinutes].every((value) => /^\d*$/.test(value)) &&
    Number.isSafeInteger(unsignedMinutes) &&
    unsignedMinutes > 0
  const adjustment = validDuration
    ? direction === "add"
      ? unsignedMinutes
      : -unsignedMinutes
    : 0

  const clearImportForm = () => {
    setDirection("add")
    setImportHours("")
    setImportMinutes("")
    setImportError(false)
  }

  const handleImportSave = async () => {
    if (!validDuration) {
      setImportError(true)
      hapticError()
      return
    }
    hapticSuccess()
    const now = new Date()
    const today = todayDateString()
    await addWorkEntry({
      date: today,
      startTime: now.toISOString(),
      endTime: now.toISOString(),
      duration: adjustment,
      type: "import",
      note: t("bank.importedNote"),
    })
    setImportOpen(false)
    clearImportForm()
  }

  return (
    <>
      {/* Import button */}
      <Button
        variant="outline"
        className="min-h-11 w-full shrink-0 gap-1.5"
        onPointerDown={hapticTap}
        onClick={() => setImportOpen(true)}
      >
        <Plus className="size-3.5" />
        {t("bank.importFlex")}
      </Button>

      {/* Import dialog */}
      <Dialog
        open={importOpen}
        onOpenChange={(open) => {
          if (!open) clearImportForm()
          setImportOpen(open)
        }}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("bank.importFlexTitle")}</DialogTitle>
            <DialogDescription>
              {t("bank.importFlexDescription")}
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-3">
            <fieldset className="flex gap-2">
              <legend className="sr-only">{t("bank.importFlexTitle")}</legend>
              {(["add", "subtract"] as const).map((mode) => (
                <label
                  key={mode}
                  className="flex min-h-11 flex-1 items-center gap-2 rounded-lg border px-3 text-sm has-checked:border-primary"
                >
                  <input
                    type="radio"
                    name="import-direction"
                    className="accent-primary"
                    checked={direction === mode}
                    onChange={() => setDirection(mode)}
                  />
                  {t(`bank.${mode}`)}
                </label>
              ))}
            </fieldset>
            <div className="flex items-center gap-2">
              <Input
                type="number"
                aria-label={t("forgot.hoursPlaceholder")}
                placeholder={t("forgot.hoursPlaceholder")}
                value={importHours}
                min={0}
                className="w-20"
                onChange={(e) => {
                  setImportHours(e.target.value)
                  setImportError(false)
                }}
              />
              <span className="text-sm text-muted-foreground">
                {t("time.hourShort")}
              </span>
              <Input
                type="number"
                aria-label={t("forgot.minutesPlaceholder")}
                placeholder={t("forgot.minutesPlaceholder")}
                value={importMinutes}
                min={0}
                className="w-20"
                onChange={(e) => {
                  setImportMinutes(e.target.value)
                  setImportError(false)
                }}
              />
              <span className="text-sm text-muted-foreground">
                {t("time.minuteShort")}
              </span>
            </div>
            {importError && (
              <p className="text-xs text-destructive">
                {t("bank.importError")}
              </p>
            )}
            <output
              aria-live="polite"
              className="flex items-center justify-between gap-2 rounded-lg bg-muted/60 px-3 py-2 text-sm"
            >
              {t("bank.balanceAfter")}
              <strong className="tabular-nums">
                {formatDurationShort(totalAvailableFlex + adjustment, locale)}
              </strong>
            </output>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onPointerDown={hapticTap}
              onClick={() => {
                setImportOpen(false)
                clearImportForm()
              }}
            >
              {t("forgot.back")}
            </Button>
            <Button
              onPointerDown={hapticTap}
              onClick={() => void handleImportSave()}
            >
              {t("bank.importSave")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
