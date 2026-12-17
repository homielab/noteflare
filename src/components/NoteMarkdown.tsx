import { Children, memo, useMemo, type ComponentProps, type ReactNode } from 'react'
import { Markdown, type MarkdownComponents } from '@tanstack/markdown/react'
import { cn } from '@/lib/utils'
import { useI18n } from '@/i18n'
import { highlightCode } from '@/lib/highlight'
import { keepIndent, splitIndent } from '@/lib/indent'
import { AttachmentFile, AttachmentImage, attachmentIdOf, attachmentSize } from '@/lib/attachments'

interface Props {
  source: string
  /** When set, checkboxes are clickable and report their index. */
  onToggleTask?: (index: number) => void
  className?: string
  /**
   * False for text that comes from outside the user's own notes (release notes from GitHub):
   * images are shown as their alt text, so rendering never contacts a third-party server,
   * and links to attachments stay plain links.
   */
  images?: boolean
}

/**
 * Renders Markdown with TanStack Markdown. The library escapes raw HTML and drops
 * executable URLs (javascript:…) by default, so no extra sanitizing step is needed.
 */
export const NoteMarkdown = memo(function NoteMarkdown({ source, onToggleTask, className, images = true }: Props) {
  const { t } = useI18n()
  const shown = useMemo(() => keepIndent(source), [source])
  let taskIndex = 0 // render order matches source order

  const components: MarkdownComponents = {
    p: ({ children, ...props }: ComponentProps<'p'>) => <p {...props}>{withIndent(children)}</p>,
    li: ({ children, ...props }: ComponentProps<'li'>) => <li {...props}>{withIndent(children)}</li>,
    a: (props: ComponentProps<'a'>) =>
      images && attachmentIdOf(props.href) ? (
        <AttachmentFile id={attachmentIdOf(props.href)!}>{props.children}</AttachmentFile>
      ) : (
        <a {...props} target="_blank" rel="noopener noreferrer nofollow" onClick={(e) => e.stopPropagation()} />
      ),
    input: (props: ComponentProps<'input'>) => {
      if (props.type !== 'checkbox') return <input {...props} />
      const index = taskIndex++
      return (
        <input
          type="checkbox"
          checked={!!props.checked}
          disabled={!onToggleTask}
          aria-label={props.checked ? t('card.markUndone') : t('card.markDone')}
          onClick={(e) => e.stopPropagation()}
          onChange={() => onToggleTask?.(index)}
        />
      )
    },
    img: (props: ComponentProps<'img'>) =>
      images && attachmentIdOf(props.src) ? (
        <AttachmentImage id={attachmentIdOf(props.src)!} alt={props.alt} width={attachmentSize(props.src)?.w} height={attachmentSize(props.src)?.h} />
      ) : images ? (
        <img {...props} loading="lazy" referrerPolicy="no-referrer" draggable={false} />
      ) : props.alt ? (
        <span className="text-muted-foreground">[{props.alt}]</span>
      ) : null,
  }

  return (
    <div dir="auto" className={cn('md', className)}>
      <Markdown components={components} highlighter={highlightCode}>
        {shown}
      </Markdown>
    </div>
  )
})

/** Shows the indentation of plain lines as typed (see `keepIndent`). */
function withIndent(children: ReactNode): ReactNode {
  return Children.toArray(children).flatMap<ReactNode>((child, i) =>
    typeof child === 'string'
      ? splitIndent(child).map((part, j) =>
          typeof part === 'string' ? part : <span key={`indent-${i}-${j}`} className="indent">{part.indent}</span>,
        )
      : [child],
  )
}
