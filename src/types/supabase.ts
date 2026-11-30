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
          leaderboard_opt_in: boolean
          count_me_in_live: boolean
          timezone: string
          created_at: string
        }
        Insert: {
          id: string
          display_name?: string | null
          public_slug?: string | null
          is_public?: boolean
          leaderboard_opt_in?: boolean
          count_me_in_live?: boolean
          timezone?: string
          created_at?: string
        }
        Update: {
          id?: string
          display_name?: string | null
          public_slug?: string | null
          is_public?: boolean
          leaderboard_opt_in?: boolean
          count_me_in_live?: boolean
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
      formula_catalog: {
        Row: {
          formula_id: string
          title: string
          section_id: string
          section_number: number
          section_title: string
          updated_at: string
        }
        Insert: {
          formula_id: string
          title: string
          section_id: string
          section_number: number
          section_title: string
          updated_at?: string
        }
        Update: {
          formula_id?: string
          title?: string
          section_id?: string
          section_number?: number
          section_title?: string
          updated_at?: string
        }
        Relationships: []
      }
      presence: {
        Row: {
          user_id: string
          last_seen_at: string
          opted_out: boolean
        }
        Insert: {
          user_id: string
          last_seen_at?: string
          opted_out?: boolean
        }
        Update: {
          user_id?: string
          last_seen_at?: string
          opted_out?: boolean
        }
        Relationships: []
      }
      feedback: {
        Row: {
          id: number
          user_id: string | null
          email: string | null
          rating: number | null
          category: 'bug' | 'idea' | 'confusing' | 'content' | 'praise' | 'feature' | 'other'
          message: string
          page_path: string | null
          formula_id: string | null
          source: 'feedback_page' | 'review_page' | 'review_complete'
          app_version: string | null
          viewport_bucket: 'mobile' | 'tablet' | 'desktop' | null
          handled_at: string | null
          created_at: string
        }
        Insert: {
          id?: never
          user_id?: string | null
          email?: string | null
          rating?: number | null
          category?: 'bug' | 'idea' | 'confusing' | 'content' | 'praise' | 'feature' | 'other'
          message?: string
          page_path?: string | null
          formula_id?: string | null
          source?: 'feedback_page' | 'review_page' | 'review_complete'
          app_version?: string | null
          viewport_bucket?: 'mobile' | 'tablet' | 'desktop' | null
          handled_at?: string | null
          created_at?: string
        }
        Update: {
          id?: never
          user_id?: string | null
          email?: string | null
          rating?: number | null
          category?: 'bug' | 'idea' | 'confusing' | 'content' | 'praise' | 'feature' | 'other'
          message?: string
          page_path?: string | null
          formula_id?: string | null
          source?: 'feedback_page' | 'review_page' | 'review_complete'
          app_version?: string | null
          viewport_bucket?: 'mobile' | 'tablet' | 'desktop' | null
          handled_at?: string | null
          created_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      admin_daily_weekly_active_users_view: {
        Row: {
          activity_date: string
          dau: number
          wau: number
        }
        Relationships: []
      }
      admin_new_users_daily_view: {
        Row: {
          signup_date: string
          new_users: number
        }
        Relationships: []
      }
      admin_signup_mastery_7d_view: {
        Row: {
          signup_date: string
          signups: number
          converted_within_7d: number
          conversion_rate: number | null
          avg_hours_to_mastery: number | null
        }
        Relationships: []
      }
      admin_formula_metrics_view: {
        Row: {
          formula_id: string
          exposed_users: number
          read_users: number
          quiz_attempt_users: number
          quiz_attempts: number
          quiz_passes: number
          read_rate: number | null
          quiz_attempt_rate: number | null
          pass_rate: number | null
          needs_better_explanation: boolean
        }
        Relationships: []
      }
      admin_section_dropoff_view: {
        Row: {
          section_id: string
          users_read_one_plus: number
          users_mastered_five_plus: number
          dropoff_count: number
          dropoff_rate: number | null
          five_mastery_rate: number | null
        }
        Relationships: []
      }
      admin_cohort_day7_retention_view: {
        Row: {
          cohort_date: string
          cohort_size: number
          retained_day7: number
          retention_rate: number | null
          is_mature: boolean
        }
        Relationships: []
      }
      opt_in_leaderboard_view: {
        Row: {
          rank_position: number
          display_name: string
          public_slug: string | null
          is_public: boolean
          mastered_count: number
          current_streak: number
          longest_streak: number
        }
        Relationships: []
      }
    }
    Functions: {
      admin_get_active_users: {
        Args: {
          p_from: string
          p_to: string
        }
        Returns: {
          activity_date: string
          dau: number
          wau: number
        }[]
      }
      admin_get_new_users_per_day: {
        Args: {
          p_from: string
          p_to: string
        }
        Returns: {
          signup_date: string
          new_users: number
        }[]
      }
      admin_get_signup_mastery_conversion: {
        Args: {
          p_from: string
          p_to: string
        }
        Returns: {
          signup_date: string
          signups: number
          converted_within_7d: number
          conversion_rate: number | null
          avg_hours_to_mastery: number | null
        }[]
      }
      admin_get_formula_stats: {
        Args: {
          p_from: string
          p_to: string
        }
        Returns: {
          formula_id: string
          exposed_users: number
          read_users: number
          quiz_attempt_users: number
          quiz_attempts: number
          quiz_passes: number
          read_rate: number | null
          quiz_attempt_rate: number | null
          pass_rate: number | null
          needs_better_explanation: boolean
        }[]
      }
      admin_get_section_dropoff: {
        Args: {
          p_from: string
          p_to: string
          p_formula_map?: Json | null
        }
        Returns: {
          section_id: string
          users_read_one_plus: number
          users_mastered_five_plus: number
          dropoff_count: number
          dropoff_rate: number | null
          five_mastery_rate: number | null
        }[]
      }
      admin_get_day7_retention: {
        Args: {
          p_from: string
          p_to: string
        }
        Returns: {
          cohort_date: string
          cohort_size: number
          retained_day7: number
          retention_rate: number | null
          is_mature: boolean
        }[]
      }
      get_opt_in_leaderboard: {
        Args: {
          p_limit?: number
        }
        Returns: {
          rank_position: number
          display_name: string
          public_slug: string | null
          is_public: boolean
          mastered_count: number
          current_streak: number
          longest_streak: number
        }[]
      }
      community_stats: {
        Args: Record<PropertyKey, never>
        Returns: {
          learners_total: number
          learners_7d: number
          formulas_mastered_total: number
          sessions_today: number
        }[]
      }
      community_live: {
        Args: Record<PropertyKey, never>
        Returns: {
          active_now: number
          visitors_today: number
          learners_today: number
          mastered_24h: number
          learners_by_hour: number[]
        }[]
      }
    }
    Enums: {
      progress_status: ProgressStatus
    }
  }
}
