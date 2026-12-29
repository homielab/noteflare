import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// No DOM in this suite: a small history list stands in for the browser's.
// As in a browser, back() only takes effect later, when popstate is delivered.
let entries: unknown[]
let index: number
let onPop: (() => void) | undefined
let queued: number

const go = (delta: number) => {
  if (entries[index + delta] === undefined) return
  index += delta
  onPop?.()
}
const pressBack = () => go(-1)
const pressForward = () => go(1)
/** Delivers the history.back() calls the code under test made. */
const settle = () => {
  for (; queued > 0; queued--) pressBack()
}
/** pushState drops whatever was ahead, as in a browser. */
const pushState = (state: unknown) => {
  entries.splice(++index, Infinity, state)
}

let openBackEntry: typeof import('../src/lib/backClose').openBackEntry
let abandonBackEntry: typeof import('../src/lib/backClose').abandonBackEntry

/** An overlay that closes itself on Back, the way the note editor does. */
const openOverlay = () => {
  let release = () => {}
  const onBack = vi.fn(() => release())
  release = openBackEntry(onBack)
  return { onBack, release }
}

beforeEach(async () => {
  entries = [null]
  index = 0
  queued = 0
  onPop = undefined
  vi.stubGlobal('history', {
    get state() {
      return entries[index]
    },
    pushState,
    back: () => queued++,
  })
  vi.stubGlobal('window', { addEventListener: (_: string, fn: () => void) => (onPop = fn) })
  vi.resetModules()
  ;({ openBackEntry, abandonBackEntry } = await import('../src/lib/backClose'))
})

afterEach(() => vi.unstubAllGlobals())

describe('openBackEntry', () => {
  it('closes the overlay on Back and returns to where it was opened', () => {
    const { onBack } = openOverlay()
    expect(index).toBe(1)

    pressBack()
    settle()
    expect(onBack).toHaveBeenCalledOnce()
    expect(index).toBe(0)
  })

  it('removes its entry when the overlay is closed another way', () => {
    const { onBack, release } = openOverlay()
    release()
    settle()
    expect(index).toBe(0)
    expect(onBack).not.toHaveBeenCalled()
  })

  it('steps back off the entry when Forward follows Back', () => {
    const { onBack } = openOverlay()
    pressBack()

    pressForward()
    settle()
    expect(index).toBe(0)
    expect(onBack).toHaveBeenCalledOnce()
  })

  it('steps back off the entry when Forward follows another way of closing', () => {
    const { onBack, release } = openOverlay()
    release()
    settle()

    for (let i = 0; i < 3; i++) {
      pressForward()
      settle()
      expect(index).toBe(0)
    }
    expect(onBack).not.toHaveBeenCalled()
  })

  it('closes normally when opened after a Forward', () => {
    openOverlay().release()
    settle()
    pressForward()
    settle()

    const { onBack } = openOverlay()
    expect(index).toBe(1)
    pressBack()
    settle()
    expect(onBack).toHaveBeenCalledOnce()
    expect(index).toBe(0)
  })

  it('stays open when opened while stepping back off a stale entry', () => {
    openOverlay().release()
    settle()
    pressForward() // the step back is now in flight

    const { onBack } = openOverlay()
    settle()
    expect(onBack).not.toHaveBeenCalled()
    expect(index).toBe(1)
    pressBack()
    expect(onBack).toHaveBeenCalledOnce()
  })

  it('does not pile up entries over many openings', () => {
    for (let i = 0; i < 20; i++) {
      openOverlay().release()
      settle()
    }
    expect(index).toBe(0)
    expect(entries).toHaveLength(2)
  })

  it('stays open when reopened before the old entry is gone', () => {
    openBackEntry(vi.fn())()
    const onBack = vi.fn()
    openBackEntry(onBack)
    settle()
    expect(onBack).not.toHaveBeenCalled()
    expect(index).toBe(1)

    pressBack()
    expect(onBack).toHaveBeenCalledOnce()
  })

  // Sign-out redirects and removes the note in one go; a back() would cancel the redirect.
  it('leaves the history alone when the overlay closes because the page is leaving', () => {
    const { onBack, release } = openOverlay()
    abandonBackEntry()
    release()
    expect(queued).toBe(0)
    expect(index).toBe(1)
    expect(onBack).not.toHaveBeenCalled()
  })

  it('ignores Back and Forward once the page is leaving', () => {
    const { onBack, release } = openOverlay()
    abandonBackEntry()
    release()
    pressBack()
    pressForward()
    expect(queued).toBe(0)
    expect(onBack).not.toHaveBeenCalled()
  })

  // The browser asked "leave this page?" and the answer was no.
  it('works again when an overlay opens after the redirect was called off', () => {
    const first = openOverlay()
    abandonBackEntry()
    first.release()

    const { onBack } = openOverlay()
    expect(entries).toHaveLength(2)
    pressBack()
    settle()
    expect(onBack).toHaveBeenCalledOnce()
    expect(index).toBe(0)
  })

  it('reuses an entry that survived a reload', () => {
    pushState({ noteflareOverlay: true })
    openBackEntry(vi.fn())
    expect(entries).toHaveLength(2)
    expect(index).toBe(1)
  })
})
