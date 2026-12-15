import { useCallback, useEffect, useRef, useState } from 'react'
import { escapeHtml, sanitizeRichHtml } from '../utils/richText'

const FORMATS = [
  { cmd: 'bold', label: 'B', title: 'Bold (Ctrl+B)', extra: 'font-bold' },
  { cmd: 'italic', label: 'I', title: 'Italic (Ctrl+I)', extra: 'italic' },
  { cmd: 'underline', label: 'U', title: 'Underline (Ctrl+U)', extra: 'underline' },
]

function placeCaretAtEnd(el) {
  try {
    const range = document.createRange()
    range.selectNodeContents(el)
    range.collapse(false)
    const sel = window.getSelection()
    sel.removeAllRanges()
    sel.addRange(range)
  } catch {
    /* ignore */
  }
}

/**
 * Lightweight rich-text field: contenteditable with a popup B/I/U toolbar.
 * Stores a safe HTML subset (bold / italic / underline / line breaks).
 */
export default function RichTextField({
  value = '',
  onChange,
  onBlur,
  placeholder = '',
  disabled = false,
  rows = 3,
  className = '',
  ariaLabel,
  autoFocus = false,
}) {
  const editorRef = useRef(null)
  const [focused, setFocused] = useState(false)
  const [active, setActive] = useState({})

  useEffect(() => {
    if (!autoFocus) return undefined
    const el = editorRef.current
    if (!el) return undefined
    const t = setTimeout(() => el.focus(), 0)
    return () => clearTimeout(t)
  }, [autoFocus])

  useEffect(() => {
    const el = editorRef.current
    if (!el) return
    if (document.activeElement === el) return
    const safe = sanitizeRichHtml(value)
    if (el.innerHTML !== safe) el.innerHTML = safe
  }, [value, disabled])

  const emit = useCallback(() => {
    const el = editorRef.current
    if (!el) return
    onChange?.(sanitizeRichHtml(el.innerHTML))
  }, [onChange])

  const refreshActive = useCallback(() => {
    try {
      setActive({
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        underline: document.queryCommandState('underline'),
      })
    } catch {
      /* ignore */
    }
  }, [])

  const exec = useCallback(
    (cmd) => {
      const el = editorRef.current
      if (!el || disabled) return
      el.focus()
      try {
        document.execCommand('styleWithCSS', false, false)
        document.execCommand(cmd, false, null)
      } catch {
        /* ignore */
      }
      emit()
      refreshActive()
    },
    [disabled, emit, refreshActive]
  )

  const handleInput = () => {
    const el = editorRef.current
    if (!el) return
    const safe = sanitizeRichHtml(el.innerHTML)
    if (safe !== el.innerHTML) {
      el.innerHTML = safe
      placeCaretAtEnd(el)
    }
    emit()
  }

  const handleKeyDown = (e) => {
    const key = e.key.toLowerCase()
    if ((e.ctrlKey || e.metaKey) && (key === 'b' || key === 'i' || key === 'u')) {
      e.preventDefault()
      exec(key === 'b' ? 'bold' : key === 'i' ? 'italic' : 'underline')
      return
    }
    if (e.key === 'Enter') {
      e.preventDefault()
      try {
        document.execCommand('insertLineBreak', false, null)
      } catch {
        document.execCommand('insertHTML', false, '<br>')
      }
      emit()
    }
  }

  const handlePaste = (e) => {
    e.preventDefault()
    const text = e.clipboardData?.getData('text/plain') || ''
    if (!text) return
    const html = escapeHtml(text).replace(/\r?\n/g, '<br>')
    try {
      document.execCommand('insertHTML', false, html)
    } catch {
      /* ignore */
    }
    emit()
  }

  const handleFocus = () => {
    setFocused(true)
    try {
      document.execCommand('styleWithCSS', false, false)
    } catch {
      /* ignore */
    }
  }

  const handleBlur = () => {
    setFocused(false)
    setActive({})
    const el = editorRef.current
    if (el) {
      const safe = sanitizeRichHtml(el.innerHTML)
      if (el.innerHTML !== safe) el.innerHTML = safe
    }
    onBlur?.()
  }

  const minHeight = `${Math.max(1, rows) * 1.6}rem`
  const maxHeight = rows >= 3 ? '18rem' : undefined

  return (
    <div className={`relative ${className}`}>
      {focused && !disabled ? (
        <div className="absolute -top-9 left-0 z-40 flex items-center gap-0.5 rounded-lg border border-surface-border bg-white px-1 py-0.5 shadow-md">
          {FORMATS.map((f) => (
            <button
              key={f.cmd}
              type="button"
              title={f.title}
              aria-label={f.title}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => exec(f.cmd)}
              className={`w-7 h-6 inline-flex items-center justify-center rounded text-xs text-ink hover:bg-surface-muted ${
                f.extra
              } ${active[f.cmd] ? 'bg-brand-soft text-brand' : ''}`}
            >
              {f.label}
            </button>
          ))}
        </div>
      ) : null}
      <div
        ref={editorRef}
        className={`rich-editor w-full rounded-lg border border-surface-border bg-white px-3 py-2 text-sm text-ink overflow-y-auto focus:border-brand focus:ring-1 focus:ring-brand ${
          disabled ? 'opacity-50 pointer-events-none' : ''
        }`}
        style={{ minHeight, maxHeight }}
        contentEditable={!disabled}
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label={ariaLabel}
        aria-disabled={disabled || undefined}
        data-placeholder={placeholder}
        onInput={handleInput}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        onPaste={handlePaste}
        onMouseUp={refreshActive}
        onKeyUp={refreshActive}
      />
    </div>
  )
}
