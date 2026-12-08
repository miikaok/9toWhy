import test from "node:test"
import assert from "node:assert/strict"
import {
  formatTimeInput,
  parseDurationInput,
  parseWorkdayDuration,
} from "../src/lib/time.ts"

test("workday durations support fractional hours without rounding", () => {
  for (const [input, minutes] of [
    ["07:30", 450],
    ["7:30", 450],
    ["07:45", 465],
    ["08:00", 480],
    ["00:01", 1],
    ["24:00", 1440],
  ]) {
    assert.equal(parseWorkdayDuration(input), minutes)
    assert.equal(parseWorkdayDuration(formatTimeInput(minutes)), minutes)
  }
})

test("invalid workday durations cannot become a daily target", () => {
  for (const input of [
    "",
    "00:00",
    "7",
    "7.5",
    "07:3",
    "07:60",
    "-1:30",
    "24:01",
    "25:00",
    "NaN:00",
    " 07:30 ",
  ]) {
    assert.equal(parseWorkdayDuration(input), null, input)
  }
})

test("break duration accepts zero without accepting unfinished or malformed edits", () => {
  assert.equal(parseDurationInput("00:00"), 0)
  assert.equal(parseDurationInput("00:30"), 30)
  for (const input of ["", "00:", "00:6", "00:60", "-1:00", "24:01"]) {
    assert.equal(parseDurationInput(input), null)
  }
})
