"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import type { Bus } from "@/lib/types";

type GpsRow = {
  unit_id: string | null;
  lat: number;
  lng: number;
  speed_kmh: number;
  heading: number;
  recorded_at: string;
  units: { unit_number: string } | null;
  trips: { route_id: string | null; routes: { route_number: string; name: string; status: string } | null } | null;
};

function rowToBus(row: GpsRow): Bus | null {
  if (!row.unit_id) return null;
  const lastUpdate = new Date(row.recorded_at);
  const staleMs = Date.now() - lastUpdate.getTime();
  const routeStatus = row.trips?.routes?.status;
  const status = staleMs > 30_000 ? "stale" : routeStatus === "delayed" ? "delayed" : "on_time";
  return {
    id: row.unit_id,
    routeNumber: row.units?.unit_number ?? row.unit_id.slice(0, 6),
    routeName: row.trips?.routes?.name ?? "",
    position: { lat: row.lat, lng: row.lng },
    heading: row.heading,
    speed: row.speed_kmh,
    status: status as Bus["status"],
    etaMinutes: Math.max(1, Math.round((1 - Math.min(staleMs / 300_000, 1)) * 15)),
    capacity: "medium",
    lastUpdate,
  };
}

export function useVehicleLocations(routeId?: string) {
  const [vehicles, setVehicles] = useState<Bus[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchLatest() {
      // Trae los últimos 100 pings y deduplica por unit_id en cliente
      let q = supabase
        .from("gps_positions")
        .select("unit_id, lat, lng, speed_kmh, heading, recorded_at, units(unit_number), trips(route_id, routes(route_number, name, status))")
        .order("recorded_at", { ascending: false })
        .limit(100);

      if (routeId) {
        // Filtra pings de viajes de esa ruta
        q = q.eq("trips.route_id", routeId);
      }

      const { data, error } = await q;
      if (error) { setError(error.message); setLoading(false); return; }

      // Deduplicar: quedarse con el ping más reciente por unit_id
      const seen = new Set<string>();
      const latest: Bus[] = [];
      for (const row of data ?? []) {
        if (!row.unit_id || seen.has(row.unit_id)) continue;
        seen.add(row.unit_id);
        const bus = rowToBus(row as GpsRow);
        if (bus) latest.push(bus);
      }

      setVehicles(latest);
      setLoading(false);
    }

    fetchLatest();

    // Realtime: re-fetch cuando llega nuevo ping GPS
    const channel = supabase
      .channel("gps-realtime")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "gps_positions" }, () => {
        fetchLatest();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [routeId]);

  return { vehicles, loading, error };
}
