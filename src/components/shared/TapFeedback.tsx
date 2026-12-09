import { useContext } from "react"
import { hapticTrigger } from "ios-haptics"
import { HapticModeContext } from "@/lib/haptics"

// The label must already be under the finger when the user taps. Give the
// library its own host so React removes the label when feedback is turned off.
export function TapFeedback() {
  const mode = useContext(HapticModeContext)
  if (
    mode === "off" ||
    typeof navigator.vibrate === "function" ||
    typeof HTMLInputElement === "undefined" ||
    !("switch" in HTMLInputElement.prototype)
  )
    return null

  return (
    <span
      aria-hidden="true"
      ref={hapticTrigger}
      className="pointer-events-none absolute inset-0 [&>label]:pointer-events-auto"
    />
  )
}
