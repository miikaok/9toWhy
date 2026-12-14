import { createContext, useContext } from "react"
import { format } from "date-fns"
import { useLiveQuery } from "dexie-react-hooks"
import { db, DEFAULT_SETTINGS, DEFAULT_TIMER_STATE } from "./index"
import type { Settings, TimerState, WorkEntry } from "./index"
import { calculateTotalFlex, getWorkCompletionMinutes } from "@/lib/flex"
import { timerDeadline } from "@/lib/timer"

export const SettingsContext = createContext<Settings>(DEFAULT_SETTINGS)
export const TimerContext = createContext<TimerState>(DEFAULT_TIMER_STATE)

export function useSettings() {
  return useContext(SettingsContext)
}

export function useTimerState() {
  return useContext(TimerContext)
}

function entriesForDate(date: string) {
  return db.workEntries.where("date").equals(date).toArray()
}

export function useEntriesForDate(date: string) {
  return useEntriesInRange(date, date)
}

export function useFlexBeforeDate(date: string, settings: Settings) {
  return useLiveQuery(async () => {
    const earlier = await db.workEntries.where("date").below(date).toArray()
    return calculateTotalFlex(earlier, settings)
  }, [date, settings])
}

export function useEntriesInRange(startDate: string, endDate: string) {
  // Dexie retains the last result while a changed query is pending. Never
  // show yesterday's entries or export last month's rows under a new date.
  const result = useLiveQuery(
    async () => ({
      startDate,
      endDate,
      entries: await db.workEntries
        .where("date")
        .between(startDate, endDate, true, true)
        .toArray(),
    }),
    [startDate, endDate]
  )
  if (result?.startDate !== startDate || result.endDate !== endDate)
    return undefined
  return result.entries
}

export function useAllEntries() {
  return useLiveQuery(() => db.workEntries.toArray())
}

export async function saveSettings(settings: Partial<Settings>) {
  await db.transaction("rw", db.settings, async () => {
    const current = await db.settings.get("default")
    await db.settings.put({
      ...DEFAULT_SETTINGS,
      ...current,
      ...settings,
      id: "default",
    })
  })
}

export async function saveTimerState(state: Partial<TimerState>) {
  await db.transaction("rw", db.timerState, async () => {
    const current = (await db.timerState.get("active")) ?? DEFAULT_TIMER_STATE
    await db.timerState.put({ ...current, ...state, id: "active" })
  })
}

interface TimerCompletion {
  duration: number
  end: Date
  note: string
  flexNote: string
}

// Publish work, optional flex and the timer reset together. A second stop
// from another tab must not add another entry or clear a newer session.
export async function finishTimer(
  timer: TimerState,
  settings: Settings,
  completion: TimerCompletion | null
) {
  await db.transaction("rw", db.timerState, db.workEntries, async () => {
    const current = await db.timerState.get("active")
    if (
      !current?.running ||
      !current.startedAt ||
      current.startedAt !== timer.startedAt ||
      current.pausedAt !== timer.pausedAt
    )
      return

    if (completion && completion.duration > 0) {
      const { duration, end, note, flexNote } = completion
      const date = format(new Date(current.startedAt), "yyyy-MM-dd")
      const flex = settings.autoFillFlexOnStop
        ? getWorkCompletionMinutes(
            await entriesForDate(date),
            settings,
            duration
          )
        : 0
      await addWorkEntry({
        date,
        startTime: current.startedAt,
        endTime: end.toISOString(),
        duration,
        type: "timer",
        note,
      })
      if (flex > 0) {
        await addWorkEntry({
          date,
          startTime: end.toISOString(),
          endTime: new Date(end.getTime() + flex * 60_000).toISOString(),
          duration: flex,
          type: "flex",
          note: flexNote,
        })
      }
    }
    await db.timerState.put(DEFAULT_TIMER_STATE)
  })
}

export async function addWorkEntry(entry: Omit<WorkEntry, "id">) {
  return db.workEntries.add(entry as WorkEntry)
}

export async function updateWorkEntry(id: number, changes: Partial<WorkEntry>) {
  return db.workEntries.update(id, changes)
}

export async function deleteWorkEntry(id: number) {
  return db.workEntries.delete(id)
}

// A deadline can fire after another tab has stopped the timer or raised the limit.
export async function pauseOverdueTimer() {
  await db.transaction("rw", db.timerState, db.settings, async () => {
    const timer = await db.timerState.get("active")
    if (!timer) return
    const settings = await db.settings.get("default")
    const deadline = timerDeadline(
      timer,
      settings?.maxWorkMinutes ?? DEFAULT_SETTINGS.maxWorkMinutes
    )
    const now = Date.now()
    if (deadline !== null && now >= deadline) {
      await db.timerState.update("active", {
        pausedAt: new Date(now).toISOString(),
      })
    }
  })
}
