'use client'

import Link from 'next/link'
import { useState } from 'react'
import {
  exportAdminCsv,
  formatPercent,
  NEEDS_EXPLANATION_FLAG,
  type AdminAnalyticsSnapshot,
  type AdminCsvDataset,
  type AdminDatePreset,
} from '@/lib/admin-analytics'
import { SectionHeader } from '@/components/layout'
import { Button, Tag } from '@/components/ui'
import { cn } from '@/lib/utils'
import { AdminChartsGrid } from './AdminChartsGrid'
import { AdminFeedbackInbox } from './AdminFeedbackInbox'

export interface AdminAnalyticsDashboardProps {
  initialSnapshot: AdminAnalyticsSnapshot
}

const PRESET_OPTIONS: ReadonlyArray<{ id: Exclude<AdminDatePreset, 'custom'>; label: string }> = [
  { id: '7d', label: '7D' },
  { id: '14d', label: '14D' },
  { id: '30d', label: '30D' },
  { id: '90d', label: '90D' },
  { id: 'all', label: 'ALL TIME' },
]

function triggerCsvDownload(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', filename)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

/**
 * Interactive neo-brutalist /admin telemetry console featuring date-range filtering,
 * CSV export, 6 Recharts visualizations, cohort/section breakdowns,
 * and automatic NEEDS A BETTER EXPLANATION content health flags.
 */
export function AdminAnalyticsDashboard({ initialSnapshot }: AdminAnalyticsDashboardProps) {
  const [snapshot, setSnapshot] = useState<AdminAnalyticsSnapshot>(initialSnapshot)
  const [activeTab, setActiveTab] = useState<'analytics' | 'feedback'>('analytics')
  const [fromInput, setFromInput] = useState<string>(initialSnapshot.range.from)
  const [toInput, setToInput] = useState<string>(initialSnapshot.range.to)
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  async function fetchFilteredRange(params: URLSearchParams) {
    setLoading(true)
    setErrorMsg(null)
    try {
      const response = await fetch(`/api/admin/analytics?${params.toString()}`, {
        method: 'GET',
        cache: 'no-store',
      })
      const json = (await response.json()) as AdminAnalyticsSnapshot & { error?: string }
      if (!response.ok) {
        setErrorMsg(
          json.error ??
            `METRICS DID NOT LOAD (HTTP ${response.status}). RETRY OR PICK ANOTHER RANGE.`
        )
        return
      }
      setSnapshot(json)
      setFromInput(json.range.from)
      setToInput(json.range.to)

      if (typeof window !== 'undefined') {
        const nextUrl = `${window.location.pathname}?${params.toString()}`
        window.history.replaceState({}, '', nextUrl)
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'METRICS REFRESH FAILED. CHECK YOUR CONNECTION AND RETRY.'
      )
    } finally {
      setLoading(false)
    }
  }

  function handlePresetClick(preset: Exclude<AdminDatePreset, 'custom'>) {
    const params = new URLSearchParams({ preset })
    void fetchFilteredRange(params)
  }

  function handleApplyCustomRange(event: React.FormEvent) {
    event.preventDefault()
    if (!fromInput || !toInput) {
      setErrorMsg('BOTH FROM AND TO DATES ARE REQUIRED. FILL BOTH INPUTS AND APPLY.')
      return
    }
    if (fromInput > toInput) {
      setErrorMsg('FROM DATE CANNOT BE AFTER TO DATE. SWAP THE DATES AND APPLY AGAIN.')
      return
    }
    const params = new URLSearchParams({
      from: fromInput,
      to: toInput,
      preset: 'custom',
    })
    void fetchFilteredRange(params)
  }

  function handleExportCsv(dataset: AdminCsvDataset) {
    const { filename, content } = exportAdminCsv(snapshot, dataset)
    triggerCsvDownload(filename, content)
  }

  const { summary, range, flaggedFormulas } = snapshot

  return (
    <main id="main" className="min-h-screen bg-paper text-ink">
      <div className="mx-auto max-w-7xl border-x-0 border-border bg-paper xl:border-x-3">
        {/* ── HEADER & CONTROLS BAND ───────────────────────────────────── */}
        <section aria-labelledby="admin-page-title" className="border-b-3 border-border p-4 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Tag variant="practiced">ADMIN CONSOLE</Tag>
                <Tag variant="default" data-testid="admin-verified-email">
                  {snapshot.adminEmail}
                </Tag>
                <span className="font-mono text-label uppercase text-ink">
                  WINDOW {range.from} → {range.to}
                </span>
              </div>
              <h1
                id="admin-page-title"
                className="font-heading text-h1 font-bold uppercase tracking-heading text-ink"
              >
                ANALYTICS &amp; CONTENT HEALTH
              </h1>
              <p className="max-w-prose font-serif text-prose text-ink">
                First-party Supabase SQL metrics across active learners, signup-to-mastery
                conversion, per-formula pass rates, section drop-off, and Day-7 cohort retention.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                size="md"
                data-testid="export-full-csv-button"
                onClick={() => handleExportCsv('full')}
              >
                EXPORT FULL CSV
              </Button>
            </div>
          </div>

          {/* ── ADMIN SECTION TABS ────────────────────────────────────── */}
          <div role="tablist" aria-label="Admin sections" className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'analytics'}
              onClick={() => setActiveTab('analytics')}
              className={cn(
                'focus-ring min-h-[44px] rounded-none border-3 border-border px-4 py-2 font-mono text-label font-bold uppercase',
                activeTab === 'analytics'
                  ? 'bg-yellow text-on-yellow shadow-hard-sm'
                  : 'bg-paper text-ink hover:bg-band hover:text-on-band'
              )}
            >
              ANALYTICS
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'feedback'}
              onClick={() => setActiveTab('feedback')}
              className={cn(
                'focus-ring min-h-[44px] rounded-none border-3 border-border px-4 py-2 font-mono text-label font-bold uppercase',
                activeTab === 'feedback'
                  ? 'bg-yellow text-on-yellow shadow-hard-sm'
                  : 'bg-paper text-ink hover:bg-band hover:text-on-band'
              )}
            >
              FEEDBACK INBOX
            </button>
          </div>

          {/* ── DATE RANGE FILTER BAR ─────────────────────────────────── */}
          <form
            onSubmit={handleApplyCustomRange}
            data-testid="admin-date-filter-form"
            className="mt-6 flex flex-wrap items-end justify-between gap-4 border-t-3 border-border pt-5"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 font-mono text-label font-bold uppercase text-ink">
                PRESETS:
              </span>
              {PRESET_OPTIONS.map((opt) => {
                const active = range.preset === opt.id
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={loading}
                    onClick={() => handlePresetClick(opt.id)}
                    aria-pressed={active}
                    className={cn(
                      'focus-ring rounded-none border-3 border-border px-3 py-1.5 font-mono text-label font-bold uppercase',
                      active && 'bg-yellow text-on-yellow shadow-hard-sm',
                      !active && 'bg-paper text-ink',
                      !active && 'hover:bg-yellow hover:text-on-yellow',
                      loading && 'cursor-not-allowed opacity-60'
                    )}
                  >
                    {opt.label}
                  </button>
                )
              })}
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <label className="space-y-1">
                <span className="block font-mono text-label font-bold uppercase text-ink">
                  FROM
                </span>
                <input
                  type="date"
                  name="from"
                  aria-label="From date"
                  value={fromInput}
                  onChange={(e) => setFromInput(e.target.value)}
                  className="focus-ring rounded-none border-3 border-border bg-paper px-2.5 py-1.5 font-mono text-label font-bold uppercase text-ink"
                />
              </label>
              <label className="space-y-1">
                <span className="block font-mono text-label font-bold uppercase text-ink">TO</span>
                <input
                  type="date"
                  name="to"
                  aria-label="To date"
                  value={toInput}
                  onChange={(e) => setToInput(e.target.value)}
                  className="focus-ring rounded-none border-3 border-border bg-paper px-2.5 py-1.5 font-mono text-label font-bold uppercase text-ink"
                />
              </label>
              <Button type="submit" variant="secondary" size="sm" disabled={loading}>
                {loading ? 'LOADING...' : 'APPLY RANGE'}
              </Button>
            </div>
          </form>

          {errorMsg && (
            <div
              role="alert"
              className="mt-4 rounded-none border-3 border-border bg-red p-3 font-mono text-label font-bold uppercase text-on-red"
            >
              ERROR: {errorMsg}
            </div>
          )}
        </section>

        {/* ── KPI SUMMARY STRIP ────────────────────────────────────────── */}
        <section
          aria-label="Summary KPIs"
          className="grid grid-cols-1 border-b-3 border-border sm:grid-cols-2 lg:grid-cols-5"
        >
          <div className="border-b-3 border-border p-4 sm:border-r-3 lg:border-b-0">
            <span className="block font-mono text-label font-bold uppercase text-ink">
              LATEST DAU / WAU
            </span>
            <p className="mt-1 font-heading text-3xl font-bold uppercase text-ink">
              {summary.latestDau} / {summary.latestWau}
            </p>
            <span className="mt-1 block font-mono text-label uppercase text-ink">
              AVG DAU: {summary.avgDau}
            </span>
          </div>

          <div className="border-b-3 border-border p-4 lg:border-b-0 lg:border-r-3">
            <span className="block font-mono text-label font-bold uppercase text-ink">
              NEW USERS (RANGE)
            </span>
            <p className="mt-1 font-heading text-3xl font-bold uppercase text-ink">
              {summary.totalNewUsers}
            </p>
            <span className="mt-1 block font-mono text-label uppercase text-ink">
              PROFILES CREATED
            </span>
          </div>

          <div className="border-b-3 border-border p-4 sm:border-b-0 sm:border-r-3">
            <span className="block font-mono text-label font-bold uppercase text-ink">
              7D SIGNUP → MASTERY
            </span>
            <p className="mt-1 font-heading text-3xl font-bold uppercase text-ink">
              {formatPercent(summary.signupToMasteryRate)}
            </p>
            <span className="mt-1 block font-mono text-label uppercase text-ink">
              {summary.convertedWithin7d} / {summary.totalSignupsInRange} CONVERTED
            </span>
          </div>

          <div className="border-b-3 border-border p-4 sm:border-b-0 lg:border-r-3">
            <span className="block font-mono text-label font-bold uppercase text-ink">
              MATURE D7 RETENTION
            </span>
            <p className="mt-1 font-heading text-3xl font-bold uppercase text-ink">
              {formatPercent(summary.matureDay7RetentionRate)}
            </p>
            <span className="mt-1 block font-mono text-label uppercase text-ink">
              {summary.matureRetainedDay7} / {summary.matureCohortUsers} RETAINED
            </span>
          </div>

          <div
            className={cn(
              'p-4',
              summary.flaggedFormulasCount > 0 ? 'bg-red text-on-red' : 'bg-green text-on-green'
            )}
          >
            <span className="block font-mono text-label font-bold uppercase">
              EXPLANATION ALERTS
            </span>
            <p className="mt-1 font-heading text-3xl font-bold uppercase">
              {summary.flaggedFormulasCount}
            </p>
            <span className="mt-1 block font-mono text-label font-bold uppercase">
              {summary.flaggedFormulasCount > 0
                ? NEEDS_EXPLANATION_FLAG
                : 'ALL FORMULAS >= 40% PASS'}
            </span>
          </div>
        </section>

        {/* ── FLAGGED FORMULAS CALLOUT ─────────────────────────────────── */}
        <section
          data-testid="needs-explanation-alerts"
          aria-labelledby="alerts-heading"
          className="border-b-3 border-border p-4 sm:p-8"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="block font-mono text-label font-bold uppercase text-ink">
                AUTOMATED QUALITY RULE // PASS RATE &lt; 40% AND ATTEMPTS &gt;= 20
              </span>
              <h2
                id="alerts-heading"
                className="font-heading text-h3 font-bold uppercase tracking-heading text-ink"
              >
                FORMULAS FLAGGED FOR REVISION
              </h2>
            </div>
            <Tag variant={flaggedFormulas.length > 0 ? 'overdue' : 'mastered'}>
              {flaggedFormulas.length} FLAGGED
            </Tag>
          </div>

          {flaggedFormulas.length === 0 ? (
            <div className="mt-4 rounded-none border-3 border-border bg-paper p-4 font-mono text-label uppercase text-ink">
              NONE FLAGGED IN THIS WINDOW. EVERY FORMULA CLEARS 40% PASS OR NEEDS 20 ATTEMPTS TO
              EVALUATE.
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              {flaggedFormulas.map((formula) => (
                <div
                  key={`flagged-${formula.formulaId}`}
                  data-testid={`flagged-formula-${formula.formulaId}`}
                  className="flex flex-col justify-between gap-3 rounded-none border-3 border-border bg-paper p-4 shadow-hard-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Tag variant="overdue">{NEEDS_EXPLANATION_FLAG}</Tag>
                    <span className="font-mono text-label font-bold uppercase text-ink">
                      {formula.quizPasses} / {formula.quizAttempts} PASSED (
                      {formatPercent(formula.passRate)})
                    </span>
                  </div>
                  <div>
                    <h3 className="font-heading text-lg font-bold uppercase text-ink">
                      {formula.title}
                    </h3>
                    <p className="font-mono text-label uppercase text-ink">
                      {formula.sectionTitle} · {formula.formulaId}
                    </p>
                  </div>
                  <Link
                    href={`/learn/${formula.sectionId}/${formula.formulaId}`}
                    className="focus-ring inline-block w-fit rounded-none border-3 border-border bg-yellow px-3 py-1 font-mono text-label font-bold uppercase text-on-yellow"
                  >
                    INSPECT FORMULA →
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* ── RECHARTS VISUALIZATIONS ──────────────────────────────────── */}
        <SectionHeader
          number={1}
          title="RECHARTS TELEMETRY SUITE"
          kicker="ACTIVE USERS · SIGNUPS · CONVERSION · FORMULAS · SECTION DROP-OFF · D7 RETENTION"
        />
        <div className="border-b-3 border-border p-4 sm:p-8">
          <AdminChartsGrid snapshot={snapshot} onExportDataset={handleExportCsv} />
        </div>

        {/* ── PER-FORMULA TABLE ────────────────────────────────────────── */}
        <SectionHeader
          number={2}
          title="PER-FORMULA FUNNEL METRICS"
          kicker="READ RATE · QUIZ ATTEMPT RATE · PASS RATE · NEEDS A BETTER EXPLANATION"
        />
        <section className="border-b-3 border-border p-4 sm:p-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-label uppercase text-ink">
              TOTAL QUIZ ATTEMPTS IN WINDOW: {summary.totalQuizAttempts} ({summary.totalQuizPasses}{' '}
              PASSED)
            </span>
            <Button
              variant="secondary"
              size="sm"
              data-testid="export-formulas-csv-button"
              onClick={() => handleExportCsv('formulas')}
            >
              EXPORT FORMULAS CSV
            </Button>
          </div>

          <div className="overflow-x-auto rounded-none border-3 border-border">
            <table
              data-testid="formula-metrics-table"
              className="w-full border-collapse text-left font-mono text-label uppercase"
            >
              <thead>
                <tr className="border-b-3 border-border bg-band text-on-band">
                  <th className="px-3 py-2.5">FORMULA</th>
                  <th className="px-3 py-2.5">SECTION</th>
                  <th className="px-3 py-2.5">EXPOSED</th>
                  <th className="px-3 py-2.5">READ RATE</th>
                  <th className="px-3 py-2.5">ATTEMPT RATE</th>
                  <th className="px-3 py-2.5">ATTEMPTS</th>
                  <th className="px-3 py-2.5">PASS RATE</th>
                  <th className="px-3 py-2.5">STATUS</th>
                </tr>
              </thead>
              <tbody>
                {snapshot.formulaStats.map((row) => (
                  <tr
                    key={row.formulaId}
                    className={cn(
                      'border-b-2 border-border last:border-b-0',
                      row.needsBetterExplanation && 'bg-yellow text-on-yellow'
                    )}
                  >
                    <td className="px-3 py-2.5 font-bold">
                      <Link
                        href={`/learn/${row.sectionId}/${row.formulaId}`}
                        className="focus-ring underline underline-offset-4"
                      >
                        {row.title}
                      </Link>
                    </td>
                    <td className="px-3 py-2.5">{row.sectionTitle}</td>
                    <td className="px-3 py-2.5">{row.exposedUsers}</td>
                    <td className="px-3 py-2.5">{formatPercent(row.readRate)}</td>
                    <td className="px-3 py-2.5">{formatPercent(row.quizAttemptRate)}</td>
                    <td className="px-3 py-2.5">{row.quizAttempts}</td>
                    <td className="px-3 py-2.5 font-bold">{formatPercent(row.passRate)}</td>
                    <td className="px-3 py-2.5">
                      {row.needsBetterExplanation ? (
                        <Tag variant="overdue">{NEEDS_EXPLANATION_FLAG}</Tag>
                      ) : row.quizAttempts === 0 ? (
                        <Tag variant="default">NO ATTEMPTS</Tag>
                      ) : (
                        <Tag variant="mastered">HEALTHY</Tag>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* ── SECTION DROP-OFF & COHORT RETENTION TABLES ───────────────── */}
        <SectionHeader
          number={3}
          title="SECTION DROP-OFF & COHORT RETENTION"
          kicker="READ >= 1 VS MASTERED >= 5 PER SECTION · DAY-7 RETENTION BY COHORT"
        />
        <section className="grid grid-cols-1 lg:grid-cols-2">
          <div className="border-b-3 border-border p-4 sm:p-6 lg:border-b-0 lg:border-r-3">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="font-heading text-lg font-bold uppercase text-ink">
                SECTION DROP-OFF (20 SECTIONS)
              </h3>
              <Button
                variant="secondary"
                size="sm"
                data-testid="export-sections-csv-button"
                onClick={() => handleExportCsv('sections')}
              >
                EXPORT CSV
              </Button>
            </div>
            <div className="max-h-96 overflow-auto rounded-none border-3 border-border">
              <table className="w-full border-collapse text-left font-mono text-label uppercase">
                <thead className="sticky top-0 bg-band text-on-band">
                  <tr className="border-b-3 border-border">
                    <th className="px-2.5 py-2">#</th>
                    <th className="px-2.5 py-2">SECTION</th>
                    <th className="px-2.5 py-2">READ ≥1</th>
                    <th className="px-2.5 py-2">MASTER ≥5</th>
                    <th className="px-2.5 py-2">DROP-OFF</th>
                  </tr>
                </thead>
                <tbody>
                  {snapshot.sectionDropoff.map((sec) => (
                    <tr key={sec.sectionId} className="border-b-2 border-border last:border-b-0">
                      <td className="px-2.5 py-2 font-bold">{sec.paddedNumber}</td>
                      <td className="px-2.5 py-2">{sec.sectionTitle}</td>
                      <td className="px-2.5 py-2">{sec.usersReadOnePlus}</td>
                      <td className="px-2.5 py-2">{sec.usersMasteredFivePlus}</td>
                      <td className="px-2.5 py-2">
                        {sec.dropoffCount} ({formatPercent(sec.dropoffRate)})
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="p-4 sm:p-6">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="font-heading text-lg font-bold uppercase text-ink">
                DAY-7 COHORT RETENTION
              </h3>
              <Button
                variant="secondary"
                size="sm"
                data-testid="export-cohorts-csv-button"
                onClick={() => handleExportCsv('cohorts')}
              >
                EXPORT CSV
              </Button>
            </div>
            <div className="max-h-96 overflow-auto rounded-none border-3 border-border">
              <table className="w-full border-collapse text-left font-mono text-label uppercase">
                <thead className="sticky top-0 bg-band text-on-band">
                  <tr className="border-b-3 border-border">
                    <th className="px-2.5 py-2">COHORT</th>
                    <th className="px-2.5 py-2">SIZE</th>
                    <th className="px-2.5 py-2">RETAINED D7</th>
                    <th className="px-2.5 py-2">D7 %</th>
                    <th className="px-2.5 py-2">WINDOW</th>
                  </tr>
                </thead>
                <tbody>
                  {snapshot.day7Retention.map((cohort) => (
                    <tr
                      key={cohort.cohortDate}
                      className="border-b-2 border-border last:border-b-0"
                    >
                      <td className="px-2.5 py-2 font-bold">{cohort.cohortDate}</td>
                      <td className="px-2.5 py-2">{cohort.cohortSize}</td>
                      <td className="px-2.5 py-2">{cohort.retainedDay7}</td>
                      <td className="px-2.5 py-2">{formatPercent(cohort.retentionRate)}</td>
                      <td className="px-2.5 py-2">
                        {cohort.isMature ? (
                          <Tag variant="mastered">MATURE</Tag>
                        ) : (
                          <Tag variant="read">PENDING D7</Tag>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section
          data-testid="admin-support-link-card"
          aria-labelledby="support-link-heading"
          className="border-b-3 border-border p-4 sm:p-8"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 id="support-link-heading" className="font-heading text-xl font-bold uppercase text-ink">
              SUPPORT LINK
            </h2>
            <span className="font-mono text-label uppercase text-pencil">
              {snapshot.supportLink?.hasEnoughData &&
              snapshot.supportLink.clickRatePer100Visitors !== null
                ? `${snapshot.supportLink.clickRatePer100Visitors.toFixed(2)} CLICKS / 100 VISITORS`
                : 'NOT ENOUGH DATA YET'}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="rounded-wobbly-sm border-2 border-border bg-paper p-3">
              <span className="block font-mono text-xs uppercase text-pencil">HEADER</span>
              <span className="font-heading text-2xl font-bold text-ink">
                {snapshot.supportLink?.clicksByPlacement.header ?? 0}
              </span>
            </div>
            <div className="rounded-wobbly-sm border-2 border-border bg-paper p-3">
              <span className="block font-mono text-xs uppercase text-pencil">FOOTER</span>
              <span className="font-heading text-2xl font-bold text-ink">
                {snapshot.supportLink?.clicksByPlacement.footer ?? 0}
              </span>
            </div>
            <div className="rounded-wobbly-sm border-2 border-border bg-paper p-3">
              <span className="block font-mono text-xs uppercase text-pencil">DASHBOARD</span>
              <span className="font-heading text-2xl font-bold text-ink">
                {snapshot.supportLink?.clicksByPlacement.dashboard ?? 0}
              </span>
            </div>
            <div className="rounded-wobbly-sm border-2 border-border bg-paper p-3">
              <span className="block font-mono text-xs uppercase text-pencil">THANK YOU</span>
              <span className="font-heading text-2xl font-bold text-ink">
                {snapshot.supportLink?.clicksByPlacement.thank_you ?? 0}
              </span>
            </div>
            <div className="rounded-wobbly-sm border-2 border-border bg-paper p-3">
              <span className="block font-mono text-xs uppercase text-pencil">SUPPORT PAGE</span>
              <span className="font-heading text-2xl font-bold text-ink">
                {snapshot.supportLink?.clicksByPlacement.support_page ?? 0}
              </span>
            </div>
          </div>
          <p className="mt-3 font-mono text-xs text-pencil">
            Actual donations are only visible in the Buy Me a Coffee dashboard.
          </p>
        </section>

        <AdminFeedbackInbox autoLoad={activeTab === 'feedback'} />
      </div>
    </main>
  )
}
