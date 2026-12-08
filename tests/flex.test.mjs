import test from "node:test"
import assert from "node:assert/strict"
import {
  calculateFlexBeforeDate,
  calculateTotalFlex,
  getDailyFlex,
  getDaySummary,
  getEffectiveDailyTarget,
  getWorkCompletionMinutes,
  getDailyFlexUsed,
  getDailyOffCost,
  getFullDaysOff,
  getDailyWorkedMinutes,
  getRemainingDayMinutes,
  netDayFlexBalance,
} from "../src/lib/flex.ts"

const settings = {
  totalWorkMinutes: 480,
  breakMinutes: 30,
  roundToMinutes: 15,
}

function entry(date, type, duration, id = 1) {
  return {
    id,
    date,
    type,
    duration,
    startTime: `${date}T08:00:00.000Z`,
    endTime: `${date}T16:00:00.000Z`,
    note: "",
  }
}

test("worked days earn flex only above the full clock span", () => {
  const regular = [entry("2026-09-01", "manual", 480)]
  const overtime = [entry("2026-09-02", "timer", 495)]
  assert.equal(getDailyFlex(regular, settings), 0)
  assert.equal(getDailyFlex(overtime, settings), 15)
  assert.equal(calculateTotalFlex([...regular, ...overtime], settings), 15)
})

test("a full day off costs scheduled time less one lunch break", () => {
  const date = "2026-09-03"
  const fullSpan = [entry(date, "flex", 480)]
  const netSpan = [entry(date, "flex", 450)]
  assert.equal(getDailyOffCost(settings), 450)
  for (const entries of [fullSpan, netSpan]) {
    assert.equal(getDailyFlexUsed(entries, settings), 450)
    assert.equal(getRemainingDayMinutes(entries, settings), 0)
    assert.equal(netDayFlexBalance(entries, settings), -450)
  }
  assert.equal(getFullDaysOff(899, settings), 1)
  assert.equal(getFullDaysOff(900, settings), 2)
  assert.equal(getFullDaysOff(-450, settings), 0)
  const balanceAfterDayOff = calculateTotalFlex(
    [entry("2026-09-02", "import", 900), ...fullSpan],
    settings
  )
  assert.equal(balanceAfterDayOff, 450)
  assert.equal(getFullDaysOff(balanceAfterDayOff, settings), 1)
})

test("split full-day flex entries receive only one break allowance", () => {
  const entries = [
    entry("2026-09-04", "flex", 240),
    entry("2026-09-04", "flex", 240, 2),
  ]
  assert.equal(getDailyFlexUsed(entries, settings), 450)
  assert.equal(netDayFlexBalance(entries, settings), -450)
})

test("the allowance follows settings and never waives extra flex", () => {
  const noBreak = { ...settings, breakMinutes: 0 }
  const longBreak = { ...settings, breakMinutes: 45 }
  const extraFlex = [entry("2026-09-04", "flex", 500)]
  assert.equal(getDailyOffCost(noBreak), 480)
  assert.equal(getDailyFlexUsed(extraFlex, noBreak), 500)
  assert.equal(getDailyOffCost(longBreak), 435)
  assert.equal(getDailyFlexUsed(extraFlex, settings), 470)
  assert.equal(getDailyFlexUsed(extraFlex, longBreak), 455)
})

test("partial flex and mixed work days use their logged minutes", () => {
  const partial = [entry("2026-09-05", "flex", 240)]
  const mixed = [
    entry("2026-09-06", "manual", 240),
    entry("2026-09-06", "flex", 240, 2),
  ]
  assert.equal(getDailyFlexUsed(partial, settings), 240)
  assert.equal(getRemainingDayMinutes(partial, settings), 210)
  assert.equal(getDailyFlexUsed(mixed, settings), 240)
  assert.equal(getRemainingDayMinutes(mixed, settings), 0)
})

test("imports change only the bank, not worked time or daily flex", () => {
  const imported = [entry("2026-09-07", "import", 900)]
  assert.equal(getDailyWorkedMinutes(imported), 0)
  assert.equal(getDailyFlex(imported, settings), 0)
  assert.equal(netDayFlexBalance(imported, settings), 900)
  assert.equal(calculateFlexBeforeDate(imported, settings, "2026-09-08"), 900)
})

test("a negative opening balance carries forward without marking its day as worked", () => {
  const opening = entry("2026-09-07", "import", -450)
  const overtime = entry("2026-09-08", "manual", 510)
  assert.equal(getDaySummary(opening.date, [opening], settings).hasEntries, false)
  assert.equal(calculateFlexBeforeDate([opening, overtime], settings, overtime.date), -450)
  assert.equal(calculateTotalFlex([opening, overtime], settings), -420)
})

