import { Play, Pause, Square, History, CalendarCheck } from "lucide-react"
import { Button } from "@/components/ui/button"

interface TimerControlsProps {
  isRunning: boolean
  isPaused: boolean
  onStart: () => void
  onPause: () => void
  onResume: () => void
  onStop: () => void
  onTeleport?: () => void
  onFillDay?: () => void
  fillDayLabel?: string
}

export function TimerControls({
  isRunning,
  isPaused,
  onStart,
  onPause,
  onResume,
  onStop,
  onTeleport,
  onFillDay,
  fillDayLabel,
}: TimerControlsProps) {
  if (!isRunning && !isPaused) {
    return (
      <div className="flex items-center justify-center gap-6 motion-safe:animate-in motion-safe:zoom-in-90 motion-safe:fade-in">
        <Button
          size="lg"
          variant="secondary"
          className="size-14 rounded-full"
          aria-label={fillDayLabel}
          onClick={onFillDay}
        >
          <CalendarCheck className="size-5" />
        </Button>
        <Button size="lg" className="size-16 rounded-full" onClick={onStart}>
          <Play className="ml-0.5 size-5" />
        </Button>
        <Button
          size="lg"
          variant="secondary"
          className="size-14 rounded-full"
          onClick={onTeleport}
        >
          <History className="size-5" />
        </Button>
      </div>
    )
  }

  return (
    <div className="flex items-center justify-center gap-6 motion-safe:animate-in motion-safe:zoom-in-90 motion-safe:fade-in">
      {isRunning ? (
        <Button
          size="lg"
          variant="secondary"
          className="size-14 rounded-full"
          onClick={onPause}
        >
          <Pause />
        </Button>
      ) : (
        <Button
          size="lg"
          variant="secondary"
          className="size-14 rounded-full"
          onClick={onResume}
        >
          <Play className="ml-0.5" />
        </Button>
      )}
      <Button
        size="lg"
        variant="destructive"
        className="size-14 rounded-full"
        onClick={onStop}
      >
        <Square />
      </Button>
    </div>
  )
}
