import type { CSSProperties } from "react"
import { Snowflake } from "lucide-react"
import "./december-snow.css"

const count = 47
// Start flakes at different heights so the sky is already snowy when the app opens.
const flakes = Array.from({ length: count }, (_, i) => {
  const crystal = i % 3 === 0
  const size = crystal ? 10 + (i % 7) : 2 + (i % 3)
  const duration = 13 + (i % 11)
  return {
    crystal,
    style: {
      left: `${((i + 0.5) / count) * 100}%`,
      width: size,
      height: size,
      opacity: crystal ? 0.78 : 0.52,
      animationDuration: `${duration}s`,
      animationDelay: `${-duration * (((i * 17) % count) / count)}s`,
      "--snow-drift": `${(i % 4 < 2 ? 1 : -1) * (12 + (i % 11))}px`,
    } as CSSProperties,
  }
})

export function DecemberSnow() {
  return (
    <div
      aria-hidden="true"
      className="december-snow pointer-events-none fixed inset-0 -z-10 overflow-hidden text-white"
    >
      {flakes.map(({ crystal, style }, i) => (
        <span
          key={i}
          style={style}
          className={crystal ? undefined : "rounded-full bg-current"}
        >
          {crystal && <Snowflake size="100%" strokeWidth={1.6} />}
        </span>
      ))}
    </div>
  )
}
