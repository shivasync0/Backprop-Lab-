import type { Metadata } from 'next'
import { DesignShowcase } from '@/components/design/DesignShowcase'

export const metadata: Metadata = {
  title: 'Design System',
  description:
    'Neo-brutalist design tokens, typography scale, and UI components in light and dark themes.',
}

export default function DesignPage() {
  return <DesignShowcase />
}
