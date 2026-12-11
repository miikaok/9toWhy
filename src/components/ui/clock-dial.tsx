import { useRef, type KeyboardEvent, type PointerEvent } from "react"
import { dialPoint, dialValue, type ClockUnit } from "@/lib/clock-dial"

const ticks = Array.from({ length: 60 }, (_, i) => i)
const hours = ticks.slice(0, 24)
const minutes = ticks.filter((n) => n % 5 === 0)

function valueAt(event: PointerEvent<HTMLDivElement>, unit: ClockUnit) {
  const box = event.currentTarget.getBoundingClientRect()
  return dialValue(
    unit,
    ((event.clientX - box.left) / box.width - 0.5) * 200,
    ((event.clientY - box.top) / box.height - 0.5) * 200
  )
}

interface ClockDialProps {
  unit: ClockUnit
  value: number
  label: string
  onPreview: (value: number | null) => void
  onSelect: (value: number, advance: boolean) => void
}

export function ClockDial({
  unit,
  value,
  label,
  onPreview,
  onSelect,
}: ClockDialProps) {
  const pointer = useRef<number | null>(null)
  const max = unit === "hour" ? 23 : 59
  const betweenLabels = unit === "minute" && value % 5 !== 0

  const point = dialPoint(unit, value)
  // End the hand inside the numerals when it points between two minute labels.
  const hand = betweenLabels ? { x: point.x * 0.83, y: point.y * 0.83 } : point

  function cancelPointer(event: PointerEvent<HTMLDivElement>) {
    if (pointer.current !== event.pointerId) return
    pointer.current = null
    onPreview(null)
  }

  function handleKey(event: KeyboardEvent<HTMLDivElement>) {
    if (pointer.current !== null) return
    const values: Record<string, number> = {
      ArrowRight: Math.min(max, value + 1),
      ArrowUp: Math.min(max, value + 1),
      ArrowLeft: Math.max(0, value - 1),
      ArrowDown: Math.max(0, value - 1),
      Home: 0,
      End: max,
      Enter: value,
    }
    const next = values[event.key]
    if (typeof next !== "number") return
    event.preventDefault()
    onSelect(next, event.key === "Enter")
  }

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={String(value).padStart(2, "0")}
      className="clock-dial touch-none rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
      onKeyDown={handleKey}
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0 || pointer.current !== null)
          return
        const next = valueAt(event, unit)
        if (next === null) return
        event.currentTarget.setPointerCapture(event.pointerId)
        pointer.current = event.pointerId
        onPreview(next)
      }}
      onPointerMove={(event) => {
        if (pointer.current !== event.pointerId) return
        const next = valueAt(event, unit)
        if (next !== null) onPreview(next)
      }}
      onPointerUp={(event) => {
        if (pointer.current !== event.pointerId) return
        const next = valueAt(event, unit)
        cancelPointer(event)
        if (next !== null) onSelect(next, true)
      }}
      onPointerCancel={cancelPointer}
      onLostPointerCapture={cancelPointer}
    >
      <svg
        viewBox="-100 -100 200 200"
        aria-hidden="true"
        className="pointer-events-none block w-full"
      >
        <circle r="99" className="fill-primary/5 stroke-primary/12" />
        <g className="stroke-primary/30" strokeLinecap="round">
          {ticks.map((tick) => (
            <line
              key={tick}
              className={
                unit === "minute" && tick === value
                  ? "stroke-primary"
                  : undefined
              }
              transform={`rotate(${tick * 6})`}
              y1="-94"
              y2={tick % 5 === 0 ? -90 : -93}
              strokeWidth={tick % 5 === 0 ? 1.4 : 0.7}
            />
          ))}
        </g>
        {unit === "hour" && (
          <circle
            r="62"
            className="fill-none stroke-primary/8"
            strokeWidth=".7"
          />
        )}
        <line
          x2={hand.x}
          y2={hand.y}
          className="stroke-primary"
          strokeWidth="1.5"
        />
        <circle r="3" className="fill-primary" />
        <circle
          cx={hand.x}
          cy={hand.y}
          r={betweenLabels ? 3.2 : 11.5}
          className="fill-primary"
        />
        <g
          key={unit}
          className="clock-numerals font-medium tabular-nums"
          textAnchor="middle"
        >
          {(unit === "hour" ? hours : minutes).map((n) => {
            const point = dialPoint(unit, n)
            const inner = unit === "hour" && n >= 12
            return (
              <text
                key={n}
                x={point.x}
                y={point.y}
                dy=".34em"
                fontSize={inner ? 9 : 11}
                className={
                  n === value
                    ? "fill-primary-foreground"
                    : inner
                      ? "fill-muted-foreground"
                      : "fill-foreground"
                }
              >
                {String(n).padStart(2, "0")}
              </text>
            )
          })}
        </g>
      </svg>
    </div>
  )
}
