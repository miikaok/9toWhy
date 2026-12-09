import { createContext } from "react"

export type HapticMode = "off" | "subtle" | "full"

export const HapticModeContext = createContext<HapticMode>("off")

const HAPTIC_MODE_KEY = "9towhy.hapticMode"

function canHaptic() {
  return typeof window !== "undefined"
}

export function getHapticMode(): HapticMode {
  if (!canHaptic()) return "full"
  const value = localStorage.getItem(HAPTIC_MODE_KEY)
  if (value === "off" || value === "subtle" || value === "full") {
    return value
  }
  return "full"
}

export function setHapticMode(mode: HapticMode) {
  if (!canHaptic()) return
  localStorage.setItem(HAPTIC_MODE_KEY, mode)
}

function vibrate(pattern: number | number[]) {
  if (
    typeof navigator === "undefined" ||
    typeof navigator.vibrate !== "function"
  )
    return
  const mode = getHapticMode()
  if (mode !== "off") navigator.vibrate(mode === "subtle" ? 50 : pattern)
}

export function hapticTap() {
  vibrate(50)
}

export function hapticSuccess() {
  vibrate([50, 70, 50])
}

export function hapticError() {
  vibrate([50, 70, 50, 70, 50])
}
