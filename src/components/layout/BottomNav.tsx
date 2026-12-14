import { Timer, Calendar, BarChart3, Wallet, Settings } from "lucide-react"
import { TapFeedback } from "@/components/shared/TapFeedback"
import { cn } from "@/lib/utils"
import { useI18n } from "@/hooks/use-i18n"

export type TabId = "timer" | "calendar" | "report" | "bank" | "settings"

const TABS: { id: TabId; icon: typeof Timer }[] = [
  { id: "timer", icon: Timer },
  { id: "calendar", icon: Calendar },
  { id: "report", icon: BarChart3 },
  { id: "bank", icon: Wallet },
  { id: "settings", icon: Settings },
]

interface BottomNavProps {
  activeTab: TabId
  onTabChange: (tab: TabId) => void
}

export function BottomNav({ activeTab, onTabChange }: BottomNavProps) {
  const { t } = useI18n()
  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-border/70 bg-background pb-[env(safe-area-inset-bottom)]">
      <div className="relative mx-auto flex max-w-md items-center justify-around">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1.5 left-0 flex justify-center motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-[cubic-bezier(.2,.9,.3,1.1)]"
          style={{
            width: `${100 / TABS.length}%`,
            transform: `translateX(${TABS.findIndex((tab) => tab.id === activeTab) * 100}%)`,
          }}
        >
          <div className="h-7 w-12 rounded-full bg-primary/10" />
        </div>
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id
          const Icon = tab.icon
          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={cn(
                "relative flex h-14 flex-1 flex-col items-center justify-center gap-1 transition-colors",
                isActive ? "text-primary" : "text-muted-foreground"
              )}
            >
              <Icon className="relative size-5" strokeWidth={1.75} />
              <span className="text-[10px] font-medium">
                {t(`tabs.${tab.id}`)}
              </span>
              <TapFeedback />
            </button>
          )
        })}
      </div>
    </nav>
  )
}
