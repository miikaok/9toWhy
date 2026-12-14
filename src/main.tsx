/* eslint-disable react-refresh/only-export-components */
import {
  StrictMode,
  Suspense,
  useDeferredValue,
  useEffect,
  type ReactNode,
} from "react"
import { createRoot } from "react-dom/client"

import "./index.css"
import { Loading } from "@/components/shared/Loading"
import App from "./App.tsx"
import { ThemeProvider } from "@/components/theme-provider.tsx"
import { registerSW } from "virtual:pwa-register"
import { I18nProvider } from "@/i18n/I18nProvider.tsx"
import { HapticModeContext, setHapticMode } from "@/lib/haptics"
import { useLiveQuery } from "dexie-react-hooks"
import { db, DEFAULT_SETTINGS, DEFAULT_TIMER_STATE } from "@/db"
import { SettingsContext, TimerContext } from "@/db/hooks"

registerSW({
  immediate: true,
  onRegisteredSW(_swUrl, registration) {
    // Poll for updates every hour so a long-lived tab picks up new versions.
    // When autoUpdate finds a new SW it calls skipWaiting + clients.claim,
    // which causes the browser to reload the page so the new CHANGELOG.md
    // is fetched and the What's New dialog fires automatically.
    if (registration) {
      setInterval(() => void registration.update(), 60 * 60 * 1000)
    }
  },
})

function AppRoot({ children }: { children: ReactNode }) {
  const settings = useLiveQuery(async () => ({
    ...DEFAULT_SETTINGS,
    ...(await db.settings.get("default")),
  }))
  const timer = useLiveQuery(
    async () => (await db.timerState.get("active")) ?? DEFAULT_TIMER_STATE
  )
  const hapticMode = settings?.hapticMode
  useEffect(() => {
    if (hapticMode) setHapticMode(hapticMode)
  }, [hapticMode])

  // Reveal the saved tab and locale together, keeping the initial loading
  // state mounted while their modules resolve.
  const ready = useDeferredValue(Boolean(settings && timer))
  if (!ready || !settings || !timer) return <Loading />
  return (
    <SettingsContext.Provider value={settings}>
      <TimerContext.Provider value={timer}>
        <I18nProvider locale={settings.locale}>
          <HapticModeContext.Provider value={settings.hapticMode}>
            {children}
          </HapticModeContext.Provider>
        </I18nProvider>
      </TimerContext.Provider>
    </SettingsContext.Provider>
  )
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider>
      <Suspense fallback={<Loading />}>
        <AppRoot>
          <App />
        </AppRoot>
      </Suspense>
    </ThemeProvider>
  </StrictMode>
)
