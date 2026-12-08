import { useEffect, useRef, useState } from "react"
import type { ComponentType } from "react"
import { motion } from "framer-motion"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { ClockInput } from "@/components/ui/clock-input"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useSettings, saveSettings } from "@/db/hooks"
import type { Settings } from "@/db"
import {
  formatTimeInput,
  parseDurationInput,
  parseWorkdayDuration,
} from "@/lib/time"
import {
  createSettingsAutosave,
  type SettingsSaveStatus,
} from "@/lib/settings-autosave"
import { hapticSuccess, hapticTap, type HapticMode } from "@/lib/haptics"
import { useI18n } from "@/hooks/use-i18n"
import type { AppLocale } from "@/i18n/types"
import { GB, ES, FI, PL, SE } from "country-flag-icons/react/3x2"
import { Switch } from "@/components/ui/switch"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { exportDatabase, importDatabase, clearAllData } from "@/db/data"
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Upload,
  Trash2,
} from "lucide-react"

const ROUNDING_OPTIONS = [1, 5, 10, 15, 30]
const LANGUAGE_OPTIONS: {
  value: AppLocale
  Flag: ComponentType<{ title?: string; className?: string }>
}[] = [
  { value: "en", Flag: GB },
  { value: "fi", Flag: FI },
  { value: "sv", Flag: SE },
  { value: "pl", Flag: PL },
  { value: "es", Flag: ES },
]

export function SettingsView() {
  const { t } = useI18n()
  const settings = useSettings()
  const [showAppData, setShowAppData] = useState(false)
  return (
    <motion.div
      key="settings"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden px-4 pt-6"
    >
      <Card className="flex min-h-0 flex-1 flex-col bg-card/65 backdrop-blur-sm">
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <CardTitle>
              {t(showAppData ? "settings.tabData" : "tabs.settings")}
            </CardTitle>
            <Button
              variant="ghost"
              className="min-h-11 gap-1 text-primary"
              onPointerDown={hapticTap}
              onClick={() => setShowAppData((open) => !open)}
            >
              {showAppData && <ChevronLeft />}
              {t(showAppData ? "forgot.back" : "settings.tabData")}
              {!showAppData && <ChevronRight />}
            </Button>
          </div>
          <CardDescription>
            {t(
              showAppData ? "settings.data.description" : "settings.description"
            )}
          </CardDescription>
        </CardHeader>
        <CardContent
          key={showAppData ? "data" : "setup"}
          className="@container flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto"
        >
          {showAppData ? (
            <DataManagement />
          ) : (
            <SettingsSetupForm settings={settings} />
          )}
        </CardContent>
      </Card>
    </motion.div>
  )
}

// Keep an unfinished edit while persisted settings update, without remounting
// the input and dropping focus. Untouched fields follow external changes.
function useSettingDraft<T>(stored: T) {
  const [source, setSource] = useState(stored)
  const [draft, setDraft] = useState(stored)
  if (source !== stored) {
    setSource(stored)
    if (draft === source) setDraft(stored)
  }
  return [draft, setDraft] as const
}

