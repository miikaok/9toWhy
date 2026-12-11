import test from "node:test"
import assert from "node:assert/strict"
import { dialPoint, dialValue } from "../src/lib/clock-dial.ts"

test("each hour and individual minute can be selected at its displayed position", () => {
  for (const [unit, count] of [
    ["hour", 24],
    ["minute", 60],
  ]) {
    for (let value = 0; value < count; value++) {
      const { x, y } = dialPoint(unit, value)
      assert.equal(dialValue(unit, x, y), value)
    }
  }
})

test("midnight and noon occupy separate rings and minute selection wraps at the top", () => {
  assert.equal(dialValue("hour", 0, -80), 0)
  assert.equal(dialValue("hour", 0, -50), 12)
  assert.equal(dialValue("minute", -8, -80), 59)
  assert.equal(dialValue("minute", -2, -80), 0)
  assert.equal(dialValue("hour", 0, 0), null)
})
