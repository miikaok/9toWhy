import type { Settings } from "@/db"

export type SettingsSaveStatus = "idle" | "saving" | "saved" | "error"

/** Coalesce edits and serialize writes so a slower save cannot replace a newer edit. */
export function createSettingsAutosave(
  save: (patch: Partial<Settings>) => Promise<void>,
  onStatus: (status: SettingsSaveStatus) => void,
  delayMs = 400
) {
  let pending: Partial<Settings> = {}
  let failed: Partial<Settings> = {}
  let timer: ReturnType<typeof setTimeout> | undefined
  let revision = 0
  let writes = Promise.resolve()

  function flush(): Promise<void> {
    clearTimeout(timer)
    timer = undefined
    if (Object.keys(pending).length === 0) return writes
    const patch = pending
    const savingRevision = revision
    pending = {}
    writes = writes.then(async () => {
      const changes = { ...failed, ...patch }
      try {
        await save(changes)
        failed = {}
        if (savingRevision === revision) onStatus("saved")
      } catch {
        failed = changes
        if (savingRevision === revision) onStatus("error")
      }
    })
    return writes
  }

  function schedule(patch: Partial<Settings>) {
    pending = { ...pending, ...patch }
    revision += 1
    onStatus("saving")
    clearTimeout(timer)
    timer = setTimeout(() => void flush(), delayMs)
  }

  return { schedule, flush }
}
