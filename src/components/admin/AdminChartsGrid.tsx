'use client'

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts'
import type { AdminAnalyticsSnapshot, AdminCsvDataset } from '@/lib/admin-analytics'
import { AdminChartCard, BrutalistChartTooltip } from './AdminChartCard'

export interface AdminChartsGridProps {
  snapshot: AdminAnalyticsSnapshot
  onExportDataset: (dataset: AdminCsvDataset) => void
}

const BRUTALIST_AXIS_TICK = {
  fill: 'var(--color-ink)',
  fontSize: 11,
  fontFamily: 'var(--font-jetbrains-mono), monospace',
}

const BRUTALIST_AXIS_LINE = {
  stroke: 'var(--color-border)',
  strokeWidth: 2,
}

const CHART_INITIAL_DIM = { width: 640, height: 260 }

function renderTooltip(props: TooltipContentProps) {
  return <BrutalistChartTooltip active={props.active} payload={props.payload} label={props.label} />
}

function formatShortDate(dateStr: string): string {
  return dateStr.length >= 10 ? dateStr.slice(5) : dateStr
}

/**
 * Six neo-brutalist Recharts charts covering active users, new signups,
 * 7-day mastery conversion, per-formula funnel rates, section drop-off,
 * and Day-7 cohort retention.
 */
