import { describe, it, expect, afterEach } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { FormulaMarquee, SectionHeader, TopBar, formatSectionNumber } from '@/components/layout'
import HomePage from '@/app/page'

afterEach(() => {
  cleanup()
})

describe('Editorial layout primitives', () => {
  it('renders sticky single-black-band TopBar with stamped wordmark', () => {
    render(<TopBar />)

    const bar = screen.getByTestId('top-bar')
    expect(bar.className).toContain('sticky')
    expect(bar.className).toContain('bg-band')
    expect(bar.className).toContain('text-on-band')
    expect(screen.getByText('BACKPROP LAB')).toBeTruthy()
  })

  it('formats oversized section numbers cleanly across 01 to 20', () => {
    expect(formatSectionNumber(1)).toBe('01')
    expect(formatSectionNumber(9)).toBe('09')
    expect(formatSectionNumber(10)).toBe('10')
    expect(formatSectionNumber(20)).toBe('20')
    expect(formatSectionNumber(0)).toBe('01')
    expect(formatSectionNumber(25)).toBe('20')

    render(
      <div>
        <SectionHeader number={1} title="Tracks" />
        <SectionHeader number={20} title="Colophon" />
      </div>
    )

    expect(screen.getByTestId('section-numeral-01').textContent).toBe('01')
    expect(screen.getByTestId('section-numeral-01').getAttribute('aria-hidden')).toBe('true')
    expect(screen.getByTestId('section-numeral-20').textContent).toBe('20')
  })

  it('renders FormulaMarquee ticker with reduced-motion fallback class', () => {
    const { container } = render(<FormulaMarquee items={['SOFTMAX', 'BELLMAN']} />)

    expect(screen.getByTestId('formula-marquee').className).toContain('bg-yellow')
    expect(screen.getAllByText('SOFTMAX')).toHaveLength(2)
    expect(container.querySelector('.marquee-track')).toBeTruthy()
    expect(container.querySelector('[aria-hidden="true"].motion-reduce\\:hidden')).toBeTruthy()
  })

  it('renders HomePage notebook layout with live demo, dashboard preview, and flat prose', () => {
    const { container } = render(<HomePage />)

    expect(
      screen.getByRole('heading', { name: /READ THE MATH\. RUN IT\. PROVE IT\./i })
    ).toBeTruthy()
    expect(screen.getByTestId('landing-live-demo')).toBeTruthy()
    expect(screen.getByTestId('landing-dashboard-preview')).toBeTruthy()
    expect(screen.getByTestId('section-numeral-01')).toBeTruthy()
    expect(screen.getByTestId('section-numeral-02')).toBeTruthy()

    // Ensure prose paragraphs stay flat (no rotation classes)
    const paragraphs = container.querySelectorAll('p')
    for (const p of Array.from(paragraphs)) {
      expect(p.className).not.toMatch(/rotate-/)
    }
  })
})
