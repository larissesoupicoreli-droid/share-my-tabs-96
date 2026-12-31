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
    PostgrestVersion: "14.15"
  }
  public: {
    Tables: {
      carro_objetivos: {
        Row: {
          created_at: string
          created_by: string
          data_inicio: string
          descricao: string | null
          dia_vencimento: number
          forma_pagamento: Database["public"]["Enums"]["payment_method"]
          id: string
          nome: string
          observacao: string | null
          primeira_parcela_valor: number | null
          qtd_parcelas: number
          updated_at: string
          valor_total: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          data_inicio: string
          descricao?: string | null
          dia_vencimento?: number
          forma_pagamento?: Database["public"]["Enums"]["payment_method"]
          id?: string
          nome?: string
          observacao?: string | null
          primeira_parcela_valor?: number | null
          qtd_parcelas?: number
          updated_at?: string
          valor_total?: number
        }
        Update: {
          created_at?: string
          created_by?: string
          data_inicio?: string
          descricao?: string | null
          dia_vencimento?: number
          forma_pagamento?: Database["public"]["Enums"]["payment_method"]
          id?: string
          nome?: string
          observacao?: string | null
          primeira_parcela_valor?: number | null
          qtd_parcelas?: number
          updated_at?: string
          valor_total?: number
        }
        Relationships: []
      }
      carro_parcelas: {
        Row: {
          created_at: string
          data_pagamento: string | null
          data_vencimento: string
          forma_pagamento: Database["public"]["Enums"]["payment_method"]
          id: string
          numero: number
          objetivo_id: string
          observacao: string | null
          pago: boolean
          total: number
          valor_previsto: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_pagamento?: string | null
          data_vencimento: string
          forma_pagamento?: Database["public"]["Enums"]["payment_method"]
          id?: string
          numero: number
          objetivo_id: string
          observacao?: string | null
          pago?: boolean
          total: number
          valor_previsto: number
        }
        Update: {
          created_at?: string
          data_pagamento?: string | null
          data_vencimento?: string
          forma_pagamento?: Database["public"]["Enums"]["payment_method"]
          id?: string
          numero?: number
          objetivo_id?: string
          observacao?: string | null
          pago?: boolean
          total?: number
          valor_previsto?: number
        }
        Relationships: [
          {
            foreignKeyName: "carro_parcelas_objetivo_id_fkey"
            columns: ["objetivo_id"]
            isOneToOne: false
            referencedRelation: "carro_objetivos"
            referencedColumns: ["id"]
          },
        ]
      }
      cartoes: {
        Row: {
          ativo: boolean
          banco: string | null
          created_at: string
          dia_fechamento: number
          dia_vencimento: number
          id: string
          limite: number
          nome: string
          titular_id: string | null
          ultimos4: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          banco?: string | null
          created_at?: string
          dia_fechamento?: number
          dia_vencimento?: number
          id?: string
          limite?: number
          nome: string
          titular_id?: string | null
          ultimos4?: string | null
        }
        Update: {
          ativo?: boolean
          banco?: string | null
          created_at?: string
          dia_fechamento?: number
          dia_vencimento?: number
          id?: string
          limite?: number
          nome?: string
          titular_id?: string | null
          ultimos4?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cartoes_titular_id_fkey"
            columns: ["titular_id"]
            isOneToOne: false
            referencedRelation: "responsaveis"
            referencedColumns: ["id"]
          },
        ]
      }
      categorias: {
        Row: {
          created_at: string
          id: string
          nome: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          nome: string
        }
        Update: {
          created_at?: string
          id?: string
          nome?: string
        }
        Relationships: []
      }
      compras: {
        Row: {
          cancelada: boolean
          cartao_id: string
          categoria_id: string | null
          created_at: string
          created_by: string
          data_compra: string
          descricao: string
          id: string
          observacao: string | null
          qtd_parcelas: number
          recorrencia_fim: string | null
          responsavel_id: string | null
          tipo: Database["public"]["Enums"]["purchase_type"]
          valor_total: number
        }
        ComputedFields: never
        Insert: {
          cancelada?: boolean
          cartao_id: string
          categoria_id?: string | null
          created_at?: string
          created_by?: string
          data_compra: string
          descricao: string
          id?: string
          observacao?: string | null
          qtd_parcelas?: number
          recorrencia_fim?: string | null
          responsavel_id?: string | null
          tipo?: Database["public"]["Enums"]["purchase_type"]
          valor_total: number
        }
        Update: {
          cancelada?: boolean
          cartao_id?: string
          categoria_id?: string | null
          created_at?: string
          created_by?: string
          data_compra?: string
          descricao?: string
          id?: string
          observacao?: string | null
          qtd_parcelas?: number
          recorrencia_fim?: string | null
          responsavel_id?: string | null
          tipo?: Database["public"]["Enums"]["purchase_type"]
          valor_total?: number
        }
        Relationships: [
          {
            foreignKeyName: "compras_cartao_id_fkey"
            columns: ["cartao_id"]
            isOneToOne: false
            referencedRelation: "cartoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compras_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compras_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "responsaveis"
            referencedColumns: ["id"]
          },
        ]
      }
      fatura_pagamentos: {
        Row: {
          cartao_id: string
          created_at: string
          created_by: string
          data_pagamento: string
          id: string
          mes_referencia: string
        }
        ComputedFields: never
        Insert: {
          cartao_id: string
          created_at?: string
          created_by?: string
          data_pagamento?: string
          id?: string
          mes_referencia: string
        }
        Update: {
          cartao_id?: string
          created_at?: string
          created_by?: string
          data_pagamento?: string
          id?: string
          mes_referencia?: string
        }
        Relationships: [
          {
            foreignKeyName: "fatura_pagamentos_cartao_id_fkey"
            columns: ["cartao_id"]
            isOneToOne: false
            referencedRelation: "cartoes"
            referencedColumns: ["id"]
          },
        ]
      }
      fatura_responsavel_pagamentos: {
        Row: {
          cartao_id: string
          created_at: string
          created_by: string
          data_pagamento: string
          id: string
          mes_referencia: string
          responsavel_key: string
        }
        ComputedFields: never
        Insert: {
          cartao_id: string
          created_at?: string
          created_by?: string
          data_pagamento?: string
          id?: string
          mes_referencia: string
          responsavel_key: string
        }
        Update: {
          cartao_id?: string
          created_at?: string
          created_by?: string
          data_pagamento?: string
          id?: string
          mes_referencia?: string
          responsavel_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "fatura_responsavel_pagamentos_cartao_id_fkey"
            columns: ["cartao_id"]
            isOneToOne: false
            referencedRelation: "cartoes"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_area_permissions: {
        Row: {
          area: string
          created_at: string
          granted_by: string | null
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          area: string
          created_at?: string
          granted_by?: string | null
          id?: string
          user_id: string
        }
        Update: {
          area?: string
          created_at?: string
          granted_by?: string | null
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_area_permissions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_read_members: {
        Row: {
          user_id: string
        }
        ComputedFields: never
        Insert: {
          user_id: string
        }
        Update: {
          user_id?: string
        }
        Relationships: []
      }
      financeiro_anexos: {
        Row: {
          created_at: string
          created_by: string
          entity_id: string
          entity_type: string
          file_name: string
          file_path: string
          id: string
          mime_type: string
          size_bytes: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          entity_id: string
          entity_type: string
          file_name: string
          file_path: string
          id?: string
          mime_type: string
          size_bytes: number
        }
        Update: {
          created_at?: string
          created_by?: string
          entity_id?: string
          entity_type?: string
          file_name?: string
          file_path?: string
          id?: string
          mime_type?: string
          size_bytes?: number
        }
        Relationships: []
      }
      financeiro_historico: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          entity_id: string
          entity_type: string
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          entity_id: string
          entity_type: string
          id?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string
          entity_type?: string
          id?: string
        }
        Relationships: []
      }
      gasto_categorias: {
        Row: {
          created_at: string
          id: string
          nome: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          nome: string
        }
        Update: {
          created_at?: string
          id?: string
          nome?: string
        }
        Relationships: []
      }
      gastos: {
        Row: {
          categoria_id: string | null
          created_at: string
          created_by: string
          data_gasto: string
          descricao: string
          forma_pagamento: Database["public"]["Enums"]["payment_method"]
          id: string
          mes_referencia: string
          observacao: string | null
          recorrencia_id: string | null
          recorrencia_numero: number | null
          recorrencia_total: number | null
          responsavel_id: string | null
          updated_at: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          categoria_id?: string | null
          created_at?: string
          created_by?: string
          data_gasto: string
          descricao: string
          forma_pagamento?: Database["public"]["Enums"]["payment_method"]
          id?: string
          mes_referencia: string
          observacao?: string | null
          recorrencia_id?: string | null
          recorrencia_numero?: number | null
          recorrencia_total?: number | null
          responsavel_id?: string | null
          updated_at?: string
          valor: number
        }
        Update: {
          categoria_id?: string | null
          created_at?: string
          created_by?: string
          data_gasto?: string
          descricao?: string
          forma_pagamento?: Database["public"]["Enums"]["payment_method"]
          id?: string
          mes_referencia?: string
          observacao?: string | null
          recorrencia_id?: string | null
          recorrencia_numero?: number | null
          recorrencia_total?: number | null
          responsavel_id?: string | null
          updated_at?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "gastos_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "gasto_categorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gastos_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "responsaveis"
            referencedColumns: ["id"]
          },
        ]
      }
      parcelas: {
        Row: {
          cartao_id: string
          categoria_id: string | null
          compra_id: string
          created_at: string
          data_prevista: string
          id: string
          mes_referencia: string
          numero: number
          responsavel_id: string | null
          status: Database["public"]["Enums"]["installment_status"]
          total: number
          valor: number
        }
        ComputedFields: never
        Insert: {
          cartao_id: string
          categoria_id?: string | null
          compra_id: string
          created_at?: string
          data_prevista: string
          id?: string
          mes_referencia: string
          numero?: number
          responsavel_id?: string | null
          status?: Database["public"]["Enums"]["installment_status"]
          total?: number
          valor: number
        }
        Update: {
          cartao_id?: string
          categoria_id?: string | null
          compra_id?: string
          created_at?: string
          data_prevista?: string
          id?: string
          mes_referencia?: string
          numero?: number
          responsavel_id?: string | null
          status?: Database["public"]["Enums"]["installment_status"]
          total?: number
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "parcelas_cartao_id_fkey"
            columns: ["cartao_id"]
            isOneToOne: false
            referencedRelation: "cartoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parcelas_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parcelas_compra_id_fkey"
            columns: ["compra_id"]
            isOneToOne: false
            referencedRelation: "compras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parcelas_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "responsaveis"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          id: string
          nome: string
          pode_editar: boolean
          pode_excluir: boolean
          pode_lancar: boolean
          responsavel_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          nome?: string
          pode_editar?: boolean
          pode_excluir?: boolean
          pode_lancar?: boolean
          responsavel_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          nome?: string
          pode_editar?: boolean
          pode_excluir?: boolean
          pode_lancar?: boolean
          responsavel_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "responsaveis"
            referencedColumns: ["id"]
          },
        ]
      }
      rateios: {
        Row: {
          compra_id: string
          created_at: string
          id: string
          responsavel_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          compra_id: string
          created_at?: string
          id?: string
          responsavel_id: string
          valor: number
        }
        Update: {
          compra_id?: string
          created_at?: string
          id?: string
          responsavel_id?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "rateios_compra_id_fkey"
            columns: ["compra_id"]
            isOneToOne: false
            referencedRelation: "compras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rateios_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "responsaveis"
            referencedColumns: ["id"]
          },
        ]
      }
      recebiveis: {
        Row: {
          created_at: string
          created_by: string
          data_prevista: string
          data_recebimento: string | null
          descricao: string
          id: string
          mes_referencia: string
          observacao: string | null
          recorrencia_id: string | null
          recorrencia_numero: number | null
          recorrencia_total: number | null
          status: Database["public"]["Enums"]["receivable_status"]
          updated_at: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          data_prevista: string
          data_recebimento?: string | null
          descricao: string
          id?: string
          mes_referencia: string
          observacao?: string | null
          recorrencia_id?: string | null
          recorrencia_numero?: number | null
          recorrencia_total?: number | null
          status?: Database["public"]["Enums"]["receivable_status"]
          updated_at?: string
          valor: number
        }
        Update: {
          created_at?: string
          created_by?: string
          data_prevista?: string
          data_recebimento?: string | null
          descricao?: string
          id?: string
          mes_referencia?: string
          observacao?: string | null
          recorrencia_id?: string | null
          recorrencia_numero?: number | null
          recorrencia_total?: number | null
          status?: Database["public"]["Enums"]["receivable_status"]
          updated_at?: string
          valor?: number
        }
        Relationships: []
      }
      responsaveis: {
        Row: {
          ativo: boolean
          cor: string
          created_at: string
          id: string
          nome: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          cor?: string
          created_at?: string
          id?: string
          nome: string
        }
        Update: {
          ativo?: boolean
          cor?: string
          created_at?: string
          id?: string
          nome?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      finance_installment_shares: {
        Row: {
          cartao_id: string | null
          mes_referencia: string | null
          parcela_id: string | null
          responsavel_id: string | null
          status: Database["public"]["Enums"]["installment_status"] | null
          valor_responsavel: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "parcelas_cartao_id_fkey"
            columns: ["cartao_id"]
            isOneToOne: false
            referencedRelation: "cartoes"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      can_read_shared_finances: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      edit_finance_series: {
        Args: { _future: boolean; _id: string; _payload: Json; _table: string }
        Returns: number
      }
      finance_year_summary: {
        Args: { _responsavel: string; _year: number }
        Returns: {
          a_receber: number
          carro: number
          cartoes: number
          cartoes_pessoais: number
          fora: number
          mes: string
          recebido: number
        }[]
      }
      has_finance_area: { Args: { _area: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      import_reviewed_invoice: {
        Args: { _card: string; _month: string; _person: string; _rows: Json }
        Returns: Json
      }
    }
    Enums: {
      app_role: "admin" | "member"
      installment_status: "pendente" | "pago" | "cancelado"
      payment_method:
        | "pix"
        | "debito"
        | "dinheiro"
        | "boleto"
        | "transferencia"
        | "outros"
      purchase_type: "avista" | "parcelada" | "recorrente"
      receivable_status: "a_receber" | "recebido"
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
      app_role: ["admin", "member"],
      installment_status: ["pendente", "pago", "cancelado"],
      payment_method: [
        "pix",
        "debito",
        "dinheiro",
        "boleto",
        "transferencia",
        "outros",
      ],
      purchase_type: ["avista", "parcelada", "recorrente"],
      receivable_status: ["a_receber", "recebido"],
    },
  },
} as const