test("an uncovered short workday does not drain the bank", () => {
  const shortDay = [entry("2026-09-08", "manual", 420)]
  assert.equal(getDailyFlex(shortDay, settings), -60)
  assert.equal(netDayFlexBalance(shortDay, settings), 0)
  assert.equal(getRemainingDayMinutes(shortDay, settings), 60)
})

for (const target of [450, 465]) {
  test(`${target}-minute workdays use the configured target throughout flex calculations`, () => {
    const shorterDay = { ...settings, totalWorkMinutes: target }
    const regular = [entry("2026-09-01", "manual", target)]
    const overtime = [entry("2026-09-02", "timer", target + 15)]
    const mixed = [
      entry("2026-09-03", "timer", target - 60),
      entry("2026-09-03", "flex", 60, 2),
    ]
    const fullDayOff = [entry("2026-09-04", "flex", target)]
    assert.equal(getDailyFlex(regular, shorterDay), 0)
    assert.equal(getRemainingDayMinutes(regular, shorterDay), 0)
    assert.equal(getDailyFlex(overtime, shorterDay), 15)
    assert.equal(getRemainingDayMinutes(mixed, shorterDay), 0)
    assert.equal(getDailyFlexUsed(mixed, shorterDay), 60)
    assert.equal(getDailyOffCost(shorterDay), target - 30)
    assert.equal(getDailyFlexUsed(fullDayOff, shorterDay), target - 30)
    assert.equal(getRemainingDayMinutes(fullDayOff, shorterDay), 0)
    assert.equal(getFullDaysOff(2 * (target - 30), shorterDay), 2)
    assert.equal(
      calculateTotalFlex(
        [...regular, ...overtime, ...mixed, ...fullDayOff],
        shorterDay
      ),
      15 - 60 - (target - 30)
    )
  })
}

for (const [target, rounding] of [
  [455, 15],
  [465, 30],
  [450, 15],
]) {
  test(`${target}-minute targets complete exactly with ${rounding}-minute rounding`, () => {
    const config = {
      ...settings,
      totalWorkMinutes: target,
      roundToMinutes: rounding,
    }
    const date = "2026-09-10"
    const imported = [entry(date, "import", 900)]
    const fullWork = entry(
      date,
      "manual",
      getWorkCompletionMinutes(imported, config),
      2
    )
    const completed = [...imported, fullWork]
    assert.equal(fullWork.duration, target)
    assert.equal(getEffectiveDailyTarget(config), target)
    assert.equal(getRemainingDayMinutes(completed, config), 0)
    assert.equal(getWorkCompletionMinutes(completed, config), 0)
    assert.equal(getDaySummary(date, completed, config).dailyFlex, 0)
    assert.equal(netDayFlexBalance(completed, config), 900)

    const partial = [entry(date, "timer", 420)]
    const deficit = getWorkCompletionMinutes(partial, config)
    const filled = [...partial, entry(date, "flex", deficit, 2)]
    assert.equal(deficit, target - 420)
    assert.equal(getRemainingDayMinutes(filled, config), 0)
    assert.equal(getDailyFlexUsed(filled, config), deficit)
    assert.equal(getWorkCompletionMinutes(filled, config), 0)
    assert.equal(getWorkCompletionMinutes(filled, config, 15), 0)

    // Timer-stop and recovery subtract the new session as well as saved flex.
    const priorFlex = [entry(date, "flex", 15)]
    assert.equal(getWorkCompletionMinutes(priorFlex, config, 420), target - 435)
    const almostComplete = [entry(date, "timer", target - 1)]
    assert.equal(getWorkCompletionMinutes(almostComplete, config), 1)
    const oneMinuteFilled = [...almostComplete, entry(date, "flex", 1, 2)]
    assert.equal(getRemainingDayMinutes(oneMinuteFilled, config), 0)

    const flexOnly = [entry(date, "flex", target - 31)]
    assert.equal(getRemainingDayMinutes(flexOnly, config), 1)
    const fullFlex = [...flexOnly, entry(date, "flex", 1, 2)]
    assert.equal(getRemainingDayMinutes(fullFlex, config), 0)
    assert.equal(getDailyFlexUsed(fullFlex, config), target - 30)
  })
}

test("changing the global target updates summaries, completion and historical bank totals", () => {
  const date = "2026-09-11"
  const entries = [entry(date, "timer", 450)]
  const shorter = { ...settings, totalWorkMinutes: 450 }
  assert.equal(getRemainingDayMinutes(entries, settings), 30)
  assert.equal(getRemainingDayMinutes(entries, shorter), 0)
  assert.equal(getDaySummary(date, entries, settings).dailyFlex, -30)
  assert.equal(getDaySummary(date, entries, shorter).dailyFlex, 0)
  const overtime = [entry(date, "timer", 480)]
  assert.equal(calculateTotalFlex(overtime, settings), 0)
  assert.equal(calculateTotalFlex(overtime, shorter), 30)
  assert.equal(calculateFlexBeforeDate(overtime, shorter, "2026-09-12"), 30)
})
