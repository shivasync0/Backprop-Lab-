import { describe, it, expect, afterEach } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import {
  DoodleArrow,
  DoodleAttentionMatrix,
  DoodleBracket,
  DoodleCircledHighlight,
  DoodleLightbulb,
  DoodleLoopArrow,
  DoodleNeuralNet,
  DoodleSpiral,
  DoodleStar,
  DoodleStickyNote,
  DoodleTapeStrip,
  DoodleTallyMarks,
  RoughArrow,
  RoughBox,
  RoughCheckbox,
  RoughShapeBudgetProvider,
  RoughUnderline,
  hashSeed,
} from '@/components/drawing'

afterEach(() => {
  cleanup()
})

describe('Three-tier notebook drawing system', () => {
  it('derives deterministic seeds from stable ids', () => {
    expect(hashSeed('hero-card')).toBe(hashSeed('hero-card'))
    expect(hashSeed('hero-card')).not.toBe(hashSeed('other-card'))
  })

  it('renders RoughBox, RoughUnderline, RoughArrow, and RoughCheckbox deterministically with aria-hidden SVGs', () => {
    const { container } = render(
      <div>
        <RoughBox id="demo-box">
          <span>Inside box</span>
        </RoughBox>
        <RoughUnderline id="demo-underline" />
        <RoughArrow id="demo-arrow" />
        <RoughCheckbox id="demo-check" checked />
      </div>
    )

    const svgs = Array.from(container.querySelectorAll('svg'))
    expect(svgs.length).toBe(4)
    for (const svg of svgs) {
      expect(svg.getAttribute('aria-hidden')).toBe('true')
      expect(svg.querySelectorAll('path').length).toBeGreaterThan(0)
    }
    expect(container.innerHTML).not.toContain('feTurbulence')
  })

  it('enforces the rough-shape budget cap and falls back to Tier 1 CSS borders', () => {
    const { container } = render(
      <RoughShapeBudgetProvider limit={2}>
        <RoughBox id="b1">One</RoughBox>
        <RoughBox id="b2">Two</RoughBox>
        <RoughBox id="b3">Three</RoughBox>
      </RoughShapeBudgetProvider>
    )

    expect(
      container.querySelector('[data-rough-id="b1"]')?.getAttribute('data-rough-fallback')
    ).toBeNull()
    expect(
      container.querySelector('[data-rough-id="b2"]')?.getAttribute('data-rough-fallback')
    ).toBeNull()
    expect(
      container.querySelector('[data-rough-id="b3"]')?.getAttribute('data-rough-fallback')
    ).toBe('tier1')
  })

  it('renders all 12 static inline SVG doodles with aria-hidden="true" and zero feTurbulence filters', () => {
    const { container } = render(
      <div>
        <DoodleArrow />
        <DoodleLoopArrow />
        <DoodleStar />
        <DoodleCircledHighlight />
        <DoodleBracket />
        <DoodleSpiral />
        <DoodleLightbulb />
        <DoodleNeuralNet />
        <DoodleAttentionMatrix />
        <DoodleTapeStrip />
        <DoodleStickyNote />
        <DoodleTallyMarks count={5} />
      </div>
    )

    const svgs = Array.from(container.querySelectorAll('svg'))
    expect(svgs.length).toBe(12)
    for (const svg of svgs) {
      expect(svg.getAttribute('aria-hidden')).toBe('true')
    }
    expect(container.innerHTML).not.toContain('feTurbulence')
  })
})
