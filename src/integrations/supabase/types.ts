export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      advert_checks: {
        Row: {
          asking_price: number
          confidence: string | null
          created_at: string
          engine_version: string | null
          estimate_dealer_high: number | null
          estimate_dealer_low: number | null
          estimate_dealer_mid: number | null
          estimate_private: number | null
          followup_answered_at: string | null
          followup_next_at: string | null
          followup_sent_at: string | null
          followup_snoozes: number
          guest_token_hash: string | null
          id: string
          last_rechecked_at: string | null
          last_seen_price: number | null
          link_domain: string | null
          link_fetchable: boolean
          link_url: string | null
          listing_status: string
          make: string
          mileage: number
          model: string
          pricing_source: string | null
          recheck_count: number
          seller_type: string
          user_id: string | null
          variant: string | null
          verdict: string | null
          year: number
        }
        ComputedFields: never
        Insert: {
          asking_price: number
          confidence?: string | null
          created_at?: string
          engine_version?: string | null
          estimate_dealer_high?: number | null
          estimate_dealer_low?: number | null
          estimate_dealer_mid?: number | null
          estimate_private?: number | null
          followup_answered_at?: string | null
          followup_next_at?: string | null
          followup_sent_at?: string | null
          followup_snoozes?: number
          guest_token_hash?: string | null
          id?: string
          last_rechecked_at?: string | null
          last_seen_price?: number | null
          link_domain?: string | null
          link_fetchable?: boolean
          link_url?: string | null
          listing_status?: string
          make: string
          mileage: number
          model: string
          pricing_source?: string | null
          recheck_count?: number
          seller_type?: string
          user_id?: string | null
          variant?: string | null
          verdict?: string | null
          year: number
        }
        Update: {
          asking_price?: number
          confidence?: string | null
          created_at?: string
          engine_version?: string | null
          estimate_dealer_high?: number | null
          estimate_dealer_low?: number | null
          estimate_dealer_mid?: number | null
          estimate_private?: number | null
          followup_answered_at?: string | null
          followup_next_at?: string | null
          followup_sent_at?: string | null
          followup_snoozes?: number
          guest_token_hash?: string | null
          id?: string
          last_rechecked_at?: string | null
          last_seen_price?: number | null
          link_domain?: string | null
          link_fetchable?: boolean
          link_url?: string | null
          listing_status?: string
          make?: string
          mileage?: number
          model?: string
          pricing_source?: string | null
          recheck_count?: number
          seller_type?: string
          user_id?: string | null
          variant?: string | null
          verdict?: string | null
          year?: number
        }
        Relationships: []
      }
      billing_customers: {
        Row: {
          current_period_end: string | null
          price_id: string | null
          status: string | null
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          current_period_end?: string | null
          price_id?: string | null
          status?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          current_period_end?: string | null
          price_id?: string | null
          status?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bot_events: {
        Row: {
          country: string | null
          created_at: string
          id: number
          kind: string | null
          reason: string
          session_id: string | null
          source: string
        }
        ComputedFields: never
        Insert: {
          country?: string | null
          created_at?: string
          id?: number
          kind?: string | null
          reason: string
          session_id?: string | null
          source: string
        }
        Update: {
          country?: string | null
          created_at?: string
          id?: number
          kind?: string | null
          reason?: string
          session_id?: string | null
          source?: string
        }
        Relationships: []
      }
      bot_filter_config: {
        Row: {
          key: string
          updated_at: string
          value: string
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value: string
        }
        Update: {
          key?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      check_outcomes: {
        Row: {
          id: string
          item_id: string
          kind: string
          outcome_date: string | null
          outcome_price: number | null
          outcome_type: string
          recorded_at: string
          seller_type: string | null
          source: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          item_id: string
          kind: string
          outcome_date?: string | null
          outcome_price?: number | null
          outcome_type: string
          recorded_at?: string
          seller_type?: string | null
          source: string
        }
        Update: {
          id?: string
          item_id?: string
          kind?: string
          outcome_date?: string | null
          outcome_price?: number | null
          outcome_type?: string
          recorded_at?: string
          seller_type?: string | null
          source?: string
        }
        Relationships: []
      }
      email_followups: {
        Row: {
          item_id: string
          kind: string
          last_sent_at: string | null
          next_at: string | null
          recipient: string | null
          sent_count: number
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          item_id: string
          kind: string
          last_sent_at?: string | null
          next_at?: string | null
          recipient?: string | null
          sent_count?: number
          user_id?: string | null
        }
        Update: {
          item_id?: string
          kind?: string
          last_sent_at?: string | null
          next_at?: string | null
          recipient?: string | null
          sent_count?: number
          user_id?: string | null
        }
        Relationships: []
      }
      email_log: {
        Row: {
          item_id: string
          provider_id: string | null
          recipient: string
          sent_at: string
          template: string
        }
        ComputedFields: never
        Insert: {
          item_id: string
          provider_id?: string | null
          recipient: string
          sent_at?: string
          template: string
        }
        Update: {
          item_id?: string
          provider_id?: string | null
          recipient?: string
          sent_at?: string
          template?: string
        }
        Relationships: []
      }
      email_suppressions: {
        Row: {
          created_at: string
          email: string
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          reason?: string
        }
        Update: {
          created_at?: string
          email?: string
          reason?: string
        }
        Relationships: []
      }
      funnel_events: {
        Row: {
          created_at: string
          detail: string | null
          device: string
          id: number
          ref: string | null
          session_id: string
          step: string
          utm_campaign: string | null
          utm_medium: string | null
          utm_source: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail?: string | null
          device: string
          id?: number
          ref?: string | null
          session_id: string
          step: string
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Update: {
          created_at?: string
          detail?: string | null
          device?: string
          id?: number
          ref?: string | null
          session_id?: string
          step?: string
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Relationships: []
      }
      guest_marketing_consents: {
        Row: {
          consented_at: string
          email: string
          guest_token_hash: string | null
          id: string
          marketing_opt_in: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          consented_at?: string
          email: string
          guest_token_hash?: string | null
          id?: string
          marketing_opt_in?: boolean
          updated_at?: string
        }
        Update: {
          consented_at?: string
          email?: string
          guest_token_hash?: string | null
          id?: string
          marketing_opt_in?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      market_listings: {
        Row: {
          created_at: string
          flags: NonNullable<Json>
          fuel: string | null
          gearbox: string | null
          id: string
          last_seen: string
          listed_on: string
          location: string | null
          make: string
          mileage: number
          model: string
          price: number
          seller: string | null
          source: string
          source_url: string | null
          variant: string | null
          year: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          flags?: NonNullable<Json>
          fuel?: string | null
          gearbox?: string | null
          id: string
          last_seen?: string
          listed_on?: string
          location?: string | null
          make: string
          mileage: number
          model: string
          price: number
          seller?: string | null
          source: string
          source_url?: string | null
          variant?: string | null
          year: number
        }
        Update: {
          created_at?: string
          flags?: NonNullable<Json>
          fuel?: string | null
          gearbox?: string | null
          id?: string
          last_seen?: string
          listed_on?: string
          location?: string | null
          make?: string
          mileage?: number
          model?: string
          price?: number
          seller?: string | null
          source?: string
          source_url?: string | null
          variant?: string | null
          year?: number
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          full_name: string | null
          id: string
          is_premium: boolean
          marketing_opt_in: boolean
          marketing_opt_in_at: string | null
          plan: string
          referral_code: string | null
          referred_by: string | null
          signup_attribution: Json | null
          updated_at: string
          user_id: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          is_premium?: boolean
          marketing_opt_in?: boolean
          marketing_opt_in_at?: string | null
          plan?: string
          referral_code?: string | null
          referred_by?: string | null
          signup_attribution?: Json | null
          updated_at?: string
          user_id: string
          username?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          is_premium?: boolean
          marketing_opt_in?: boolean
          marketing_opt_in_at?: string | null
          plan?: string
          referral_code?: string | null
          referred_by?: string | null
          signup_attribution?: Json | null
          updated_at?: string
          user_id?: string
          username?: string | null
        }
        Relationships: []
      }
      rate_limits: {
        Row: {
          count: number
          key: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          count?: number
          key: string
          window_start: string
        }
        Update: {
          count?: number
          key?: string
          window_start?: string
        }
        Relationships: []
      }
      referral_shares: {
        Row: {
          code: string
          created_at: string
          friend_valuation_id: string | null
          ip_hash: string | null
          redeemed_at: string | null
          valuation_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          friend_valuation_id?: string | null
          ip_hash?: string | null
          redeemed_at?: string | null
          valuation_id: string
        }
        Update: {
          code?: string
          created_at?: string
          friend_valuation_id?: string | null
          ip_hash?: string | null
          redeemed_at?: string | null
          valuation_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "referral_shares_friend_valuation_id_fkey"
            columns: ["friend_valuation_id"]
            isOneToOne: true
            referencedRelation: "valuations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_shares_friend_valuation_id_fkey"
            columns: ["friend_valuation_id"]
            isOneToOne: true
            referencedRelation: "valuations_real"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_shares_valuation_id_fkey"
            columns: ["valuation_id"]
            isOneToOne: true
            referencedRelation: "valuations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_shares_valuation_id_fkey"
            columns: ["valuation_id"]
            isOneToOne: true
            referencedRelation: "valuations_real"
            referencedColumns: ["id"]
          },
        ]
      }
      report_credits: {
        Row: {
          created_at: string
          expires_at: string
          guest_token_hash: string | null
          id: string
          redeemed_at: string | null
          redeemed_valuation_id: string | null
          registration_norm: string | null
          source: string
          source_valuation_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          guest_token_hash?: string | null
          id?: string
          redeemed_at?: string | null
          redeemed_valuation_id?: string | null
          registration_norm?: string | null
          source?: string
          source_valuation_id?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          expires_at?: string
          guest_token_hash?: string | null
          id?: string
          redeemed_at?: string | null
          redeemed_valuation_id?: string | null
          registration_norm?: string | null
          source?: string
          source_valuation_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "report_credits_redeemed_valuation_id_fkey"
            columns: ["redeemed_valuation_id"]
            isOneToOne: true
            referencedRelation: "valuations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_credits_redeemed_valuation_id_fkey"
            columns: ["redeemed_valuation_id"]
            isOneToOne: true
            referencedRelation: "valuations_real"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_credits_source_valuation_id_fkey"
            columns: ["source_valuation_id"]
            isOneToOne: true
            referencedRelation: "valuations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_credits_source_valuation_id_fkey"
            columns: ["source_valuation_id"]
            isOneToOne: true
            referencedRelation: "valuations_real"
            referencedColumns: ["id"]
          },
        ]
      }
      report_purchases: {
        Row: {
          amount_total: number | null
          created_at: string
          currency: string | null
          customer_email: string | null
          id: string
          livemode: boolean
          price_id: string | null
          registration: string | null
          status: string
          stripe_payment_intent_id: string | null
          stripe_session_id: string
          valuation_id: string
        }
        ComputedFields: never
        Insert: {
          amount_total?: number | null
          created_at?: string
          currency?: string | null
          customer_email?: string | null
          id?: string
          livemode?: boolean
          price_id?: string | null
          registration?: string | null
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id: string
          valuation_id: string
        }
        Update: {
          amount_total?: number | null
          created_at?: string
          currency?: string | null
          customer_email?: string | null
          id?: string
          livemode?: boolean
          price_id?: string | null
          registration?: string | null
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string
          valuation_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "report_purchases_valuation_id_fkey"
            columns: ["valuation_id"]
            isOneToOne: false
            referencedRelation: "valuations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_purchases_valuation_id_fkey"
            columns: ["valuation_id"]
            isOneToOne: false
            referencedRelation: "valuations_real"
            referencedColumns: ["id"]
          },
        ]
      }
      sale_feedback: {
        Row: {
          estimate_at_time: number | null
          make: string
          mileage: number
          model: string
          recorded_at: string
          sale_price: number
          sold_on: string | null
          sold_to: string | null
          valuation_id: string
          variant: string | null
          verified: boolean
          verify_method: string | null
          year: number
        }
        ComputedFields: never
        Insert: {
          estimate_at_time?: number | null
          make: string
          mileage: number
          model: string
          recorded_at?: string
          sale_price: number
          sold_on?: string | null
          sold_to?: string | null
          valuation_id: string
          variant?: string | null
          verified?: boolean
          verify_method?: string | null
          year: number
        }
        Update: {
          estimate_at_time?: number | null
          make?: string
          mileage?: number
          model?: string
          recorded_at?: string
          sale_price?: number
          sold_on?: string | null
          sold_to?: string | null
          valuation_id?: string
          variant?: string | null
          verified?: boolean
          verify_method?: string | null
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "sale_feedback_valuation_id_fkey"
            columns: ["valuation_id"]
            isOneToOne: true
            referencedRelation: "valuations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_feedback_valuation_id_fkey"
            columns: ["valuation_id"]
            isOneToOne: true
            referencedRelation: "valuations_real"
            referencedColumns: ["id"]
          },
        ]
      }
      sale_reports: {
        Row: {
          created_at: string
          estimate_at_time: number | null
          estimate_basis: string | null
          flags: string[]
          guest_token_hash: string | null
          ip_hash: string | null
          not_eligible_reason: string | null
          proof_deleted_at: string | null
          proof_path: string | null
          proof_uploaded_at: string | null
          registration_norm: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          sale_price: number
          sold_on: string | null
          sold_to: string
          status: string
          updated_at: string
          user_id: string | null
          valuation_id: string
          verify_method: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          estimate_at_time?: number | null
          estimate_basis?: string | null
          flags?: string[]
          guest_token_hash?: string | null
          ip_hash?: string | null
          not_eligible_reason?: string | null
          proof_deleted_at?: string | null
          proof_path?: string | null
          proof_uploaded_at?: string | null
          registration_norm?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sale_price: number
          sold_on?: string | null
          sold_to: string
          status?: string
          updated_at?: string
          user_id?: string | null
          valuation_id: string
          verify_method?: string | null
        }
        Update: {
          created_at?: string
          estimate_at_time?: number | null
          estimate_basis?: string | null
          flags?: string[]
          guest_token_hash?: string | null
          ip_hash?: string | null
          not_eligible_reason?: string | null
          proof_deleted_at?: string | null
          proof_path?: string | null
          proof_uploaded_at?: string | null
          registration_norm?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sale_price?: number
          sold_on?: string | null
          sold_to?: string
          status?: string
          updated_at?: string
          user_id?: string | null
          valuation_id?: string
          verify_method?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sale_reports_valuation_id_fkey"
            columns: ["valuation_id"]
            isOneToOne: true
            referencedRelation: "valuations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_reports_valuation_id_fkey"
            columns: ["valuation_id"]
            isOneToOne: true
            referencedRelation: "valuations_real"
            referencedColumns: ["id"]
          },
        ]
      }
      site_events: {
        Row: {
          browser: string | null
          created_at: string
          device: string | null
          event: string
          id: number
          path: string | null
          props: NonNullable<Json>
          referrer_domain: string | null
          session_id: string
          utm_campaign: string | null
          utm_medium: string | null
          utm_source: string | null
          viewport: string | null
        }
        ComputedFields: never
        Insert: {
          browser?: string | null
          created_at?: string
          device?: string | null
          event: string
          id?: number
          path?: string | null
          props?: NonNullable<Json>
          referrer_domain?: string | null
          session_id: string
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          viewport?: string | null
        }
        Update: {
          browser?: string | null
          created_at?: string
          device?: string | null
          event?: string
          id?: number
          path?: string | null
          props?: NonNullable<Json>
          referrer_domain?: string | null
          session_id?: string
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          viewport?: string | null
        }
        Relationships: []
      }
      trade_accounts: {
        Row: {
          cancel_at_period_end: boolean
          current_period_end: string | null
          data_agreement_at: string | null
          joined_at: string
          price_id: string | null
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          subscription_status: string | null
          trial_end: string | null
          trial_used: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cancel_at_period_end?: boolean
          current_period_end?: string | null
          data_agreement_at?: string | null
          joined_at?: string
          price_id?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          subscription_status?: string | null
          trial_end?: string | null
          trial_used?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          cancel_at_period_end?: boolean
          current_period_end?: string | null
          data_agreement_at?: string | null
          joined_at?: string
          price_id?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          subscription_status?: string | null
          trial_end?: string | null
          trial_used?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      trade_credits: {
        Row: {
          applied_to: string
          created_at: string
          ends_at: string | null
          id: string
          month: string
          reason: string
          starts_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          applied_to: string
          created_at?: string
          ends_at?: string | null
          id?: string
          month: string
          reason: string
          starts_at?: string | null
          user_id: string
        }
        Update: {
          applied_to?: string
          created_at?: string
          ends_at?: string | null
          id?: string
          month?: string
          reason?: string
          starts_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      trade_deals: {
        Row: {
          batch_id: string
          bought_from: string
          buyer_fees: number | null
          condition_note: string | null
          date_bought: string
          date_sold: string
          id: string
          mileage_bought: number
          mileage_sold: number
          prep_costs: number | null
          price_paid: number
          price_sold: number
          proof_deleted_at: string | null
          proof_file: string | null
          proof_path: string | null
          registration: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          sold_via: string
          status: string
          submitted_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          bought_from: string
          buyer_fees?: number | null
          condition_note?: string | null
          date_bought: string
          date_sold: string
          id?: string
          mileage_bought: number
          mileage_sold: number
          prep_costs?: number | null
          price_paid: number
          price_sold: number
          proof_deleted_at?: string | null
          proof_file?: string | null
          proof_path?: string | null
          registration: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sold_via: string
          status?: string
          submitted_at?: string
          user_id?: string
        }
        Update: {
          batch_id?: string
          bought_from?: string
          buyer_fees?: number | null
          condition_note?: string | null
          date_bought?: string
          date_sold?: string
          id?: string
          mileage_bought?: number
          mileage_sold?: number
          prep_costs?: number | null
          price_paid?: number
          price_sold?: number
          proof_deleted_at?: string | null
          proof_file?: string | null
          proof_path?: string | null
          registration?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sold_via?: string
          status?: string
          submitted_at?: string
          user_id?: string
        }
        Relationships: []
      }
      trade_passes: {
        Row: {
          amount_total: number | null
          created_at: string
          currency: string | null
          ends_at: string
          id: string
          livemode: boolean
          starts_at: string
          stripe_session_id: string
          user_id: string
          valuations_limit: number
        }
        ComputedFields: never
        Insert: {
          amount_total?: number | null
          created_at?: string
          currency?: string | null
          ends_at: string
          id?: string
          livemode?: boolean
          starts_at: string
          stripe_session_id: string
          user_id: string
          valuations_limit?: number
        }
        Update: {
          amount_total?: number | null
          created_at?: string
          currency?: string | null
          ends_at?: string
          id?: string
          livemode?: boolean
          starts_at?: string
          stripe_session_id?: string
          user_id?: string
          valuations_limit?: number
        }
        Relationships: []
      }
      trade_usage: {
        Row: {
          created_at: string
          id: number
          registration: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: number
          registration?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: number
          registration?: string | null
          user_id?: string
        }
        Relationships: []
      }
      trade_watchlist: {
        Row: {
          checked_at: string | null
          created_at: string
          dealer_retail: number | null
          id: string
          label: string | null
          mileage: number | null
          note: string | null
          prev_checked_at: string | null
          prev_dealer_retail: number | null
          prev_private_value: number | null
          prev_trade_value: number | null
          private_high: number | null
          private_low: number | null
          private_value: number | null
          registration: string
          trade_value: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          checked_at?: string | null
          created_at?: string
          dealer_retail?: number | null
          id?: string
          label?: string | null
          mileage?: number | null
          note?: string | null
          prev_checked_at?: string | null
          prev_dealer_retail?: number | null
          prev_private_value?: number | null
          prev_trade_value?: number | null
          private_high?: number | null
          private_low?: number | null
          private_value?: number | null
          registration: string
          trade_value?: number | null
          user_id?: string
        }
        Update: {
          checked_at?: string | null
          created_at?: string
          dealer_retail?: number | null
          id?: string
          label?: string | null
          mileage?: number | null
          note?: string | null
          prev_checked_at?: string | null
          prev_dealer_retail?: number | null
          prev_private_value?: number | null
          prev_trade_value?: number | null
          private_high?: number | null
          private_low?: number | null
          private_value?: number | null
          registration?: string
          trade_value?: number | null
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      valuation_feedback: {
        Row: {
          created_at: string
          followup_opt_in: boolean
          guest_token_hash: string | null
          id: string
          updated_at: string
          user_estimate: number | null
          user_id: string | null
          valu8_value: number | null
          valuation_id: string
          verdict: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          followup_opt_in?: boolean
          guest_token_hash?: string | null
          id?: string
          updated_at?: string
          user_estimate?: number | null
          user_id?: string | null
          valu8_value?: number | null
          valuation_id: string
          verdict?: string | null
        }
        Update: {
          created_at?: string
          followup_opt_in?: boolean
          guest_token_hash?: string | null
          id?: string
          updated_at?: string
          user_estimate?: number | null
          user_id?: string | null
          valu8_value?: number | null
          valuation_id?: string
          verdict?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "valuation_feedback_valuation_id_fkey"
            columns: ["valuation_id"]
            isOneToOne: true
            referencedRelation: "valuations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "valuation_feedback_valuation_id_fkey"
            columns: ["valuation_id"]
            isOneToOne: true
            referencedRelation: "valuations_real"
            referencedColumns: ["id"]
          },
        ]
      }
      valuation_pool: {
        Row: {
          condition_score: number | null
          created_at: string
          declared_status: string | null
          engine_version: string | null
          fuel: string | null
          gearbox: string | null
          make: string
          mileage: number
          model: string
          own_comps: Json | null
          photo_count: number
          price_private: number | null
          price_source: string | null
          spec: NonNullable<Json>
          valuation_id: string
          variant: string | null
          year: number
        }
        ComputedFields: never
        Insert: {
          condition_score?: number | null
          created_at?: string
          declared_status?: string | null
          engine_version?: string | null
          fuel?: string | null
          gearbox?: string | null
          make: string
          mileage: number
          model: string
          own_comps?: Json | null
          photo_count?: number
          price_private?: number | null
          price_source?: string | null
          spec?: NonNullable<Json>
          valuation_id: string
          variant?: string | null
          year: number
        }
        Update: {
          condition_score?: number | null
          created_at?: string
          declared_status?: string | null
          engine_version?: string | null
          fuel?: string | null
          gearbox?: string | null
          make?: string
          mileage?: number
          model?: string
          own_comps?: Json | null
          photo_count?: number
          price_private?: number | null
          price_source?: string | null
          spec?: NonNullable<Json>
          valuation_id?: string
          variant?: string | null
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "valuation_pool_valuation_id_fkey"
            columns: ["valuation_id"]
            isOneToOne: true
            referencedRelation: "valuations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "valuation_pool_valuation_id_fkey"
            columns: ["valuation_id"]
            isOneToOne: true
            referencedRelation: "valuations_real"
            referencedColumns: ["id"]
          },
        ]
      }
      valuations: {
        Row: {
          condition_score: number | null
          created_at: string
          guest_token_hash: string | null
          id: string
          make: string
          mileage: number
          model: string
          mot_expiry: string | null
          photo_urls: NonNullable<Json>
          private_value: number | null
          registration: string | null
          report: NonNullable<Json>
          service_notes: string | null
          user_id: string | null
          utm_campaign: string | null
          utm_medium: string | null
          utm_source: string | null
          year: number
        }
        ComputedFields: never
        Insert: {
          condition_score?: number | null
          created_at?: string
          guest_token_hash?: string | null
          id?: string
          make: string
          mileage: number
          model: string
          mot_expiry?: string | null
          photo_urls?: NonNullable<Json>
          private_value?: number | null
          registration?: string | null
          report?: NonNullable<Json>
          service_notes?: string | null
          user_id?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          year: number
        }
        Update: {
          condition_score?: number | null
          created_at?: string
          guest_token_hash?: string | null
          id?: string
          make?: string
          mileage?: number
          model?: string
          mot_expiry?: string | null
          photo_urls?: NonNullable<Json>
          private_value?: number | null
          registration?: string | null
          report?: NonNullable<Json>
          service_notes?: string | null
          user_id?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          year?: number
        }
        Relationships: []
      }
      vehicle_history_flags: {
        Row: {
          created_at: string
          mot_flags: NonNullable<Json>
          source: string
          stolen: boolean | null
          valuation_id: string
          write_off_category: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          mot_flags?: NonNullable<Json>
          source?: string
          stolen?: boolean | null
          valuation_id: string
          write_off_category?: string | null
        }
        Update: {
          created_at?: string
          mot_flags?: NonNullable<Json>
          source?: string
          stolen?: boolean | null
          valuation_id?: string
          write_off_category?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vehicle_history_flags_valuation_id_fkey"
            columns: ["valuation_id"]
            isOneToOne: true
            referencedRelation: "valuations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vehicle_history_flags_valuation_id_fkey"
            columns: ["valuation_id"]
            isOneToOne: true
            referencedRelation: "valuations_real"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      bot_traffic_daily: {
        Row: {
          day: string | null
          reason: string | null
          rows_diverted: number | null
          sessions: number | null
          source: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      funnel_daily: {
        Row: {
          checkout_start: number | null
          day: string | null
          landed: number | null
          lookup_fail: number | null
          lookup_success: number | null
          offer_click: number | null
          offer_view: number | null
          price_alert_opt_in: number | null
          reg_typed: number | null
          report_checkout: number | null
          report_purchased: number | null
          result_seen: number | null
          step_details: number | null
          step_photos: number | null
          submitted: number | null
          valuation_completed: number | null
          valuation_started: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      readiness_outcomes: {
        Row: {
          confidence: string | null
          engine_version: string | null
          estimate: number | null
          estimated_at: string | null
          item_id: string | null
          make: string | null
          mileage: number | null
          model: string | null
          outcome_at: string | null
          outcome_price: number | null
          pricing_source: string | null
          sale_type: string | null
          side: string | null
          year: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      sale_feedback_calibration: {
        Row: {
          abs_error_pct: number | null
          estimate_at_time: number | null
          holdout: boolean | null
          make: string | null
          mileage: number | null
          model: string | null
          recorded_at: string | null
          sale_price: number | null
          sold_on: string | null
          sold_to: string | null
          valuation_id: string | null
          variant: string | null
          verified: boolean | null
          verify_method: string | null
          weight: number | null
          year: number | null
        }
        ComputedFields: never
        Insert: {
          abs_error_pct?: never
          estimate_at_time?: number | null
          holdout?: never
          make?: string | null
          mileage?: number | null
          model?: string | null
          recorded_at?: string | null
          sale_price?: number | null
          sold_on?: string | null
          sold_to?: string | null
          valuation_id?: string | null
          variant?: string | null
          verified?: boolean | null
          verify_method?: string | null
          weight?: never
          year?: number | null
        }
        Update: {
          abs_error_pct?: never
          estimate_at_time?: number | null
          holdout?: never
          make?: string | null
          mileage?: number | null
          model?: string | null
          recorded_at?: string | null
          sale_price?: number | null
          sold_on?: string | null
          sold_to?: string | null
          valuation_id?: string | null
          variant?: string | null
          verified?: boolean | null
          verify_method?: string | null
          weight?: never
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "sale_feedback_valuation_id_fkey"
            columns: ["valuation_id"]
            isOneToOne: true
            referencedRelation: "valuations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_feedback_valuation_id_fkey"
            columns: ["valuation_id"]
            isOneToOne: true
            referencedRelation: "valuations_real"
            referencedColumns: ["id"]
          },
        ]
      }
      site_dropoff: {
        Row: {
          lost_since_previous: number | null
          ord: number | null
          pct_lost_since_previous: number | null
          pct_of_visits: number | null
          stage: string | null
          visits: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      site_event_counts: {
        Row: {
          day: string | null
          event: string | null
          events: number | null
          visits: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      site_exit_pages: {
        Row: {
          exits: number | null
          path: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      site_funnel_by_source: {
        Row: {
          clicked_premium: number | null
          device: string | null
          got_valuation: number | null
          opened_checkout: number | null
          paid: number | null
          source: string | null
          started_valuation: number | null
          visits: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      site_funnel_daily: {
        Row: {
          clicked_premium: number | null
          day: string | null
          got_valuation: number | null
          opened_checkout: number | null
          paid: number | null
          started_valuation: number | null
          visits: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      site_funnel_hourly: {
        Row: {
          clicked_premium: number | null
          got_valuation: number | null
          hour: string | null
          opened_checkout: number | null
          paid: number | null
          started_valuation: number | null
          visits: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      site_page_engagement: {
        Row: {
          avg_max_scroll_pct: number | null
          avg_seconds: number | null
          page_views: number | null
          path: string | null
          visits: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      site_qa_sessions: {
        Row: {
          session_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      site_sessions: {
        Row: {
          device: string | null
          did_checkout: boolean | null
          did_cta: boolean | null
          did_paid: boolean | null
          did_start: boolean | null
          did_valuation: boolean | null
          first_seen: string | null
          last_seen: string | null
          page_views: number | null
          referrer_domain: string | null
          session_id: string | null
          source: string | null
          utm_source: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      valuations_real: {
        Row: {
          condition_score: number | null
          created_at: string | null
          guest_token_hash: string | null
          id: string | null
          make: string | null
          mileage: number | null
          model: string | null
          mot_expiry: string | null
          photo_urls: Json | null
          private_value: number | null
          registration: string | null
          report: Json | null
          service_notes: string | null
          user_id: string | null
          utm_campaign: string | null
          utm_medium: string | null
          utm_source: string | null
          year: number | null
        }
        ComputedFields: never
        Insert: {
          condition_score?: number | null
          created_at?: string | null
          guest_token_hash?: string | null
          id?: string | null
          make?: string | null
          mileage?: number | null
          model?: string | null
          mot_expiry?: string | null
          photo_urls?: Json | null
          private_value?: number | null
          registration?: string | null
          report?: Json | null
          service_notes?: string | null
          user_id?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          year?: number | null
        }
        Update: {
          condition_score?: number | null
          created_at?: string | null
          guest_token_hash?: string | null
          id?: string | null
          make?: string | null
          mileage?: number | null
          model?: string | null
          mot_expiry?: string | null
          photo_urls?: Json | null
          private_value?: number | null
          registration?: string | null
          report?: Json | null
          service_notes?: string | null
          user_id?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          year?: number | null
        }
        Relationships: []
      }
    }
    Functions: {
      admin_growth_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_valuation_feedback: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      beta_signup_count: { Args: Record<PropertyKey, never>; Returns: number }
      bot_cfg: { Args: { p_default: string; p_key: string }; Returns: string }
      bot_signal_from_request: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      check_rate_limit: {
        Args: { p_key: string; p_max: number; p_window_seconds: number }
        Returns: boolean
      }
      get_valuation_feedback: {
        Args: { p_guest_token?: string; p_valuation_id: string }
        Returns: Json
      }
      has_beta_access: { Args: Record<PropertyKey, never>; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      my_referral: { Args: Record<PropertyKey, never>; Returns: Json }
      public_accuracy_stats: {
        Args: Record<PropertyKey, never>
        Returns: {
          count: number
          mean_signed_pct: number
          median_abs_pct: number
          within_10_pct: number
        }[]
      }
      readiness_stats: { Args: { p_engine?: string }; Returns: Json }
      record_signup_source: {
        Args: { p_first_touch: Json; p_ref: string }
        Returns: undefined
      }
      submit_valuation_feedback: {
        Args: {
          p_followup_opt_in?: boolean
          p_guest_token?: string
          p_user_estimate?: number
          p_valuation_id: string
          p_verdict?: string
        }
        Returns: Json
      }
      valuation_feedback_owner: {
        Args: { p_guest_token: string; p_valuation_id: string }
        Returns: string
      }
    }
    Enums: {
      app_role: "admin" | "user"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user"],
    },
  },
} as const
