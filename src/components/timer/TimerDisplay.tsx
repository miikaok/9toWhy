import { formatTimer } from "@/lib/time"

interface TimerDisplayProps {
  elapsedMs: number
  targetMs: number
  isRunning: boolean
}

export function TimerDisplay({
  elapsedMs,
  targetMs,
  isRunning,
}: TimerDisplayProps) {
  const progress = Math.min(elapsedMs / targetMs, 1)
  const circumference = 2 * Math.PI * 120
  const strokeDashoffset = circumference * (1 - progress)
  const overTarget = elapsedMs > targetMs

  return (
    <div className="relative flex items-center justify-center">
      <svg
        width="280"
        height="280"
        viewBox="0 0 280 280"
        className="size-[clamp(11rem,32svh,17.5rem)] -rotate-90"
      >
        <circle
          cx="140"
          cy="140"
          r="120"
          fill="none"
          stroke="currentColor"
          strokeWidth="5"
          className="text-primary/15"
        />
        <circle
          cx="140"
          cy="140"
          r="120"
          fill="none"
          strokeWidth="5"
          strokeLinecap="round"
          className="motion-safe:transition-[stroke-dashoffset,stroke] motion-safe:duration-500 motion-safe:ease-out"
          stroke={overTarget ? "var(--destructive)" : "var(--primary)"}
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
        />
      </svg>
      <div className="absolute flex flex-col items-center gap-1">
        <span
          data-running={isRunning}
          className="timer-value text-4xl font-semibold tracking-[-0.045em] tabular-nums"
        >
          {formatTimer(elapsedMs)}
        </span>
        {isRunning && (
          <div className="size-2 rounded-full bg-primary motion-safe:animate-pulse motion-safe:[animation-duration:1.5s]" />
        )}
      </div>
    </div>
  )
}
