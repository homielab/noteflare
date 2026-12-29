import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// No DOM in this suite: a small history stack stands in for the browser's.
// As in a browser, back() only takes effect later, when popstate is delivered.
let entries: unknown[]
let onPop: () => void
let queued: number

const pressBack = () => {
  entries.pop()
  onPop()
}
/** Delivers the history.back() calls the code under test made. */
const settle = () => {
  for (; queued > 0; queued--) pressBack()
}

let openBackEntry: typeof import('../src/lib/backClose').openBackEntry

beforeEach(async () => {
  entries = [null]
  queued = 0
  vi.stubGlobal('history', {
    get state() {
      return entries.at(-1)
    },
    pushState: (state: unknown) => entries.push(state),
    back: () => queued++,
  })
  vi.stubGlobal('window', { addEventListener: (_: string, fn: () => void) => (onPop = fn) })
  vi.resetModules()
  ;({ openBackEntry } = await import('../src/lib/backClose'))
})

afterEach(() => vi.unstubAllGlobals())

describe('openBackEntry', () => {
  it('closes the overlay on Back and leaves the history as it was', () => {
    let release = () => {}
    const onBack = vi.fn(() => release())
    release = openBackEntry(onBack)
    expect(entries).toHaveLength(2)

    pressBack()
    settle()
    expect(onBack).toHaveBeenCalledOnce()
    expect(entries).toEqual([null])
  })

  it('removes its entry when the overlay is closed another way', () => {
    const onBack = vi.fn()
    openBackEntry(onBack)()
    settle()
    expect(entries).toEqual([null])
    expect(onBack).not.toHaveBeenCalled()
  })

  it('stays open when reopened before the old entry is gone', () => {
    openBackEntry(vi.fn())()
    const onBack = vi.fn()
    openBackEntry(onBack)
    settle()
    expect(onBack).not.toHaveBeenCalled()
    expect(entries).toHaveLength(2)

    pressBack()
    expect(onBack).toHaveBeenCalledOnce()
  })

  it('reuses an entry that survived a reload', () => {
    entries.push({ noteflareOverlay: true })
    openBackEntry(vi.fn())
    expect(entries).toHaveLength(2)
  })
})
