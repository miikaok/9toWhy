import { useState } from "react"
import { elapsedMs } from "@/lib/timer"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { finishTimer } from "@/db/hooks"
import type { TimerState, Settings } from "@/db"
import { getEffectiveDailyTarget } from "@/lib/flex"
import { formatDuration, roundDuration, msToMinutes } from "@/lib/time"
import { hapticError, hapticSuccess, hapticTap } from "@/lib/haptics"
import { useI18n } from "@/hooks/use-i18n"
import { formatLocaleDate } from "@/lib/date-locale"

interface ForgotToStopDialogProps {
  timerState: TimerState
  settings: Settings
}

export default function ForgotToStopDialog({
  timerState,
  settings,
}: ForgotToStopDialogProps) {
  const { t, locale } = useI18n()
  const [showCustom, setShowCustom] = useState(false)
  const [customHours, setCustomHours] = useState("")
  const [customMinutes, setCustomMinutes] = useState("")
  const [customError, setCustomError] = useState(false)

  if (!timerState.startedAt) return null

  const startedAt = new Date(timerState.startedAt)

  if (!timerState.pausedAt) return null

  const elapsedMinutes = msToMinutes(
    elapsedMs(timerState, Date.parse(timerState.pausedAt))
  )
  const dailyTarget = getEffectiveDailyTarget(settings)

  const saveEntry = async (duration: number) => {
    hapticSuccess()
    await finishTimer(timerState, settings, {
      duration,
      // Recovery uses the chosen duration, even if the timer ran overnight.
      end: new Date(startedAt.getTime() + duration * 60_000),
      note: t("forgot.autoRecoveredNote"),
      flexNote: t("timer.autoFilledFlexNote"),
    })
  }

  const handleDiscard = async () => {
    hapticError()
    await finishTimer(timerState, settings, null)
  }

  const handleCustomSave = async () => {
    const h = parseInt(customHours) || 0
    const m = parseInt(customMinutes) || 0
    const total = h * 60 + m
    // Bug 4 fix: reject zero and values above the configured max work time
    if (total <= 0 || total > settings.maxWorkMinutes) {
      setCustomError(true)
      hapticError()
      return
    }
    setCustomError(false)
    await saveEntry(roundDuration(total, settings.roundToMinutes))
  }

  const clearError = () => setCustomError(false)

  return (
    <Dialog open>
      <DialogContent
        className="max-w-sm"
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>{t("forgot.title")}</DialogTitle>
          <DialogDescription>
            {t("forgot.description", {
              startedAt: formatLocaleDate(startedAt, "PP HH:mm", locale),
              elapsed: formatDuration(elapsedMinutes, locale),
            })}
          </DialogDescription>
        </DialogHeader>

        {showCustom ? (
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <Input
                type="number"
                placeholder={t("forgot.hoursPlaceholder")}
                value={customHours}
                onChange={(e) => {
                  setCustomHours(e.target.value)
                  clearError()
                }}
                min={0}
                max={23}
                className="w-20"
              />
              <span className="text-sm text-muted-foreground">
                {t("time.hourShort")}
              </span>
              <Input
                type="number"
                placeholder={t("forgot.minutesPlaceholder")}
                value={customMinutes}
                onChange={(e) => {
                  setCustomMinutes(e.target.value)
                  clearError()
                }}
                min={0}
                max={59}
                className="w-20"
              />
              <span className="text-sm text-muted-foreground">
                {t("time.minuteShort")}
              </span>
            </div>
            {customError && (
              <p className="text-xs text-destructive">
                {t("forgot.customTimeError", {
                  max: formatDuration(settings.maxWorkMinutes, locale),
                })}
              </p>
            )}
            <div className="flex gap-2">
              <Button
                variant="secondary"
                className="flex-1"
                onPointerDown={hapticTap}
                onClick={() => {
                  setShowCustom(false)
                  clearError()
                }}
              >
                {t("forgot.back")}
              </Button>
              <Button
                className="flex-1"
                onPointerDown={hapticTap}
                onClick={() => void handleCustomSave()}
              >
                {t("forgot.save")}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <Button
              onPointerDown={hapticTap}
              onClick={() => void saveEntry(dailyTarget)}
            >
              {t("forgot.setToDailyTarget", {
                value: formatDuration(dailyTarget, locale),
              })}
            </Button>
            <Button
              variant="secondary"
              onPointerDown={hapticTap}
              onClick={() => setShowCustom(true)}
            >
              {t("forgot.setCustomTime")}
            </Button>
            <Button
              variant="secondary"
              onPointerDown={hapticTap}
              onClick={() =>
                void saveEntry(
                  roundDuration(elapsedMinutes, settings.roundToMinutes)
                )
              }
            >
              {t("forgot.keepFullTime", {
                value: formatDuration(elapsedMinutes, locale),
              })}
            </Button>
            <Button
              variant="destructive"
              onPointerDown={hapticTap}
              onClick={() => void handleDiscard()}
            >
              {t("forgot.discard")}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
