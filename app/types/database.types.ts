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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      access_requests: {
        Row: {
          address: string
          barbershop_id: string | null
          barbershop_name: string
          created_at: string
          email: string
          id: string
          notes: string | null
          owner_name: string
          phone: string
          protocol_code: string
          request_type: string
          requested_barbers: NonNullable<Json>
          status: Database["public"]["Enums"]["request_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address: string
          barbershop_id?: string | null
          barbershop_name: string
          created_at?: string
          email: string
          id?: string
          notes?: string | null
          owner_name: string
          phone: string
          protocol_code: string
          request_type?: string
          requested_barbers?: NonNullable<Json>
          status?: Database["public"]["Enums"]["request_status"]
          updated_at?: string
        }
        Update: {
          address?: string
          barbershop_id?: string | null
          barbershop_name?: string
          created_at?: string
          email?: string
          id?: string
          notes?: string | null
          owner_name?: string
          phone?: string
          protocol_code?: string
          request_type?: string
          requested_barbers?: NonNullable<Json>
          status?: Database["public"]["Enums"]["request_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "access_requests_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: false
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
        ]
      }
      appointments: {
        Row: {
          barber_id: string
          barbershop_id: string
          client_id: string
          created_at: string
          duration_minutes: number
          id: string
          notes: string | null
          price_cents: number
          rejection_reason: string | null
          scheduled_at: string
          service_id: string
          status: Database["public"]["Enums"]["appointment_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          barber_id: string
          barbershop_id: string
          client_id: string
          created_at?: string
          duration_minutes?: number
          id?: string
          notes?: string | null
          price_cents?: number
          rejection_reason?: string | null
          scheduled_at: string
          service_id: string
          status?: Database["public"]["Enums"]["appointment_status"]
          updated_at?: string
        }
        Update: {
          barber_id?: string
          barbershop_id?: string
          client_id?: string
          created_at?: string
          duration_minutes?: number
          id?: string
          notes?: string | null
          price_cents?: number
          rejection_reason?: string | null
          scheduled_at?: string
          service_id?: string
          status?: Database["public"]["Enums"]["appointment_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointments_barber_id_fkey"
            columns: ["barber_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: false
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      barbershop_barbers: {
        Row: {
          access_status: Database["public"]["Enums"]["access_status"]
          avatar_url: string | null
          barber_id: string
          barbershop_id: string
          block_reason: string | null
          blocked_dates: string[]
          created_at: string
          display_name: string
          id: string
          lunch_end: string | null
          lunch_start: string | null
          specialty: string | null
          updated_at: string
          work_days: number[]
          work_end: string
          work_start: string
        }
        ComputedFields: never
        Insert: {
          access_status?: Database["public"]["Enums"]["access_status"]
          avatar_url?: string | null
          barber_id: string
          barbershop_id: string
          block_reason?: string | null
          blocked_dates?: string[]
          created_at?: string
          display_name: string
          id?: string
          lunch_end?: string | null
          lunch_start?: string | null
          specialty?: string | null
          updated_at?: string
          work_days?: number[]
          work_end?: string
          work_start?: string
        }
        Update: {
          access_status?: Database["public"]["Enums"]["access_status"]
          avatar_url?: string | null
          barber_id?: string
          barbershop_id?: string
          block_reason?: string | null
          blocked_dates?: string[]
          created_at?: string
          display_name?: string
          id?: string
          lunch_end?: string | null
          lunch_start?: string | null
          specialty?: string | null
          updated_at?: string
          work_days?: number[]
          work_end?: string
          work_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "barbershop_barbers_barber_id_fkey"
            columns: ["barber_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "barbershop_barbers_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: false
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
        ]
      }
      barbershops: {
        Row: {
          accent_color: string
          access_status: Database["public"]["Enums"]["access_status"]
          address: string
          block_reason: string | null
          city: string
          cover_url: string | null
          created_at: string
          email: string | null
          gallery_urls: string[]
          id: string
          identification_code: string
          logo_url: string | null
          name: string
          owner_id: string
          phone_whatsapp: string
          slug: string
          tagline: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accent_color?: string
          access_status?: Database["public"]["Enums"]["access_status"]
          address: string
          block_reason?: string | null
          city: string
          cover_url?: string | null
          created_at?: string
          email?: string | null
          gallery_urls?: string[]
          id?: string
          identification_code?: string
          logo_url?: string | null
          name: string
          owner_id: string
          phone_whatsapp: string
          slug: string
          tagline?: string | null
          updated_at?: string
        }
        Update: {
          accent_color?: string
          access_status?: Database["public"]["Enums"]["access_status"]
          address?: string
          block_reason?: string | null
          city?: string
          cover_url?: string | null
          created_at?: string
          email?: string | null
          gallery_urls?: string[]
          id?: string
          identification_code?: string
          logo_url?: string | null
          name?: string
          owner_id?: string
          phone_whatsapp?: string
          slug?: string
          tagline?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "barbershops_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      cash_transactions: {
        Row: {
          amount_cents: number
          appointment_id: string | null
          barbershop_id: string
          category: string
          created_at: string
          created_by: string | null
          description: string
          id: string
          occurred_at: string
          type: Database["public"]["Enums"]["cash_type"]
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          appointment_id?: string | null
          barbershop_id: string
          category?: string
          created_at?: string
          created_by?: string | null
          description: string
          id?: string
          occurred_at?: string
          type: Database["public"]["Enums"]["cash_type"]
        }
        Update: {
          amount_cents?: number
          appointment_id?: string | null
          barbershop_id?: string
          category?: string
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          occurred_at?: string
          type?: Database["public"]["Enums"]["cash_type"]
        }
        Relationships: [
          {
            foreignKeyName: "cash_transactions_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cash_transactions_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: false
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cash_transactions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      clients: {
        Row: {
          auth_user_id: string | null
          avatar_url: string | null
          barbershop_id: string
          created_at: string
          email: string | null
          full_name: string
          id: string
          notes: string | null
          phone_whatsapp: string
        }
        ComputedFields: never
        Insert: {
          auth_user_id?: string | null
          avatar_url?: string | null
          barbershop_id: string
          created_at?: string
          email?: string | null
          full_name: string
          id?: string
          notes?: string | null
          phone_whatsapp: string
        }
        Update: {
          auth_user_id?: string | null
          avatar_url?: string | null
          barbershop_id?: string
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          notes?: string | null
          phone_whatsapp?: string
        }
        Relationships: [
          {
            foreignKeyName: "clients_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: false
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_settings: {
        Row: {
          barber_password_prefix: string
          commercial_whatsapp: string
          credentials_footer_note: string
          id: number
          owner_password_prefix: string
          platform_name: string
          public_site_url: string
          support_email: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          barber_password_prefix?: string
          commercial_whatsapp?: string
          credentials_footer_note?: string
          id?: number
          owner_password_prefix?: string
          platform_name?: string
          public_site_url?: string
          support_email?: string
          updated_at?: string
        }
        Update: {
          barber_password_prefix?: string
          commercial_whatsapp?: string
          credentials_footer_note?: string
          id?: number
          owner_password_prefix?: string
          platform_name?: string
          public_site_url?: string
          support_email?: string
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          access_status: Database["public"]["Enums"]["access_status"]
          avatar_url: string | null
          bio: string | null
          block_reason: string | null
          created_at: string
          email: string
          full_name: string
          id: string
          identification_code: string
          phone: string | null
          role: Database["public"]["Enums"]["user_role"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_status?: Database["public"]["Enums"]["access_status"]
          avatar_url?: string | null
          bio?: string | null
          block_reason?: string | null
          created_at?: string
          email: string
          full_name: string
          id: string
          identification_code?: string
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Update: {
          access_status?: Database["public"]["Enums"]["access_status"]
          avatar_url?: string | null
          bio?: string | null
          block_reason?: string | null
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          identification_code?: string
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Relationships: []
      }
      services: {
        Row: {
          active: boolean
          barbershop_id: string
          created_at: string
          description: string | null
          duration_minutes: number
          id: string
          image_url: string | null
          name: string
          price_cents: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          barbershop_id: string
          created_at?: string
          description?: string | null
          duration_minutes?: number
          id?: string
          image_url?: string | null
          name: string
          price_cents?: number
        }
        Update: {
          active?: boolean
          barbershop_id?: string
          created_at?: string
          description?: string | null
          duration_minutes?: number
          id?: string
          image_url?: string | null
          name?: string
          price_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "services_barbershop_id_fkey"
            columns: ["barbershop_id"]
            isOneToOne: false
            referencedRelation: "barbershops"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      access_status: "pending" | "active" | "blocked_temp" | "blocked_permanent"
      appointment_status:
        | "pending"
        | "confirmed"
        | "completed"
        | "cancelled"
        | "no_show"
      cash_type: "income" | "expense"
      request_status: "pending" | "approved" | "rejected"
      user_role: "master" | "owner" | "barber"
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
      access_status: ["pending", "active", "blocked_temp", "blocked_permanent"],
      appointment_status: [
        "pending",
        "confirmed",
        "completed",
        "cancelled",
        "no_show",
      ],
      cash_type: ["income", "expense"],
      request_status: ["pending", "approved", "rejected"],
      user_role: ["master", "owner", "barber"],
    },
  },
} as const
