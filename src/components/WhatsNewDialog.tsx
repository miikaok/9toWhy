import { Sparkles, CheckCircle2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { ChangelogEntry } from "@/lib/changelog"
import { useI18n } from "@/hooks/use-i18n"
import { hapticSuccess } from "@/lib/haptics"

const LAST_SEEN_KEY = "9towhy.lastSeenVersion"

interface WhatsNewDialogProps {
  entry: ChangelogEntry
  onClose: () => void
}

export function WhatsNewDialog({ entry, onClose }: WhatsNewDialogProps) {
  const { t } = useI18n()

  const handleClose = () => {
    hapticSuccess()
    localStorage.setItem(LAST_SEEN_KEY, entry.version)
    onClose()
  }

  return (
    <>
      {/* Backdrop */}
      <div
        key="whats-new-backdrop"
        className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm motion-safe:animate-in motion-safe:duration-200 motion-safe:fade-in"
        onClick={handleClose}
      />

      {/* Dialog panel */}
      <div
        key="whats-new-panel"
        className="fixed top-1/2 left-1/2 z-50 w-full max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 motion-safe:animate-in motion-safe:duration-300 motion-safe:zoom-in-95 motion-safe:fade-in motion-safe:slide-in-from-bottom-3 sm:max-w-sm"
      >
        <div className="overflow-hidden rounded-2xl bg-popover shadow-2xl ring-1 ring-foreground/10">
          {/* Header gradient strip */}
          <div className="relative flex items-center gap-3 bg-gradient-to-br from-primary/20 via-primary/10 to-transparent px-5 py-5">
            {/* Decorative background sparkles */}
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              <div className="absolute -top-4 -right-4 size-24 rounded-full bg-primary/10 blur-2xl" />
              <div className="absolute -bottom-6 left-8 size-16 rounded-full bg-primary/8 blur-xl" />
            </div>

            <div className="relative flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 ring-1 ring-primary/20">
              <Sparkles className="size-5 text-primary" />
            </div>

            <div className="relative flex flex-col gap-1">
              <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
                {t("whatsNew.title")}
              </p>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-primary px-2.5 py-0.5 text-xs font-semibold text-primary-foreground tabular-nums">
                  v{entry.version}
                </span>
              </div>
            </div>
          </div>

          {/* Change list */}
          <div className="flex flex-col gap-1 px-5 py-4">
            {entry.changes.map((change, i) => (
              <div
                key={i}
                className="flex items-start gap-2.5 rounded-lg px-1 py-1.5 motion-safe:animate-in motion-safe:duration-200 motion-safe:fill-mode-backwards motion-safe:fade-in motion-safe:slide-in-from-left-2"
                style={{ animationDelay: `${80 + i * 50}ms` }}
              >
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                <span className="text-sm leading-snug text-foreground/90">
                  {change}
                </span>
              </div>
            ))}
          </div>

          {/* Footer */}
          <div className="-mx-0 border-t border-border/60 bg-muted/40 px-5 py-4">
            <Button className="w-full" onClick={handleClose}>
              {t("whatsNew.gotIt")}
            </Button>
          </div>
        </div>
      </div>
    </>
  )
}

export { LAST_SEEN_KEY }
