// This file was auto-generated. Do not edit.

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
      care_events: {
        Row: {
          assigned_to: string | null
          created_at: string
          done_at: string | null
          done_by: string | null
          due_at: string
          household_id: string
          id: string
          local_date: string
          local_time: string
          note: string | null
          pet_id: string
          schedule_id: string
          status: string
        }
        Insert: {
          assigned_to?: string | null
          created_at?: string
          done_at?: string | null
          done_by?: string | null
          due_at: string
          household_id: string
          id?: string
          local_date: string
          local_time: string
          note?: string | null
          pet_id: string
          schedule_id: string
          status?: string
        }
        Update: {
          assigned_to?: string | null
          created_at?: string
          done_at?: string | null
          done_by?: string | null
          due_at?: string
          household_id?: string
          id?: string
          local_date?: string
          local_time?: string
          note?: string | null
          pet_id?: string
          schedule_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "care_events_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_events_pet_id_fkey"
            columns: ["pet_id"]
            isOneToOne: false
            referencedRelation: "pets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_events_schedule_id_fkey"
            columns: ["schedule_id"]
            isOneToOne: false
            referencedRelation: "care_schedules"
            referencedColumns: ["id"]
          },
        ]
      }
      care_schedules: {
        Row: {
          created_at: string
          created_by: string
          days: number[] | null
          end_date: string | null
          ended_at: string | null
          generated_through: string | null
          household_id: string
          id: string
          instructions: string | null
          kind: string
          name: string
          notify: string[]
          notify_all: boolean
          pet_id: string
          slots: Json
          start_date: string
        }
        Insert: {
          created_at?: string
          created_by?: string
          days?: number[] | null
          end_date?: string | null
          ended_at?: string | null
          generated_through?: string | null
          household_id: string
          id?: string
          instructions?: string | null
          kind: string
          name: string
          notify?: string[]
          notify_all?: boolean
          pet_id: string
          slots: Json
          start_date: string
        }
        Update: {
          created_at?: string
          created_by?: string
          days?: number[] | null
          end_date?: string | null
          ended_at?: string | null
          generated_through?: string | null
          household_id?: string
          id?: string
          instructions?: string | null
          kind?: string
          name?: string
          notify?: string[]
          notify_all?: boolean
          pet_id?: string
          slots?: Json
          start_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "care_schedules_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_schedules_pet_id_fkey"
            columns: ["pet_id"]
            isOneToOne: false
            referencedRelation: "pets"
            referencedColumns: ["id"]
          },
        ]
      }
      households: {
        Row: {
          created_at: string
          created_by: string
          id: string
          name: string
          time_zone: string
        }
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          name: string
          time_zone?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          name?: string
          time_zone?: string
        }
        Relationships: []
      }
      invites: {
        Row: {
          code: string
          created_at: string
          created_by: string
          expires_at: string
          household_id: string
          id: string
          revoked_at: string | null
        }
        Insert: {
          code: string
          created_at?: string
          created_by: string
          expires_at?: string
          household_id: string
          id?: string
          revoked_at?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string
          expires_at?: string
          household_id?: string
          id?: string
          revoked_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invites_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      members: {
        Row: {
          color: string
          display_name: string
          household_id: string
          id: string
          joined_at: string
          left_at: string | null
          role: string
          user_id: string
        }
        Insert: {
          color: string
          display_name: string
          household_id: string
          id?: string
          joined_at?: string
          left_at?: string | null
          role?: string
          user_id: string
        }
        Update: {
          color?: string
          display_name?: string
          household_id?: string
          id?: string
          joined_at?: string
          left_at?: string | null
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "members_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      pet_weights: {
        Row: {
          household_id: string
          id: string
          pet_id: string
          recorded_at: string
          recorded_by: string
          unit: string
          value: number
        }
        Insert: {
          household_id: string
          id?: string
          pet_id: string
          recorded_at?: string
          recorded_by?: string
          unit?: string
          value: number
        }
        Update: {
          household_id?: string
          id?: string
          pet_id?: string
          recorded_at?: string
          recorded_by?: string
          unit?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "pet_weights_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pet_weights_pet_id_fkey"
            columns: ["pet_id"]
            isOneToOne: false
            referencedRelation: "pets"
            referencedColumns: ["id"]
          },
        ]
      }
      pets: {
        Row: {
          birth_date: string | null
          birth_date_approx: boolean
          breed: string | null
          color: string
          created_at: string
          created_by: string
          household_id: string
          id: string
          kind: string
          name: string
          notes: string | null
          sex: string | null
          special_care: string | null
          sterilized: boolean | null
          updated_at: string
          vet_name: string | null
          vet_phone: string | null
        }
        Insert: {
          birth_date?: string | null
          birth_date_approx?: boolean
          breed?: string | null
          color?: string
          created_at?: string
          created_by?: string
          household_id: string
          id?: string
          kind: string
          name: string
          notes?: string | null
          sex?: string | null
          special_care?: string | null
          sterilized?: boolean | null
          updated_at?: string
          vet_name?: string | null
          vet_phone?: string | null
        }
        Update: {
          birth_date?: string | null
          birth_date_approx?: boolean
          breed?: string | null
          color?: string
          created_at?: string
          created_by?: string
          household_id?: string
          id?: string
          kind?: string
          name?: string
          notes?: string | null
          sex?: string | null
          special_care?: string | null
          sterilized?: boolean | null
          updated_at?: string
          vet_name?: string | null
          vet_phone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pets_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      confirm_care_event: {
        Args: { p_event_id: string; p_note?: string }
        Returns: {
          done_at: string
          done_by: string
          done_by_name: string
          result: string
        }[]
      }
      create_household: {
        Args: { p_display_name: string; p_name: string }
        Returns: string
      }
      create_invite: {
        Args: never
        Returns: {
          invite_code: string
          invite_expires_at: string
        }[]
      }
      end_care_schedule: { Args: { p_schedule_id: string }; Returns: undefined }
      ensure_care_events: { Args: never; Returns: number }
      invite_preview: {
        Args: { p_code: string }
        Returns: {
          current_household_name: string
          household_name: string
          inviter_name: string
          member_initials: Json
          status: string
        }[]
      }
      join_household: {
        Args: { p_code: string; p_display_name: string }
        Returns: string
      }
      leave_household: { Args: never; Returns: string }
      remove_member: { Args: { p_member_id: string }; Returns: undefined }
      undo_care_event: { Args: { p_event_id: string }; Returns: undefined }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalAmplify">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
