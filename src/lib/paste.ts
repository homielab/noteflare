/** What a paste into the note body should do. */
export type PastePlan =
  | { kind: 'native' } // let the browser paste as usual
  | { kind: 'attach'; text: string; images: File[] } // insert `text` at the cursor (may be ''), then upload `images`

export interface PasteInput {
  /** clipboardData.files */
  files: File[]
  /** clipboardData.types */
  types: string[]
  /** clipboardData.getData('text/plain') */
  text: string
  /** Attachments are on and the note is not in the trash. */
  canAttach: boolean
}

export function planPaste({ files, types, text: raw, canAttach }: PasteInput): PastePlan {
  const images = files.filter((f) => f.type.startsWith('image/'))
  if (!canAttach || !images.length) return { kind: 'native' }

  const text = raw.replace(/\r\n/g, '\n')
  const trimmed = text.trim()
  const names = new Set(files.map((f) => f.name))
  const lines = trimmed.split('\n').map((l) => l.trim()).filter(Boolean)
  const noText = !trimmed || lines.every((l) => names.has(l)) || /^https?:\/\/\S+$/.test(trimmed)
  if (noText) return { kind: 'attach', text: '', images }

  // Office puts a picture of the copied text next to the text: paste only the text.
  if (images.length === 1 && (types.includes('text/html') || types.includes('text/rtf'))) return { kind: 'native' }
  return { kind: 'attach', text, images }
}
