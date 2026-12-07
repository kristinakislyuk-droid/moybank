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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      categories: {
        Row: {
          created_at: string
          icon: string
          id: string
          kind: string
          name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          icon?: string
          id?: string
          kind?: string
          name: string
          user_id?: string
        }
        Update: {
          created_at?: string
          icon?: string
          id?: string
          kind?: string
          name?: string
          user_id?: string
        }
        Relationships: []
      }
      china_purchases: {
        Row: {
          belarus_currency: string
          belarus_rate: number
          belarus_unit_price: number | null
          china_currency: string
          china_rate: number
          comparison_currency: string
          comparison_url: string | null
          created_at: string
          id: string
          name: string
          note: string | null
          occurred_on: string
          product_url: string | null
          purchase_amount: number
          purchase_currency: string
          quantity: number
          user_id: string
          weight_kg: number
        }
        ComputedFields: never
        Insert: {
          belarus_currency?: string
          belarus_rate?: number
          belarus_unit_price?: number | null
          china_currency?: string
          china_rate?: number
          comparison_currency?: string
          comparison_url?: string | null
          created_at?: string
          id?: string
          name: string
          note?: string | null
          occurred_on?: string
          product_url?: string | null
          purchase_amount: number
          purchase_currency?: string
          quantity?: number
          user_id?: string
          weight_kg?: number
        }
        Update: {
          belarus_currency?: string
          belarus_rate?: number
          belarus_unit_price?: number | null
          china_currency?: string
          china_rate?: number
          comparison_currency?: string
          comparison_url?: string | null
          created_at?: string
          id?: string
          name?: string
          note?: string | null
          occurred_on?: string
          product_url?: string | null
          purchase_amount?: number
          purchase_currency?: string
          quantity?: number
          user_id?: string
          weight_kg?: number
        }
        Relationships: []
      }
      china_settings: {
        Row: {
          belarus_currency: string
          belarus_rate: number
          china_currency: string
          china_rate: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          belarus_currency?: string
          belarus_rate?: number
          china_currency?: string
          china_rate?: number
          user_id?: string
        }
        Update: {
          belarus_currency?: string
          belarus_rate?: number
          china_currency?: string
          china_rate?: number
          user_id?: string
        }
        Relationships: []
      }
      debts: {
        Row: {
          amount: number
          created_at: string
          currency: string
          direction: string
          due_date: string | null
          id: string
          interest_pct: number | null
          is_settled: boolean
          issued_on: string | null
          note: string | null
          person: string
          returned_on: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          currency?: string
          direction: string
          due_date?: string | null
          id?: string
          interest_pct?: number | null
          is_settled?: boolean
          issued_on?: string | null
          note?: string | null
          person: string
          returned_on?: string | null
          user_id?: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          direction?: string
          due_date?: string | null
          id?: string
          interest_pct?: number | null
          is_settled?: boolean
          issued_on?: string | null
          note?: string | null
          person?: string
          returned_on?: string | null
          user_id?: string
        }
        Relationships: []
      }
      holdings: {
        Row: {
          amount: number
          created_at: string
          currency: string
          id: string
          interest_pct: number | null
          invested: number | null
          kind: string
          name: string
          note: string | null
          payout_amount: number | null
          received_income: number
          user_id: string
          yield_period: string
          yield_periods: number
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          currency?: string
          id?: string
          interest_pct?: number | null
          invested?: number | null
          kind: string
          name: string
          note?: string | null
          payout_amount?: number | null
          received_income?: number
          user_id?: string
          yield_period?: string
          yield_periods?: number
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          id?: string
          interest_pct?: number | null
          invested?: number | null
          kind?: string
          name?: string
          note?: string | null
          payout_amount?: number | null
          received_income?: number
          user_id?: string
          yield_period?: string
          yield_periods?: number
        }
        Relationships: []
      }
      kid_capital: {
        Row: {
          amount: number
          category: string | null
          converted_on: string | null
          created_at: string
          currency: string
          external_transfer: boolean
          id: string
          loan_id: string | null
          note: string | null
          occurred_on: string
          transfer_holding_id: string | null
          usd_amount: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          category?: string | null
          converted_on?: string | null
          created_at?: string
          currency?: string
          external_transfer?: boolean
          id?: string
          loan_id?: string | null
          note?: string | null
          occurred_on?: string
          transfer_holding_id?: string | null
          usd_amount?: number | null
          user_id?: string
        }
        Update: {
          amount?: number
          category?: string | null
          converted_on?: string | null
          created_at?: string
          currency?: string
          external_transfer?: boolean
          id?: string
          loan_id?: string | null
          note?: string | null
          occurred_on?: string
          transfer_holding_id?: string | null
          usd_amount?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kid_capital_loan_id_fkey"
            columns: ["loan_id"]
            isOneToOne: false
            referencedRelation: "kid_loans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kid_capital_transfer_holding_id_fkey"
            columns: ["transfer_holding_id"]
            isOneToOne: false
            referencedRelation: "holdings"
            referencedColumns: ["id"]
          },
        ]
      }
      kid_loans: {
        Row: {
          amount: number
          created_at: string
          credit_entry_id: string | null
          currency: string
          debit_entry_id: string
          due_date: string | null
          id: string
          issued_on: string
          note: string | null
          person: string
          returned_on: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          credit_entry_id?: string | null
          currency: string
          debit_entry_id: string
          due_date?: string | null
          id?: string
          issued_on: string
          note?: string | null
          person: string
          returned_on?: string | null
          user_id?: string
        }
        Update: {
          amount?: number
          created_at?: string
          credit_entry_id?: string | null
          currency?: string
          debit_entry_id?: string
          due_date?: string | null
          id?: string
          issued_on?: string
          note?: string | null
          person?: string
          returned_on?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kid_loan_credit_entry"
            columns: ["credit_entry_id"]
            isOneToOne: true
            referencedRelation: "kid_capital"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kid_loan_debit_entry"
            columns: ["debit_entry_id"]
            isOneToOne: true
            referencedRelation: "kid_capital"
            referencedColumns: ["id"]
          },
        ]
      }
      mining: {
        Row: {
          created_at: string
          id: string
          invested_usd: number
          mined_btc: number
          mined_value_usd: number
          name: string
          note: string | null
          priced_mined_btc: number
          purchased_btc: number
          purchased_usd: number
          returned_btc: number
          user_id: string
          withdrawn_btc: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          invested_usd?: number
          mined_btc?: number
          mined_value_usd?: number
          name: string
          note?: string | null
          priced_mined_btc?: number
          purchased_btc?: number
          purchased_usd?: number
          returned_btc?: number
          user_id?: string
          withdrawn_btc?: number
        }
        Update: {
          created_at?: string
          id?: string
          invested_usd?: number
          mined_btc?: number
          mined_value_usd?: number
          name?: string
          note?: string | null
          priced_mined_btc?: number
          purchased_btc?: number
          purchased_usd?: number
          returned_btc?: number
          user_id?: string
          withdrawn_btc?: number
        }
        Relationships: []
      }
      mining_entries: {
        Row: {
          btc: number
          created_at: string
          id: string
          kind: string
          mining_id: string
          note: string | null
          occurred_on: string | null
          price_usd: number | null
          transfer_locked: boolean
          usd_amount: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          btc: number
          created_at?: string
          id?: string
          kind: string
          mining_id: string
          note?: string | null
          occurred_on?: string | null
          price_usd?: number | null
          transfer_locked?: boolean
          usd_amount?: number
          user_id?: string
        }
        Update: {
          btc?: number
          created_at?: string
          id?: string
          kind?: string
          mining_id?: string
          note?: string | null
          occurred_on?: string | null
          price_usd?: number | null
          transfer_locked?: boolean
          usd_amount?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mining_entries_mining_id_fkey"
            columns: ["mining_id"]
            isOneToOne: false
            referencedRelation: "mining"
            referencedColumns: ["id"]
          },
        ]
      }
      passkey_challenges: {
        Row: {
          challenge: string
          expires_at: string
          id: string
          kind: string
          origin: string
          request_key: string | null
          rp_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          challenge: string
          expires_at?: string
          id?: string
          kind: string
          origin: string
          request_key?: string | null
          rp_id: string
          user_id?: string | null
        }
        Update: {
          challenge?: string
          expires_at?: string
          id?: string
          kind?: string
          origin?: string
          request_key?: string | null
          rp_id?: string
          user_id?: string | null
        }
        Relationships: []
      }
      passkey_credentials: {
        Row: {
          counter: number
          created_at: string
          id: string
          name: string
          public_key: string
          rp_id: string
          transports: string[]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          counter?: number
          created_at?: string
          id: string
          name?: string
          public_key: string
          rp_id: string
          transports?: string[]
          user_id: string
        }
        Update: {
          counter?: number
          created_at?: string
          id?: string
          name?: string
          public_key?: string
          rp_id?: string
          transports?: string[]
          user_id?: string
        }
        Relationships: []
      }
      planned_payments: {
        Row: {
          amount: number
          category: string
          created_at: string
          currency: string
          id: string
          is_paid: boolean
          month: string
          title: string
          transaction_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          category?: string
          created_at?: string
          currency?: string
          id?: string
          is_paid?: boolean
          month: string
          title: string
          transaction_id?: string | null
          user_id?: string
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          currency?: string
          id?: string
          is_paid?: boolean
          month?: string
          title?: string
          transaction_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      project_entries: {
        Row: {
          amount: number
          created_at: string
          currency: string
          id: string
          interest_pct: number | null
          kind: string
          note: string | null
          occurred_on: string
          project_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          currency?: string
          id?: string
          interest_pct?: number | null
          kind: string
          note?: string | null
          occurred_on?: string
          project_id: string
          user_id?: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          id?: string
          interest_pct?: number | null
          kind?: string
          note?: string | null
          occurred_on?: string
          project_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_entries_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          created_at: string
          id: string
          name: string
          note: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          note?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          note?: string | null
          user_id?: string
        }
        Relationships: []
      }
      recurring_items: {
        Row: {
          amount: number
          created_at: string
          currency: string
          id: string
          kind: string
          name: string
          person: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          currency?: string
          id?: string
          kind?: string
          name: string
          person?: string | null
          user_id?: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          id?: string
          kind?: string
          name?: string
          person?: string | null
          user_id?: string
        }
        Relationships: []
      }
      recurring_marks: {
        Row: {
          amount: number
          created_at: string
          currency: string
          debt_id: string | null
          id: string
          item_id: string
          kid_entry_id: string | null
          month: string
          status: string
          transaction_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          currency?: string
          debt_id?: string | null
          id?: string
          item_id: string
          kid_entry_id?: string | null
          month: string
          status: string
          transaction_id?: string | null
          user_id?: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          debt_id?: string | null
          id?: string
          item_id?: string
          kid_entry_id?: string | null
          month?: string
          status?: string
          transaction_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recurring_marks_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "recurring_items"
            referencedColumns: ["id"]
          },
        ]
      }
      recycle_bin: {
        Row: {
          deleted_at: string
          id: string
          record_id: string
          snapshot: NonNullable<Json>
          table_name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          deleted_at?: string
          id?: string
          record_id: string
          snapshot: NonNullable<Json>
          table_name: string
          user_id: string
        }
        Update: {
          deleted_at?: string
          id?: string
          record_id?: string
          snapshot?: NonNullable<Json>
          table_name?: string
          user_id?: string
        }
        Relationships: []
      }
      savings_goals: {
        Row: {
          created_at: string
          currency: string
          deadline: string | null
          id: string
          kind: string
          name: string
          saved_amount: number
          target_amount: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string
          deadline?: string | null
          id?: string
          kind?: string
          name: string
          saved_amount?: number
          target_amount: number
          user_id?: string
        }
        Update: {
          created_at?: string
          currency?: string
          deadline?: string | null
          id?: string
          kind?: string
          name?: string
          saved_amount?: number
          target_amount?: number
          user_id?: string
        }
        Relationships: []
      }
      section_settings: {
        Row: {
          mining_title: string
          stocks_title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          mining_title?: string
          stocks_title?: string
          user_id?: string
        }
        Update: {
          mining_title?: string
          stocks_title?: string
          user_id?: string
        }
        Relationships: []
      }
      stock_dividends: {
        Row: {
          amount: number
          created_at: string
          id: string
          note: string | null
          paid_on: string
          per_share: number
          quantity: number
          stock_name: string | null
          ticker: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          note?: string | null
          paid_on: string
          per_share: number
          quantity: number
          stock_name?: string | null
          ticker: string
          user_id?: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          note?: string | null
          paid_on?: string
          per_share?: number
          quantity?: number
          stock_name?: string | null
          ticker?: string
          user_id?: string
        }
        Relationships: []
      }
      stocks: {
        Row: {
          avg_price: number | null
          created_at: string
          id: string
          name: string | null
          purchase_currency: string | null
          purchase_debit: number | null
          purchase_source_id: string | null
          purchase_source_kind: string | null
          purchase_transaction_id: string | null
          quantity: number
          ticker: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avg_price?: number | null
          created_at?: string
          id?: string
          name?: string | null
          purchase_currency?: string | null
          purchase_debit?: number | null
          purchase_source_id?: string | null
          purchase_source_kind?: string | null
          purchase_transaction_id?: string | null
          quantity: number
          ticker: string
          user_id?: string
        }
        Update: {
          avg_price?: number | null
          created_at?: string
          id?: string
          name?: string | null
          purchase_currency?: string | null
          purchase_debit?: number | null
          purchase_source_id?: string | null
          purchase_source_kind?: string | null
          purchase_transaction_id?: string | null
          quantity?: number
          ticker?: string
          user_id?: string
        }
        Relationships: []
      }
      transactions: {
        Row: {
          amount: number
          amount_exact: number | null
          category: string
          created_at: string
          currency: string
          id: string
          kind: string
          note: string | null
          occurred_on: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          amount_exact?: number | null
          category: string
          created_at?: string
          currency?: string
          id?: string
          kind: string
          note?: string | null
          occurred_on?: string
          user_id?: string
        }
        Update: {
          amount?: number
          amount_exact?: number | null
          category?: string
          created_at?: string
          currency?: string
          id?: string
          kind?: string
          note?: string | null
          occurred_on?: string
          user_id?: string
        }
        Relationships: []
      }
      wishes: {
        Row: {
          created_at: string
          currency: string
          id: string
          image_path: string | null
          is_done: boolean
          link: string | null
          note: string | null
          price: number | null
          priority: number
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string
          id?: string
          image_path?: string | null
          is_done?: boolean
          link?: string | null
          note?: string | null
          price?: number | null
          priority?: number
          title: string
          user_id?: string
        }
        Update: {
          created_at?: string
          currency?: string
          id?: string
          image_path?: string | null
          is_done?: boolean
          link?: string | null
          note?: string | null
          price?: number | null
          priority?: number
          title?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      buy_mining_bitcoin: {
        Args: { p_btc: number; p_id: string; p_usd: number }
        Returns: undefined
      }
      edit_planned_payment: {
        Args: {
          p_amount: number
          p_category: string
          p_currency: string
          p_id: string
          p_title: string
        }
        Returns: undefined
      }
      issue_kid_loan: {
        Args: {
          p_amount: number
          p_currency: string
          p_due_date: string
          p_issued_on: string
          p_note: string
          p_person: string
        }
        Returns: string
      }
      move_financial_money: {
        Args: {
          p_amount: number
          p_btc_rate: number
          p_category: string
          p_date: string
          p_destination_id: string
          p_destination_kind: string
          p_destination_rate: number
          p_interest?: number
          p_note: string
          p_person?: string
          p_planned_id?: string
          p_sale_price: number
          p_source_currency: string
          p_source_id: string
          p_source_kind: string
          p_source_rate: number
          p_stock_name?: string
          p_stock_price?: number
          p_stock_qty?: number
          p_ticker?: string
        }
        Returns: undefined
      }
      purchase_stock: {
        Args: {
          p_category: string
          p_date: string
          p_debit: number
          p_name: string
          p_planned_id?: string
          p_price: number
          p_quantity: number
          p_source_id: string
          p_source_kind: string
          p_ticker: string
        }
        Returns: string
      }
      record_mining: {
        Args: { p_amount: number; p_id: string; p_kind: string }
        Returns: undefined
      }
      record_priced_mining: {
        Args: { p_btc: number; p_id: string; p_price: number }
        Returns: undefined
      }
      rename_investment_section: {
        Args: { p_name: string; p_section: string }
        Returns: undefined
      }
      restore_deleted_record: { Args: { p_id: string }; Returns: undefined }
      restore_deleted_snapshot: {
        Args: { p_depth: number; p_id: string }
        Returns: undefined
      }
      return_kid_loan: {
        Args: { p_id: string; p_returned_on: string }
        Returns: undefined
      }
      save_kid_expense: {
        Args: {
          p_amount: number
          p_category: string
          p_currency: string
          p_date: string
          p_id: string
          p_note: string
        }
        Returns: undefined
      }
      transfer_converted_money: {
        Args: {
          p_amount: number
          p_destination_id: string
          p_destination_kind: string
          p_destination_rate: number
          p_source_id: string
          p_source_kind: string
          p_source_rate: number
        }
        Returns: number
      }
      transfer_kid_to_holding: {
        Args: {
          p_amount: number
          p_currency: string
          p_date: string
          p_holding_id: string
          p_note: string
        }
        Returns: undefined
      }
      transfer_money: {
        Args: {
          p_amount: number
          p_category: string
          p_destination_id: string
          p_destination_kind: string
          p_note: string
          p_occurred_on: string
          p_source_id: string
          p_source_kind: string
        }
        Returns: undefined
      }
      transfer_to_section: {
        Args: {
          p_amount: number
          p_btc_rate: number
          p_category: string
          p_date: string
          p_destination_id: string
          p_destination_kind: string
          p_destination_rate: number
          p_interest?: number
          p_note: string
          p_person?: string
          p_source_id: string
          p_source_kind: string
          p_source_rate: number
        }
        Returns: undefined
      }
      write_mining_entry: {
        Args: {
          p_btc?: number
          p_date?: string
          p_delete?: boolean
          p_id?: string
          p_kind?: string
          p_mining_id?: string
          p_note?: string
          p_price?: number
          p_usd?: number
        }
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
