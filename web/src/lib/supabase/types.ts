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
      operators: {
        Row: {
          id: string
          name: string
          tax_id: string | null
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          tax_id?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          tax_id?: string | null
          created_at?: string
        }
        Relationships: []
      }
      routes: {
        Row: {
          id: string
          operator_id: string | null
          route_number: string
          name: string
          origin: string
          destination: string
          frequency_minutes: number
          status: 'on_time' | 'delayed'
          active_buses: number
          rating: number
          waypoints: Json
          active: boolean
          created_at: string
        }
        Insert: {
          id?: string
          operator_id?: string | null
          route_number: string
          name: string
          origin?: string
          destination?: string
          frequency_minutes?: number
          status?: 'on_time' | 'delayed'
          active_buses?: number
          rating?: number
          waypoints?: Json
          active?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          operator_id?: string | null
          route_number?: string
          name?: string
          origin?: string
          destination?: string
          frequency_minutes?: number
          status?: 'on_time' | 'delayed'
          active_buses?: number
          rating?: number
          waypoints?: Json
          active?: boolean
          created_at?: string
        }
        Relationships: []
      }
      stops: {
        Row: {
          id: string
          name: string
          lat: number
          lng: number
          stop_code: string | null
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          lat: number
          lng: number
          stop_code?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          lat?: number
          lng?: number
          stop_code?: string | null
          created_at?: string
        }
        Relationships: []
      }
      route_stops: {
        Row: {
          route_id: string
          stop_id: string
          sequence: number
          scheduled_offset_seconds: number
        }
        Insert: {
          route_id: string
          stop_id: string
          sequence: number
          scheduled_offset_seconds?: number
        }
        Update: {
          route_id?: string
          stop_id?: string
          sequence?: number
          scheduled_offset_seconds?: number
        }
        Relationships: [
          {
            foreignKeyName: "route_stops_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "routes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "route_stops_stop_id_fkey"
            columns: ["stop_id"]
            isOneToOne: false
            referencedRelation: "stops"
            referencedColumns: ["id"]
          },
        ]
      }
      units: {
        Row: {
          id: string
          operator_id: string | null
          unit_number: string
          license_plate: string | null
          created_at: string
        }
        Insert: {
          id?: string
          operator_id?: string | null
          unit_number: string
          license_plate?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          operator_id?: string | null
          unit_number?: string
          license_plate?: string | null
          created_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          id: string
          full_name: string | null
          role: 'passenger' | 'driver' | 'operator'
          created_at: string
        }
        Insert: {
          id: string
          full_name?: string | null
          role?: 'passenger' | 'driver' | 'operator'
          created_at?: string
        }
        Update: {
          id?: string
          full_name?: string | null
          role?: 'passenger' | 'driver' | 'operator'
          created_at?: string
        }
        Relationships: []
      }
      trips: {
        Row: {
          id: string
          route_id: string | null
          unit_id: string | null
          driver_id: string | null
          started_at: string
          ended_at: string | null
          status: 'active' | 'completed' | 'cancelled'
        }
        Insert: {
          id?: string
          route_id?: string | null
          unit_id?: string | null
          driver_id?: string | null
          started_at?: string
          ended_at?: string | null
          status?: 'active' | 'completed' | 'cancelled'
        }
        Update: {
          id?: string
          route_id?: string | null
          unit_id?: string | null
          driver_id?: string | null
          started_at?: string
          ended_at?: string | null
          status?: 'active' | 'completed' | 'cancelled'
        }
        Relationships: [
          {
            foreignKeyName: "trips_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "routes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trips_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      gps_positions: {
        Row: {
          id: number
          trip_id: string | null
          unit_id: string | null
          lat: number
          lng: number
          speed_kmh: number
          heading: number
          recorded_at: string
          received_at: string
        }
        Insert: {
          id?: never
          trip_id?: string | null
          unit_id?: string | null
          lat: number
          lng: number
          speed_kmh?: number
          heading?: number
          recorded_at?: string
          received_at?: string
        }
        Update: {
          id?: never
          trip_id?: string | null
          unit_id?: string | null
          lat?: number
          lng?: number
          speed_kmh?: number
          heading?: number
          recorded_at?: string
          received_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "gps_positions_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gps_positions_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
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
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

// Convenience aliases
export type Operator = Database['public']['Tables']['operators']['Row']
export type DbRoute = Database['public']['Tables']['routes']['Row']
export type Stop = Database['public']['Tables']['stops']['Row']
export type RouteStop = Database['public']['Tables']['route_stops']['Row']
export type Unit = Database['public']['Tables']['units']['Row']
export type Trip = Database['public']['Tables']['trips']['Row']
export type GpsPosition = Database['public']['Tables']['gps_positions']['Row']
export type Profile = Database['public']['Tables']['profiles']['Row']

export type LatLngPoint = { lat: number; lng: number }
