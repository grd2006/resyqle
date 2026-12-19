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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      business_members: {
        Row: {
          business_id: string
          created_at: string
          id: string
          role: Database["public"]["Enums"]["business_role"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["business_role"]
          updated_at?: string
          user_id: string
        }
        Update: {
          business_id?: string
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["business_role"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_members_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      business_private_details: {
        Row: {
          business_id: string
          contact_email: string | null
          contact_phone: string | null
          created_at: string
          operational_notes: string | null
          operational_processes: string[]
          raw_materials_used: string[]
          street_address: string | null
          updated_at: string
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          business_id: string
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          operational_notes?: string | null
          operational_processes?: string[]
          raw_materials_used?: string[]
          street_address?: string | null
          updated_at?: string
          website_url?: string | null
        }
        Update: {
          business_id?: string
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          operational_notes?: string | null
          operational_processes?: string[]
          raw_materials_used?: string[]
          street_address?: string | null
          updated_at?: string
          website_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "business_private_details_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      businesses: {
        Row: {
          business_type: string
          city: string | null
          country: string
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          industry: string
          is_buyer: boolean
          is_producer: boolean
          is_published: boolean
          is_synthetic: boolean
          latitude: number | null
          longitude: number | null
          name: string
          postal_code: string | null
          slug: string
          state_region: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_type: string
          city?: string | null
          country: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          industry: string
          is_buyer?: boolean
          is_producer?: boolean
          is_published?: boolean
          is_synthetic?: boolean
          latitude?: number | null
          longitude?: number | null
          name: string
          postal_code?: string | null
          slug: string
          state_region?: string | null
          updated_at?: string
        }
        Update: {
          business_type?: string
          city?: string | null
          country?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          industry?: string
          is_buyer?: boolean
          is_producer?: boolean
          is_published?: boolean
          is_synthetic?: boolean
          latitude?: number | null
          longitude?: number | null
          name?: string
          postal_code?: string | null
          slug?: string
          state_region?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      buyer_exchange_benchmarks: {
        Row: {
          actual_processing_cost: number | null
          actual_transport_cost: number | null
          buyer_business_id: string
          conventional_baseline_price_per_unit: number | null
          conventional_baseline_total: number | null
          created_at: string
          currency: string
          estimated_buyer_savings: number | null
          estimated_processing_cost: number | null
          estimated_transport_cost: number | null
          exchange_id: string | null
          exchange_request_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actual_processing_cost?: number | null
          actual_transport_cost?: number | null
          buyer_business_id: string
          conventional_baseline_price_per_unit?: number | null
          conventional_baseline_total?: number | null
          created_at?: string
          currency: string
          estimated_buyer_savings?: number | null
          estimated_processing_cost?: number | null
          estimated_transport_cost?: number | null
          exchange_id?: string | null
          exchange_request_id: string
          updated_at?: string
        }
        Update: {
          actual_processing_cost?: number | null
          actual_transport_cost?: number | null
          buyer_business_id?: string
          conventional_baseline_price_per_unit?: number | null
          conventional_baseline_total?: number | null
          created_at?: string
          currency?: string
          estimated_buyer_savings?: number | null
          estimated_processing_cost?: number | null
          estimated_transport_cost?: number | null
          exchange_id?: string | null
          exchange_request_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "buyer_exchange_benchmarks_buyer_business_id_fkey"
            columns: ["buyer_business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buyer_exchange_benchmarks_exchange_id_fkey"
            columns: ["exchange_id"]
            isOneToOne: true
            referencedRelation: "exchanges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buyer_exchange_benchmarks_exchange_request_id_fkey"
            columns: ["exchange_request_id"]
            isOneToOne: true
            referencedRelation: "exchange_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      buyer_requirements: {
        Row: {
          acceptable_alternatives: string[]
          business_id: string
          city: string | null
          conventional_baseline_price_per_unit: number | null
          country: string
          created_at: string
          created_by: string | null
          currency: string
          description: string
          embedding: string | null
          embedding_model: string | null
          embedding_updated_at: string | null
          id: string
          intended_application: string
          is_synthetic: boolean
          material_category: string | null
          material_id: string | null
          max_distance_km: number | null
          max_total_budget: number | null
          requested_material: string
          required_quantity: number
          state_region: string | null
          status: Database["public"]["Enums"]["requirement_status"]
          target_price_per_unit: number | null
          title: string
          unit: Database["public"]["Enums"]["measurement_unit"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          acceptable_alternatives?: string[]
          business_id: string
          city?: string | null
          conventional_baseline_price_per_unit?: number | null
          country: string
          created_at?: string
          created_by?: string | null
          currency?: string
          description: string
          embedding?: string | null
          embedding_model?: string | null
          embedding_updated_at?: string | null
          id?: string
          intended_application: string
          is_synthetic?: boolean
          material_category?: string | null
          material_id?: string | null
          max_distance_km?: number | null
          max_total_budget?: number | null
          requested_material: string
          required_quantity: number
          state_region?: string | null
          status?: Database["public"]["Enums"]["requirement_status"]
          target_price_per_unit?: number | null
          title: string
          unit: Database["public"]["Enums"]["measurement_unit"]
          updated_at?: string
        }
        Update: {
          acceptable_alternatives?: string[]
          business_id?: string
          city?: string | null
          conventional_baseline_price_per_unit?: number | null
          country?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          description?: string
          embedding?: string | null
          embedding_model?: string | null
          embedding_updated_at?: string | null
          id?: string
          intended_application?: string
          is_synthetic?: boolean
          material_category?: string | null
          material_id?: string | null
          max_distance_km?: number | null
          max_total_budget?: number | null
          requested_material?: string
          required_quantity?: number
          state_region?: string | null
          status?: Database["public"]["Enums"]["requirement_status"]
          target_price_per_unit?: number | null
          title?: string
          unit?: Database["public"]["Enums"]["measurement_unit"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "buyer_requirements_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buyer_requirements_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
        ]
      }
      discovery_recommendations: {
        Row: {
          business_id: string
          confirmed_at: string | null
          confirmed_by: string | null
          converted_listing_id: string | null
          converted_requirement_id: string | null
          created_at: string
          created_by: string | null
          id: string
          is_hypothetical: boolean
          model_id: string | null
          payload: NonNullable<Json>
          recommendation_type: Database["public"]["Enums"]["recommendation_type"]
          source_listing_id: string | null
          source_material_id: string | null
          source_requirement_id: string | null
          status: Database["public"]["Enums"]["recommendation_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          confirmed_at?: string | null
          confirmed_by?: string | null
          converted_listing_id?: string | null
          converted_requirement_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_hypothetical?: boolean
          model_id?: string | null
          payload: NonNullable<Json>
          recommendation_type: Database["public"]["Enums"]["recommendation_type"]
          source_listing_id?: string | null
          source_material_id?: string | null
          source_requirement_id?: string | null
          status?: Database["public"]["Enums"]["recommendation_status"]
          updated_at?: string
        }
        Update: {
          business_id?: string
          confirmed_at?: string | null
          confirmed_by?: string | null
          converted_listing_id?: string | null
          converted_requirement_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_hypothetical?: boolean
          model_id?: string | null
          payload?: NonNullable<Json>
          recommendation_type?: Database["public"]["Enums"]["recommendation_type"]
          source_listing_id?: string | null
          source_material_id?: string | null
          source_requirement_id?: string | null
          status?: Database["public"]["Enums"]["recommendation_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "discovery_recommendations_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discovery_recommendations_converted_listing_id_fkey"
            columns: ["converted_listing_id"]
            isOneToOne: false
            referencedRelation: "waste_listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discovery_recommendations_converted_requirement_id_fkey"
            columns: ["converted_requirement_id"]
            isOneToOne: false
            referencedRelation: "buyer_requirements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discovery_recommendations_source_listing_id_fkey"
            columns: ["source_listing_id"]
            isOneToOne: false
            referencedRelation: "waste_listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discovery_recommendations_source_material_id_fkey"
            columns: ["source_material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discovery_recommendations_source_requirement_id_fkey"
            columns: ["source_requirement_id"]
            isOneToOne: false
            referencedRelation: "buyer_requirements"
            referencedColumns: ["id"]
          },
        ]
      }
      exchange_requests: {
        Row: {
          agreed_price_per_unit: number
          agreed_quantity_in_listing_unit: number
          buyer_business_id: string
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          completed_at: string | null
          created_at: string
          currency: string
          id: string
          listing_id: string
          listing_material_name_snapshot: string
          listing_unit_snapshot: Database["public"]["Enums"]["measurement_unit"]
          message: string | null
          producer_business_id: string
          rejection_reason: string | null
          requested_by: string | null
          requested_quantity: number
          requested_unit: Database["public"]["Enums"]["measurement_unit"]
          requirement_id: string | null
          responded_at: string | null
          responded_by: string | null
          status: Database["public"]["Enums"]["exchange_request_status"]
          updated_at: string
          usable_yield_fraction: number | null
        }
        ComputedFields: never
        Insert: {
          agreed_price_per_unit: number
          agreed_quantity_in_listing_unit: number
          buyer_business_id: string
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          completed_at?: string | null
          created_at?: string
          currency: string
          id?: string
          listing_id: string
          listing_material_name_snapshot: string
          listing_unit_snapshot: Database["public"]["Enums"]["measurement_unit"]
          message?: string | null
          producer_business_id: string
          rejection_reason?: string | null
          requested_by?: string | null
          requested_quantity: number
          requested_unit: Database["public"]["Enums"]["measurement_unit"]
          requirement_id?: string | null
          responded_at?: string | null
          responded_by?: string | null
          status?: Database["public"]["Enums"]["exchange_request_status"]
          updated_at?: string
          usable_yield_fraction?: number | null
        }
        Update: {
          agreed_price_per_unit?: number
          agreed_quantity_in_listing_unit?: number
          buyer_business_id?: string
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          completed_at?: string | null
          created_at?: string
          currency?: string
          id?: string
          listing_id?: string
          listing_material_name_snapshot?: string
          listing_unit_snapshot?: Database["public"]["Enums"]["measurement_unit"]
          message?: string | null
          producer_business_id?: string
          rejection_reason?: string | null
          requested_by?: string | null
          requested_quantity?: number
          requested_unit?: Database["public"]["Enums"]["measurement_unit"]
          requirement_id?: string | null
          responded_at?: string | null
          responded_by?: string | null
          status?: Database["public"]["Enums"]["exchange_request_status"]
          updated_at?: string
          usable_yield_fraction?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "exchange_requests_buyer_business_id_fkey"
            columns: ["buyer_business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exchange_requests_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "waste_listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exchange_requests_producer_business_id_fkey"
            columns: ["producer_business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exchange_requests_requirement_id_fkey"
            columns: ["requirement_id"]
            isOneToOne: false
            referencedRelation: "buyer_requirements"
            referencedColumns: ["id"]
          },
        ]
      }
      exchanges: {
        Row: {
          buyer_business_id: string
          completed_at: string
          completed_by: string | null
          created_at: string
          currency: string
          exchange_request_id: string
          id: string
          listing_id: string
          material_category: string
          material_name: string
          price_per_unit: number
          producer_business_id: string
          quantity: number
          requirement_id: string | null
          reservation_id: string
          status: Database["public"]["Enums"]["exchange_status"]
          total_material_value: number
          unit: Database["public"]["Enums"]["measurement_unit"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          buyer_business_id: string
          completed_at?: string
          completed_by?: string | null
          created_at?: string
          currency: string
          exchange_request_id: string
          id?: string
          listing_id: string
          material_category: string
          material_name: string
          price_per_unit: number
          producer_business_id: string
          quantity: number
          requirement_id?: string | null
          reservation_id: string
          status?: Database["public"]["Enums"]["exchange_status"]
          total_material_value: number
          unit: Database["public"]["Enums"]["measurement_unit"]
          updated_at?: string
        }
        Update: {
          buyer_business_id?: string
          completed_at?: string
          completed_by?: string | null
          created_at?: string
          currency?: string
          exchange_request_id?: string
          id?: string
          listing_id?: string
          material_category?: string
          material_name?: string
          price_per_unit?: number
          producer_business_id?: string
          quantity?: number
          requirement_id?: string | null
          reservation_id?: string
          status?: Database["public"]["Enums"]["exchange_status"]
          total_material_value?: number
          unit?: Database["public"]["Enums"]["measurement_unit"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "exchanges_buyer_business_id_fkey"
            columns: ["buyer_business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exchanges_exchange_request_id_fkey"
            columns: ["exchange_request_id"]
            isOneToOne: true
            referencedRelation: "exchange_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exchanges_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "waste_listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exchanges_producer_business_id_fkey"
            columns: ["producer_business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exchanges_requirement_id_fkey"
            columns: ["requirement_id"]
            isOneToOne: false
            referencedRelation: "buyer_requirements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exchanges_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: true
            referencedRelation: "inventory_reservations"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_reservations: {
        Row: {
          consumed_at: string | null
          created_at: string
          exchange_request_id: string
          id: string
          listing_id: string
          released_at: string | null
          reserved_by: string | null
          reserved_quantity: number
          status: Database["public"]["Enums"]["reservation_status"]
          unit: Database["public"]["Enums"]["measurement_unit"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          consumed_at?: string | null
          created_at?: string
          exchange_request_id: string
          id?: string
          listing_id: string
          released_at?: string | null
          reserved_by?: string | null
          reserved_quantity: number
          status?: Database["public"]["Enums"]["reservation_status"]
          unit: Database["public"]["Enums"]["measurement_unit"]
          updated_at?: string
        }
        Update: {
          consumed_at?: string | null
          created_at?: string
          exchange_request_id?: string
          id?: string
          listing_id?: string
          released_at?: string | null
          reserved_by?: string | null
          reserved_quantity?: number
          status?: Database["public"]["Enums"]["reservation_status"]
          unit?: Database["public"]["Enums"]["measurement_unit"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_reservations_exchange_request_id_fkey"
            columns: ["exchange_request_id"]
            isOneToOne: true
            referencedRelation: "exchange_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_reservations_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "waste_listings"
            referencedColumns: ["id"]
          },
        ]
      }
      matches: {
        Row: {
          created_at: string
          embedding_model: string | null
          id: string
          listing_id: string
          match_source: Database["public"]["Enums"]["match_source"]
          normalized_required_quantity: number | null
          normalized_unit:
            | Database["public"]["Enums"]["measurement_unit"]
            | null
          notes: string | null
          quantity_eligible: boolean
          requirement_id: string
          semantic_similarity: number | null
          status: Database["public"]["Enums"]["match_status"]
          substitute_material_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          embedding_model?: string | null
          id?: string
          listing_id: string
          match_source?: Database["public"]["Enums"]["match_source"]
          normalized_required_quantity?: number | null
          normalized_unit?:
            | Database["public"]["Enums"]["measurement_unit"]
            | null
          notes?: string | null
          quantity_eligible: boolean
          requirement_id: string
          semantic_similarity?: number | null
          status?: Database["public"]["Enums"]["match_status"]
          substitute_material_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          embedding_model?: string | null
          id?: string
          listing_id?: string
          match_source?: Database["public"]["Enums"]["match_source"]
          normalized_required_quantity?: number | null
          normalized_unit?:
            | Database["public"]["Enums"]["measurement_unit"]
            | null
          notes?: string | null
          quantity_eligible?: boolean
          requirement_id?: string
          semantic_similarity?: number | null
          status?: Database["public"]["Enums"]["match_status"]
          substitute_material_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "matches_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "waste_listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_requirement_id_fkey"
            columns: ["requirement_id"]
            isOneToOne: false
            referencedRelation: "buyer_requirements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_substitute_material_id_fkey"
            columns: ["substitute_material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
        ]
      }
      material_applications: {
        Row: {
          application_name: string
          created_at: string
          description: string | null
          id: string
          is_hypothetical: boolean
          is_synthetic: boolean
          limitations: string | null
          material_id: string
          source_type: Database["public"]["Enums"]["material_source_type"]
          target_industry: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          application_name: string
          created_at?: string
          description?: string | null
          id?: string
          is_hypothetical?: boolean
          is_synthetic?: boolean
          limitations?: string | null
          material_id: string
          source_type?: Database["public"]["Enums"]["material_source_type"]
          target_industry?: string | null
          updated_at?: string
        }
        Update: {
          application_name?: string
          created_at?: string
          description?: string | null
          id?: string
          is_hypothetical?: boolean
          is_synthetic?: boolean
          limitations?: string | null
          material_id?: string
          source_type?: Database["public"]["Enums"]["material_source_type"]
          target_industry?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "material_applications_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
        ]
      }
      material_substitutions: {
        Row: {
          benefits: string | null
          created_at: string
          id: string
          intended_application: string | null
          is_synthetic: boolean
          limitations: string | null
          original_material_id: string
          processing_requirements: string | null
          source_type: Database["public"]["Enums"]["material_source_type"]
          substitute_material_id: string
          trade_offs: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          benefits?: string | null
          created_at?: string
          id?: string
          intended_application?: string | null
          is_synthetic?: boolean
          limitations?: string | null
          original_material_id: string
          processing_requirements?: string | null
          source_type?: Database["public"]["Enums"]["material_source_type"]
          substitute_material_id: string
          trade_offs?: string | null
          updated_at?: string
        }
        Update: {
          benefits?: string | null
          created_at?: string
          id?: string
          intended_application?: string | null
          is_synthetic?: boolean
          limitations?: string | null
          original_material_id?: string
          processing_requirements?: string | null
          source_type?: Database["public"]["Enums"]["material_source_type"]
          substitute_material_id?: string
          trade_offs?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "material_substitutions_original_material_id_fkey"
            columns: ["original_material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_substitutions_substitute_material_id_fkey"
            columns: ["substitute_material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
        ]
      }
      materials: {
        Row: {
          aliases: string[]
          canonical_name: string
          category: string
          created_at: string
          description: string | null
          embedding: string | null
          embedding_model: string | null
          embedding_updated_at: string | null
          id: string
          is_synthetic: boolean
          source_type: Database["public"]["Enums"]["material_source_type"]
          typical_dimension:
            | Database["public"]["Enums"]["measurement_dimension"]
            | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aliases?: string[]
          canonical_name: string
          category: string
          created_at?: string
          description?: string | null
          embedding?: string | null
          embedding_model?: string | null
          embedding_updated_at?: string | null
          id?: string
          is_synthetic?: boolean
          source_type?: Database["public"]["Enums"]["material_source_type"]
          typical_dimension?:
            | Database["public"]["Enums"]["measurement_dimension"]
            | null
          updated_at?: string
        }
        Update: {
          aliases?: string[]
          canonical_name?: string
          category?: string
          created_at?: string
          description?: string | null
          embedding?: string | null
          embedding_model?: string | null
          embedding_updated_at?: string | null
          id?: string
          is_synthetic?: boolean
          source_type?: Database["public"]["Enums"]["material_source_type"]
          typical_dimension?:
            | Database["public"]["Enums"]["measurement_dimension"]
            | null
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          full_name: string | null
          id: string
          job_title: string | null
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id: string
          job_title?: string | null
          phone?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          job_title?: string | null
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      waste_listings: {
        Row: {
          available_quantity: number
          business_id: string
          city: string | null
          country: string
          created_at: string
          created_by: string | null
          currency: string
          description: string
          embedding: string | null
          embedding_model: string | null
          embedding_updated_at: string | null
          estimated_generation_quantity: number | null
          generation_frequency:
            | Database["public"]["Enums"]["generation_frequency"]
            | null
          id: string
          is_synthetic: boolean
          latitude: number | null
          longitude: number | null
          material_category: string
          material_id: string | null
          material_name: string
          minimum_order_quantity: number
          price_per_unit: number
          reserved_quantity: number
          state_region: string | null
          status: Database["public"]["Enums"]["listing_status"]
          title: string
          unit: Database["public"]["Enums"]["measurement_unit"]
          unreserved_quantity: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          available_quantity: number
          business_id: string
          city?: string | null
          country: string
          created_at?: string
          created_by?: string | null
          currency?: string
          description: string
          embedding?: string | null
          embedding_model?: string | null
          embedding_updated_at?: string | null
          estimated_generation_quantity?: number | null
          generation_frequency?:
            | Database["public"]["Enums"]["generation_frequency"]
            | null
          id?: string
          is_synthetic?: boolean
          latitude?: number | null
          longitude?: number | null
          material_category: string
          material_id?: string | null
          material_name: string
          minimum_order_quantity: number
          price_per_unit: number
          reserved_quantity?: number
          state_region?: string | null
          status?: Database["public"]["Enums"]["listing_status"]
          title: string
          unit: Database["public"]["Enums"]["measurement_unit"]
          unreserved_quantity?: never
          updated_at?: string
        }
        Update: {
          available_quantity?: number
          business_id?: string
          city?: string | null
          country?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          description?: string
          embedding?: string | null
          embedding_model?: string | null
          embedding_updated_at?: string | null
          estimated_generation_quantity?: number | null
          generation_frequency?:
            | Database["public"]["Enums"]["generation_frequency"]
            | null
          id?: string
          is_synthetic?: boolean
          latitude?: number | null
          longitude?: number | null
          material_category?: string
          material_id?: string | null
          material_name?: string
          minimum_order_quantity?: number
          price_per_unit?: number
          reserved_quantity?: number
          state_region?: string | null
          status?: Database["public"]["Enums"]["listing_status"]
          title?: string
          unit?: Database["public"]["Enums"]["measurement_unit"]
          unreserved_quantity?: never
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "waste_listings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waste_listings_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      impact_summary_by_unit: {
        Row: {
          business_id: string | null
          completed_exchange_count: number | null
          currency: string | null
          role: string | null
          total_estimated_buyer_savings: number | null
          total_material_value: number | null
          total_quantity_exchanged: number | null
          unit: Database["public"]["Enums"]["measurement_unit"] | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      accept_exchange_request: {
        Args: { p_request_id: string }
        Returns: string
      }
      cancel_exchange_request: {
        Args: { p_reason?: string; p_request_id: string }
        Returns: undefined
      }
      complete_exchange: { Args: { p_request_id: string }; Returns: string }
      convert_quantity: {
        Args: {
          p_from: Database["public"]["Enums"]["measurement_unit"]
          p_quantity: number
          p_to: Database["public"]["Enums"]["measurement_unit"]
        }
        Returns: number
      }
      create_business_with_owner: {
        Args: {
          p_business_type: string
          p_city?: string
          p_country: string
          p_description?: string
          p_industry: string
          p_is_buyer: boolean
          p_is_producer: boolean
          p_name: string
          p_slug: string
          p_state_region?: string
        }
        Returns: string
      }
      create_exchange_request: {
        Args: {
          p_buyer_business_id: string
          p_conventional_baseline_price_per_unit?: number
          p_estimated_processing_cost?: number
          p_estimated_transport_cost?: number
          p_is_usable_quantity?: boolean
          p_listing_id: string
          p_message?: string
          p_requested_quantity: number
          p_requested_unit: Database["public"]["Enums"]["measurement_unit"]
          p_requirement_id?: string
          p_usable_yield_fraction?: number
        }
        Returns: string
      }
      has_business_role: {
        Args: {
          p_business_id: string
          p_roles: Database["public"]["Enums"]["business_role"][]
        }
        Returns: boolean
      }
      is_business_member: { Args: { p_business_id: string }; Returns: boolean }
      is_business_published: {
        Args: { p_business_id: string }
        Returns: boolean
      }
      is_quantity_eligible: {
        Args: {
          p_listing_unit: Database["public"]["Enums"]["measurement_unit"]
          p_moq: number
          p_required_qty: number
          p_required_unit: Database["public"]["Enums"]["measurement_unit"]
          p_unreserved_qty: number
        }
        Returns: boolean
      }
      match_buyer_requirements_semantic: {
        Args: {
          p_embedding_model: string
          p_limit?: number
          p_material_category?: string
          p_query_embedding: string
        }
        Returns: {
          business_id: string
          currency: string
          material_category: string
          requested_material: string
          required_quantity: number
          requirement_id: string
          similarity: number
          target_price_per_unit: number
          title: string
          unit: Database["public"]["Enums"]["measurement_unit"]
        }[]
      }
      match_waste_listings_semantic: {
        Args: {
          p_currency?: string
          p_embedding_model: string
          p_limit?: number
          p_max_price_per_unit?: number
          p_query_embedding: string
          p_required_quantity?: number
          p_required_unit?: Database["public"]["Enums"]["measurement_unit"]
        }
        Returns: {
          available_quantity: number
          business_id: string
          currency: string
          listing_id: string
          material_category: string
          material_name: string
          minimum_order_quantity: number
          price_per_unit: number
          similarity: number
          title: string
          unit: Database["public"]["Enums"]["measurement_unit"]
          unreserved_quantity: number
        }[]
      }
      reject_exchange_request: {
        Args: { p_reason?: string; p_request_id: string }
        Returns: undefined
      }
      unit_dimension: {
        Args: { p_unit: Database["public"]["Enums"]["measurement_unit"] }
        Returns: Database["public"]["Enums"]["measurement_dimension"]
      }
      update_buyer_exchange_benchmark: {
        Args: {
          p_actual_processing_cost?: number
          p_actual_transport_cost?: number
          p_conventional_baseline_price_per_unit?: number
          p_exchange_request_id: string
        }
        Returns: undefined
      }
    }
    Enums: {
      business_role: "owner" | "admin" | "member"
      exchange_request_status:
        | "pending"
        | "accepted"
        | "rejected"
        | "cancelled"
        | "completed"
      exchange_status: "completed"
      generation_frequency:
        | "daily"
        | "weekly"
        | "monthly"
        | "quarterly"
        | "annually"
        | "batch"
        | "one_time"
      listing_status: "draft" | "active" | "paused" | "fulfilled" | "archived"
      match_source: "deterministic" | "semantic" | "hybrid"
      match_status:
        | "suggested"
        | "viewed"
        | "shortlisted"
        | "dismissed"
        | "requested"
      material_source_type: "curated" | "ai_generated" | "user_submitted"
      measurement_dimension: "mass" | "volume" | "count"
      measurement_unit: "g" | "kg" | "t" | "ml" | "l" | "m3" | "unit"
      recommendation_status: "pending" | "confirmed" | "dismissed" | "converted"
      recommendation_type:
        | "waste_discovery"
        | "resource_discovery"
        | "material_substitution"
        | "intelligent_matching"
      requirement_status:
        | "draft"
        | "active"
        | "paused"
        | "fulfilled"
        | "closed"
        | "archived"
      reservation_status: "active" | "released" | "consumed"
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
      business_role: ["owner", "admin", "member"],
      exchange_request_status: [
        "pending",
        "accepted",
        "rejected",
        "cancelled",
        "completed",
      ],
      exchange_status: ["completed"],
      generation_frequency: [
        "daily",
        "weekly",
        "monthly",
        "quarterly",
        "annually",
        "batch",
        "one_time",
      ],
      listing_status: ["draft", "active", "paused", "fulfilled", "archived"],
      match_source: ["deterministic", "semantic", "hybrid"],
      match_status: [
        "suggested",
        "viewed",
        "shortlisted",
        "dismissed",
        "requested",
      ],
      material_source_type: ["curated", "ai_generated", "user_submitted"],
      measurement_dimension: ["mass", "volume", "count"],
      measurement_unit: ["g", "kg", "t", "ml", "l", "m3", "unit"],
      recommendation_status: ["pending", "confirmed", "dismissed", "converted"],
      recommendation_type: [
        "waste_discovery",
        "resource_discovery",
        "material_substitution",
        "intelligent_matching",
      ],
      requirement_status: [
        "draft",
        "active",
        "paused",
        "fulfilled",
        "closed",
        "archived",
      ],
      reservation_status: ["active", "released", "consumed"],
    },
  },
} as const
