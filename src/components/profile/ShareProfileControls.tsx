'use client'

import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui'
import { buildPublicProfileShareCopy } from '@/lib/profile'

export interface ShareProfileControlsProps {
  slug: string
  mastered: number
  total: number
  currentStreak: number
}

/**
 * Brutalist share bar with Copy Link, prefilled share post text, Copy Post, and X intent link.
 */
export function ShareProfileControls({
  slug,
  mastered,
  total,
  currentStreak,
}: ShareProfileControlsProps) {
  const [origin, setOrigin] = useState('https://backproplab.com')
  const [copiedLink, setCopiedLink] = useState(false)
  const [copiedPost, setCopiedPost] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.origin) {
      setOrigin(window.location.origin)
    }
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [])

  const { profileUrl, postText, xShareUrl } = buildPublicProfileShareCopy({
    origin,
    slug,
    mastered,
    total,
    currentStreak,
  })

  const [editablePost, setEditablePost] = useState(postText)

  useEffect(() => {
    setEditablePost(postText)
  }, [postText])

  async function copyText(text: string, which: 'link' | 'post') {
    try {
      await navigator.clipboard.writeText(text)
      if (which === 'link') {
        setCopiedLink(true)
        setCopiedPost(false)
      } else {
        setCopiedPost(true)
        setCopiedLink(false)
      }
      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => {
        setCopiedLink(false)
        setCopiedPost(false)
      }, 2000)
    } catch {
      // Ignore clipboard failures in restricted test contexts
    }
  }

  return (
    <div data-testid="share-profile-controls" className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="primary"
          size="sm"
          data-testid="share-profile-toggle"
          onClick={() => setShareOpen((prev) => !prev)}
          aria-expanded={shareOpen}
        >
          {shareOpen ? 'HIDE SHARE KIT' : 'SHARE'}
        </Button>

        <Button
          variant="secondary"
          size="sm"
          data-testid="copy-profile-link-btn"
          onClick={() => void copyText(profileUrl, 'link')}
        >
          {copiedLink ? 'COPIED LINK!' : 'COPY LINK'}
        </Button>

        <span className="truncate font-mono text-label uppercase text-ink">{profileUrl}</span>
      </div>

      {shareOpen && (
        <div
          data-testid="share-panel"
          className="space-y-3 rounded-none border-3 border-border bg-paper p-4"
        >
          <label
            htmlFor={`share-post-${slug}`}
            className="block font-mono text-label font-bold uppercase text-ink"
          >
            PREFILLED POST TEXT
          </label>
          <textarea
            id={`share-post-${slug}`}
            data-testid="prefilled-post-text"
            rows={3}
            value={editablePost}
            onChange={(e) => setEditablePost(e.target.value)}
            className="w-full rounded-none border-3 border-border bg-paper p-3 font-mono text-sm text-ink focus:outline focus:outline-4 focus:outline-offset-2 focus:outline-blue"
          />

          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="primary"
              size="sm"
              data-testid="copy-post-text-btn"
              onClick={() => void copyText(editablePost, 'post')}
            >
              {copiedPost ? 'COPIED POST!' : 'COPY POST TEXT'}
            </Button>

            <a
              href={xShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="focus-ring transition-interact inline-flex items-center justify-center rounded-none border-3 border-border bg-paper px-3 py-1.5 font-heading text-sm font-bold uppercase tracking-heading text-ink shadow-hard-sm hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none"
            >
              POST ON X ↗
            </a>
          </div>
        </div>
      )}
    </div>
  )
}
