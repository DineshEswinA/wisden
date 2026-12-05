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
      businesses: {
        Row: {
          created_at: string
          currency_code: string
          id: string
          name: string
          owner_user_id: string
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency_code?: string
          id?: string
          name: string
          owner_user_id: string
          timezone?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          currency_code?: string
          id?: string
          name?: string
          owner_user_id?: string
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      catalogue_items: {
        Row: {
          business_id: string
          created_at: string
          description: string | null
          design_code: string | null
          garment_type: string | null
          id: string
          is_active: boolean
          name: string
          price_unit: string | null
          price_with_lining: number | null
          price_without_lining: number | null
          pricing_type: string
          service_price: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          description?: string | null
          design_code?: string | null
          garment_type?: string | null
          id?: string
          is_active?: boolean
          name: string
          price_unit?: string | null
          price_with_lining?: number | null
          price_without_lining?: number | null
          pricing_type?: string
          service_price?: number | null
          updated_at?: string
        }
        Update: {
          business_id?: string
          created_at?: string
          description?: string | null
          design_code?: string | null
          garment_type?: string | null
          id?: string
          is_active?: boolean
          name?: string
          price_unit?: string | null
          price_with_lining?: number | null
          price_without_lining?: number | null
          pricing_type?: string
          service_price?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "catalogue_items_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      catalogue_media: {
        Row: {
          alt_text: string | null
          business_id: string
          catalogue_item_id: string
          created_at: string
          id: string
          is_cover: boolean
          sort_order: number
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          alt_text?: string | null
          business_id: string
          catalogue_item_id: string
          created_at?: string
          id?: string
          is_cover?: boolean
          sort_order?: number
          storage_path: string
        }
        Update: {
          alt_text?: string | null
          business_id?: string
          catalogue_item_id?: string
          created_at?: string
          id?: string
          is_cover?: boolean
          sort_order?: number
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "catalogue_media_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catalogue_media_catalogue_item_id_fkey"
            columns: ["catalogue_item_id"]
            isOneToOne: false
            referencedRelation: "catalogue_items"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          archived_at: string | null
          business_id: string
          created_at: string
          email: string | null
          full_name: string
          id: string
          mobile: string | null
          notes: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          business_id: string
          created_at?: string
          email?: string | null
          full_name: string
          id?: string
          mobile?: string | null
          notes?: string | null
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          business_id?: string
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          mobile?: string | null
          notes?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customers_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_movements: {
        Row: {
          business_id: string
          created_at: string
          id: string
          material_id: string
          notes: string | null
          occurred_at: string
          order_id: string | null
          purchase_line_id: string | null
          quantity_delta: number
          reason: string
          unit: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          id?: string
          material_id: string
          notes?: string | null
          occurred_at?: string
          order_id?: string | null
          purchase_line_id?: string | null
          quantity_delta: number
          reason: string
          unit: string
        }
        Update: {
          business_id?: string
          created_at?: string
          id?: string
          material_id?: string
          notes?: string | null
          occurred_at?: string
          order_id?: string | null
          purchase_line_id?: string | null
          quantity_delta?: number
          reason?: string
          unit?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_movements_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_purchase_line_id_fkey"
            columns: ["purchase_line_id"]
            isOneToOne: false
            referencedRelation: "purchase_lines"
            referencedColumns: ["id"]
          },
        ]
      }
      materials: {
        Row: {
          business_id: string
          created_at: string
          default_unit: string
          id: string
          is_active: boolean
          is_customer_supplied: boolean
          name: string
          variant: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          default_unit: string
          id?: string
          is_active?: boolean
          is_customer_supplied?: boolean
          name: string
          variant?: string
        }
        Update: {
          business_id?: string
          created_at?: string
          default_unit?: string
          id?: string
          is_active?: boolean
          is_customer_supplied?: boolean
          name?: string
          variant?: string
        }
        Relationships: [
          {
            foreignKeyName: "materials_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      measurement_profile_fields: {
        Row: {
          business_id: string
          field_key: string
          id: string
          is_required: boolean
          label: string
          profile_id: string
          sort_order: number
          unit: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          field_key: string
          id?: string
          is_required?: boolean
          label: string
          profile_id: string
          sort_order?: number
          unit?: string
        }
        Update: {
          business_id?: string
          field_key?: string
          id?: string
          is_required?: boolean
          label?: string
          profile_id?: string
          sort_order?: number
          unit?: string
        }
        Relationships: [
          {
            foreignKeyName: "measurement_profile_fields_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "measurement_profile_fields_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "measurement_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      measurement_profiles: {
        Row: {
          business_id: string
          created_at: string
          garment_type: string
          id: string
          is_active: boolean
          name: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          garment_type: string
          id?: string
          is_active?: boolean
          name: string
        }
        Update: {
          business_id?: string
          created_at?: string
          garment_type?: string
          id?: string
          is_active?: boolean
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "measurement_profiles_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      measurement_records: {
        Row: {
          business_id: string
          created_at: string
          customer_id: string
          id: string
          notes: string | null
          profile_id: string
          recorded_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          customer_id: string
          id?: string
          notes?: string | null
          profile_id: string
          recorded_at?: string
        }
        Update: {
          business_id?: string
          created_at?: string
          customer_id?: string
          id?: string
          notes?: string | null
          profile_id?: string
          recorded_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "measurement_records_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "measurement_records_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "measurement_records_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "measurement_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      measurement_values: {
        Row: {
          business_id: string
          created_at: string
          field_id: string
          id: string
          record_id: string
          value: number
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          field_id: string
          id?: string
          record_id: string
          value: number
        }
        Update: {
          business_id?: string
          created_at?: string
          field_id?: string
          id?: string
          record_id?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "measurement_values_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "measurement_values_field_id_fkey"
            columns: ["field_id"]
            isOneToOne: false
            referencedRelation: "measurement_profile_fields"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "measurement_values_record_id_fkey"
            columns: ["record_id"]
            isOneToOne: false
            referencedRelation: "measurement_records"
            referencedColumns: ["id"]
          },
        ]
      }
      order_media: {
        Row: {
          business_id: string
          caption: string | null
          created_at: string
          id: string
          order_id: string
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          caption?: string | null
          created_at?: string
          id?: string
          order_id: string
          storage_path: string
        }
        Update: {
          business_id?: string
          caption?: string | null
          created_at?: string
          id?: string
          order_id?: string
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_media_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_media_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_status_history: {
        Row: {
          business_id: string
          changed_at: string
          id: string
          note: string | null
          order_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          changed_at?: string
          id?: string
          note?: string | null
          order_id: string
          status: string
        }
        Update: {
          business_id?: string
          changed_at?: string
          id?: string
          note?: string | null
          order_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_status_history_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_status_history_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          agreed_price: number
          business_id: string
          catalogue_item_id: string | null
          created_at: string
          customer_id: string
          delivered_at: string | null
          due_date: string | null
          garment_name: string
          id: string
          measurement_record_id: string | null
          notes: string | null
          order_date: string
          order_number: number
          status: string
          updated_at: string
          with_lining: boolean | null
        }
        ComputedFields: never
        Insert: {
          agreed_price: number
          business_id: string
          catalogue_item_id?: string | null
          created_at?: string
          customer_id: string
          delivered_at?: string | null
          due_date?: string | null
          garment_name: string
          id?: string
          measurement_record_id?: string | null
          notes?: string | null
          order_date?: string
          order_number?: number
          status?: string
          updated_at?: string
          with_lining?: boolean | null
        }
        Update: {
          agreed_price?: number
          business_id?: string
          catalogue_item_id?: string | null
          created_at?: string
          customer_id?: string
          delivered_at?: string | null
          due_date?: string | null
          garment_name?: string
          id?: string
          measurement_record_id?: string | null
          notes?: string | null
          order_date?: string
          order_number?: number
          status?: string
          updated_at?: string
          with_lining?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_catalogue_item_id_fkey"
            columns: ["catalogue_item_id"]
            isOneToOne: false
            referencedRelation: "catalogue_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_measurement_record_id_fkey"
            columns: ["measurement_record_id"]
            isOneToOne: false
            referencedRelation: "measurement_records"
            referencedColumns: ["id"]
          },
        ]
      }
      owner_notifications: {
        Row: {
          body: string
          business_id: string
          created_at: string
          id: string
          kind: string
          read_at: string | null
          related_order_id: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          body: string
          business_id: string
          created_at?: string
          id?: string
          kind: string
          read_at?: string | null
          related_order_id?: string | null
          title: string
        }
        Update: {
          body?: string
          business_id?: string
          created_at?: string
          id?: string
          kind?: string
          read_at?: string | null
          related_order_id?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "owner_notifications_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "owner_notifications_related_order_id_fkey"
            columns: ["related_order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          business_id: string
          created_at: string
          id: string
          method: string | null
          notes: string | null
          order_id: string
          paid_at: string
          reference: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          business_id: string
          created_at?: string
          id?: string
          method?: string | null
          notes?: string | null
          order_id: string
          paid_at?: string
          reference?: string | null
        }
        Update: {
          amount?: number
          business_id?: string
          created_at?: string
          id?: string
          method?: string | null
          notes?: string | null
          order_id?: string
          paid_at?: string
          reference?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_lines: {
        Row: {
          business_id: string
          created_at: string
          id: string
          line_total: number | null
          material_id: string
          notes: string | null
          quantity: number
          receipt_id: string
          unit: string
          unit_rate: number
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          id?: string
          line_total?: never
          material_id: string
          notes?: string | null
          quantity: number
          receipt_id: string
          unit: string
          unit_rate: number
        }
        Update: {
          business_id?: string
          created_at?: string
          id?: string
          line_total?: never
          material_id?: string
          notes?: string | null
          quantity?: number
          receipt_id?: string
          unit?: string
          unit_rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "purchase_lines_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_lines_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_lines_receipt_id_fkey"
            columns: ["receipt_id"]
            isOneToOne: false
            referencedRelation: "purchase_receipts"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_receipts: {
        Row: {
          business_id: string
          created_at: string
          id: string
          notes: string | null
          purchased_at: string
          receipt_reference: string | null
          supplier_name: string | null
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          id?: string
          notes?: string | null
          purchased_at?: string
          receipt_reference?: string | null
          supplier_name?: string | null
        }
        Update: {
          business_id?: string
          created_at?: string
          id?: string
          notes?: string | null
          purchased_at?: string
          receipt_reference?: string | null
          supplier_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "purchase_receipts_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      bootstrap_owner_workspace: {
        Args: { p_business_name?: string }
        Returns: string
      }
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

