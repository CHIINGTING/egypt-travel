export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      activities: {
        Row: {
          candidate_dates: string[] | null
          code: string | null
          conditions: string | null
          created_at: string
          deleted_at: string | null
          duration_minutes: number | null
          duration_text: string | null
          excludes: string | null
          id: string
          included_attraction_ids: string[] | null
          includes: string | null
          kind: string | null
          notes: string | null
          region_id: string | null
          sort_order: number
          source_id: string | null
          source_pages: number[] | null
          status: Database['public']['Enums']['item_status']
          title: string
          trip_id: string
          updated_at: string
          vendor_id: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          candidate_dates?: string[] | null
          code?: string | null
          conditions?: string | null
          created_at?: string
          deleted_at?: string | null
          duration_minutes?: number | null
          duration_text?: string | null
          excludes?: string | null
          id?: string
          included_attraction_ids?: string[] | null
          includes?: string | null
          kind?: string | null
          notes?: string | null
          region_id?: string | null
          sort_order?: number
          source_id?: string | null
          source_pages?: number[] | null
          status?: Database['public']['Enums']['item_status']
          title: string
          trip_id: string
          updated_at?: string
          vendor_id?: string | null
          version?: number
        }
        Update: {
          candidate_dates?: string[] | null
          code?: string | null
          conditions?: string | null
          created_at?: string
          deleted_at?: string | null
          duration_minutes?: number | null
          duration_text?: string | null
          excludes?: string | null
          id?: string
          included_attraction_ids?: string[] | null
          includes?: string | null
          kind?: string | null
          notes?: string | null
          region_id?: string | null
          sort_order?: number
          source_id?: string | null
          source_pages?: number[] | null
          status?: Database['public']['Enums']['item_status']
          title?: string
          trip_id?: string
          updated_at?: string
          vendor_id?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: 'activities_region_id_fkey'
            columns: ['region_id']
            isOneToOne: false
            referencedRelation: 'regions'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'activities_source_id_fkey'
            columns: ['source_id']
            isOneToOne: false
            referencedRelation: 'sources'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'activities_trip_id_fkey'
            columns: ['trip_id']
            isOneToOne: false
            referencedRelation: 'trips'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'activities_vendor_id_fkey'
            columns: ['vendor_id']
            isOneToOne: false
            referencedRelation: 'vendors'
            referencedColumns: ['id']
          },
        ]
      }
      app_settings: {
        Row: {
          id: number
          max_rows_per_table: number
          read_only: boolean
          updated_at: string
          write_limit_per_minute: number
        }
        ComputedFields: never
        Insert: {
          id?: number
          max_rows_per_table?: number
          read_only?: boolean
          updated_at?: string
          write_limit_per_minute?: number
        }
        Update: {
          id?: number
          max_rows_per_table?: number
          read_only?: boolean
          updated_at?: string
          write_limit_per_minute?: number
        }
        Relationships: []
      }
      attachments: {
        Row: {
          code: string | null
          created_at: string
          deleted_at: string | null
          id: string
          mime_type: string | null
          notes: string | null
          original_filename: string | null
          page_count: number | null
          ref_id: string | null
          ref_table: string | null
          size_bytes: number | null
          sort_order: number
          source_id: string | null
          source_pages: number[] | null
          status: Database['public']['Enums']['item_status']
          storage_path: string
          title: string | null
          trip_id: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          code?: string | null
          created_at?: string
          deleted_at?: string | null
          id?: string
          mime_type?: string | null
          notes?: string | null
          original_filename?: string | null
          page_count?: number | null
          ref_id?: string | null
          ref_table?: string | null
          size_bytes?: number | null
          sort_order?: number
          source_id?: string | null
          source_pages?: number[] | null
          status?: Database['public']['Enums']['item_status']
          storage_path: string
          title?: string | null
          trip_id: string
          updated_at?: string
          version?: number
        }
        Update: {
          code?: string | null
          created_at?: string
          deleted_at?: string | null
          id?: string
          mime_type?: string | null
          notes?: string | null
          original_filename?: string | null
          page_count?: number | null
          ref_id?: string | null
          ref_table?: string | null
          size_bytes?: number | null
          sort_order?: number
          source_id?: string | null
          source_pages?: number[] | null
          status?: Database['public']['Enums']['item_status']
          storage_path?: string
          title?: string | null
          trip_id?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: 'attachments_source_id_fkey'
            columns: ['source_id']
            isOneToOne: false
            referencedRelation: 'sources'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'attachments_trip_id_fkey'
            columns: ['trip_id']
            isOneToOne: false
            referencedRelation: 'trips'
            referencedColumns: ['id']
          },
        ]
      }
      attractions: {
        Row: {
          booking_url: string | null
          code: string | null
          created_at: string
          deleted_at: string | null
          duration_minutes: number | null
          id: string
          map_url: string | null
          name_en: string | null
          name_zh: string | null
          notes: string | null
          opening_hours: string | null
          region_id: string | null
          sort_order: number
          source_id: string | null
          source_pages: number[] | null
          status: Database['public']['Enums']['item_status']
          trip_id: string
          updated_at: string
          url: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          booking_url?: string | null
          code?: string | null
          created_at?: string
          deleted_at?: string | null
          duration_minutes?: number | null
          id?: string
          map_url?: string | null
          name_en?: string | null
          name_zh?: string | null
          notes?: string | null
          opening_hours?: string | null
          region_id?: string | null
          sort_order?: number
          source_id?: string | null
          source_pages?: number[] | null
          status?: Database['public']['Enums']['item_status']
          trip_id: string
          updated_at?: string
          url?: string | null
          version?: number
        }
        Update: {
          booking_url?: string | null
          code?: string | null
          created_at?: string
          deleted_at?: string | null
          duration_minutes?: number | null
          id?: string
          map_url?: string | null
          name_en?: string | null
          name_zh?: string | null
          notes?: string | null
          opening_hours?: string | null
          region_id?: string | null
          sort_order?: number
          source_id?: string | null
          source_pages?: number[] | null
          status?: Database['public']['Enums']['item_status']
          trip_id?: string
          updated_at?: string
          url?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: 'attractions_region_id_fkey'
            columns: ['region_id']
            isOneToOne: false
            referencedRelation: 'regions'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'attractions_source_id_fkey'
            columns: ['source_id']
            isOneToOne: false
            referencedRelation: 'sources'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'attractions_trip_id_fkey'
            columns: ['trip_id']
            isOneToOne: false
            referencedRelation: 'trips'
            referencedColumns: ['id']
          },
        ]
      }
      checklist_items: {
        Row: {
          category: string | null
          code: string | null
          created_at: string
          dates: string[] | null
          deleted_at: string | null
          due_date: string | null
          id: string
          kind: string
          notes: string | null
          owner_name: string | null
          related: Json | null
          sort_order: number
          source_id: string | null
          source_pages: number[] | null
          status: Database['public']['Enums']['item_status']
          title: string
          trip_id: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          code?: string | null
          created_at?: string
          dates?: string[] | null
          deleted_at?: string | null
          due_date?: string | null
          id?: string
          kind?: string
          notes?: string | null
          owner_name?: string | null
          related?: Json | null
          sort_order?: number
          source_id?: string | null
          source_pages?: number[] | null
          status?: Database['public']['Enums']['item_status']
          title: string
          trip_id: string
          updated_at?: string
          version?: number
        }
        Update: {
          category?: string | null
          code?: string | null
          created_at?: string
          dates?: string[] | null
          deleted_at?: string | null
          due_date?: string | null
          id?: string
          kind?: string
          notes?: string | null
          owner_name?: string | null
          related?: Json | null
          sort_order?: number
          source_id?: string | null
          source_pages?: number[] | null
          status?: Database['public']['Enums']['item_status']
          title?: string
          trip_id?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: 'checklist_items_source_id_fkey'
            columns: ['source_id']
            isOneToOne: false
            referencedRelation: 'sources'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'checklist_items_trip_id_fkey'
            columns: ['trip_id']
            isOneToOne: false
            referencedRelation: 'trips'
            referencedColumns: ['id']
          },
        ]
      }
      days: {
        Row: {
          code: string | null
          created_at: string
          date: string | null
          day_number: number
          deleted_at: string | null
          id: string
          location_label: string | null
          night_plan: string | null
          notes: string | null
          plan_text: string | null
          sort_order: number
          source_id: string | null
          source_pages: number[] | null
          status: Database['public']['Enums']['item_status']
          title: string | null
          trip_id: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          code?: string | null
          created_at?: string
          date?: string | null
          day_number: number
          deleted_at?: string | null
          id?: string
          location_label?: string | null
          night_plan?: string | null
          notes?: string | null
          plan_text?: string | null
          sort_order?: number
          source_id?: string | null
          source_pages?: number[] | null
          status?: Database['public']['Enums']['item_status']
          title?: string | null
          trip_id: string
          updated_at?: string
          version?: number
        }
        Update: {
          code?: string | null
          created_at?: string
          date?: string | null
          day_number?: number
          deleted_at?: string | null
          id?: string
          location_label?: string | null
          night_plan?: string | null
          notes?: string | null
          plan_text?: string | null
          sort_order?: number
          source_id?: string | null
          source_pages?: number[] | null
          status?: Database['public']['Enums']['item_status']
          title?: string | null
          trip_id?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: 'days_source_id_fkey'
            columns: ['source_id']
            isOneToOne: false
            referencedRelation: 'sources'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'days_trip_id_fkey'
            columns: ['trip_id']
            isOneToOne: false
            referencedRelation: 'trips'
            referencedColumns: ['id']
          },
        ]
      }
      essentials: {
        Row: {
          code: string | null
          content: string | null
          created_at: string
          deleted_at: string | null
          id: string
          notes: string | null
          sort_order: number
          source_id: string | null
          source_pages: number[] | null
          status: Database['public']['Enums']['item_status']
          title: string
          topic: string | null
          trip_id: string
          updated_at: string
          verification_status: Database['public']['Enums']['verification_status']
          version: number
        }
        ComputedFields: never
        Insert: {
          code?: string | null
          content?: string | null
          created_at?: string
          deleted_at?: string | null
          id?: string
          notes?: string | null
          sort_order?: number
          source_id?: string | null
          source_pages?: number[] | null
          status?: Database['public']['Enums']['item_status']
          title: string
          topic?: string | null
          trip_id: string
          updated_at?: string
          verification_status?: Database['public']['Enums']['verification_status']
          version?: number
        }
        Update: {
          code?: string | null
          content?: string | null
          created_at?: string
          deleted_at?: string | null
          id?: string
          notes?: string | null
          sort_order?: number
          source_id?: string | null
          source_pages?: number[] | null
          status?: Database['public']['Enums']['item_status']
          title?: string
          topic?: string | null
          trip_id?: string
          updated_at?: string
          verification_status?: Database['public']['Enums']['verification_status']
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: 'essentials_source_id_fkey'
            columns: ['source_id']
            isOneToOne: false
            referencedRelation: 'sources'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'essentials_trip_id_fkey'
            columns: ['trip_id']
            isOneToOne: false
            referencedRelation: 'trips'
            referencedColumns: ['id']
          },
        ]
      }
      exchange_rates: {
        Row: {
          as_of: string
          code: string | null
          created_at: string
          currency: string
          deleted_at: string | null
          id: string
          notes: string | null
          rate_to_base: number
          sort_order: number
          source_id: string | null
          source_pages: number[] | null
          status: Database['public']['Enums']['item_status']
          trip_id: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          as_of: string
          code?: string | null
          created_at?: string
          currency: string
          deleted_at?: string | null
          id?: string
          notes?: string | null
          rate_to_base: number
          sort_order?: number
          source_id?: string | null
          source_pages?: number[] | null
          status?: Database['public']['Enums']['item_status']
          trip_id: string
          updated_at?: string
          version?: number
        }
        Update: {
          as_of?: string
          code?: string | null
          created_at?: string
          currency?: string
          deleted_at?: string | null
          id?: string
          notes?: string | null
          rate_to_base?: number
          sort_order?: number
          source_id?: string | null
          source_pages?: number[] | null
          status?: Database['public']['Enums']['item_status']
          trip_id?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: 'exchange_rates_source_id_fkey'
            columns: ['source_id']
            isOneToOne: false
            referencedRelation: 'sources'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'exchange_rates_trip_id_fkey'
            columns: ['trip_id']
            isOneToOne: false
            referencedRelation: 'trips'
            referencedColumns: ['id']
          },
        ]
      }
      itinerary_items: {
        Row: {
          activity_id: string | null
          alternative_to_id: string | null
          attraction_id: string | null
          code: string | null
          covered_by_item_id: string | null
          created_at: string
          day_id: string | null
          deleted_at: string | null
          end_time: string | null
          id: string
          kind: string
          lodging_id: string | null
          map_url: string | null
          notes: string | null
          place_name: string | null
          plan_role: string
          region_id: string | null
          restaurant_id: string | null
          selected_price_id: string | null
          sort_order: number
          source_id: string | null
          source_pages: number[] | null
          start_time: string | null
          status: Database['public']['Enums']['item_status']
          title: string
          transport_id: string | null
          trip_id: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          activity_id?: string | null
          alternative_to_id?: string | null
          attraction_id?: string | null
          code?: string | null
          covered_by_item_id?: string | null
          created_at?: string
          day_id?: string | null
          deleted_at?: string | null
          end_time?: string | null
          id?: string
          kind: string
          lodging_id?: string | null
          map_url?: string | null
          notes?: string | null
          place_name?: string | null
          plan_role?: string
          region_id?: string | null
          restaurant_id?: string | null
          selected_price_id?: string | null
          sort_order?: number
          source_id?: string | null
          source_pages?: number[] | null
          start_time?: string | null
          status?: Database['public']['Enums']['item_status']
          title: string
          transport_id?: string | null
          trip_id: string
          updated_at?: string
          version?: number
        }
        Update: {
          activity_id?: string | null
          alternative_to_id?: string | null
          attraction_id?: string | null
          code?: string | null
          covered_by_item_id?: string | null
          created_at?: string
          day_id?: string | null
          deleted_at?: string | null
          end_time?: string | null
          id?: string
          kind?: string
          lodging_id?: string | null
          map_url?: string | null
          notes?: string | null
          place_name?: string | null
          plan_role?: string
          region_id?: string | null
          restaurant_id?: string | null
          selected_price_id?: string | null
          sort_order?: number
          source_id?: string | null
          source_pages?: number[] | null
          start_time?: string | null
          status?: Database['public']['Enums']['item_status']
          title?: string
          transport_id?: string | null
          trip_id?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: 'itinerary_items_activity_id_fkey'
            columns: ['activity_id']
            isOneToOne: false
            referencedRelation: 'activities'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'itinerary_items_alternative_to_id_fkey'
            columns: ['alternative_to_id']
            isOneToOne: false
            referencedRelation: 'itinerary_items'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'itinerary_items_attraction_id_fkey'
            columns: ['attraction_id']
            isOneToOne: false
            referencedRelation: 'attractions'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'itinerary_items_covered_by_item_id_fkey'
            columns: ['covered_by_item_id']
            isOneToOne: false
            referencedRelation: 'itinerary_items'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'itinerary_items_day_id_fkey'
            columns: ['day_id']
            isOneToOne: false
            referencedRelation: 'days'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'itinerary_items_lodging_id_fkey'
            columns: ['lodging_id']
            isOneToOne: false
            referencedRelation: 'lodgings'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'itinerary_items_region_id_fkey'
            columns: ['region_id']
            isOneToOne: false
            referencedRelation: 'regions'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'itinerary_items_restaurant_id_fkey'
            columns: ['restaurant_id']
            isOneToOne: false
            referencedRelation: 'restaurants'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'itinerary_items_selected_price_id_fkey'
            columns: ['selected_price_id']
            isOneToOne: false
            referencedRelation: 'prices'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'itinerary_items_source_id_fkey'
            columns: ['source_id']
            isOneToOne: false
            referencedRelation: 'sources'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'itinerary_items_transport_id_fkey'
            columns: ['transport_id']
            isOneToOne: false
            referencedRelation: 'transports'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'itinerary_items_trip_id_fkey'
            columns: ['trip_id']
            isOneToOne: false
            referencedRelation: 'trips'
            referencedColumns: ['id']
          },
        ]
      }
      links: {
        Row: {
          category: string | null
          code: string | null
          created_at: string
          deleted_at: string | null
          id: string
          notes: string | null
          region_id: string | null
          sort_order: number
          source_id: string | null
          source_pages: number[] | null
          status: Database['public']['Enums']['item_status']
          title: string
          trip_id: string
          updated_at: string
          url: string
          version: number
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          code?: string | null
          created_at?: string
          deleted_at?: string | null
          id?: string
          notes?: string | null
          region_id?: string | null
          sort_order?: number
          source_id?: string | null
          source_pages?: number[] | null
          status?: Database['public']['Enums']['item_status']
          title: string
          trip_id: string
          updated_at?: string
          url: string
          version?: number
        }
        Update: {
          category?: string | null
          code?: string | null
          created_at?: string
          deleted_at?: string | null
          id?: string
          notes?: string | null
          region_id?: string | null
          sort_order?: number
          source_id?: string | null
          source_pages?: number[] | null
          status?: Database['public']['Enums']['item_status']
          title?: string
          trip_id?: string
          updated_at?: string
          url?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: 'links_region_id_fkey'
            columns: ['region_id']
            isOneToOne: false
            referencedRelation: 'regions'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'links_source_id_fkey'
            columns: ['source_id']
            isOneToOne: false
            referencedRelation: 'sources'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'links_trip_id_fkey'
            columns: ['trip_id']
            isOneToOne: false
            referencedRelation: 'trips'
            referencedColumns: ['id']
          },
        ]
      }
      lodgings: {
        Row: {
          address: string | null
          booking_url: string | null
          breakfast_included: boolean | null
          cancellation_policy: string | null
          check_in: string | null
          check_in_time: string | null
          check_out: string | null
          check_out_time: string | null
          code: string | null
          created_at: string
          deleted_at: string | null
          guests: number | null
          id: string
          map_url: string | null
          name: string
          name_canonical: string | null
          name_original: string | null
          nights: number | null
          notes: string | null
          phone: string | null
          platform: string | null
          region_id: string | null
          room_type: string | null
          rooms: number | null
          sort_order: number
          source_id: string | null
          source_pages: number[] | null
          status: Database['public']['Enums']['item_status']
          trip_id: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          booking_url?: string | null
          breakfast_included?: boolean | null
          cancellation_policy?: string | null
          check_in?: string | null
          check_in_time?: string | null
          check_out?: string | null
          check_out_time?: string | null
          code?: string | null
          created_at?: string
          deleted_at?: string | null
          guests?: number | null
          id?: string
          map_url?: string | null
          name: string
          name_canonical?: string | null
          name_original?: string | null
          nights?: never
          notes?: string | null
          phone?: string | null
          platform?: string | null
          region_id?: string | null
          room_type?: string | null
          rooms?: number | null
          sort_order?: number
          source_id?: string | null
          source_pages?: number[] | null
          status?: Database['public']['Enums']['item_status']
          trip_id: string
          updated_at?: string
          version?: number
        }
        Update: {
          address?: string | null
          booking_url?: string | null
          breakfast_included?: boolean | null
          cancellation_policy?: string | null
          check_in?: string | null
          check_in_time?: string | null
          check_out?: string | null
          check_out_time?: string | null
          code?: string | null
          created_at?: string
          deleted_at?: string | null
          guests?: number | null
          id?: string
          map_url?: string | null
          name?: string
          name_canonical?: string | null
          name_original?: string | null
          nights?: never
          notes?: string | null
          phone?: string | null
          platform?: string | null
          region_id?: string | null
          room_type?: string | null
          rooms?: number | null
          sort_order?: number
          source_id?: string | null
          source_pages?: number[] | null
          status?: Database['public']['Enums']['item_status']
          trip_id?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: 'lodgings_region_id_fkey'
            columns: ['region_id']
            isOneToOne: false
            referencedRelation: 'regions'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'lodgings_source_id_fkey'
            columns: ['source_id']
            isOneToOne: false
            referencedRelation: 'sources'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'lodgings_trip_id_fkey'
            columns: ['trip_id']
            isOneToOne: false
            referencedRelation: 'trips'
            referencedColumns: ['id']
          },
        ]
      }
      prices: {
        Row: {
          activity_id: string | null
          amount: number
          attraction_id: string | null
          code: string | null
          conditions: string | null
          created_at: string
          currency: string
          deleted_at: string | null
          equivalent_of_id: string | null
          essential_id: string | null
          excludes: string | null
          group_size: number | null
          id: string
          includes: string | null
          last_verified_on: string | null
          lodging_id: string | null
          notes: string | null
          option_label: string | null
          original_text: string | null
          price_type: Database['public']['Enums']['price_type']
          product_id: string | null
          quantity: number | null
          quoted_at: string | null
          restaurant_id: string | null
          source_id: string | null
          source_pages: number[] | null
          transport_id: string | null
          trip_id: string
          unit: Database['public']['Enums']['price_unit']
          updated_at: string
          valid_from: string | null
          valid_to: string | null
          vendor_id: string | null
          verification_status: Database['public']['Enums']['verification_status']
          version: number
        }
        ComputedFields: never
        Insert: {
          activity_id?: string | null
          amount: number
          attraction_id?: string | null
          code?: string | null
          conditions?: string | null
          created_at?: string
          currency: string
          deleted_at?: string | null
          equivalent_of_id?: string | null
          essential_id?: string | null
          excludes?: string | null
          group_size?: number | null
          id?: string
          includes?: string | null
          last_verified_on?: string | null
          lodging_id?: string | null
          notes?: string | null
          option_label?: string | null
          original_text?: string | null
          price_type: Database['public']['Enums']['price_type']
          product_id?: string | null
          quantity?: number | null
          quoted_at?: string | null
          restaurant_id?: string | null
          source_id?: string | null
          source_pages?: number[] | null
          transport_id?: string | null
          trip_id: string
          unit: Database['public']['Enums']['price_unit']
          updated_at?: string
          valid_from?: string | null
          valid_to?: string | null
          vendor_id?: string | null
          verification_status?: Database['public']['Enums']['verification_status']
          version?: number
        }
        Update: {
          activity_id?: string | null
          amount?: number
          attraction_id?: string | null
          code?: string | null
          conditions?: string | null
          created_at?: string
          currency?: string
          deleted_at?: string | null
          equivalent_of_id?: string | null
          essential_id?: string | null
          excludes?: string | null
          group_size?: number | null
          id?: string
          includes?: string | null
          last_verified_on?: string | null
          lodging_id?: string | null
          notes?: string | null
          option_label?: string | null
          original_text?: string | null
          price_type?: Database['public']['Enums']['price_type']
          product_id?: string | null
          quantity?: number | null
          quoted_at?: string | null
          restaurant_id?: string | null
          source_id?: string | null
          source_pages?: number[] | null
          transport_id?: string | null
          trip_id?: string
          unit?: Database['public']['Enums']['price_unit']
          updated_at?: string
          valid_from?: string | null
          valid_to?: string | null
          vendor_id?: string | null
          verification_status?: Database['public']['Enums']['verification_status']
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: 'prices_activity_id_fkey'
            columns: ['activity_id']
            isOneToOne: false
            referencedRelation: 'activities'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'prices_attraction_id_fkey'
            columns: ['attraction_id']
            isOneToOne: false
            referencedRelation: 'attractions'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'prices_equivalent_of_id_fkey'
            columns: ['equivalent_of_id']
            isOneToOne: false
            referencedRelation: 'prices'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'prices_essential_id_fkey'
            columns: ['essential_id']
            isOneToOne: false
            referencedRelation: 'essentials'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'prices_lodging_id_fkey'
            columns: ['lodging_id']
            isOneToOne: false
            referencedRelation: 'lodgings'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'prices_product_id_fkey'
            columns: ['product_id']
            isOneToOne: false
            referencedRelation: 'products'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'prices_restaurant_id_fkey'
            columns: ['restaurant_id']
            isOneToOne: false
            referencedRelation: 'restaurants'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'prices_source_id_fkey'
            columns: ['source_id']
            isOneToOne: false
            referencedRelation: 'sources'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'prices_transport_id_fkey'
            columns: ['transport_id']
            isOneToOne: false
            referencedRelation: 'transports'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'prices_trip_id_fkey'
            columns: ['trip_id']
            isOneToOne: false
            referencedRelation: 'trips'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'prices_vendor_id_fkey'
            columns: ['vendor_id']
            isOneToOne: false
            referencedRelation: 'vendors'
            referencedColumns: ['id']
          },
        ]
      }
      products: {
        Row: {
          category: string | null
          code: string | null
          created_at: string
          deleted_at: string | null
          id: string
          name: string
          notes: string | null
          region_id: string | null
          sort_order: number
          source_id: string | null
          source_pages: number[] | null
          status: Database['public']['Enums']['item_status']
          store: string | null
          trip_id: string
          updated_at: string
          url: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          code?: string | null
          created_at?: string
          deleted_at?: string | null
          id?: string
          name: string
          notes?: string | null
          region_id?: string | null
          sort_order?: number
          source_id?: string | null
          source_pages?: number[] | null
          status?: Database['public']['Enums']['item_status']
          store?: string | null
          trip_id: string
          updated_at?: string
          url?: string | null
          version?: number
        }
        Update: {
          category?: string | null
          code?: string | null
          created_at?: string
          deleted_at?: string | null
          id?: string
          name?: string
          notes?: string | null
          region_id?: string | null
          sort_order?: number
          source_id?: string | null
          source_pages?: number[] | null
          status?: Database['public']['Enums']['item_status']
          store?: string | null
          trip_id?: string
          updated_at?: string
          url?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: 'products_region_id_fkey'
            columns: ['region_id']
            isOneToOne: false
            referencedRelation: 'regions'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'products_source_id_fkey'
            columns: ['source_id']
            isOneToOne: false
            referencedRelation: 'sources'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'products_trip_id_fkey'
            columns: ['trip_id']
            isOneToOne: false
            referencedRelation: 'trips'
            referencedColumns: ['id']
          },
        ]
      }
      regions: {
        Row: {
          code: string
          created_at: string
          deleted_at: string | null
          id: string
          name_en: string | null
          name_zh: string | null
          notes: string | null
          sort_order: number
          source_id: string | null
          source_pages: number[] | null
          trip_id: string
          updated_at: string
          version: number
          visit_status: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          name_en?: string | null
          name_zh?: string | null
          notes?: string | null
          sort_order?: number
          source_id?: string | null
          source_pages?: number[] | null
          trip_id: string
          updated_at?: string
          version?: number
          visit_status?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          name_en?: string | null
          name_zh?: string | null
          notes?: string | null
          sort_order?: number
          source_id?: string | null
          source_pages?: number[] | null
          trip_id?: string
          updated_at?: string
          version?: number
          visit_status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'regions_source_id_fkey'
            columns: ['source_id']
            isOneToOne: false
            referencedRelation: 'sources'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'regions_trip_id_fkey'
            columns: ['trip_id']
            isOneToOne: false
            referencedRelation: 'trips'
            referencedColumns: ['id']
          },
        ]
      }
      restaurants: {
        Row: {
          address: string | null
          code: string | null
          created_at: string
          cuisine: string | null
          deleted_at: string | null
          id: string
          map_url: string | null
          menu_attachment_ids: string[] | null
          name_en: string | null
          name_original: string | null
          name_zh: string | null
          notes: string | null
          opening_hours: string | null
          recommended_dishes: string[] | null
          region_id: string | null
          sort_order: number
          source_id: string | null
          source_pages: number[] | null
          status: Database['public']['Enums']['item_status']
          trip_id: string
          updated_at: string
          verification_status: Database['public']['Enums']['verification_status']
          version: number
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          code?: string | null
          created_at?: string
          cuisine?: string | null
          deleted_at?: string | null
          id?: string
          map_url?: string | null
          menu_attachment_ids?: string[] | null
          name_en?: string | null
          name_original?: string | null
          name_zh?: string | null
          notes?: string | null
          opening_hours?: string | null
          recommended_dishes?: string[] | null
          region_id?: string | null
          sort_order?: number
          source_id?: string | null
          source_pages?: number[] | null
          status?: Database['public']['Enums']['item_status']
          trip_id: string
          updated_at?: string
          verification_status?: Database['public']['Enums']['verification_status']
          version?: number
        }
        Update: {
          address?: string | null
          code?: string | null
          created_at?: string
          cuisine?: string | null
          deleted_at?: string | null
          id?: string
          map_url?: string | null
          menu_attachment_ids?: string[] | null
          name_en?: string | null
          name_original?: string | null
          name_zh?: string | null
          notes?: string | null
          opening_hours?: string | null
          recommended_dishes?: string[] | null
          region_id?: string | null
          sort_order?: number
          source_id?: string | null
          source_pages?: number[] | null
          status?: Database['public']['Enums']['item_status']
          trip_id?: string
          updated_at?: string
          verification_status?: Database['public']['Enums']['verification_status']
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: 'restaurants_region_id_fkey'
            columns: ['region_id']
            isOneToOne: false
            referencedRelation: 'regions'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'restaurants_source_id_fkey'
            columns: ['source_id']
            isOneToOne: false
            referencedRelation: 'sources'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'restaurants_trip_id_fkey'
            columns: ['trip_id']
            isOneToOne: false
            referencedRelation: 'trips'
            referencedColumns: ['id']
          },
        ]
      }
      revisions: {
        Row: {
          changed_at: string
          id: number
          new_data: Json | null
          old_data: Json | null
          op: string
          row_id: string
          row_version: number | null
          table_name: string
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          id?: never
          new_data?: Json | null
          old_data?: Json | null
          op: string
          row_id: string
          row_version?: number | null
          table_name: string
        }
        Update: {
          changed_at?: string
          id?: never
          new_data?: Json | null
          old_data?: Json | null
          op?: string
          row_id?: string
          row_version?: number | null
          table_name?: string
        }
        Relationships: []
      }
      source_links: {
        Row: {
          code: string | null
          created_at: string
          deleted_at: string | null
          id: string
          note: string | null
          notes: string | null
          pages: number[] | null
          ref_id: string
          ref_table: string
          sort_order: number
          source_id: string
          source_pages: number[] | null
          status: Database['public']['Enums']['item_status']
          trip_id: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          code?: string | null
          created_at?: string
          deleted_at?: string | null
          id?: string
          note?: string | null
          notes?: string | null
          pages?: number[] | null
          ref_id: string
          ref_table: string
          sort_order?: number
          source_id: string
          source_pages?: number[] | null
          status?: Database['public']['Enums']['item_status']
          trip_id: string
          updated_at?: string
          version?: number
        }
        Update: {
          code?: string | null
          created_at?: string
          deleted_at?: string | null
          id?: string
          note?: string | null
          notes?: string | null
          pages?: number[] | null
          ref_id?: string
          ref_table?: string
          sort_order?: number
          source_id?: string
          source_pages?: number[] | null
          status?: Database['public']['Enums']['item_status']
          trip_id?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: 'source_links_source_id_fkey'
            columns: ['source_id']
            isOneToOne: false
            referencedRelation: 'sources'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'source_links_trip_id_fkey'
            columns: ['trip_id']
            isOneToOne: false
            referencedRelation: 'trips'
            referencedColumns: ['id']
          },
        ]
      }
      sources: {
        Row: {
          attachment_id: string | null
          author: string | null
          code: string
          created_at: string
          deleted_at: string | null
          description: string | null
          id: string
          imported_on: string | null
          kind: Database['public']['Enums']['source_kind']
          notes: string | null
          original_filename: string | null
          page_count: number | null
          published_at: string | null
          redistribution: string
          region_ids: string[] | null
          sha256: string | null
          sort_order: number
          source_id: string | null
          source_pages: number[] | null
          status: Database['public']['Enums']['item_status']
          title: string
          trip_id: string
          updated_at: string
          url: string | null
          verification_status: Database['public']['Enums']['verification_status']
          version: number
        }
        ComputedFields: never
        Insert: {
          attachment_id?: string | null
          author?: string | null
          code: string
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          id?: string
          imported_on?: string | null
          kind: Database['public']['Enums']['source_kind']
          notes?: string | null
          original_filename?: string | null
          page_count?: number | null
          published_at?: string | null
          redistribution?: string
          region_ids?: string[] | null
          sha256?: string | null
          sort_order?: number
          source_id?: string | null
          source_pages?: number[] | null
          status?: Database['public']['Enums']['item_status']
          title: string
          trip_id: string
          updated_at?: string
          url?: string | null
          verification_status?: Database['public']['Enums']['verification_status']
          version?: number
        }
        Update: {
          attachment_id?: string | null
          author?: string | null
          code?: string
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          id?: string
          imported_on?: string | null
          kind?: Database['public']['Enums']['source_kind']
          notes?: string | null
          original_filename?: string | null
          page_count?: number | null
          published_at?: string | null
          redistribution?: string
          region_ids?: string[] | null
          sha256?: string | null
          sort_order?: number
          source_id?: string | null
          source_pages?: number[] | null
          status?: Database['public']['Enums']['item_status']
          title?: string
          trip_id?: string
          updated_at?: string
          url?: string | null
          verification_status?: Database['public']['Enums']['verification_status']
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: 'sources_attachment_id_fkey'
            columns: ['attachment_id']
            isOneToOne: false
            referencedRelation: 'attachments'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'sources_source_id_fkey'
            columns: ['source_id']
            isOneToOne: false
            referencedRelation: 'sources'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'sources_trip_id_fkey'
            columns: ['trip_id']
            isOneToOne: false
            referencedRelation: 'trips'
            referencedColumns: ['id']
          },
        ]
      }
      transports: {
        Row: {
          alternative_to_id: string | null
          arrive_date: string | null
          arrive_time: string | null
          arrive_tz: string | null
          booking_url: string | null
          code: string | null
          created_at: string
          deleted_at: string | null
          depart_date: string | null
          depart_time: string | null
          depart_tz: string | null
          duration_minutes: number | null
          duration_text: string | null
          from_place: string | null
          from_region_id: string | null
          from_station: string | null
          id: string
          intermediate_stops: string[] | null
          is_overnight: boolean | null
          is_round_trip: boolean | null
          luggage_allowance: string | null
          mode: Database['public']['Enums']['transport_mode'] | null
          notes: string | null
          operator: string | null
          plan_role: string
          service_number: string | null
          sort_order: number
          source_id: string | null
          source_pages: number[] | null
          status: Database['public']['Enums']['item_status']
          ticket_class: string | null
          to_place: string | null
          to_region_id: string | null
          to_station: string | null
          trip_id: string
          updated_at: string
          vendor_id: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          alternative_to_id?: string | null
          arrive_date?: string | null
          arrive_time?: string | null
          arrive_tz?: string | null
          booking_url?: string | null
          code?: string | null
          created_at?: string
          deleted_at?: string | null
          depart_date?: string | null
          depart_time?: string | null
          depart_tz?: string | null
          duration_minutes?: number | null
          duration_text?: string | null
          from_place?: string | null
          from_region_id?: string | null
          from_station?: string | null
          id?: string
          intermediate_stops?: string[] | null
          is_overnight?: boolean | null
          is_round_trip?: boolean | null
          luggage_allowance?: string | null
          mode?: Database['public']['Enums']['transport_mode'] | null
          notes?: string | null
          operator?: string | null
          plan_role?: string
          service_number?: string | null
          sort_order?: number
          source_id?: string | null
          source_pages?: number[] | null
          status?: Database['public']['Enums']['item_status']
          ticket_class?: string | null
          to_place?: string | null
          to_region_id?: string | null
          to_station?: string | null
          trip_id: string
          updated_at?: string
          vendor_id?: string | null
          version?: number
        }
        Update: {
          alternative_to_id?: string | null
          arrive_date?: string | null
          arrive_time?: string | null
          arrive_tz?: string | null
          booking_url?: string | null
          code?: string | null
          created_at?: string
          deleted_at?: string | null
          depart_date?: string | null
          depart_time?: string | null
          depart_tz?: string | null
          duration_minutes?: number | null
          duration_text?: string | null
          from_place?: string | null
          from_region_id?: string | null
          from_station?: string | null
          id?: string
          intermediate_stops?: string[] | null
          is_overnight?: boolean | null
          is_round_trip?: boolean | null
          luggage_allowance?: string | null
          mode?: Database['public']['Enums']['transport_mode'] | null
          notes?: string | null
          operator?: string | null
          plan_role?: string
          service_number?: string | null
          sort_order?: number
          source_id?: string | null
          source_pages?: number[] | null
          status?: Database['public']['Enums']['item_status']
          ticket_class?: string | null
          to_place?: string | null
          to_region_id?: string | null
          to_station?: string | null
          trip_id?: string
          updated_at?: string
          vendor_id?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: 'transports_alternative_to_id_fkey'
            columns: ['alternative_to_id']
            isOneToOne: false
            referencedRelation: 'transports'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'transports_from_region_id_fkey'
            columns: ['from_region_id']
            isOneToOne: false
            referencedRelation: 'regions'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'transports_source_id_fkey'
            columns: ['source_id']
            isOneToOne: false
            referencedRelation: 'sources'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'transports_to_region_id_fkey'
            columns: ['to_region_id']
            isOneToOne: false
            referencedRelation: 'regions'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'transports_trip_id_fkey'
            columns: ['trip_id']
            isOneToOne: false
            referencedRelation: 'trips'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'transports_vendor_id_fkey'
            columns: ['vendor_id']
            isOneToOne: false
            referencedRelation: 'vendors'
            referencedColumns: ['id']
          },
        ]
      }
      trips: {
        Row: {
          base_currency: string
          code: string | null
          created_at: string
          deleted_at: string | null
          departure_local_time: string | null
          departure_place: string | null
          departure_tz: string | null
          destination: string | null
          end_date: string | null
          id: string
          notes: string | null
          sort_order: number
          source_id: string | null
          source_pages: number[] | null
          start_date: string | null
          status: Database['public']['Enums']['item_status']
          supported_currencies: string[]
          timezone: string
          title: string
          travelers_count: number | null
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          base_currency: string
          code?: string | null
          created_at?: string
          deleted_at?: string | null
          departure_local_time?: string | null
          departure_place?: string | null
          departure_tz?: string | null
          destination?: string | null
          end_date?: string | null
          id?: string
          notes?: string | null
          sort_order?: number
          source_id?: string | null
          source_pages?: number[] | null
          start_date?: string | null
          status?: Database['public']['Enums']['item_status']
          supported_currencies: string[]
          timezone?: string
          title: string
          travelers_count?: number | null
          updated_at?: string
          version?: number
        }
        Update: {
          base_currency?: string
          code?: string | null
          created_at?: string
          deleted_at?: string | null
          departure_local_time?: string | null
          departure_place?: string | null
          departure_tz?: string | null
          destination?: string | null
          end_date?: string | null
          id?: string
          notes?: string | null
          sort_order?: number
          source_id?: string | null
          source_pages?: number[] | null
          start_date?: string | null
          status?: Database['public']['Enums']['item_status']
          supported_currencies?: string[]
          timezone?: string
          title?: string
          travelers_count?: number | null
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: 'trips_source_id_fkey'
            columns: ['source_id']
            isOneToOne: false
            referencedRelation: 'sources'
            referencedColumns: ['id']
          },
        ]
      }
      vendors: {
        Row: {
          code: string | null
          contact_person: string | null
          contact_publishable: boolean
          contact_verification: Database['public']['Enums']['verification_status']
          created_at: string
          deleted_at: string | null
          email: string | null
          id: string
          last_contacted_on: string | null
          last_verified_on: string | null
          name: string
          negotiation_notes: string | null
          notes: string | null
          phone: string | null
          service_region_ids: string[] | null
          services: string | null
          sort_order: number
          source_id: string | null
          source_pages: number[] | null
          status: Database['public']['Enums']['item_status']
          trip_id: string
          updated_at: string
          version: number
          website: string | null
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          code?: string | null
          contact_person?: string | null
          contact_publishable?: boolean
          contact_verification?: Database['public']['Enums']['verification_status']
          created_at?: string
          deleted_at?: string | null
          email?: string | null
          id?: string
          last_contacted_on?: string | null
          last_verified_on?: string | null
          name: string
          negotiation_notes?: string | null
          notes?: string | null
          phone?: string | null
          service_region_ids?: string[] | null
          services?: string | null
          sort_order?: number
          source_id?: string | null
          source_pages?: number[] | null
          status?: Database['public']['Enums']['item_status']
          trip_id: string
          updated_at?: string
          version?: number
          website?: string | null
          whatsapp?: string | null
        }
        Update: {
          code?: string | null
          contact_person?: string | null
          contact_publishable?: boolean
          contact_verification?: Database['public']['Enums']['verification_status']
          created_at?: string
          deleted_at?: string | null
          email?: string | null
          id?: string
          last_contacted_on?: string | null
          last_verified_on?: string | null
          name?: string
          negotiation_notes?: string | null
          notes?: string | null
          phone?: string | null
          service_region_ids?: string[] | null
          services?: string | null
          sort_order?: number
          source_id?: string | null
          source_pages?: number[] | null
          status?: Database['public']['Enums']['item_status']
          trip_id?: string
          updated_at?: string
          version?: number
          website?: string | null
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'vendors_source_id_fkey'
            columns: ['source_id']
            isOneToOne: false
            referencedRelation: 'sources'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'vendors_trip_id_fkey'
            columns: ['trip_id']
            isOneToOne: false
            referencedRelation: 'trips'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      restore_revision: { Args: { p_revision_id: number }; Returns: Json }
    }
    Enums: {
      item_status: 'candidate' | 'tentative' | 'planned' | 'booked' | 'done' | 'cancelled'
      price_type:
        | 'historical_reference'
        | 'estimate'
        | 'latest_quote'
        | 'negotiated'
        | 'official'
        | 'actual_paid'
      price_unit:
        | 'per_person'
        | 'per_person_night'
        | 'per_room_night'
        | 'per_room_stay'
        | 'per_vehicle'
        | 'per_boat'
        | 'per_ride'
        | 'per_group'
        | 'per_item'
        | 'per_hour'
        | 'total'
        | 'unknown'
      source_kind:
        | 'organizer_itinerary'
        | 'pdf'
        | 'web'
        | 'screenshot'
        | 'flight_confirmation'
        | 'hotel_quote'
        | 'timetable'
        | 'whatsapp_quote'
        | 'official_site'
        | 'email'
        | 'manual'
        | 'other'
      transport_mode:
        | 'flight'
        | 'train'
        | 'bus'
        | 'private_car'
        | 'taxi'
        | 'cruise'
        | 'ferry'
        | 'tour_vehicle'
        | 'walk'
        | 'other'
      verification_status: 'unverified' | 'verified' | 'outdated' | 'disputed'
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      item_status: ['candidate', 'tentative', 'planned', 'booked', 'done', 'cancelled'],
      price_type: [
        'historical_reference',
        'estimate',
        'latest_quote',
        'negotiated',
        'official',
        'actual_paid',
      ],
      price_unit: [
        'per_person',
        'per_person_night',
        'per_room_night',
        'per_room_stay',
        'per_vehicle',
        'per_boat',
        'per_ride',
        'per_group',
        'per_item',
        'per_hour',
        'total',
        'unknown',
      ],
      source_kind: [
        'organizer_itinerary',
        'pdf',
        'web',
        'screenshot',
        'flight_confirmation',
        'hotel_quote',
        'timetable',
        'whatsapp_quote',
        'official_site',
        'email',
        'manual',
        'other',
      ],
      transport_mode: [
        'flight',
        'train',
        'bus',
        'private_car',
        'taxi',
        'cruise',
        'ferry',
        'tour_vehicle',
        'walk',
        'other',
      ],
      verification_status: ['unverified', 'verified', 'outdated', 'disputed'],
    },
  },
} as const