export function AdminChartsGrid({ snapshot, onExportDataset }: AdminChartsGridProps) {
  const formulaChartData = snapshot.formulaStats.slice(0, 12).map((row) => ({
    label: row.formulaId.length > 18 ? `${row.formulaId.slice(0, 16)}..` : row.formulaId,
    readPct: row.readRatePct ?? 0,
    attemptPct: row.quizAttemptRatePct ?? 0,
    passPct: row.passRatePct ?? 0,
    flagged: row.needsBetterExplanation,
  }))

  const sectionChartData = snapshot.sectionDropoff.map((sec) => ({
    label: sec.paddedNumber,
    readOnePlus: sec.usersReadOnePlus,
    masteredFivePlus: sec.usersMasteredFivePlus,
  }))

  const retentionChartData = snapshot.day7Retention.map((cohort) => ({
    label: formatShortDate(cohort.cohortDate),
    retentionPct: cohort.retentionRatePct ?? 0,
    isMature: cohort.isMature,
  }))

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* 1. Daily & Weekly Active Users */}
      <AdminChartCard
        testId="chart-active-users"
        kicker="ENGAGEMENT // ROLLING WINDOW"
        title="DAILY & WEEKLY ACTIVE USERS"
        subtitle="Unique users emitting events or quiz attempts per UTC day and trailing 7-day window."
        ariaLabel="Line chart of daily and weekly active users"
        textAlternative={`Daily and weekly active users across ${snapshot.activeUsers.length} days. Latest DAU: ${snapshot.activeUsers[snapshot.activeUsers.length - 1]?.dau ?? 0}, latest WAU: ${snapshot.activeUsers[snapshot.activeUsers.length - 1]?.wau ?? 0}.`}
        legend={[
          { label: 'DAU', colorHex: '#3D5AFE' },
          { label: 'WAU', colorHex: '#00E676' },
        ]}
        onExportCsv={() => onExportDataset('active_users')}
        exportLabel="DAU/WAU CSV"
      >
        <div className="h-[260px] w-full min-w-0">
          <ResponsiveContainer width="100%" height={260} initialDimension={CHART_INITIAL_DIM}>
            <LineChart
              data={snapshot.activeUsers}
              margin={{ top: 10, right: 12, left: -12, bottom: 4 }}
            >
              <CartesianGrid stroke="var(--color-border)" strokeOpacity={0.22} vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={formatShortDate}
                tick={BRUTALIST_AXIS_TICK}
                axisLine={BRUTALIST_AXIS_LINE}
                tickLine={BRUTALIST_AXIS_LINE}
              />
              <YAxis
                allowDecimals={false}
                tick={BRUTALIST_AXIS_TICK}
                axisLine={BRUTALIST_AXIS_LINE}
                tickLine={BRUTALIST_AXIS_LINE}
              />
              <Tooltip content={renderTooltip} />
              <Line
                type="linear"
                dataKey="wau"
                name="WAU"
                stroke="#00E676"
                strokeWidth={3}
                dot={{ r: 3, fill: '#00E676', stroke: '#000000', strokeWidth: 1.5 }}
                isAnimationActive={false}
              />
              <Line
                type="linear"
                dataKey="dau"
                name="DAU"
                stroke="#3D5AFE"
                strokeWidth={3}
                dot={{ r: 3, fill: '#3D5AFE', stroke: '#000000', strokeWidth: 1.5 }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </AdminChartCard>

      {/* 2. New Users Per Day */}
      <AdminChartCard
        testId="chart-new-users"
        kicker="ACQUISITION // PROFILES CREATED"
        title="NEW USERS PER DAY"
        subtitle="New profile rows provisioned per UTC day across the selected range."
        ariaLabel="Bar chart of new user signups per day"
        textAlternative={`New users per day across ${snapshot.newUsersPerDay.length} days. Total signups in range: ${snapshot.summary.totalNewUsers}.`}
        legend={[{ label: 'NEW USERS', colorHex: '#FFD600' }]}
        onExportCsv={() => onExportDataset('new_users')}
        exportLabel="SIGNUPS CSV"
      >
        <div className="h-[260px] w-full min-w-0">
          <ResponsiveContainer width="100%" height={260} initialDimension={CHART_INITIAL_DIM}>
            <BarChart
              data={snapshot.newUsersPerDay}
              margin={{ top: 10, right: 12, left: -12, bottom: 4 }}
            >
              <CartesianGrid stroke="var(--color-border)" strokeOpacity={0.22} vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={formatShortDate}
                tick={BRUTALIST_AXIS_TICK}
                axisLine={BRUTALIST_AXIS_LINE}
                tickLine={BRUTALIST_AXIS_LINE}
              />
              <YAxis
                allowDecimals={false}
                tick={BRUTALIST_AXIS_TICK}
                axisLine={BRUTALIST_AXIS_LINE}
                tickLine={BRUTALIST_AXIS_LINE}
              />
              <Tooltip content={renderTooltip} />
              <Bar
                dataKey="newUsers"
                name="NEW USERS"
                fill="#FFD600"
                stroke="var(--color-border)"
                strokeWidth={2}
                radius={0}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </AdminChartCard>

      {/* 3. Signup-to-First-Mastery Conversion (<= 7d) */}
      <AdminChartCard
        testId="chart-signup-conversion"
        kicker="ACTIVATION // <= 7 DAYS TO FIRST MASTERY"
        title="SIGNUP-TO-FIRST-MASTERY CONVERSION"
        subtitle="Share of each daily signup cohort earning their first server-verified mastery within 7 days."
        ariaLabel="Combined bar and line chart of 7-day signup-to-mastery conversion"
        textAlternative={`Signup to first mastery conversion within 7 days across ${snapshot.conversionByDay.length} days. Overall 7-day conversion rate: ${snapshot.summary.signupToMasteryRate !== null ? Math.round(snapshot.summary.signupToMasteryRate * 100) + '%' : 'N/A'}.`}
        legend={[
          { label: 'SIGNUPS', colorHex: '#FFD600' },
          { label: '7D CONVERSION %', colorHex: '#00E676' },
        ]}
        onExportCsv={() => onExportDataset('conversion')}
        exportLabel="CONVERSION CSV"
      >
        <div className="h-[260px] w-full min-w-0">
          <ResponsiveContainer width="100%" height={260} initialDimension={CHART_INITIAL_DIM}>
            <ComposedChart
              data={snapshot.conversionByDay}
              margin={{ top: 10, right: 8, left: -12, bottom: 4 }}
            >
              <CartesianGrid stroke="var(--color-border)" strokeOpacity={0.22} vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={formatShortDate}
                tick={BRUTALIST_AXIS_TICK}
                axisLine={BRUTALIST_AXIS_LINE}
                tickLine={BRUTALIST_AXIS_LINE}
              />
              <YAxis
                yAxisId="count"
                allowDecimals={false}
                tick={BRUTALIST_AXIS_TICK}
                axisLine={BRUTALIST_AXIS_LINE}
                tickLine={BRUTALIST_AXIS_LINE}
              />
              <YAxis
                yAxisId="pct"
                orientation="right"
                domain={[0, 100]}
                unit="%"
                tick={BRUTALIST_AXIS_TICK}
                axisLine={BRUTALIST_AXIS_LINE}
                tickLine={BRUTALIST_AXIS_LINE}
              />
              <Tooltip content={renderTooltip} />
              <Bar
                yAxisId="count"
                dataKey="signups"
                name="SIGNUPS"
                fill="#FFD600"
                stroke="var(--color-border)"
                strokeWidth={2}
                radius={0}
                isAnimationActive={false}
              />
              <Line
                yAxisId="pct"
                type="linear"
                dataKey="conversionRatePct"
                name="7D CONVERSION %"
                unit="%"
                stroke="#00E676"
                strokeWidth={3}
                connectNulls
                dot={{ r: 3, fill: '#00E676', stroke: '#000000', strokeWidth: 1.5 }}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </AdminChartCard>

      {/* 4. Per-Formula Read Rate, Quiz Attempt Rate & Pass Rate */}
      <AdminChartCard
        testId="chart-formula-rates"
        kicker="CURRICULUM QUALITY // 40% PASS THRESHOLD"
        title="FORMULA READ, ATTEMPT & PASS RATES"
        subtitle="Red pass-rate bars + 40% reference floor highlight formulas flagged NEEDS A BETTER EXPLANATION (>=20 attempts, <40% pass)."
        ariaLabel="Grouped bar chart of per-formula read rate, attempt rate, and pass rate"
        textAlternative={`Per-formula funnel metrics for ${formulaChartData.length} formulas. ${snapshot.summary.flaggedFormulasCount} formula(s) flagged below 40% pass rate with at least 20 attempts.`}
        legend={[
          { label: 'READ %', colorHex: '#FFD600' },
          { label: 'ATTEMPT %', colorHex: '#3D5AFE' },
          { label: 'PASS %', colorHex: '#00E676' },
          { label: 'FLAGGED (<40%)', colorHex: '#FF3B30' },
        ]}
        onExportCsv={() => onExportDataset('formulas')}
        exportLabel="FORMULAS CSV"
      >
        <div className="h-[260px] w-full min-w-0">
          <ResponsiveContainer width="100%" height={260} initialDimension={CHART_INITIAL_DIM}>
            <BarChart
              data={formulaChartData}
              margin={{ top: 10, right: 12, left: -12, bottom: 20 }}
            >
              <CartesianGrid stroke="var(--color-border)" strokeOpacity={0.22} vertical={false} />
              <XAxis
                dataKey="label"
                interval={0}
                tick={{ ...BRUTALIST_AXIS_TICK, fontSize: 10 }}
                axisLine={BRUTALIST_AXIS_LINE}
                tickLine={BRUTALIST_AXIS_LINE}
              />
              <YAxis
                domain={[0, 100]}
                unit="%"
                tick={BRUTALIST_AXIS_TICK}
                axisLine={BRUTALIST_AXIS_LINE}
                tickLine={BRUTALIST_AXIS_LINE}
              />
              <Tooltip content={renderTooltip} />
              <ReferenceLine y={40} stroke="#FF3B30" strokeWidth={2} />
              <Bar
                dataKey="readPct"
                name="READ RATE %"
                unit="%"
                fill="#FFD600"
                stroke="var(--color-border)"
                strokeWidth={2}
                radius={0}
                isAnimationActive={false}
              />
              <Bar
                dataKey="attemptPct"
                name="ATTEMPT RATE %"
                unit="%"
                fill="#3D5AFE"
                stroke="var(--color-border)"
                strokeWidth={2}
                radius={0}
                isAnimationActive={false}
              />
              <Bar
                dataKey="passPct"
                name="PASS RATE %"
                unit="%"
                stroke="var(--color-border)"
                strokeWidth={2}
                radius={0}
                isAnimationActive={false}
              >
                {formulaChartData.map((entry) => (
                  <Cell
                    key={`pass-cell-${entry.label}`}
                    fill={entry.flagged ? '#FF3B30' : '#00E676'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </AdminChartCard>

      {/* 5. Section Drop-Off (Read >=1 vs Mastered >=5) */}
      <AdminChartCard
        testId="chart-section-dropoff"
        kicker="CURRICULUM FUNNEL // 20 SECTIONS"
        title="DROP-OFF BY SECTION (READ >=1 VS MASTERED >=5)"
        subtitle="Unique users reading at least one formula in the section versus users mastering five or more."
        ariaLabel="Bar chart comparing users who read 1 or more formulas versus mastered 5 or more across 20 sections"
        textAlternative={`Section drop-off across ${sectionChartData.length} curriculum sections comparing read >= 1 against mastered >= 5.`}
        legend={[
          { label: 'READ >= 1', colorHex: '#FFD600' },
          { label: 'MASTERED >= 5', colorHex: '#00E676' },
        ]}
        onExportCsv={() => onExportDataset('sections')}
        exportLabel="SECTIONS CSV"
      >
        <div className="h-[260px] w-full min-w-0">
          <ResponsiveContainer width="100%" height={260} initialDimension={CHART_INITIAL_DIM}>
            <BarChart data={sectionChartData} margin={{ top: 10, right: 12, left: -12, bottom: 4 }}>
              <CartesianGrid stroke="var(--color-border)" strokeOpacity={0.22} vertical={false} />
              <XAxis
                dataKey="label"
                interval={1}
                tick={BRUTALIST_AXIS_TICK}
                axisLine={BRUTALIST_AXIS_LINE}
                tickLine={BRUTALIST_AXIS_LINE}
              />
              <YAxis
                allowDecimals={false}
                tick={BRUTALIST_AXIS_TICK}
                axisLine={BRUTALIST_AXIS_LINE}
                tickLine={BRUTALIST_AXIS_LINE}
              />
              <Tooltip content={renderTooltip} />
              <Bar
                dataKey="readOnePlus"
                name="READ >= 1 FORMULA"
                fill="#FFD600"
                stroke="var(--color-border)"
                strokeWidth={2}
                radius={0}
                isAnimationActive={false}
              />
              <Bar
                dataKey="masteredFivePlus"
                name="MASTERED >= 5 FORMULAS"
                fill="#00E676"
                stroke="var(--color-border)"
                strokeWidth={2}
                radius={0}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </AdminChartCard>

      {/* 6. Day-7 Retention by Signup Cohort */}
      <AdminChartCard
        testId="chart-day7-retention"
        kicker="RETENTION // COHORT D+7"
        title="DAY-7 RETENTION BY SIGNUP COHORT"
        subtitle="Share of each daily signup cohort returning to emit an event or attempt on UTC day D+7."
        ariaLabel="Bar chart of Day-7 retention rate by daily signup cohort"
        textAlternative={`Day-7 retention across ${retentionChartData.length} signup cohorts. Overall mature D7 retention: ${snapshot.summary.matureDay7RetentionRate !== null ? Math.round(snapshot.summary.matureDay7RetentionRate * 100) + '%' : 'N/A'}.`}
        legend={[
          { label: 'MATURE D7 %', colorHex: '#3D5AFE' },
          { label: 'PENDING WINDOW', colorHex: '#FFD600' },
        ]}
        onExportCsv={() => onExportDataset('cohorts')}
        exportLabel="COHORTS CSV"
      >
        <div className="h-[260px] w-full min-w-0">
          <ResponsiveContainer width="100%" height={260} initialDimension={CHART_INITIAL_DIM}>
            <BarChart
              data={retentionChartData}
              margin={{ top: 10, right: 12, left: -12, bottom: 4 }}
            >
              <CartesianGrid stroke="var(--color-border)" strokeOpacity={0.22} vertical={false} />
              <XAxis
                dataKey="label"
                tick={BRUTALIST_AXIS_TICK}
                axisLine={BRUTALIST_AXIS_LINE}
                tickLine={BRUTALIST_AXIS_LINE}
              />
              <YAxis
                domain={[0, 100]}
                unit="%"
                tick={BRUTALIST_AXIS_TICK}
                axisLine={BRUTALIST_AXIS_LINE}
                tickLine={BRUTALIST_AXIS_LINE}
              />
              <Tooltip content={renderTooltip} />
              <Bar
                dataKey="retentionPct"
                name="DAY-7 RETENTION %"
                unit="%"
                stroke="var(--color-border)"
                strokeWidth={2}
                radius={0}
                isAnimationActive={false}
              >
                {retentionChartData.map((entry) => (
                  <Cell
                    key={`d7-cell-${entry.label}`}
                    fill={entry.isMature ? '#3D5AFE' : '#FFD600'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </AdminChartCard>
    </div>
  )
}
