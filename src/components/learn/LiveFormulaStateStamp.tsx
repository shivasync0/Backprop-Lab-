'use client'

import { useEffect, useState } from 'react'
import type { FormulaLearningState } from '@/lib/formula-content'
import { hasPublicSupabaseEnv } from '@/lib/client/supabaseEnv'
import { FormulaStateStamp } from './FormulaStateStamp'

export interface LiveFormulaStateStampProps {
  formulaId: string
  initialState?: FormulaLearningState
  className?: string
}

const STATE_RANK: Record<FormulaLearningState, number> = {
  UNSEEN: 0,
  READ: 1,
  PRACTICED: 2,
  MASTERED: 3,
}

function mapProgressStatus(status: string | null | undefined): FormulaLearningState {
  switch (status) {
    case 'read':
      return 'READ'
    case 'practiced':
      return 'PRACTICED'
    case 'mastered':
      return 'MASTERED'
    default:
      return 'UNSEEN'
  }
}

/**
 * Hydrates the formula's persisted learning state (and decayed flag) from Supabase (if configured)
 * and promotes UNSEEN -> READ -> PRACTICED -> MASTERED immediately on client events.
 */
export function LiveFormulaStateStamp({
  formulaId,
  initialState = 'UNSEEN',
  className,
}: LiveFormulaStateStampProps) {
  const [state, setState] = useState<FormulaLearningState>(initialState)
  const [decayed, setDecayed] = useState<boolean>(false)

  useEffect(() => {
    setState(initialState)
    setDecayed(false)
  }, [formulaId, initialState])

  useEffect(() => {
    let active = true

    if (hasPublicSupabaseEnv()) {
      void import('@/lib/client/supabaseBrowser').then(({ getSupabaseBrowserClient }) => {
        if (!active) return
        const supabase = getSupabaseBrowserClient()
        if (!supabase) return
        void supabase.auth.getUser().then(async ({ data }) => {
          if (!active || !data.user) return
          const { data: progressRow } = await supabase
            .from('progress')
            .select('status, is_decayed')
            .eq('user_id', data.user.id)
            .eq('formula_id', formulaId)
            .maybeSingle()

          if (!active || !progressRow) return
          const mapped = mapProgressStatus(progressRow.status)
          setState((prev) => (STATE_RANK[mapped] > STATE_RANK[prev] ? mapped : prev))
          setDecayed(Boolean(progressRow.is_decayed))
        })
      })
    }

    function handleStateEvent(event: Event) {
      const detail = (
        event as CustomEvent<{
          formulaId?: string
          state?: FormulaLearningState
          decayed?: boolean
        }>
      ).detail
      if (!detail || detail.formulaId !== formulaId) return
      if (detail.state) {
        const nextState = detail.state
        setState((prev) => (STATE_RANK[nextState] > STATE_RANK[prev] ? nextState : prev))
      }
      if (typeof detail.decayed === 'boolean') {
        setDecayed(detail.decayed)
      }
    }

    window.addEventListener('backprop:formula-state', handleStateEvent)
    return () => {
      active = false
      window.removeEventListener('backprop:formula-state', handleStateEvent)
    }
  }, [formulaId])

  return (
    <div className="flex shrink-0 flex-col items-end gap-2">
      <FormulaStateStamp state={state} className={className} />
      {decayed && (
        <span
          data-testid="formula-decayed-badge"
          className="inline-block rounded-none border-2 border-border bg-red px-2 py-0.5 font-mono text-label font-bold uppercase text-on-red"
        >
          DECAYED
        </span>
      )}
    </div>
  )
}
