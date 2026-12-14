import {
  lazy,
  memo,
  Suspense,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  useTransition,
  type ReactNode,
} from "react"
import { getISOWeek } from "date-fns"
import { Card, CardContent } from "@/components/ui/card"
import type { WorkEntry } from "@/db"
import { Loading } from "@/components/shared/Loading"
import { elapsedMs } from "@/lib/timer"
import { TimerDisplay } from "./TimerDisplay"
import { TimerControls } from "./TimerControls"
import { FlexBadge } from "@/components/shared/FlexBadge"
import { DurationDisplay } from "@/components/shared/DurationDisplay"
import {
  useSettings,
  useTimerState,
  useEntriesForDate,
  finishTimer,
  addWorkEntry,
  saveTimerState,
} from "@/db/hooks"
import {
  getDailyWorkedMinutes,
  getDailyFlex,
  getWorkCompletionMinutes,
  getRemainingDayMinutes,
  todayDateString,
} from "@/lib/flex"
import { roundDuration, msToMinutes, minutesToMs, hasOverlap } from "@/lib/time"
import { hapticSuccess, hapticTap } from "@/lib/haptics"
import { useI18n } from "@/hooks/use-i18n"
import { useToast } from "@/hooks/use-toast"
import { formatLocaleDate } from "@/lib/date-locale"

const TodayEntries = lazy(() => import("./TodayEntries"))
const TeleportDialog = lazy(() => import("./TeleportDialog"))

function useToday() {
  const [today, setToday] = useState(todayDateString)
  useEffect(() => {
    let timeout: number
    function scheduleMidnight() {
      clearTimeout(timeout)
      const now = new Date()
      const midnight = new Date(now).setHours(24, 0, 0, 0)
      timeout = window.setTimeout(refresh, midnight - now.getTime())
    }
    function refresh() {
      setToday(todayDateString())
      scheduleMidnight()
    }
    scheduleMidnight()
    document.addEventListener("visibilitychange", refresh)
    return () => {
      clearTimeout(timeout)
      document.removeEventListener("visibilitychange", refresh)
    }
  }, [])
  return today
}

export function TimerView() {
  const today = useToday()
  const entries = useEntriesForDate(today)
  if (!entries) return <Loading />
  return <Timer today={today} todayEntries={entries} />
}

function Timer({
  today,
  todayEntries,
}: {
  today: string
  todayEntries: WorkEntry[]
}) {
  const { t, locale } = useI18n()
  const { showToast, toast } = useToast()
  const settings = useSettings()
  const timerState = useTimerState()
  const weekNumber = getISOWeek(new Date())

  const [opening, startOpening] = useTransition()
  const [teleportOpen, setTeleportOpen] = useState(false)

  const isRunning = timerState.running && !timerState.pausedAt
  const isPaused = timerState.running && !!timerState.pausedAt

  const handleStart = useCallback(async () => {
    hapticTap()
    await saveTimerState({
      running: true,
      startedAt: new Date().toISOString(),
      pausedAt: null,
      accumulatedMs: 0,
    })
  }, [])

  const handlePause = useCallback(async () => {
    hapticTap()
    await saveTimerState({
      pausedAt: new Date().toISOString(),
    })
  }, [])

  const handleResume = useCallback(async () => {
    if (!timerState.startedAt || !timerState.pausedAt) return
    hapticTap()
    await saveTimerState({
      startedAt: new Date().toISOString(),
      pausedAt: null,
      accumulatedMs: elapsedMs(timerState, Date.now()),
    })
  }, [timerState])

  const handleStop = useCallback(async () => {
    if (!timerState.startedAt) return
    hapticSuccess()

    const stopTime = new Date()
    const rawMinutes = msToMinutes(elapsedMs(timerState, stopTime.getTime()))
    await finishTimer(timerState, settings, {
      duration: roundDuration(rawMinutes, settings.roundToMinutes),
      end: stopTime,
      note: "",
      flexNote: t("timer.autoFilledFlexNote"),
    })
  }, [timerState, settings, t])

  const handleFillDay = useCallback(async () => {
    // Complete today to target for people who skip the timer. Fill only the
    // remaining deficit against all logged work and flex so repeated presses
    // never overfill (idempotent once the day is complete).
    if (getRemainingDayMinutes(todayEntries, settings) === 0) {
      showToast(t("timer.fillDayComplete"))
      return
    }
    const deficit = getWorkCompletionMinutes(todayEntries, settings)
    if (deficit <= 0) {
      showToast(t("timer.fillDayComplete"))
      return
    }
    // Anchor the entry to the configured workday start so it reflects the set
    // working time rather than the current clock.
    const [hours, minutes] = settings.defaultStartTime.split(":").map(Number)
    const start = new Date()
    start.setHours(hours || 0, minutes || 0, 0, 0)
    const end = new Date(start.getTime() + deficit * 60000)
    if (
      hasOverlap(
        start.toISOString(),
        end.toISOString(),
        todayEntries.filter((entry) => entry.type !== "import")
      )
    ) {
      showToast(t("timer.fillDayOverlap"))
      return
    }
    hapticSuccess()
    await addWorkEntry({
      date: today,
      startTime: start.toISOString(),
      endTime: end.toISOString(),
      duration: deficit,
      type: "manual",
      note: t("timer.fillDayNote"),
    })
  }, [todayEntries, settings, today, showToast, t])

  return (
    <div className="view-enter flex min-h-0 flex-1 flex-col items-center gap-5 overflow-y-auto px-4 pt-6">
      <div className="text-center">
        <p className="text-sm text-muted-foreground">
          {formatLocaleDate(new Date(), "cccc, d LLLL", locale)}
        </p>
        <p className="text-xs text-muted-foreground/80">
          {t("timer.weekNumber", { week: weekNumber })}
        </p>
      </div>

      <LiveTimer todayEntries={todayEntries}>
        <TimerControls
          isRunning={isRunning}
          isPaused={isPaused}
          onStart={handleStart}
          onPause={handlePause}
          onResume={handleResume}
          onStop={handleStop}
          onTeleport={() => startOpening(() => setTeleportOpen(true))}
          onFillDay={() => void handleFillDay()}
          fillDayLabel={t("timer.fillDayLabel")}
        />
      </LiveTimer>
      {opening && <Loading />}
      <Suspense fallback={null}>
        {teleportOpen && (
          <TeleportDialog
            todayEntries={todayEntries}
            onClose={() => setTeleportOpen(false)}
          />
        )}
      </Suspense>
      {toast}
    </div>
  )
}

