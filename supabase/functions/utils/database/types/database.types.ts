export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      disposable_email_domain: {
        Row: {
          created_at: string
          domain: string
          id: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          domain: string
          id?: never
          updated_at?: string
        }
        Update: {
          created_at?: string
          domain?: string
          id?: never
          updated_at?: string
        }
        Relationships: []
      }
      kyc: {
        Row: {
          created_at: string
          fingerprint: string | null
          id: number
          last_error: string | null
          retries: number
          session_id: string
          status: Database["public"]["Enums"]["kyc_status"]
          stripe_response: Json[] | null
          updated_at: string
          user_id: number
        }
        Insert: {
          created_at?: string
          fingerprint?: string | null
          id?: never
          last_error?: string | null
          retries: number
          session_id: string
          status: Database["public"]["Enums"]["kyc_status"]
          stripe_response?: Json[] | null
          updated_at?: string
          user_id: number
        }
        Update: {
          created_at?: string
          fingerprint?: string | null
          id?: never
          last_error?: string | null
          retries?: number
          session_id?: string
          status?: Database["public"]["Enums"]["kyc_status"]
          stripe_response?: Json[] | null
          updated_at?: string
          user_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "kyc_fk"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "safe_user_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kyc_fk"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "user"
            referencedColumns: ["id"]
          },
        ]
      }
      media_vector: {
        Row: {
          created_at: string
          file_url: string | null
          id: number
          notes: string | null
          post_id: number | null
          updated_at: string
          user_id: number | null
          vector: string
        }
        Insert: {
          created_at?: string
          file_url?: string | null
          id?: never
          notes?: string | null
          post_id?: number | null
          updated_at?: string
          user_id?: number | null
          vector: string
        }
        Update: {
          created_at?: string
          file_url?: string | null
          id?: never
          notes?: string | null
          post_id?: number | null
          updated_at?: string
          user_id?: number | null
          vector?: string
        }
        Relationships: [
          {
            foreignKeyName: "media_vector_post_id_fk"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "post"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "media_vector_user_id_fk"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "safe_user_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "media_vector_user_id_fk"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user"
            referencedColumns: ["id"]
          },
        ]
      }
      pin: {
        Row: {
          ask_level: Database["public"]["Enums"]["pin_level"]
          code: string
          created_at: string
          id: number
          updated_at: string
          user_id: number
        }
        Insert: {
          ask_level: Database["public"]["Enums"]["pin_level"]
          code: string
          created_at?: string
          id?: never
          updated_at?: string
          user_id: number
        }
        Update: {
          ask_level?: Database["public"]["Enums"]["pin_level"]
          code?: string
          created_at?: string
          id?: never
          updated_at?: string
          user_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "pin_fk"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "safe_user_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pin_fk"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "user"
            referencedColumns: ["id"]
          },
        ]
      }
      post: {
        Row: {
          analysis_response: Json | null
          created_at: string
          has_user_approval: boolean
          id: number
          media_url: string | null
          moderation: Database["public"]["Enums"]["media_moderation"] | null
          prompt_id: number | null
          rekognition_response: Json | null
          score: number | null
          scoring_reason: string | null
          scoring_response: Json | null
          status: Database["public"]["Enums"]["post_status"]
          updated_at: string
          user_id: number
          video_poster_url: string | null
        }
        Insert: {
          analysis_response?: Json | null
          created_at?: string
          has_user_approval?: boolean
          id?: never
          media_url?: string | null
          moderation?: Database["public"]["Enums"]["media_moderation"] | null
          prompt_id?: number | null
          rekognition_response?: Json | null
          score?: number | null
          scoring_reason?: string | null
          scoring_response?: Json | null
          status?: Database["public"]["Enums"]["post_status"]
          updated_at?: string
          user_id: number
          video_poster_url?: string | null
        }
        Update: {
          analysis_response?: Json | null
          created_at?: string
          has_user_approval?: boolean
          id?: never
          media_url?: string | null
          moderation?: Database["public"]["Enums"]["media_moderation"] | null
          prompt_id?: number | null
          rekognition_response?: Json | null
          score?: number | null
          scoring_reason?: string | null
          scoring_response?: Json | null
          status?: Database["public"]["Enums"]["post_status"]
          updated_at?: string
          user_id?: number
          video_poster_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "post_fk"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "safe_user_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_fk"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prompt_fk"
            columns: ["prompt_id"]
            isOneToOne: false
            referencedRelation: "prompt"
            referencedColumns: ["id"]
          },
        ]
      }
      prompt: {
        Row: {
          created_at: string
          description: string | null
          id: number
          illustration: string | null
          is_enabled: boolean
          name: string
          price: number
          prompt: string
          prompt_images: string[] | null
          reward_amount_max: number
          reward_amount_min: number
          reward_token_id: number | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: never
          illustration?: string | null
          is_enabled?: boolean
          name: string
          price?: number
          prompt: string
          prompt_images?: string[] | null
          reward_amount_max: number
          reward_amount_min: number
          reward_token_id?: number | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: never
          illustration?: string | null
          is_enabled?: boolean
          name?: string
          price?: number
          prompt?: string
          prompt_images?: string[] | null
          reward_amount_max?: number
          reward_amount_min?: number
          reward_token_id?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reward_token_id_fk"
            columns: ["reward_token_id"]
            isOneToOne: false
            referencedRelation: "token"
            referencedColumns: ["id"]
          },
        ]
      }
      relayer: {
        Row: {
          address: string
          created_at: string
          id: number
          name: string
          pk: string
          updated_at: string
        }
        Insert: {
          address: string
          created_at?: string
          id?: never
          name: string
          pk: string
          updated_at?: string
        }
        Update: {
          address?: string
          created_at?: string
          id?: never
          name?: string
          pk?: string
          updated_at?: string
        }
        Relationships: []
      }
      rpc: {
        Row: {
          chain_id: number
          chain_name: string | null
          created_at: string
          gas_station_url: string | null
          id: number
          is_enabled: boolean
          native_token_decimal_places: number
          native_token_name: string
          native_token_symbol: string
          updated_at: string
          url: string
          url_fallback_1: string | null
          url_fallback_2: string | null
        }
        Insert: {
          chain_id: number
          chain_name?: string | null
          created_at?: string
          gas_station_url?: string | null
          id?: never
          is_enabled?: boolean
          native_token_decimal_places: number
          native_token_name: string
          native_token_symbol: string
          updated_at?: string
          url: string
          url_fallback_1?: string | null
          url_fallback_2?: string | null
        }
        Update: {
          chain_id?: number
          chain_name?: string | null
          created_at?: string
          gas_station_url?: string | null
          id?: never
          is_enabled?: boolean
          native_token_decimal_places?: number
          native_token_name?: string
          native_token_symbol?: string
          updated_at?: string
          url?: string
          url_fallback_1?: string | null
          url_fallback_2?: string | null
        }
        Relationships: []
      }
      smart_contract_abi: {
        Row: {
          abi: string
          created_at: string
          fingerprint: string
          id: number
          updated_at: string
        }
        Insert: {
          abi: string
          created_at?: string
          fingerprint: string
          id?: never
          updated_at?: string
        }
        Update: {
          abi?: string
          created_at?: string
          fingerprint?: string
          id?: never
          updated_at?: string
        }
        Relationships: []
      }
      terms: {
        Row: {
          created_at: string
          doc: string
          id: number
          is_accepted: boolean
          timestamp: string
          updated_at: string
          user_id: number
          version: string
        }
        Insert: {
          created_at?: string
          doc: string
          id?: never
          is_accepted: boolean
          timestamp: string
          updated_at?: string
          user_id: number
          version: string
        }
        Update: {
          created_at?: string
          doc?: string
          id?: never
          is_accepted?: boolean
          timestamp?: string
          updated_at?: string
          user_id?: number
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "terms_fk"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "safe_user_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "terms_fk"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user"
            referencedColumns: ["id"]
          },
        ]
      }
      token: {
        Row: {
          abi: number | null
          contract_address: string
          created_at: string
          decimal_places: number
          id: number
          is_enabled: boolean
          is_meta_transaction: boolean | null
          name: string
          relayer: number | null
          relayer_last_check_balance: string | null
          relayer_native_balance: number | null
          relayer_native_balance_alert: number | null
          relayer_token_balance: number | null
          relayer_token_balance_alert: number | null
          rpc: number | null
          symbol: string
          updated_at: string
        }
        Insert: {
          abi?: number | null
          contract_address: string
          created_at?: string
          decimal_places: number
          id?: never
          is_enabled?: boolean
          is_meta_transaction?: boolean | null
          name: string
          relayer?: number | null
          relayer_last_check_balance?: string | null
          relayer_native_balance?: number | null
          relayer_native_balance_alert?: number | null
          relayer_token_balance?: number | null
          relayer_token_balance_alert?: number | null
          rpc?: number | null
          symbol: string
          updated_at?: string
        }
        Update: {
          abi?: number | null
          contract_address?: string
          created_at?: string
          decimal_places?: number
          id?: never
          is_enabled?: boolean
          is_meta_transaction?: boolean | null
          name?: string
          relayer?: number | null
          relayer_last_check_balance?: string | null
          relayer_native_balance?: number | null
          relayer_native_balance_alert?: number | null
          relayer_token_balance?: number | null
          relayer_token_balance_alert?: number | null
          rpc?: number | null
          symbol?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "abi_fk"
            columns: ["abi"]
            isOneToOne: false
            referencedRelation: "smart_contract_abi"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "relayer_fk"
            columns: ["relayer"]
            isOneToOne: false
            referencedRelation: "relayer"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rpc_fk"
            columns: ["rpc"]
            isOneToOne: false
            referencedRelation: "rpc"
            referencedColumns: ["id"]
          },
        ]
      }
      transaction: {
        Row: {
          amount: number
          chain_id: number
          completed_at: string | null
          contract_address: string
          created_at: string
          fees: number | null
          from: string
          hash: string | null
          id: number
          network_name: Database["public"]["Enums"]["tx_network"]
          post_id: number | null
          private_note_receiver: string | null
          private_note_sender: string | null
          prompt_id: number | null
          reaction_id: number | null
          sent_at: string
          status: Database["public"]["Enums"]["tx_status"]
          to: string
          token_symbol: string
          transfer_message: string | null
          type: Database["public"]["Enums"]["tx_type"]
          updated_at: string
          user_id: number
        }
        Insert: {
          amount: number
          chain_id: number
          completed_at?: string | null
          contract_address: string
          created_at?: string
          fees?: number | null
          from: string
          hash?: string | null
          id?: never
          network_name: Database["public"]["Enums"]["tx_network"]
          post_id?: number | null
          private_note_receiver?: string | null
          private_note_sender?: string | null
          prompt_id?: number | null
          reaction_id?: number | null
          sent_at: string
          status: Database["public"]["Enums"]["tx_status"]
          to: string
          token_symbol: string
          transfer_message?: string | null
          type: Database["public"]["Enums"]["tx_type"]
          updated_at?: string
          user_id: number
        }
        Update: {
          amount?: number
          chain_id?: number
          completed_at?: string | null
          contract_address?: string
          created_at?: string
          fees?: number | null
          from?: string
          hash?: string | null
          id?: never
          network_name?: Database["public"]["Enums"]["tx_network"]
          post_id?: number | null
          private_note_receiver?: string | null
          private_note_sender?: string | null
          prompt_id?: number | null
          reaction_id?: number | null
          sent_at?: string
          status?: Database["public"]["Enums"]["tx_status"]
          to?: string
          token_symbol?: string
          transfer_message?: string | null
          type?: Database["public"]["Enums"]["tx_type"]
          updated_at?: string
          user_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "tx_fk"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "safe_user_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tx_fk"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tx_post_fk"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "post"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tx_prompt_fk"
            columns: ["prompt_id"]
            isOneToOne: false
            referencedRelation: "prompt"
            referencedColumns: ["id"]
          },
        ]
      }
      user: {
        Row: {
          account_status: Database["public"]["Enums"]["user_account_status"]
          analysis_response: Json | null
          auth_id: string
          birthdate: string | null
          created_at: string
          deletion_reason: string[] | null
          deletion_time: string | null
          display_name: string | null
          email: string | null
          full_name: string | null
          has_user_approval: boolean
          id: number
          is_email_verified: boolean | null
          last_profile_pic_data: Json | null
          locale: string | null
          max_posts_per_day: number
          max_profile_pic_per_day: number
          mobile_phone: string
          ob_step: Database["public"]["Enums"]["user_ob_step"]
          presentation: string | null
          profile_pic: string | null
          profile_pic_moderation:
            | Database["public"]["Enums"]["media_moderation"]
            | null
          profile_pic_original: string | null
          profile_pic_score: number | null
          profile_pic_score_original: number | null
          profile_pic_updated_at: string
          retries_first_time_post: string | null
          retries_first_time_profile_pic: string | null
          retries_posts: number
          retries_profile_pic: number
          scoring_reason: string | null
          scoring_response: Json | null
          settings: Json
          sms_verification: Json | null
          updated_at: string
          username: string
        }
        Insert: {
          account_status?: Database["public"]["Enums"]["user_account_status"]
          analysis_response?: Json | null
          auth_id: string
          birthdate?: string | null
          created_at?: string
          deletion_reason?: string[] | null
          deletion_time?: string | null
          display_name?: string | null
          email?: string | null
          full_name?: string | null
          has_user_approval?: boolean
          id?: never
          is_email_verified?: boolean | null
          last_profile_pic_data?: Json | null
          locale?: string | null
          max_posts_per_day?: number
          max_profile_pic_per_day?: number
          mobile_phone: string
          ob_step?: Database["public"]["Enums"]["user_ob_step"]
          presentation?: string | null
          profile_pic?: string | null
          profile_pic_moderation?:
            | Database["public"]["Enums"]["media_moderation"]
            | null
          profile_pic_original?: string | null
          profile_pic_score?: number | null
          profile_pic_score_original?: number | null
          profile_pic_updated_at?: string
          retries_first_time_post?: string | null
          retries_first_time_profile_pic?: string | null
          retries_posts?: number
          retries_profile_pic?: number
          scoring_reason?: string | null
          scoring_response?: Json | null
          settings?: Json
          sms_verification?: Json | null
          updated_at?: string
          username?: string
        }
        Update: {
          account_status?: Database["public"]["Enums"]["user_account_status"]
          analysis_response?: Json | null
          auth_id?: string
          birthdate?: string | null
          created_at?: string
          deletion_reason?: string[] | null
          deletion_time?: string | null
          display_name?: string | null
          email?: string | null
          full_name?: string | null
          has_user_approval?: boolean
          id?: never
          is_email_verified?: boolean | null
          last_profile_pic_data?: Json | null
          locale?: string | null
          max_posts_per_day?: number
          max_profile_pic_per_day?: number
          mobile_phone?: string
          ob_step?: Database["public"]["Enums"]["user_ob_step"]
          presentation?: string | null
          profile_pic?: string | null
          profile_pic_moderation?:
            | Database["public"]["Enums"]["media_moderation"]
            | null
          profile_pic_original?: string | null
          profile_pic_score?: number | null
          profile_pic_score_original?: number | null
          profile_pic_updated_at?: string
          retries_first_time_post?: string | null
          retries_first_time_profile_pic?: string | null
          retries_posts?: number
          retries_profile_pic?: number
          scoring_reason?: string | null
          scoring_response?: Json | null
          settings?: Json
          sms_verification?: Json | null
          updated_at?: string
          username?: string
        }
        Relationships: []
      }
      user_push_token: {
        Row: {
          created_at: string
          id: number
          logged_in: boolean
          push_token: string
          updated_at: string
          user_id: number
        }
        Insert: {
          created_at?: string
          id?: never
          logged_in: boolean
          push_token: string
          updated_at?: string
          user_id: number
        }
        Update: {
          created_at?: string
          id?: never
          logged_in?: boolean
          push_token?: string
          updated_at?: string
          user_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "upt_fk"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "safe_user_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "upt_fk"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user"
            referencedColumns: ["id"]
          },
        ]
      }
      user_report: {
        Row: {
          created_at: string
          id: number
          reason: string
          reported_post_id: number | null
          reported_user_id: number | null
          status: Database["public"]["Enums"]["user_report_status"]
          updated_at: string
          user_id: number
        }
        Insert: {
          created_at?: string
          id?: never
          reason: string
          reported_post_id?: number | null
          reported_user_id?: number | null
          status?: Database["public"]["Enums"]["user_report_status"]
          updated_at?: string
          user_id: number
        }
        Update: {
          created_at?: string
          id?: never
          reason?: string
          reported_post_id?: number | null
          reported_user_id?: number | null
          status?: Database["public"]["Enums"]["user_report_status"]
          updated_at?: string
          user_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "report_fk"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "safe_user_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_fk"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reported_post_id_fk"
            columns: ["reported_post_id"]
            isOneToOne: false
            referencedRelation: "post"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reported_user_id_fk"
            columns: ["reported_user_id"]
            isOneToOne: false
            referencedRelation: "safe_user_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reported_user_id_fk"
            columns: ["reported_user_id"]
            isOneToOne: false
            referencedRelation: "user"
            referencedColumns: ["id"]
          },
        ]
      }
      wallet: {
        Row: {
          address: string
          created_at: string
          id: number
          is_backuped_seed: boolean | null
          is_backuped_seed_time: string | null
          updated_at: string
          user_id: number
        }
        Insert: {
          address: string
          created_at?: string
          id?: never
          is_backuped_seed?: boolean | null
          is_backuped_seed_time?: string | null
          updated_at?: string
          user_id: number
        }
        Update: {
          address?: string
          created_at?: string
          id?: never
          is_backuped_seed?: boolean | null
          is_backuped_seed_time?: string | null
          updated_at?: string
          user_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "wallet_fk"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "safe_user_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_fk"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      safe_user_view: {
        Row: {
          display_name: string | null
          id: number | null
          kyc_status: Database["public"]["Enums"]["kyc_status"] | null
          presentation: string | null
          profile_pic: string | null
          settings: Json | null
          wallet_address: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      account_deletion: {
        Args: {
          user_id_to_delete: number
        }
        Returns: undefined
      }
      account_deletion_loop: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      account_inactive_start_deletion: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      check_ob_step_all_done: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      disposable_email_domain_updater_handler: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      get_post_duplicate_count: {
        Args: {
          p_post_id: number
          p_threshold: number
        }
        Returns: number
      }
      get_user_duplicate_count: {
        Args: {
          p_user_id: number
          p_threshold: number
        }
        Returns: number
      }
      storage_clear_post_bucket_handler: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      storage_clear_user_bucket_handler: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      transaction_retryer_handler: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
    }
    Enums: {
      kyc_status:
        | "requires_input"
        | "processing"
        | "verified"
        | "redacted"
        | "duplicate"
      media_moderation: "unique" | "duplicate" | "approved" | "rejected"
      pin_level: "app" | "transaction"
      post_status: "unpublished" | "published"
      tx_network: "polygon" | "ethereum"
      tx_status: "pending" | "success" | "failed"
      tx_type:
        | "transfer"
        | "donation"
        | "reward_profile_pic"
        | "reward_post"
        | "reward_kyc"
        | "payment_prompt"
      user_account_status: "active" | "paused" | "deleted"
      user_ob_step:
        | "username"
        | "dob"
        | "profile_pic"
        | "kyc"
        | "share"
        | "all_done"
      user_report_status: "open" | "in_progress" | "resolved"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type PublicSchema = Database[Extract<keyof Database, "public">]

export type Tables<
  PublicTableNameOrOptions extends
    | keyof (PublicSchema["Tables"] & PublicSchema["Views"])
    | { schema: keyof Database },
  TableName extends PublicTableNameOrOptions extends { schema: keyof Database }
    ? keyof (Database[PublicTableNameOrOptions["schema"]]["Tables"] &
        Database[PublicTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = PublicTableNameOrOptions extends { schema: keyof Database }
  ? (Database[PublicTableNameOrOptions["schema"]]["Tables"] &
      Database[PublicTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : PublicTableNameOrOptions extends keyof (PublicSchema["Tables"] &
        PublicSchema["Views"])
    ? (PublicSchema["Tables"] &
        PublicSchema["Views"])[PublicTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  PublicTableNameOrOptions extends
    | keyof PublicSchema["Tables"]
    | { schema: keyof Database },
  TableName extends PublicTableNameOrOptions extends { schema: keyof Database }
    ? keyof Database[PublicTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = PublicTableNameOrOptions extends { schema: keyof Database }
  ? Database[PublicTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : PublicTableNameOrOptions extends keyof PublicSchema["Tables"]
    ? PublicSchema["Tables"][PublicTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  PublicTableNameOrOptions extends
    | keyof PublicSchema["Tables"]
    | { schema: keyof Database },
  TableName extends PublicTableNameOrOptions extends { schema: keyof Database }
    ? keyof Database[PublicTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = PublicTableNameOrOptions extends { schema: keyof Database }
  ? Database[PublicTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : PublicTableNameOrOptions extends keyof PublicSchema["Tables"]
    ? PublicSchema["Tables"][PublicTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  PublicEnumNameOrOptions extends
    | keyof PublicSchema["Enums"]
    | { schema: keyof Database },
  EnumName extends PublicEnumNameOrOptions extends { schema: keyof Database }
    ? keyof Database[PublicEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = PublicEnumNameOrOptions extends { schema: keyof Database }
  ? Database[PublicEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : PublicEnumNameOrOptions extends keyof PublicSchema["Enums"]
    ? PublicSchema["Enums"][PublicEnumNameOrOptions]
    : never

