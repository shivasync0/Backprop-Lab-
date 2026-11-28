'use client'

import { useEffect, useState } from 'react'
import type { FormulaLearningState } from '@/lib/formula-content'
import { getSupabaseBrowserClient } from '@/lib/client/supabaseBrowser'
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
 * Hydrates the formula's persisted learning state from Supabase (if configured)
 * and promotes UNSEEN -> READ immediately when useReadTracker emits read_complete.
 */
export function LiveFormulaStateStamp({
  formulaId,
  initialState = 'UNSEEN',
  className,
}: LiveFormulaStateStampProps) {
  const [state, setState] = useState<FormulaLearningState>(initialState)

  useEffect(() => {
    setState(initialState)
  }, [formulaId, initialState])

  useEffect(() => {
    let active = true
    const supabase = getSupabaseBrowserClient()

    if (supabase) {
      void supabase.auth.getUser().then(async ({ data }) => {
        if (!active || !data.user) return
        const { data: progressRow } = await supabase
          .from('progress')
          .select('status')
          .eq('user_id', data.user.id)
          .eq('formula_id', formulaId)
          .maybeSingle()

        if (!active || !progressRow) return
        const mapped = mapProgressStatus(progressRow.status)
        setState((prev) => (STATE_RANK[mapped] > STATE_RANK[prev] ? mapped : prev))
      })
    }

    function handleStateEvent(event: Event) {
      const detail = (event as CustomEvent<{ formulaId?: string; state?: FormulaLearningState }>)
        .detail
      if (!detail || detail.formulaId !== formulaId || !detail.state) return
      const nextState = detail.state
      setState((prev) => (STATE_RANK[nextState] > STATE_RANK[prev] ? nextState : prev))
    }

    window.addEventListener('backprop:formula-state', handleStateEvent)
    return () => {
      active = false
      window.removeEventListener('backprop:formula-state', handleStateEvent)
    }
  }, [formulaId])

  return <FormulaStateStamp state={state} className={className} />
}
