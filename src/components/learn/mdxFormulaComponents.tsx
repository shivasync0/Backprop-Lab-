import type { MDXComponents } from 'mdx/types'

/**
 * Flat, unrotated prose component overrides for standard bg-paper formula slabs.
 */
export const flatProseMdxComponents: MDXComponents = {
  p: ({ children }) => (
    <p className="mb-4 max-w-prose font-serif text-prose text-ink last:mb-0">{children}</p>
  ),
  strong: ({ children }) => <strong className="font-semibold text-ink">{children}</strong>,
  ul: ({ children }) => (
    <ul className="mb-4 max-w-prose list-disc space-y-1.5 pl-6 font-serif text-prose text-ink last:mb-0">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="mb-4 max-w-prose list-decimal space-y-1.5 pl-6 font-serif text-prose text-ink last:mb-0">
      {children}
    </ol>
  ),
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="focus-ring font-semibold text-ink underline underline-offset-4"
    >
      {children}
    </a>
  ),
  code: ({ children }) => (
    <code className="rounded-none border-2 border-border bg-paper px-1.5 py-0.5 font-mono text-sm text-ink">
      {children}
    </code>
  ),
}

/**
 * High-contrast black-on-white MDX components for the white EQUATION slab
 * (remains black text on white background even in dark mode).
 */
export const whiteSlabMdxComponents: MDXComponents = {
  p: ({ children }) => (
    <p className="mb-3 max-w-prose font-serif text-prose text-[#000000] last:mb-0">{children}</p>
  ),
  strong: ({ children }) => <strong className="font-semibold text-[#000000]">{children}</strong>,
  code: ({ children }) => (
    <code className="rounded-none border-2 border-[#000000] bg-[#FFFFFF] px-1.5 py-0.5 font-mono text-sm text-[#000000]">
      {children}
    </code>
  ),
}