function subscribeToSeconds(notify: () => void) {
  let interval: number
  function sync() {
    clearInterval(interval)
    if (document.hidden) return
    notify()
    interval = window.setInterval(notify, 1000)
  }
  sync()
  document.addEventListener("visibilitychange", sync)
  return () => {
    clearInterval(interval)
    document.removeEventListener("visibilitychange", sync)
  }
}

function noClock() {
  return () => {}
}

// Keep seconds local. Controls are passed through unchanged, and the summary
// only needs a new session value when it crosses a rounding boundary.
function LiveTimer({
  todayEntries,
  children,
}: {
  todayEntries: WorkEntry[]
  children: ReactNode
}) {
  const timer = useTimerState()
  const settings = useSettings()
  const running = timer.running && !!timer.startedAt && !timer.pausedAt
  const elapsed = useSyncExternalStore(
    running ? subscribeToSeconds : noClock,
    () =>
      running
        ? Math.floor(elapsedMs(timer, Date.now()) / 1000) * 1000
        : elapsedMs(timer, 0)
  )
  return (
    <>
      <TimerDisplay
        elapsedMs={elapsed}
        targetMs={minutesToMs(settings.totalWorkMinutes)}
        isRunning={running}
      />
      {children}
      <TodaySummary
        todayEntries={todayEntries}
        sessionMinutes={
          timer.running
            ? roundDuration(msToMinutes(elapsed), settings.roundToMinutes)
            : null
        }
      />
    </>
  )
}

const TodaySummary = memo(function TodaySummary({
  todayEntries,
  sessionMinutes,
}: {
  todayEntries: WorkEntry[]
  sessionMinutes: number | null
}) {
  const { t } = useI18n()
  const settings = useSettings()
  const dailyTarget = settings.totalWorkMinutes
  const totalWorkedWithTimer =
    getDailyWorkedMinutes(todayEntries) + (sessionMinutes ?? 0)
  const liveDailyFlex =
    sessionMinutes === null
      ? getDailyFlex(todayEntries, settings)
      : roundDuration(
          getDailyWorkedMinutes(
            todayEntries.filter((entry) => entry.type !== "flex")
          ) +
            sessionMinutes -
            dailyTarget,
          settings.roundToMinutes
        )
  const dayEntryRows = useMemo(
    () =>
      todayEntries
        .filter((e) => e.type !== "import")
        .sort(
          (a, b) =>
            new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
        ),
    [todayEntries]
  )

  const showRows = useDeferredValue(dayEntryRows.length > 0, false)

  return (
    <Card className="w-full shrink-0 bg-card/65 backdrop-blur-sm">
      <CardContent className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-muted-foreground">
              {t("timer.today")}
            </span>
            <span className="text-sm font-medium">
              <DurationDisplay minutes={totalWorkedWithTimer} />
              <span className="text-muted-foreground"> / </span>
              <DurationDisplay minutes={dailyTarget} />
            </span>
          </div>
          {(todayEntries.length > 0 || sessionMinutes !== null) && (
            <div className="flex flex-col items-end gap-0.5">
              <span className="text-xs text-muted-foreground">
                {t("timer.flex")}
              </span>
              <FlexBadge minutes={liveDailyFlex} />
            </div>
          )}
        </div>
        <Suspense fallback={null}>
          {showRows && dayEntryRows.length > 0 && (
            <TodayEntries dayEntryRows={dayEntryRows} />
          )}
        </Suspense>
      </CardContent>
    </Card>
  )
})
