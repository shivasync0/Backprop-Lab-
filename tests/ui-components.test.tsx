import { describe, it, expect, vi, afterEach } from 'vitest'
import { cleanup, render, screen, fireEvent } from '@testing-library/react'
import {
  Button,
  Card,
  CommandPalette,
  Dialog,
  Input,
  ProgressBlock,
  Skeleton,
  Stamp,
  Tabs,
  Tag,
  TallyStreak,
  Toast,
} from '@/components/ui'
import { DesignShowcase } from '@/components/design/DesignShowcase'
import { AdminChartCard } from '@/components/admin/AdminChartCard'

afterEach(() => {
  cleanup()
})

describe('Notebook UI components', () => {
  it('renders Button variants with notebook wobbly border, hover wiggle, and 2px sink', () => {
    render(
      <div>
        <Button variant="primary">Run Python</Button>
        <Button variant="secondary">Cancel</Button>
        <Button variant="danger">Reset</Button>
      </div>
    )

    const primary = screen.getByRole('button', { name: 'Run Python' })
    const secondary = screen.getByRole('button', { name: 'Cancel' })
    const danger = screen.getByRole('button', { name: 'Reset' })

    expect(primary.className).toContain('bg-yellow')
    expect(primary.className).toContain('text-on-yellow')
    expect(primary.className).toContain('rounded-wobbly-sm')
    expect(primary.className).toContain('border-2')
    expect(primary.className).toContain('shadow-hard')
    expect(primary.className).toContain('hover:rotate-1')
    expect(primary.className).toContain('active:translate-x-[2px]')

    expect(secondary.className).toContain('bg-paper')
    expect(danger.className).toContain('bg-red')
  })

  it('renders Card static, taped, and interactive physics classes', () => {
    render(
      <div>
        <Card data-testid="static-card">Static</Card>
        <Card data-testid="interactive-card" interactive taped>
          Interactive
        </Card>
      </div>
    )

    const staticCard = screen.getByTestId('static-card')
    const interactiveCard = screen.getByTestId('interactive-card')

    expect(staticCard.className).toContain('border-2')
    expect(staticCard.className).toContain('rounded-wobbly')
    expect(staticCard.className).toContain('shadow-hard')
    expect(staticCard.className).not.toContain('transition-interact')

    expect(interactiveCard.className).toContain('transition-interact')
    expect(interactiveCard.className).toContain('hover:rotate-[0.5deg]')
    expect(interactiveCard.className).toContain('active:translate-x-[2px]')
    expect(interactiveCard.querySelector('svg')).toBeTruthy()
  })

  it('renders TallyStreak, Stamp, and CommandPalette', () => {
    const onClose = vi.fn()
    render(
      <div>
        <TallyStreak days={7} freezes={1} />
        <Stamp status="MASTERED" />
        <CommandPalette open onClose={onClose} />
      </div>
    )

    expect(screen.getByRole('group', { name: /7 day streak, 1 freeze available/i })).toBeTruthy()
    expect(screen.getByText('MASTERED')).toBeTruthy()
    expect(screen.getByTestId('command-palette')).toBeTruthy()
  })

  it('renders Tag variants with accessible foreground tokens', () => {
    render(
      <div>
        <Tag variant="read">Read</Tag>
        <Tag variant="practiced">Practiced</Tag>
        <Tag variant="mastered">Mastered</Tag>
        <Tag variant="overdue">Overdue</Tag>
      </div>
    )

    expect(screen.getByText('Read').className).toContain('bg-yellow')
    expect(screen.getByText('Practiced').className).toContain('bg-blue')
    expect(screen.getByText('Practiced').className).toContain('text-on-blue')
    expect(screen.getByText('Mastered').className).toContain('bg-green')
    expect(screen.getByText('Overdue').className).toContain('bg-red')
  })

  it('switches chunky folder Tabs via click and keyboard arrows', () => {
    render(
      <Tabs
        items={[
          { id: 'eq', label: 'Equation', content: <p>Eq Body</p> },
          { id: 'py', label: 'Python', content: <p>Py Body</p> },
          { id: 'qz', label: 'Quiz', content: <p>Quiz Body</p> },
        ]}
      />
    )

    const eqTab = screen.getByRole('tab', { name: 'Equation' })
    const pyTab = screen.getByRole('tab', { name: 'Python' })

    expect(eqTab.getAttribute('aria-selected')).toBe('true')
    expect(screen.getByText('Eq Body')).toBeTruthy()

    fireEvent.click(pyTab)
    expect(pyTab.getAttribute('aria-selected')).toBe('true')
    expect(screen.getByText('Py Body')).toBeTruthy()

    fireEvent.keyDown(pyTab, { key: 'ArrowRight' })
    expect(screen.getByRole('tab', { name: 'Quiz' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByText('Quiz Body')).toBeTruthy()
  })

  it('renders Dialog and calls onClose from close button', () => {
    const onClose = vi.fn()
    render(
      <Dialog open={true} onClose={onClose} title="Auth Check">
        <p>Sign in with magic link</p>
      </Dialog>
    )

    expect(screen.getByText('Auth Check')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('renders slanted sticker Toast and supports dismissal', () => {
    const onDismiss = vi.fn()
    render(<Toast inline variant="error" message="Review overdue" onDismiss={onDismiss} />)

    const alert = screen.getByRole('alert')
    expect(alert.className).toContain('-rotate-2')
    expect(alert.className).toContain('bg-red')
    expect(alert.className).toContain('text-on-red')

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss notification' }))
    expect(onDismiss).toHaveBeenCalledTimes(1)
  })

  it('renders Input with heavy bottom border, blue focus outline, and error badge', () => {
    render(<Input label="Formula ID" error="Required field" />)

    const input = screen.getByLabelText('Formula ID')
    expect(input.className).toContain('border-b-3')
    expect(input.className).toContain('focus:outline-[3px]')
    expect(input.className).toContain('focus:outline-blue')
    expect(input.className).toContain('focus:outline-offset-2')
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByRole('alert').textContent).toBe('Required field')
  })

  it('renders Skeleton with diagonal hazard-stripe class and accessible status', () => {
    render(<Skeleton label="Loading formula" className="h-8 w-40" />)

    const skeleton = screen.getByRole('status', { name: 'Loading formula' })
    expect(skeleton.className).toContain('hazard-stripes')
    expect(skeleton.getAttribute('aria-busy')).toBe('true')
  })

  it('renders ProgressBlock square grid with colored state cells and text label', () => {
    const { container } = render(
      <ProgressBlock
        title="Attention"
        counts={{ total: 9, mastered: 4, practiced: 2, read: 1, overdue: 1 }}
      />
    )

    const grid = screen.getByRole('img', {
      name: /Attention: 4 mastered, 2 practiced, 1 read, 1 overdue, 1 unread out of 9/i,
    })
    expect(grid.className).toContain('aspect-square')
    expect(container.querySelectorAll('[data-state="mastered"]')).toHaveLength(4)
    expect(container.querySelectorAll('[data-state="practiced"]')).toHaveLength(2)
    expect(container.querySelectorAll('[data-state="read"]')).toHaveLength(1)
    expect(container.querySelectorAll('[data-state="overdue"]')).toHaveLength(1)
    expect(container.querySelectorAll('[data-state="empty"]')).toHaveLength(1)
    expect(screen.getByText(/4\/9 mastered/i)).toBeTruthy()
    const srSummary = container.querySelector('span.sr-only')
    expect(srSummary?.textContent).toMatch(
      /Attention: 4 mastered, 2 practiced, 1 read, 1 overdue, 1 unread out of 9/i
    )
  })

  it('renders AdminChartCard with accessible role="img", aria-label, and sr-only text alternative', () => {
    const { container } = render(
      <AdminChartCard
        testId="chart-test"
        kicker="TEST // METRIC"
        title="TEST CHART"
        subtitle="Testing chart accessibility"
        ariaLabel="Bar chart of test metric over 3 days"
        textAlternative="Day 1: 10, Day 2: 20, Day 3: 30."
        legend={[{ label: 'METRIC', colorHex: '#3D5AFE' }]}
      >
        <div data-testid="mock-svg-chart" />
      </AdminChartCard>
    )

    const chartRegion = screen.getByRole('img', {
      name: 'Bar chart of test metric over 3 days',
    })
    expect(chartRegion).toBeTruthy()
    const srText = container.querySelector('p.sr-only')
    expect(srText?.textContent).toBe('Day 1: 10, Day 2: 20, Day 3: 30.')
  })

  it('renders DesignShowcase with both light and dark theme specimens', () => {
    render(<DesignShowcase />)

    expect(screen.getByTestId('theme-specimen-light')).toBeTruthy()
    expect(screen.getByTestId('theme-specimen-dark')).toBeTruthy()
    expect(screen.getByTestId('theme-specimen-dark').className).toContain('dark')
  })
})