function SettingsSetupForm({ settings }: { settings: Settings }) {
  const { t } = useI18n()
  const [saveStatus, setSaveStatus] = useState<SettingsSaveStatus>("idle")
  const [autosave] = useState(() =>
    createSettingsAutosave(saveSettings, setSaveStatus)
  )
  useEffect(
    () => () => {
      void autosave.flush()
    },
    [autosave]
  )

  const [defaultStartTime, setDefaultStartTime] = useSettingDraft(
    settings.defaultStartTime
  )
  const [defaultEndTime, setDefaultEndTime] = useSettingDraft(
    settings.defaultEndTime
  )
  const [totalWorkInput, setTotalWorkInput] = useSettingDraft(
    formatTimeInput(settings.totalWorkMinutes)
  )
  const [breakInput, setBreakInput] = useSettingDraft(
    formatTimeInput(settings.breakMinutes)
  )
  const [maxInput, setMaxInput] = useSettingDraft(
    formatTimeInput(settings.maxWorkMinutes)
  )
  const [roundTo, setRoundTo] = useSettingDraft(String(settings.roundToMinutes))
  const [hapticMode, setHapticModeState] = useSettingDraft<HapticMode>(
    settings.hapticMode
  )
  const [locale, setLocale] = useSettingDraft<AppLocale>(settings.locale)
  const [showWeekNumbers, setShowWeekNumbers] = useSettingDraft(
    settings.showWeekNumbers
  )
  const [autoFillFlexOnStop, setAutoFillFlexOnStop] = useSettingDraft(
    settings.autoFillFlexOnStop
  )

  const totalWorkMinutes = parseWorkdayDuration(totalWorkInput)

  return (
    <>
      <div className="grid gap-3 @min-[17rem]:grid-cols-2">
        <div className="flex flex-col gap-1">
          <label className="text-xs text-muted-foreground">
            {t("settings.defaultStartTime")}
          </label>
          <ClockInput
            label={t("settings.defaultStartTime")}
            value={defaultStartTime}
            onChange={(value) => {
              setDefaultStartTime(value)
              autosave.schedule({ defaultStartTime: value })
            }}
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-xs text-muted-foreground">
            {t("settings.defaultEndTime")}
          </label>
          <ClockInput
            label={t("settings.defaultEndTime")}
            value={defaultEndTime}
            onChange={(value) => {
              setDefaultEndTime(value)
              autosave.schedule({ defaultEndTime: value })
            }}
          />
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <label
          htmlFor="total-work-time"
          className="text-xs text-muted-foreground"
        >
          {t("settings.totalWorkTime")}
        </label>
        <Input
          className="h-11"
          id="total-work-time"
          value={totalWorkInput}
          placeholder="07:30"
          onChange={(e) => {
            setTotalWorkInput(e.target.value)
            const minutes = parseWorkdayDuration(e.target.value)
            if (minutes !== null)
              autosave.schedule({ totalWorkMinutes: minutes })
          }}
          onBlur={() => void autosave.flush()}
          aria-invalid={totalWorkMinutes === null}
          aria-describedby="total-work-description total-work-error"
        />
        <p
          id="total-work-description"
          className="text-xs text-muted-foreground"
        >
          {t("settings.totalWorkTimeDescription")}
        </p>
        {totalWorkMinutes === null && (
          <p
            id="total-work-error"
            className="text-xs text-destructive"
            role="alert"
          >
            {t("settings.totalWorkTimeError")}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-xs text-muted-foreground">
          {t("settings.breakDuration")}
        </label>
        <Input
          className="h-11"
          value={breakInput}
          onChange={(e) => {
            setBreakInput(e.target.value)
            const minutes = parseDurationInput(e.target.value)
            if (minutes !== null) autosave.schedule({ breakMinutes: minutes })
          }}
          aria-invalid={parseDurationInput(breakInput) === null}
          onBlur={() => void autosave.flush()}
        />
        {parseDurationInput(breakInput) === null && (
          <p role="alert" className="text-xs text-destructive">
            {t("settings.durationError")}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-xs text-muted-foreground">
          {t("settings.maxWorkTime")}
        </label>
        <Input
          className="h-11"
          value={maxInput}
          onChange={(e) => {
            setMaxInput(e.target.value)
            const minutes = parseWorkdayDuration(e.target.value)
            if (minutes !== null) autosave.schedule({ maxWorkMinutes: minutes })
          }}
          aria-invalid={parseWorkdayDuration(maxInput) === null}
          onBlur={() => void autosave.flush()}
        />
        {parseWorkdayDuration(maxInput) === null && (
          <p role="alert" className="text-xs text-destructive">
            {t("settings.totalWorkTimeError")}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-xs text-muted-foreground">
          {t("settings.roundToNearest")}
        </label>
        <Select
          value={roundTo}
          onValueChange={(value) => {
            setRoundTo(value)
            autosave.schedule({ roundToMinutes: Number(value) })
          }}
        >
          <SelectTrigger className="min-h-11 w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {ROUNDING_OPTIONS.map((option) => (
                <SelectItem key={option} value={String(option)}>
                  {option} {t("time.minuteShort")}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-xs text-muted-foreground">
          {t("settings.language")}
        </label>
        <Select
          value={locale}
          onValueChange={(value) => {
            setLocale(value as AppLocale)
            autosave.schedule({ locale: value as AppLocale })
          }}
        >
          <SelectTrigger className="min-h-11 w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {LANGUAGE_OPTIONS.map(({ value, Flag }) => (
                <SelectItem key={value} value={value}>
                  <span className="flex items-center gap-2">
                    <Flag className="h-3.5 w-5 rounded-xs" />
                    {t(`settings.languageOption.${value}`)}
                  </span>
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-xs text-muted-foreground">
          {t("settings.haptics")}
        </label>
        <Select
          value={hapticMode}
          onValueChange={(value) => {
            setHapticModeState(value as HapticMode)
            autosave.schedule({ hapticMode: value as HapticMode })
          }}
        >
          <SelectTrigger className="min-h-11 w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="off">{t("settings.off")}</SelectItem>
              <SelectItem value="subtle">{t("settings.subtle")}</SelectItem>
              <SelectItem value="full">{t("settings.full")}</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>

      <div className="flex items-center justify-between gap-3 rounded-lg border border-border/50 p-3">
        <label htmlFor="week-numbers" className="flex-1 text-sm font-medium">
          {t("settings.showWeekNumbers")}
        </label>
        <Switch
          id="week-numbers"
          checked={showWeekNumbers}
          onCheckedChange={(value) => {
            setShowWeekNumbers(value)
            autosave.schedule({ showWeekNumbers: value })
          }}
          onPointerDown={hapticTap}
        />
      </div>

      <div className="flex items-center justify-between gap-3 rounded-lg border border-border/50 p-3">
        <div className="flex flex-col gap-0.5">
          <span className="text-sm font-medium">
            {t("settings.autoFillFlexOnStop")}
          </span>
          <span className="text-xs text-muted-foreground">
            {t("settings.autoFillFlexOnStopDescription")}
          </span>
        </div>
        <Switch
          checked={autoFillFlexOnStop}
          onCheckedChange={(value) => {
            setAutoFillFlexOnStop(value)
            autosave.schedule({ autoFillFlexOnStop: value })
          }}
          onPointerDown={hapticTap}
        />
      </div>

      <p
        role="status"
        aria-live="polite"
        className={
          saveStatus === "error"
            ? "text-xs text-destructive"
            : "text-xs text-muted-foreground"
        }
      >
        {t(
          saveStatus === "error"
            ? "settings.saveError"
            : saveStatus === "saving"
              ? "settings.saving"
              : saveStatus === "saved"
                ? "settings.savedToast"
                : "settings.autoSaveDescription"
        )}
      </p>
    </>
  )
}

type PendingAction = "import" | "delete"

function DataManagement() {
  const { t } = useI18n()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [pendingImportFile, setPendingImportFile] = useState<File | null>(null)
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null)
  const [confirmText, setConfirmText] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<string | null>(null)

  const closeDialog = () => {
    setPendingAction(null)
    setPendingImportFile(null)
    setConfirmText("")
    setError(null)
  }

  const flash = (message: string) => {
    setStatus(message)
    window.setTimeout(() => setStatus(null), 2600)
  }

  const onExport = async () => {
    hapticTap()
    setError(null)
    try {
      const fileName = await exportDatabase()
      hapticSuccess()
      flash(t("settings.data.exportDone", { file: fileName }))
    } catch {
      flash(t("settings.data.exportError"))
    }
  }

  const onPickImport = () => {
    hapticTap()
    fileInputRef.current?.click()
  }

  const onFileChosen = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null
    event.target.value = ""
    if (!file) return
    setPendingImportFile(file)
    setPendingAction("import")
    setConfirmText("")
    setError(null)
  }

  const onRequestDelete = () => {
    hapticTap()
    setPendingAction("delete")
    setConfirmText("")
    setError(null)
  }

  const confirmed = confirmText.trim().toUpperCase() === "YES"

  const onConfirm = async () => {
    if (!confirmed || busy) return
    setBusy(true)
    setError(null)
    try {
      if (pendingAction === "import" && pendingImportFile) {
        const result = await importDatabase(pendingImportFile)
        hapticSuccess()
        flash(t("settings.data.importDone", { count: result.workEntries }))
      } else if (pendingAction === "delete") {
        await clearAllData()
        hapticSuccess()
        flash(t("settings.data.deleteDone"))
      }
      closeDialog()
    } catch (err) {
      const message = err instanceof Error ? err.message : ""
      const reason =
        message === "invalid-json" ||
        message === "invalid-format" ||
        message.startsWith("invalid-workEntries")
          ? `${t("settings.data.importInvalid")} (${message})`
          : t("settings.data.actionError")
      setError(reason)
    } finally {
      setBusy(false)
    }
  }

  const dialogOpen = pendingAction !== null
  const isDelete = pendingAction === "delete"

  return (
    <>
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1 rounded-lg border border-border/50 p-3">
          <span className="text-sm font-medium">
            {t("settings.data.exportTitle")}
          </span>
          <span className="text-xs text-muted-foreground">
            {t("settings.data.exportDescription")}
          </span>
          <Button variant="outline" className="mt-2 w-full" onClick={onExport}>
            <Download />
            {t("settings.data.exportButton")}
          </Button>
        </div>

        <div className="flex flex-col gap-1 rounded-lg border border-border/50 p-3">
          <span className="text-sm font-medium">
            {t("settings.data.importTitle")}
          </span>
          <span className="text-xs text-muted-foreground">
            {t("settings.data.importDescription")}
          </span>
          <Button
            variant="outline"
            className="mt-2 w-full"
            onClick={onPickImport}
          >
            <Upload />
            {t("settings.data.importButton")}
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".db,application/json"
            className="hidden"
            onChange={onFileChosen}
          />
        </div>

        <div className="flex flex-col gap-1 rounded-lg border border-destructive/30 p-3">
          <span className="text-sm font-medium text-destructive">
            {t("settings.data.deleteTitle")}
          </span>
          <span className="text-xs text-muted-foreground">
            {t("settings.data.deleteDescription")}
          </span>
          <Button
            variant="destructive"
            className="mt-2 w-full"
            onClick={onRequestDelete}
          >
            <Trash2 />
            {t("settings.data.deleteButton")}
          </Button>
        </div>
      </div>

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          if (!open) closeDialog()
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {isDelete
                ? t("settings.data.deleteConfirmTitle")
                : t("settings.data.importConfirmTitle")}
            </DialogTitle>
            <DialogDescription>
              {isDelete
                ? t("settings.data.deleteConfirmDescription")
                : t("settings.data.importConfirmDescription", {
                    file: pendingImportFile?.name ?? "",
                  })}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <label className="text-xs text-muted-foreground">
              {t("settings.data.confirmPrompt")}
            </label>
            <Input
              autoFocus
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="YES"
              aria-invalid={confirmText.length > 0 && !confirmed}
            />
            {error && <p className="text-xs text-destructive">{error}</p>}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={closeDialog} disabled={busy}>
              {t("settings.data.cancel")}
            </Button>
            <Button
              variant={isDelete ? "destructive" : "default"}
              onClick={onConfirm}
              disabled={!confirmed || busy}
            >
              {isDelete
                ? t("settings.data.deleteButton")
                : t("settings.data.importButton")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {status && (
        <div className="pointer-events-none fixed inset-x-0 bottom-[calc(76px+env(safe-area-inset-bottom))] z-50 flex justify-center px-4">
          <div className="rounded-lg border bg-background/95 px-3 py-2 text-sm shadow-lg backdrop-blur-sm">
            {status}
          </div>
        </div>
      )}
    </>
  )
}
