import { memo, type CSSProperties, type ReactNode } from "react"
import { DecemberSnow } from "./DecemberSnow"
import { useTimeGradientColors } from "@/hooks/use-time-gradient"

const Background = memo(function Background() {
  const colors = useTimeGradientColors()

  return (
    <>
      <div
        className="time-gradient fixed inset-0 -z-10"
        style={
          { "--sky-from": colors.from, "--sky-to": colors.to } as CSSProperties
        }
      />
      <div
        className="fixed inset-0 -z-10 bg-background motion-safe:transition-opacity motion-safe:duration-[2s]"
        style={{ opacity: colors.opacity }}
      />
      {colors.snow && <DecemberSnow />}
    </>
  )
})

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative h-svh overflow-hidden">
      <Background />
      <main className="box-border flex h-svh flex-col overflow-hidden pt-[env(safe-area-inset-top)] pb-[calc(4.25rem+env(safe-area-inset-bottom))]">
        {children}
      </main>
    </div>
  )
}
