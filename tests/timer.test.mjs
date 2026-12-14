import test from "node:test"
import assert from "node:assert/strict"
import { elapsedMs, timerDeadline } from "../src/lib/timer.ts"

const session = {
  running: true,
  startedAt: "2026-03-01T22:00:00.000Z",
  pausedAt: null,
  accumulatedMs: 30 * 60_000,
}
const start = Date.parse(session.startedAt)

test("a resumed timer includes previous sessions and expires strictly after the limit", () => {
  const deadline = timerDeadline(session, 180)
  assert.equal(deadline, start + 150 * 60_000 + 1)
  assert.equal(elapsedMs(session, deadline - 1), 180 * 60_000)
  assert.equal(elapsedMs(session, deadline), 180 * 60_000 + 1)
})

test("pausing freezes elapsed time and removes the deadline", () => {
  const paused = { ...session, pausedAt: "2026-03-02T01:00:00.000Z" }
  assert.equal(timerDeadline(paused, 180), null)
  assert.equal(elapsedMs(paused, start + 24 * 3600_000), 210 * 60_000)
})

test("stopped and incomplete timers never schedule an automatic pause", () => {
  for (const timer of [
    { ...session, running: false },
    { ...session, startedAt: null },
    { ...session, startedAt: "invalid" },
  ]) {
    assert.equal(timerDeadline(timer, 180), null)
    assert.equal(elapsedMs(timer, start), session.accumulatedMs)
  }
})
