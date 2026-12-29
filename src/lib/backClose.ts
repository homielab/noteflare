/**
 * Lets the system Back button or gesture close an overlay (the note editor).
 * An installed app has no browser chrome: with nothing in the history, Android's
 * Back leaves the app. So the open overlay gets one history entry of its own,
 * Back removes it and closes the overlay, and closing any other way removes it too.
 * One overlay at a time.
 */
const MARK = 'noteflareOverlay'

let close: (() => void) | null = null
/** Our own history.back() is in flight; its popstate must not close anything. */
let leaving = false
let listening = false
/** The page is navigating away; a history.back() now would cancel that. */
let pageLeaving = false

const onEntry = () => !!(history.state as Record<string, unknown> | null)?.[MARK]
const push = () => history.pushState({ [MARK]: true }, '')

function onPopState() {
  if (pageLeaving) return
  if (!leaving) {
    if (close) return close()
    // Forward landed on the entry of an overlay that is gone: step back off it.
    if (onEntry()) {
      leaving = true
      history.back()
    }
    return
  }
  leaving = false
  // Opened again before the old entry was gone: it needs a new one.
  if (close) push()
}

/** Call when the overlay opens. The returned function is called when it closes, however it closed. */
export function openBackEntry(onBack: () => void) {
  if (!listening) {
    window.addEventListener('popstate', onPopState)
    listening = true
  }
  close = onBack
  // An overlay opening means the page stayed: the redirect was called off.
  pageLeaving = false
  // An entry that survived a reload is reused rather than stacked on.
  if (!leaving && !onEntry()) push()
  return () => {
    close = null
    // After Back the entry is already gone.
    if (pageLeaving || leaving || !onEntry()) return
    leaving = true
    history.back()
  }
}

/** Call before redirecting away: an overlay that closes on the way out leaves the history alone. */
export function abandonBackEntry() {
  pageLeaving = true
}
