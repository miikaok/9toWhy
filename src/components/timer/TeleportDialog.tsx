import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { ClockInput } from "@/components/ui/clock-input"
import type { WorkEntry } from "@/db"
import { saveTimerState, useSettings } from "@/db/hooks"
import { hapticSuccess, hapticTap } from "@/lib/haptics"
import { hasOverlap } from "@/lib/time"
import { useI18n } from "@/hooks/use-i18n"
import { useToast } from "@/hooks/use-toast"

interface TeleportDialogProps {
  todayEntries: WorkEntry[]
  onClose: () => void
}

export default function TeleportDialog({
  todayEntries,
  onClose,
}: TeleportDialogProps) {
  const { t } = useI18n()
  const { showToast, toast } = useToast()
  const settings = useSettings()
  const [teleportTime, setTeleportTime] = useState(settings.defaultStartTime)

  const handleTeleportStart = async () => {
    const [hours, minutes] = teleportTime.split(":").map(Number)
    if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return
    const now = new Date()
    const startedAt = new Date(now)
    startedAt.setHours(hours, minutes, 0, 0)
    if (startedAt.getTime() >= now.getTime()) {
      showToast(t("timer.teleportFuture"))
      return
    }
    if (
      hasOverlap(
        startedAt.toISOString(),
        now.toISOString(),
        todayEntries.filter((entry) => entry.type !== "import")
      )
    ) {
      showToast(t("timer.teleportOverlap"))
      return
    }
    hapticSuccess()
    await saveTimerState({
      running: true,
      startedAt: startedAt.toISOString(),
      pausedAt: null,
      accumulatedMs: 0,
    })
    onClose()
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("timer.teleportTitle")}</DialogTitle>
          <DialogDescription>
            {t("timer.teleportDescription")}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <label className="text-xs text-muted-foreground">
            {t("timer.teleportPrompt")}
          </label>
          <ClockInput
            label={t("timer.teleportPrompt")}
            value={teleportTime}
            onChange={setTeleportTime}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onPointerDown={hapticTap} onClick={onClose}>
            {t("timer.teleportCancel")}
          </Button>
          <Button
            onPointerDown={hapticTap}
            onClick={() => void handleTeleportStart()}
          >
            {t("timer.teleportStart")}
          </Button>
        </DialogFooter>
      </DialogContent>
      {toast}
    </Dialog>
  )
}
