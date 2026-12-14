import { lazy, startTransition, useEffect, useRef, useState } from "react"
import { useDrag } from "@use-gesture/react"
import { Hand } from "lucide-react"
import { Button } from "@/components/ui/button"
import { AppShell } from "@/components/layout/AppShell"
import { BottomNav, type TabId } from "@/components/layout/BottomNav"
import { TimerRecovery } from "@/components/timer/TimerRecovery"
import { TimerView } from "@/components/timer/TimerView"
import { WhatsNewDialog, LAST_SEEN_KEY } from "@/components/WhatsNewDialog"
import { parseChangelog, compareVersions } from "@/lib/changelog"
import type { ChangelogEntry } from "@/lib/changelog"
import { hapticTap } from "@/lib/haptics"
import { useI18n } from "@/hooks/use-i18n"

const CalendarView = lazy(() =>
  import("@/components/calendar/CalendarView").then((m) => ({
    default: m.CalendarView,
  }))
)
const ReportView = lazy(() =>
  import("@/components/report/ReportView").then((m) => ({
    default: m.ReportView,
  }))
)
const BankView = lazy(() =>
  import("@/components/bank/BankView").then((m) => ({ default: m.BankView }))
)
const SettingsView = lazy(() =>
  import("@/components/settings/SettingsView").then((m) => ({
    default: m.SettingsView,
  }))
)
const VIEWS = {
  timer: TimerView,
  calendar: CalendarView,
  report: ReportView,
  bank: BankView,
  settings: SettingsView,
}

const TAB_ORDER: TabId[] = ["timer", "calendar", "report", "bank", "settings"]
const ACTIVE_TAB_STORAGE_KEY = "9towhy.activeTab"

function clampTab(index: number) {
  return Math.max(0, Math.min(TAB_ORDER.length - 1, index))
}

function isTabId(value: string | null): value is TabId {
  return value !== null && Object.hasOwn(VIEWS, value)
}

export function App() {
  return (
    <AppShell>
      <Tabs />
      <TimerRecovery />
      <Onboarding />
    </AppShell>
  )
}

function Tabs() {
  const [activeTab, setActiveTab] = useState<TabId>(() => {
    if (typeof window === "undefined") return "timer"
    const stored = localStorage.getItem(ACTIVE_TAB_STORAGE_KEY)
    return isTabId(stored) ? stored : "timer"
  })
  useEffect(() => {
    localStorage.setItem(ACTIVE_TAB_STORAGE_KEY, activeTab)
  }, [activeTab])

  function switchTab(tab: TabId) {
    hapticTap()
    startTransition(() => setActiveTab(tab))
  }

  const activeTabIndex = TAB_ORDER.indexOf(activeTab)
  const tabArea = useRef<HTMLDivElement>(null)
  useDrag(
    ({ last, movement: [mx], velocity: [vx], direction: [dx] }) => {
      if (!last) return
      const swipe = Math.abs(mx) > 60 || vx > 0.4
      if (!swipe) return
      const nextIndex = clampTab(activeTabIndex + (dx > 0 ? -1 : 1))
      if (nextIndex !== activeTabIndex) {
        switchTab(TAB_ORDER[nextIndex])
      }
    },
    { target: tabArea, axis: "x", filterTaps: true }
  )

  const View = VIEWS[activeTab]

  return (
    <div
      className="mx-auto flex h-full min-h-0 w-full max-w-md touch-pan-y flex-col overflow-hidden"
      ref={tabArea}
    >
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <View />
      </div>
      <BottomNav activeTab={activeTab} onTabChange={switchTab} />
    </div>
  )
}

function Onboarding() {
  const { t } = useI18n()
  const [showSwipeHint, setShowSwipeHint] = useState(() => {
    if (typeof window === "undefined") return false
    return localStorage.getItem("9towhy.swipeHintDismissed") !== "1"
  })
  const [whatsNewEntry, setWhatsNewEntry] = useState<ChangelogEntry | null>(
    null
  )
  useEffect(() => {
    void fetch(`${import.meta.env.BASE_URL}CHANGELOG.md`)
      .then((r) => r.text())
      .then((text) => {
        const entries = parseChangelog(text)
        if (entries.length === 0) return
        const latest = entries[0]
        const lastSeen = localStorage.getItem(LAST_SEEN_KEY) ?? "0.0.0"
        if (compareVersions(latest.version, lastSeen) > 0) {
          setWhatsNewEntry(latest)
        }
      })
      .catch(() => undefined)
  }, [])

  return (
    <>
      {showSwipeHint && (
        <div className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+12px)] z-50 flex justify-center px-4">
          <div className="pointer-events-auto w-full max-w-md rounded-xl border bg-card/90 p-3 shadow-md backdrop-blur-sm motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-2">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 rounded-md bg-muted p-2">
                <Hand className="size-4 text-muted-foreground" />
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <p className="text-sm font-medium">{t("app.swipeTipTitle")}</p>
                <p className="text-xs text-muted-foreground">
                  {t("app.swipeTipBody")}
                </p>
                <Button
                  size="sm"
                  className="w-fit"
                  onPointerDown={hapticTap}
                  onClick={() => {
                    localStorage.setItem("9towhy.swipeHintDismissed", "1")
                    setShowSwipeHint(false)
                  }}
                >
                  {t("app.gotIt")}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
      {whatsNewEntry && (
        <WhatsNewDialog
          entry={whatsNewEntry}
          onClose={() => setWhatsNewEntry(null)}
        />
      )}
    </>
  )
}

export default App
