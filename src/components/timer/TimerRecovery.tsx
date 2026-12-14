import { lazy, Suspense, useEffect } from "react"
import { Loading } from "@/components/shared/Loading"
import { pauseOverdueTimer, useSettings, useTimerState } from "@/db/hooks"
import { elapsedMs, timerDeadline } from "@/lib/timer"
import { minutesToMs } from "@/lib/time"

const ForgotToStopDialog = lazy(() => import("./ForgotToStopDialog"))

export function TimerRecovery() {
  const timer = useTimerState()
  const settings = useSettings()
  const deadline = timerDeadline(timer, settings.maxWorkMinutes)

  useEffect(() => {
    if (deadline === null) return
    let timeout: number
    const checkDeadline = () => {
      clearTimeout(timeout)
      const remaining = deadline - Date.now()
      if (remaining <= 0) {
        void pauseOverdueTimer()
      } else {
        timeout = window.setTimeout(
          checkDeadline,
          Math.min(remaining, 2_147_483_647)
        )
      }
    }
    checkDeadline()
    document.addEventListener("visibilitychange", checkDeadline)
    return () => {
      clearTimeout(timeout)
      document.removeEventListener("visibilitychange", checkDeadline)
    }
  }, [deadline])

  if (
    !timer.running ||
    !timer.startedAt ||
    !timer.pausedAt ||
    elapsedMs(timer, Date.parse(timer.pausedAt)) <=
      minutesToMs(settings.maxWorkMinutes)
  )
    return null

  return (
    <Suspense fallback={<Loading />}>
      <ForgotToStopDialog
        key={timer.startedAt}
        timerState={timer}
        settings={settings}
      />
    </Suspense>
  )
}
