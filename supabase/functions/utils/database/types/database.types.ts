export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      KYC: {
        Row: {
          _id: number
          fingerprint: string | null
          lastError: string | null
          retries: number
          sessionId: string
          status: Database["public"]["Enums"]["KYC_status"]
          userId: number | null
        }
        Insert: {
          _id?: never
          fingerprint?: string | null
          lastError?: string | null
          retries: number
          sessionId: string
          status: Database["public"]["Enums"]["KYC_status"]
          userId?: number | null
        }
        Update: {
          _id?: never
          fingerprint?: string | null
          lastError?: string | null
          retries?: number
          sessionId?: string
          status?: Database["public"]["Enums"]["KYC_status"]
          userId?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "KYC_fk"
            columns: ["userId"]
            isOneToOne: false
            referencedRelation: "User"
            referencedColumns: ["_id"]
          }
        ]
      }
      Terms: {
        Row: {
          _id: number
          doc: string
          isAccepted: boolean
          timestamp: string
          userId: number | null
          version: string
        }
        Insert: {
          _id?: never
          doc: string
          isAccepted: boolean
          timestamp: string
          userId?: number | null
          version: string
        }
        Update: {
          _id?: never
          doc?: string
          isAccepted?: boolean
          timestamp?: string
          userId?: number | null
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "Terms_fk"
            columns: ["userId"]
            isOneToOne: false
            referencedRelation: "User"
            referencedColumns: ["_id"]
          }
        ]
      }
      User: {
        Row: {
          _id: number
          accountStatus: Database["public"]["Enums"]["User_accountStatus"]
          birthdate: string | null
          createdAt: string
          displayName: string
          email: string | null
          fullName: string | null
          isEmailVerified: boolean | null
          locale: string | null
          mobilePhone: string
          obStep: Database["public"]["Enums"]["User_obStep"]
          presentation: string | null
          profilePic: string | null
          settings: Json
          updatedAt: string
          username: string
        }
        Insert: {
          _id?: never
          accountStatus?: Database["public"]["Enums"]["User_accountStatus"]
          birthdate?: string | null
          createdAt: string
          displayName: string
          email?: string | null
          fullName?: string | null
          isEmailVerified?: boolean | null
          locale?: string | null
          mobilePhone: string
          obStep: Database["public"]["Enums"]["User_obStep"]
          presentation?: string | null
          profilePic?: string | null
          settings?: Json
          updatedAt: string
          username: string
        }
        Update: {
          _id?: never
          accountStatus?: Database["public"]["Enums"]["User_accountStatus"]
          birthdate?: string | null
          createdAt?: string
          displayName?: string
          email?: string | null
          fullName?: string | null
          isEmailVerified?: boolean | null
          locale?: string | null
          mobilePhone?: string
          obStep?: Database["public"]["Enums"]["User_obStep"]
          presentation?: string | null
          profilePic?: string | null
          settings?: Json
          updatedAt?: string
          username?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      KYC_status:
        | "requires_input"
        | "processing"
        | "verified"
        | "redacted"
        | "duplicate"
        | "bad_user_input"
      User_accountStatus: "active" | "paused" | "deleted"
      User_obStep:
        | "username"
        | "profilePic"
        | "emailInput"
        | "emailVerify"
        | "kyc"
        | "allDone"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

export type Tables<
  PublicTableNameOrOptions extends
    | keyof (Database["public"]["Tables"] & Database["public"]["Views"])
    | { schema: keyof Database },
  TableName extends PublicTableNameOrOptions extends { schema: keyof Database }
    ? keyof (Database[PublicTableNameOrOptions["schema"]]["Tables"] &
        Database[PublicTableNameOrOptions["schema"]]["Views"])
    : never = never
> = PublicTableNameOrOptions extends { schema: keyof Database }
  ? (Database[PublicTableNameOrOptions["schema"]]["Tables"] &
      Database[PublicTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : PublicTableNameOrOptions extends keyof (Database["public"]["Tables"] &
      Database["public"]["Views"])
  ? (Database["public"]["Tables"] &
      Database["public"]["Views"])[PublicTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  PublicTableNameOrOptions extends
    | keyof Database["public"]["Tables"]
    | { schema: keyof Database },
  TableName extends PublicTableNameOrOptions extends { schema: keyof Database }
    ? keyof Database[PublicTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = PublicTableNameOrOptions extends { schema: keyof Database }
  ? Database[PublicTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : PublicTableNameOrOptions extends keyof Database["public"]["Tables"]
  ? Database["public"]["Tables"][PublicTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  PublicTableNameOrOptions extends
    | keyof Database["public"]["Tables"]
    | { schema: keyof Database },
  TableName extends PublicTableNameOrOptions extends { schema: keyof Database }
    ? keyof Database[PublicTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = PublicTableNameOrOptions extends { schema: keyof Database }
  ? Database[PublicTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : PublicTableNameOrOptions extends keyof Database["public"]["Tables"]
  ? Database["public"]["Tables"][PublicTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  PublicEnumNameOrOptions extends
    | keyof Database["public"]["Enums"]
    | { schema: keyof Database },
  EnumName extends PublicEnumNameOrOptions extends { schema: keyof Database }
    ? keyof Database[PublicEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = PublicEnumNameOrOptions extends { schema: keyof Database }
  ? Database[PublicEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : PublicEnumNameOrOptions extends keyof Database["public"]["Enums"]
  ? Database["public"]["Enums"][PublicEnumNameOrOptions]
  : never
