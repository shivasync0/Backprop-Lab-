'use client'

import { useState } from 'react'

export interface CopyLatexButtonProps {
  latex: string
}

export function CopyLatexButton({ latex }: CopyLatexButtonProps) {
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(latex)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // Ignore clipboard permission denial
    }
  }

  return (
    <button
      type="button"
      data-testid="copy-latex-button"
      onClick={() => void handleCopy()}
      className="focus-ring transition-interact inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-wobbly-sm border-2 border-[#1F2A44] bg-[#FFE066] px-3 py-1.5 font-hand text-label font-bold text-[#1F2A44] shadow-[2px_2px_0_#1F2A44] hover:rotate-1 hover:shadow-none"
    >
      {copied ? 'COPIED LATEX' : 'COPY LATEX'}
    </button>
  )
}
