import test from "node:test"
import assert from "node:assert/strict"
import { createSettingsAutosave } from "../src/lib/settings-autosave.ts"

test("autosave coalesces rapid edits and keeps every changed field", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] })
  const saved = []
  const statuses = []
  const autosave = createSettingsAutosave(
    async (patch) => saved.push(patch),
    (status) => statuses.push(status)
  )
  assert.deepEqual(saved, [])
  autosave.schedule({ totalWorkMinutes: 465 })
  autosave.schedule({ breakMinutes: 45 })
  autosave.schedule({ totalWorkMinutes: 450 })
  t.mock.timers.tick(399)
  assert.deepEqual(saved, [])
  t.mock.timers.tick(1)
  await autosave.flush()
  assert.deepEqual(saved, [{ totalWorkMinutes: 450, breakMinutes: 45 }])
  assert.equal(statuses.at(-1), "saved")
})

test("leaving settings flushes the latest edit without a duplicate timer save", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] })
  const saved = []
  const autosave = createSettingsAutosave(
    async (patch) => saved.push(patch),
    () => {}
  )
  autosave.schedule({ totalWorkMinutes: 450 })
  await autosave.flush()
  assert.deepEqual(saved, [{ totalWorkMinutes: 450 }])
  t.mock.timers.tick(400)
  await autosave.flush()
  assert.equal(saved.length, 1)
})

test("a slow write cannot overwrite a newer edit or report it saved early", async () => {
  const saved = []
  const statuses = []
  let finishFirstSave
  const firstSave = new Promise((resolve) => {
    finishFirstSave = resolve
  })
  const autosave = createSettingsAutosave(
    async (patch) => {
      saved.push(patch)
      if (saved.length === 1) await firstSave
    },
    (status) => statuses.push(status)
  )
  autosave.schedule({ totalWorkMinutes: 450 })
  const firstFlush = autosave.flush()
  await Promise.resolve()
  autosave.schedule({ totalWorkMinutes: 480, locale: "fi" })
  const secondFlush = autosave.flush()
  assert.deepEqual(saved, [{ totalWorkMinutes: 450 }])
  finishFirstSave()
  await firstFlush
  assert.equal(statuses.at(-1), "saving")
  await secondFlush
  assert.deepEqual(saved, [
    { totalWorkMinutes: 450 },
    { totalWorkMinutes: 480, locale: "fi" },
  ])
  assert.equal(statuses.at(-1), "saved")
})

test("failed changes are reported and included when the next edit retries", async () => {
  const saved = []
  const statuses = []
  const autosave = createSettingsAutosave(
    async (patch) => {
      saved.push(patch)
      if (saved.length === 1) throw new Error("storage unavailable")
    },
    (status) => statuses.push(status)
  )
  autosave.schedule({ totalWorkMinutes: 450 })
  await autosave.flush()
  assert.equal(statuses.at(-1), "error")
  autosave.schedule({ locale: "fi" })
  await autosave.flush()
  assert.deepEqual(saved.at(-1), { totalWorkMinutes: 450, locale: "fi" })
  assert.equal(statuses.at(-1), "saved")
})
