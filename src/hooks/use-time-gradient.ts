import { useState, useEffect } from "react"

interface GradientSlot {
  start: number
  end: number
  from: string
  to: string
}

const GRADIENTS: GradientSlot[] = [
  { start: 5, end: 7, from: "#1e1b4b", to: "#fbbf7e" }, // pre-dawn: indigo → warm gold
  { start: 7, end: 9, from: "#fde68a", to: "#67e8f9" }, // sunrise: pale gold → bright aqua
  { start: 9, end: 12, from: "#22d3ee", to: "#ecfeff" }, // morning: vivid cyan → bright beach sky
  { start: 12, end: 15, from: "#67e8f9", to: "#bae6fd" }, // midday: sparkling teal → light sky
  { start: 15, end: 17, from: "#fbbf24", to: "#67e8f9" }, // afternoon: warm gold → teal water
  { start: 17, end: 19, from: "#f87171", to: "#7c3aed" }, // sunset: keep
  { start: 19, end: 22, from: "#1e1b4b", to: "#4c1d95" }, // evening: keep
  { start: 22, end: 5, from: "#0f0a1e", to: "#1e1b4b" }, // night: keep
]

function getGradientForHour(hour: number): { from: string; to: string } {
  for (const slot of GRADIENTS) {
    if (slot.start < slot.end) {
      if (hour >= slot.start && hour < slot.end) {
        return { from: slot.from, to: slot.to }
      }
    } else {
      if (hour >= slot.start || hour < slot.end) {
        return { from: slot.from, to: slot.to }
      }
    }
  }
  return { from: "#0f0a1e", to: "#1e1b4b" }
}

function interpolateColor(
  color1: string,
  color2: string,
  factor: number
): string {
  const r1 = parseInt(color1.slice(1, 3), 16)
  const g1 = parseInt(color1.slice(3, 5), 16)
  const b1 = parseInt(color1.slice(5, 7), 16)
  const r2 = parseInt(color2.slice(1, 3), 16)
  const g2 = parseInt(color2.slice(3, 5), 16)
  const b2 = parseInt(color2.slice(5, 7), 16)
  const r = Math.round(r1 + (r2 - r1) * factor)
  const g = Math.round(g1 + (g2 - g1) * factor)
  const b = Math.round(b1 + (b2 - b1) * factor)
  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`
}

function getCurrentGradientColors(): { from: string; to: string } {
  const now = new Date()
  const hour = now.getHours()
  const minuteFraction = now.getMinutes() / 60

  const current = getGradientForHour(hour)
  const next = getGradientForHour((hour + 1) % 24)

  const currentSlot = GRADIENTS.find((s) => {
    if (s.start < s.end) return hour >= s.start && hour < s.end
    return hour >= s.start || hour < s.end
  })
  const nextSlot = GRADIENTS.find((s) => {
    if (s.start < s.end)
      return (hour + 1) % 24 >= s.start && (hour + 1) % 24 < s.end
    return (hour + 1) % 24 >= s.start || (hour + 1) % 24 < s.end
  })

  if (currentSlot !== nextSlot) {
    const blendFactor = minuteFraction
    const from = interpolateColor(current.from, next.from, blendFactor)
    const to = interpolateColor(current.to, next.to, blendFactor)
    return { from, to }
  }

  return { from: current.from, to: current.to }
}

function getOverlayOpacity(): number {
  const hour = new Date().getHours()
  // Night: max dimming. Daytime: let the gradient breathe.
  if (hour >= 22 || hour < 5) return 0.88 // deep night
  if (hour >= 19) return 0.82 // evening
  if (hour >= 17) return 0.75 // sunset
  if (hour >= 7) return 0.74 // daytime — show the gradient
  return 0.72 // pre-dawn
}

function getBackground() {
  return {
    ...getCurrentGradientColors(),
    opacity: getOverlayOpacity(),
    snow: new Date().getMonth() === 11,
  }
}

export function useTimeGradientColors() {
  const [colors, setColors] = useState(getBackground)

  useEffect(() => {
    function refresh() {
      if (document.hidden) return
      const next = getBackground()
      setColors((previous) =>
        previous.from === next.from &&
        previous.to === next.to &&
        previous.opacity === next.opacity &&
        previous.snow === next.snow
          ? previous
          : next
      )
    }
    const interval = setInterval(refresh, 60_000)
    document.addEventListener("visibilitychange", refresh)
    return () => {
      clearInterval(interval)
      document.removeEventListener("visibilitychange", refresh)
    }
  }, [])

  return colors
}
