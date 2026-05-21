#!/bin/bash
# Uso: SUPABASE_ACCESS_TOKEN=<tu_token> ./scripts/sync-types.sh
# Genera los tipos TypeScript desde el schema real de Supabase

set -e

PROJECT_ID="${SUPABASE_PROJECT_ID:-mconvzcrdkgvoeifbykd}"
OUTPUT="src/lib/supabase/types.ts"

if [ -z "$SUPABASE_ACCESS_TOKEN" ]; then
  echo "Error: define SUPABASE_ACCESS_TOKEN antes de correr este script"
  echo "  export SUPABASE_ACCESS_TOKEN=sbp_..."
  exit 1
fi

echo "Generando tipos desde proyecto $PROJECT_ID..."

SUPABASE_ACCESS_TOKEN=$SUPABASE_ACCESS_TOKEN npx supabase gen types typescript \
  --project-id "$PROJECT_ID" > "$OUTPUT"

# Agregar los type aliases al final del archivo generado
cat >> "$OUTPUT" << 'EOF'

// Type aliases para uso conveniente en el frontend
export type Profile = Database['public']['Tables']['profiles']['Row']
export type Route = Database['public']['Tables']['routes']['Row']
export type Stop = Database['public']['Tables']['stops']['Row']
export type Unit = Database['public']['Tables']['units']['Row']
export type Trip = Database['public']['Tables']['trips']['Row']
export type TripCheckIn = Database['public']['Tables']['trip_check_ins']['Row']
export type VehicleLocation = Database['public']['Tables']['vehicle_locations']['Row']
export type SafetyReport = Database['public']['Tables']['safety_reports']['Row']
export type Rating = Database['public']['Tables']['ratings']['Row']
export type EmergencyContact = Database['public']['Tables']['emergency_contacts']['Row']
export type FavoriteRoute = Database['public']['Tables']['favorite_routes']['Row']
export type NotificationPreference = Database['public']['Tables']['notification_preferences']['Row']
export type UnitRatingSummary = Database['public']['Views']['unit_rating_summary']['Row']
export type RouteRatingSummary = Database['public']['Views']['route_rating_summary']['Row']
export type UserRole = 'passenger' | 'driver' | 'operator'
EOF

echo "✓ Tipos actualizados en $OUTPUT"
echo ""
echo "Recorda actualizar .env.local si querés cambiar al proyecto nuevo:"
echo "  NEXT_PUBLIC_SUPABASE_URL=https://eplozjblslbgvvpfuxap.supabase.co"
echo "  NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_NSV4tYm56ZFObssgOQv-fg_V2aROsyq"
EOF

chmod +x /home/jeff_23/Rumbo/web/scripts/sync-types.sh