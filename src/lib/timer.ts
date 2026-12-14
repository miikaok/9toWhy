import type { TimerState } from "@/db"
import { minutesToMs } from "./time.ts"

export function elapsedMs(timer: TimerState, now: number): number {
  if (!timer.running || !timer.startedAt) return timer.accumulatedMs
  const end = timer.pausedAt ? Date.parse(timer.pausedAt) : now
  const session = end - Date.parse(timer.startedAt)
  return timer.accumulatedMs + (Number.isFinite(session) ? session : 0)
}

// The recovery prompt appears only once elapsed time exceeds the limit.
export function timerDeadline(
  timer: TimerState,
  maxMinutes: number
): number | null {
  if (!timer.running || !timer.startedAt || timer.pausedAt) return null
  const deadline =
    Date.parse(timer.startedAt) +
    minutesToMs(maxMinutes) -
    timer.accumulatedMs +
    1
  return Number.isFinite(deadline) ? deadline : null
}
