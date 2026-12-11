export type ClockUnit = "hour" | "minute"

// Coordinates are relative to the center of a dial with a radius of 100.
const outerRadius = 77
const innerRadius = 49

export function dialPoint(unit: ClockUnit, value: number) {
  const angle = (value * 2 * Math.PI) / (unit === "hour" ? 12 : 60)
  const radius = unit === "hour" && value >= 12 ? innerRadius : outerRadius
  return { x: radius * Math.sin(angle), y: -radius * Math.cos(angle) }
}

export function dialValue(unit: ClockUnit, x: number, y: number) {
  const distance = Math.hypot(x, y)
  if (distance < 19) return null
  const divisions = unit === "hour" ? 12 : 60
  const turns = Math.atan2(x, -y) / (2 * Math.PI)
  const index = (Math.round(turns * divisions) + divisions) % divisions
  return unit === "hour" && distance < (innerRadius + outerRadius) / 2
    ? index + 12
    : index
}
