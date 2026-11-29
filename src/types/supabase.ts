/**
 * TypeScript definitions matching supabase/migrations/*.sql.
 * Keep in sync with SQL migrations (or regenerate via `supabase gen types typescript`).
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type ProgressStatus = 'unseen' | 'read' | 'practiced' | 'mastered'

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          display_name: string | null
          public_slug: string | null
          is_public: boolean
          timezone: string
          created_at: string
        }
        Insert: {
          id: string
          display_name?: string | null
          public_slug?: string | null
          is_public?: boolean
          timezone?: string
          created_at?: string
        }
        Update: {
          id?: string
          display_name?: string | null
          public_slug?: string | null
          is_public?: boolean
          timezone?: string
          created_at?: string
        }
        Relationships: []
      }
      progress: {
        Row: {
          user_id: string
          formula_id: string
          status: ProgressStatus
          quiz_best: number
          first_read_at: string | null
          practiced_at: string | null
          mastered_at: string | null
          last_reviewed_at: string | null
          next_review_at: string | null
          review_interval_days: number
          is_decayed: boolean
          review_count: number
        }
        Insert: {
          user_id: string
          formula_id: string
          status?: ProgressStatus
          quiz_best?: number
          first_read_at?: string | null
          practiced_at?: string | null
          mastered_at?: string | null
          last_reviewed_at?: string | null
          next_review_at?: string | null
          review_interval_days?: number
          is_decayed?: boolean
          review_count?: number
        }
        Update: {
          user_id?: string
          formula_id?: string
          status?: ProgressStatus
          quiz_best?: number
          first_read_at?: string | null
          practiced_at?: string | null
          mastered_at?: string | null
          last_reviewed_at?: string | null
          next_review_at?: string | null
          review_interval_days?: number
          is_decayed?: boolean
          review_count?: number
        }
        Relationships: []
      }
      events: {
        Row: {
          id: number
          user_id: string
          formula_id: string | null
          type: string
          payload: Json
          client_event_id: string
          created_at: string
        }
        Insert: {
          id?: never
          user_id: string
          formula_id?: string | null
          type: string
          payload?: Json
          client_event_id?: string
          created_at?: string
        }
        Update: {
          id?: never
          user_id?: string
          formula_id?: string | null
          type?: string
          payload?: Json
          client_event_id?: string
          created_at?: string
        }
        Relationships: []
      }
      quiz_attempts: {
        Row: {
          id: string
          user_id: string
          formula_id: string
          answers: Json
          score: number
          passed: boolean
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          formula_id: string
          answers: Json
          score: number
          passed: boolean
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          formula_id?: string
          answers?: Json
          score?: number
          passed?: boolean
          created_at?: string
        }
        Relationships: []
      }
      streaks: {
        Row: {
          user_id: string
          current: number
          longest: number
          last_active_date: string | null
          freezes_available: number
          freeze_refilled_on: string | null
        }
        Insert: {
          user_id: string
          current?: number
          longest?: number
          last_active_date?: string | null
          freezes_available?: number
          freeze_refilled_on?: string | null
        }
        Update: {
          user_id?: string
          current?: number
          longest?: number
          last_active_date?: string | null
          freezes_available?: number
          freeze_refilled_on?: string | null
        }
        Relationships: []
      }
      badges: {
        Row: {
          id: string
          name: string
          description: string
        }
        Insert: {
          id: string
          name: string
          description: string
        }
        Update: {
          id?: string
          name?: string
          description?: string
        }
        Relationships: []
      }
      user_badges: {
        Row: {
          user_id: string
          badge_id: string
          awarded_at: string
        }
        Insert: {
          user_id: string
          badge_id: string
          awarded_at?: string
        }
        Update: {
          user_id?: string
          badge_id?: string
          awarded_at?: string
        }
        Relationships: []
      }
      formula_votes: {
        Row: {
          user_id: string
          topic: string
          created_at: string
        }
        Insert: {
          user_id: string
          topic: string
          created_at?: string
        }
        Update: {
          user_id?: string
          topic?: string
          created_at?: string
        }
        Relationships: []
      }
    }
    Views: Record<string, never>
    Functions: Record<string, never>
    Enums: {
      progress_status: ProgressStatus
    }
  }
}
