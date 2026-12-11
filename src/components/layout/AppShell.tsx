import type { ReactNode } from "react"
import { motion } from "framer-motion"
import { DecemberSnow } from "./DecemberSnow"
import {
  useTimeGradient,
  useGradientOverlayOpacity,
} from "@/hooks/use-time-gradient"

interface AppShellProps {
  children: ReactNode
}

export function AppShell({ children }: AppShellProps) {
  const gradient = useTimeGradient()
  const overlayOpacity = useGradientOverlayOpacity()

  return (
    <div className="relative h-svh overflow-hidden">
      {/* Gradient layer — initial matches animate to prevent flash on mount */}
      <motion.div
        className="fixed inset-0 -z-10"
        initial={{ background: gradient }}
        animate={{ background: gradient }}
        transition={{ duration: 2, ease: "easeInOut" }}
      />
      {/* Tint the time gradient with the active theme for readable foregrounds. */}
      <motion.div
        className="fixed inset-0 -z-10 bg-background"
        initial={{ opacity: overlayOpacity }}
        animate={{ opacity: overlayOpacity }}
        transition={{ duration: 2, ease: "easeInOut" }}
      />
      {new Date().getMonth() === 11 && <DecemberSnow />}
      <main className="box-border flex h-svh flex-col overflow-hidden pt-[env(safe-area-inset-top)] pb-[calc(4.25rem+env(safe-area-inset-bottom))]">
        {children}
      </main>
    </div>
  )
}
