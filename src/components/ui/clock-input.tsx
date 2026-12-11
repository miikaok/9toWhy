import { useState } from "react"
import { Check, ChevronDown, Clock3, Minus, Plus } from "lucide-react"
import { Dialog } from "radix-ui"
import { Button } from "@/components/ui/button"
import { ClockDial } from "@/components/ui/clock-dial"
import { useI18n } from "@/hooks/use-i18n"
import type { ClockUnit } from "@/lib/clock-dial"
import { formatTimeInput, parseTimeInput } from "@/lib/time"
import { cn } from "@/lib/utils"
import "./clock-input.css"

interface ClockInputProps {
  label: string
  value: string
  onChange: (value: string) => void
  className?: string
}

export function ClockInput({
  label,
  value,
  onChange,
  className,
}: ClockInputProps) {
  const [open, setOpen] = useState(false)
  const [session, setSession] = useState(0)

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (next) setSession((id) => id + 1)
        setOpen(next)
      }}
    >
      <Dialog.Trigger
        data-vaul-no-drag=""
        aria-label={`${label} · ${value}`}
        className={cn(
          "flex h-11 min-w-0 items-center justify-between gap-1.5 rounded-lg border border-input bg-card/50 px-3 text-base font-medium tabular-nums transition-colors hover:border-primary/40 focus-visible:outline-2 focus-visible:outline-primary dark:bg-input/30",
          className
        )}
      >
        <span>{value}</span>
        <ChevronDown
          aria-hidden="true"
          className="size-3.5 shrink-0 text-muted-foreground"
        />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay
          className="clock-backdrop fixed inset-0 z-50 bg-black/35 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        />
        <Dialog.Content
          data-vaul-no-drag=""
          aria-describedby={undefined}
          className="clock-panel fixed z-50 overflow-y-auto overscroll-contain rounded-3xl bg-popover text-popover-foreground shadow-2xl ring-1 ring-foreground/10 outline-none"
          onPointerDownOutside={(event) => event.preventDefault()}
        >
          <ClockEditor
            key={session}
            label={label}
            value={value}
            open={open}
            onChange={onChange}
          />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function ClockEditor({
  label,
  value,
  open,
  onChange,
}: ClockInputProps & { open: boolean }) {
  const { t } = useI18n()
  const [draft, setDraft] = useState(() => parseTimeInput(value))
  const [unit, setUnit] = useState<ClockUnit>("hour")
  const [preview, setPreview] = useState<number | null>(null)
  const hour = Math.floor(draft / 60)
  const minute = draft % 60
  const current = preview ?? (unit === "hour" ? hour : minute)
  const unitLabel = unit === "hour" ? t("time.hours") : t("time.minutes")

  function select(next: number, advance = false) {
    setDraft(unit === "hour" ? next * 60 + minute : hour * 60 + next)
    if (advance && unit === "hour") setUnit("minute")
  }

  return (
    <div className="clock-editor" inert={!open}>
      <div>
        <Dialog.Title className="mb-4 flex items-center gap-2 text-base font-semibold tracking-tight">
          <Clock3 aria-hidden="true" className="size-4.5 text-primary" />
          {label}
        </Dialog.Title>
        <div className="flex items-center justify-center gap-2">
          {(["hour", "minute"] as const).map((part) => {
            const active = part === unit
            const number = active ? current : part === "hour" ? hour : minute
            const name = part === "hour" ? t("time.hours") : t("time.minutes")
            return (
              <div key={part} className="flex items-center gap-2">
                {part === "minute" && (
                  <span
                    aria-hidden="true"
                    className="pb-4 text-3xl text-muted-foreground/65"
                  >
                    :
                  </span>
                )}
                <button
                  type="button"
                  aria-pressed={active}
                  disabled={preview !== null}
                  onClick={() => setUnit(part)}
                  className="clock-part flex min-w-20 flex-col items-center rounded-xl border border-transparent bg-muted/55 px-3 py-1.5 text-muted-foreground transition-colors aria-pressed:border-primary/25 aria-pressed:bg-primary/10 aria-pressed:text-primary"
                >
                  <span className="text-[2.5rem] leading-none font-medium tracking-tight tabular-nums">
                    {String(number).padStart(2, "0")}
                  </span>
                  <span className="text-xs font-medium">{name}</span>
                </button>
              </div>
            )
          })}
        </div>
      </div>
      <div className="clock-face">
        <ClockDial
          unit={unit}
          value={current}
          label={unitLabel}
          onPreview={setPreview}
          onSelect={select}
        />
        <div className="mt-1 flex items-center justify-center gap-3">
          {([-1, 1] as const).map((step) => {
            const Icon = step === 1 ? Plus : Minus
            const count = unit === "hour" ? 24 : 60
            return (
              <Button
                key={step}
                type="button"
                size="icon"
                variant="ghost"
                className="size-11 rounded-full text-primary"
                disabled={preview !== null}
                aria-label={`${step === 1 ? "+" : "−"}1 · ${unitLabel}`}
                onClick={() => select((current + step + count) % count)}
              >
                <Icon />
              </Button>
            )
          })}
        </div>
      </div>
      <div className="clock-actions flex justify-end gap-2 border-t border-border/70 pt-3">
        <Dialog.Close asChild>
          <Button
            type="button"
            variant="ghost"
            className="h-11 px-4"
            disabled={preview !== null}
          >
            {t("calendar.cancel")}
          </Button>
        </Dialog.Close>
        <Dialog.Close asChild>
          <Button
            type="button"
            className="h-11 px-4"
            disabled={preview !== null}
            onClick={() => {
              const result = formatTimeInput(draft)
              if (open && result !== value) onChange(result)
            }}
          >
            <Check />
            {t("time.setTime")}
          </Button>
        </Dialog.Close>
      </div>
    </div>
  )
}
