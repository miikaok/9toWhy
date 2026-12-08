import { useI18n } from "@/hooks/use-i18n"
import { cn } from "@/lib/utils"

const clockOptions = (count: number) =>
  Array.from({ length: count }, (_, n) => String(n).padStart(2, "0"))

const hours = clockOptions(24)
const minutes = clockOptions(60)

// Native time inputs choose their hour cycle from the device settings.
// Numeric selects keep the mobile picker and show the same clock on every device.
export function ClockInput({
  label,
  value,
  onChange,
  className,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  className?: string
}) {
  const { t } = useI18n()
  const [hour, minute] = value.split(":")
  const segment =
    "h-full min-w-0 flex-1 appearance-none rounded-md bg-transparent text-center text-base tabular-nums focus-visible:outline-ring"

  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        "flex h-11 min-w-0 items-center rounded-lg border border-input px-1 dark:bg-input/30",
        className
      )}
    >
      <select
        aria-label={label + " · " + t("forgot.hoursPlaceholder")}
        className={segment}
        value={hour}
        onChange={(e) => onChange(e.target.value + ":" + minute)}
      >
        {hours.map((h) => (
          <option key={h} value={h}>
            {h}
          </option>
        ))}
      </select>
      <span aria-hidden="true">:</span>
      <select
        aria-label={label + " · " + t("forgot.minutesPlaceholder")}
        className={segment}
        value={minute}
        onChange={(e) => onChange(hour + ":" + e.target.value)}
      >
        {minutes.map((m) => (
          <option key={m} value={m}>
            {m}
          </option>
        ))}
      </select>
    </div>
  )
}
