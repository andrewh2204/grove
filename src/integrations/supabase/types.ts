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
      events: {
        Row: {
          at: string
          id: number
          type: string
        }
        Insert: {
          at?: string
          id?: never
          type: string
        }
        Update: {
          at?: string
          id?: never
          type?: string
        }
        Relationships: []
      }
      games: {
        Row: {
          analysis: Json | null
          black_elo: number | null
          color: string | null
          date: string | null
          id: string
          opening: string | null
          pgn: string
          player_id: string
          result: string | null
          tclass: string | null
          time: string | null
          updated_at: string
          white_elo: number | null
        }
        Insert: {
          analysis?: Json | null
          black_elo?: number | null
          color?: string | null
          date?: string | null
          id: string
          opening?: string | null
          pgn: string
          player_id: string
          result?: string | null
          tclass?: string | null
          time?: string | null
          updated_at?: string
          white_elo?: number | null
        }
        Update: {
          analysis?: Json | null
          black_elo?: number | null
          color?: string | null
          date?: string | null
          id?: string
          opening?: string | null
          pgn?: string
          player_id?: string
          result?: string | null
          tclass?: string | null
          time?: string | null
          updated_at?: string
          white_elo?: number | null
        }
        Relationships: []
      }
      leaves: {
        Row: {
          custom_line: Json | null
          line_id: string
          player_id: string
          progress: Json | null
          updated_at: string
        }
        Insert: {
          custom_line?: Json | null
          line_id: string
          player_id: string
          progress?: Json | null
          updated_at?: string
        }
        Update: {
          custom_line?: Json | null
          line_id?: string
          player_id?: string
          progress?: Json | null
          updated_at?: string
        }
        Relationships: []
      }
      players: {
        Row: {
          chesscom_username: string | null
          last_import_at: string | null
          planted_at: string
          player_id: string
          start_snapshot: Json | null
          unlock_class: string | null
          updated_at: string
        }
        Insert: {
          chesscom_username?: string | null
          last_import_at?: string | null
          planted_at?: string
          player_id: string
          start_snapshot?: Json | null
          unlock_class?: string | null
          updated_at?: string
        }
        Update: {
          chesscom_username?: string | null
          last_import_at?: string | null
          planted_at?: string
          player_id?: string
          start_snapshot?: Json | null
          unlock_class?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      weeds_pulled: {
        Row: {
          at: string
          game_id: string
          id: string
          player_id: string
          ply: number
          solved: boolean
        }
        Insert: {
          at?: string
          game_id: string
          id?: string
          player_id: string
          ply: number
          solved?: boolean
        }
        Update: {
          at?: string
          game_id?: string
          id?: string
          player_id?: string
          ply?: number
          solved?: boolean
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
      [_ in never]: never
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
    Enums: {},
  },
} as const
