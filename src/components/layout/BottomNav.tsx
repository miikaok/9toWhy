import { Timer, Calendar, BarChart3, Wallet, Settings } from "lucide-react"
import { TapFeedback } from "@/components/shared/TapFeedback"
import { cn } from "@/lib/utils"
import { motion } from "framer-motion"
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
      <div className="mx-auto flex max-w-md items-center justify-around">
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
              {isActive && (
                <motion.div
                  layoutId="activeTab"
                  className="absolute top-1.5 h-7 w-12 rounded-full bg-primary/10"
                  transition={{ type: "spring", stiffness: 500, damping: 35 }}
                />
              )}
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
