import type { MDXComponents } from 'mdx/types'

/**
 * Global MDX component registry required by @next/mdx in App Router.
 * Formula-specific UI components are wired in F-01.
 */
export function useMDXComponents(components: MDXComponents): MDXComponents {
  return {
    ...components,
  }
}
