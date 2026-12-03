import { describe, expect, it } from 'vitest'
import { planPaste } from '../src/lib/paste'

const png = (name = 'a.png') => new File(['x'], name, { type: 'image/png' })
const base = { files: [png()], types: ['text/plain', 'Files'], text: 'hello', canAttach: true }

describe('planPaste', () => {
  it('keeps the text and the image', () => {
    const f = png()
    expect(planPaste({ ...base, files: [f] })).toEqual({ kind: 'attach', text: 'hello', images: [f] })
  })
  it('keeps the text with several images', () => {
    const files = [png('a.png'), png('b.png')]
    expect(planPaste({ ...base, files, types: ['text/plain', 'text/html', 'Files'] })).toEqual({ kind: 'attach', text: 'hello', images: files })
  })
  it.each([
    ['empty', ''],
    ['whitespace', ' \n\t '],
    ['file name', 'a.png'],
    ['url', 'https://example.com/a.png'],
  ])('ignores the text when it is %s', (_n, text) => {
    expect(planPaste({ ...base, text })).toMatchObject({ kind: 'attach', text: '' })
  })
  it.each(['text/html', 'text/rtf'])('pastes only the text for one image with %s', (type) => {
    expect(planPaste({ ...base, types: ['text/plain', type, 'Files'] })).toEqual({ kind: 'native' })
  })
  it('is native when attachments are off', () => {
    expect(planPaste({ ...base, canAttach: false })).toEqual({ kind: 'native' })
  })
  it('is native without image files', () => {
    const txt = new File(['x'], 'a.txt', { type: 'text/plain' })
    expect(planPaste({ ...base, files: [txt] })).toEqual({ kind: 'native' })
  })
  it('normalises newlines', () => {
    expect(planPaste({ ...base, text: 'a\r\nb' })).toMatchObject({ text: 'a\nb' })
  })
})
