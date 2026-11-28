'use client'

import { useEffect, useRef } from 'react'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { python } from '@codemirror/lang-python'
import { HighlightStyle, bracketMatching, syntaxHighlighting } from '@codemirror/language'
import { EditorState } from '@codemirror/state'
import { EditorView, keymap, lineNumbers } from '@codemirror/view'
import { tags } from '@lezer/highlight'

export interface CodeMirrorPythonEditorProps {
  value: string
  onChange: (nextValue: string) => void
  readOnly?: boolean
}

const neoBrutalistTheme = EditorView.theme(
  {
    '&': {
      backgroundColor: '#000000',
      color: '#F4F0E6',
      fontFamily: 'var(--font-jetbrains-mono), ui-monospace, monospace',
      fontSize: '0.875rem',
      lineHeight: '1.6',
      borderRadius: '0px',
    },
    '&.cm-focused': {
      outline: '4px solid #3D5AFE',
      outlineOffset: '2px',
    },
    '.cm-scroller': {
      overflow: 'auto',
      maxHeight: '26rem',
      fontFamily: 'var(--font-jetbrains-mono), ui-monospace, monospace',
    },
    '.cm-content': {
      padding: '12px 0',
      caretColor: '#FFD600',
    },
    '.cm-line': {
      padding: '0 14px',
    },
    '.cm-gutters': {
      backgroundColor: '#000000',
      color: '#F4F0E6',
      borderRight: '3px solid #FFFFFF',
      paddingRight: '4px',
      userSelect: 'none',
    },
    '.cm-activeLineGutter': {
      backgroundColor: '#FFD600',
      color: '#000000',
      fontWeight: '700',
    },
    '.cm-activeLine': {
      backgroundColor: 'rgba(255, 255, 255, 0.06)',
    },
    '.cm-cursor, .cm-dropCursor': {
      borderLeftColor: '#FFD600',
      borderLeftWidth: '2px',
    },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground': {
      backgroundColor: '#3D5AFE',
    },
  },
  { dark: true }
)

const neoBrutalistHighlight = HighlightStyle.define([
  {
    tag: [tags.keyword, tags.operatorKeyword, tags.controlKeyword],
    color: '#FFD600',
    fontWeight: '700',
  },
  { tag: [tags.string, tags.special(tags.string)], color: '#00E676' },
  { tag: [tags.number, tags.bool, tags.null], color: '#FF8A80' },
  {
    tag: [tags.comment, tags.lineComment, tags.blockComment],
    color: '#B8B3A6',
    fontStyle: 'italic',
  },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], color: '#9DB2FF' },
  {
    tag: [tags.definition(tags.variableName), tags.className],
    color: '#FFFFFF',
    fontWeight: '700',
  },
  { tag: [tags.operator, tags.punctuation], color: '#F4F0E6' },
])

/**
 * Neo-brutalist CodeMirror 6 editor with Python syntax highlighting.
 */
export function CodeMirrorPythonEditor({
  value,
  onChange,
  readOnly = false,
}: CodeMirrorPythonEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const viewRef = useRef<EditorView | null>(null)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange

  useEffect(() => {
    const parent = containerRef.current
    if (!parent) return

    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers(),
        history(),
        bracketMatching(),
        python(),
        syntaxHighlighting(neoBrutalistHighlight),
        neoBrutalistTheme,
        keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
        EditorState.readOnly.of(readOnly),
        EditorView.contentAttributes.of({
          'aria-label': 'Python code editor',
          'data-testid': 'codemirror-content',
        }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onChangeRef.current(update.state.doc.toString())
          }
        }),
      ],
    })

    const view = new EditorView({ state, parent })
    viewRef.current = view

    return () => {
      view.destroy()
      viewRef.current = null
    }
    // Mount once per component instance; value sync handled below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readOnly])

  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    const current = view.state.doc.toString()
    if (current !== value) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: value },
      })
    }
  }, [value])

  return (
    <div
      ref={containerRef}
      data-testid="python-code-editor"
      className="max-w-full overflow-hidden rounded-none border-3 border-border bg-band text-on-band"
    />
  )
}
