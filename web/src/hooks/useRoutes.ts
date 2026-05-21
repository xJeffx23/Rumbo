"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import type { Route } from "@/lib/types";
import type { LatLngPoint } from "@/lib/supabase/types";

export function useRoutes() {
  const [routes, setRoutes] = useState<Route[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetch() {
      const { data, error } = await supabase
        .from("routes")
        .select("id, route_number, name, origin, destination, frequency_minutes, status, active_buses, rating, waypoints")
        .eq("active", true)
        .order("route_number");

      if (error) { setError(error.message); setLoading(false); return; }

      const mapped: Route[] = (data ?? []).map((r) => {
        const waypoints = (Array.isArray(r.waypoints) ? r.waypoints : []) as LatLngPoint[];
        return {
          id: r.id,
          number: r.route_number,
          name: r.name,
          origin: r.origin,
          destination: r.destination,
          waypoints,
          stops: [],
          frequency: r.frequency_minutes,
          status: r.status as Route["status"],
          activeBuses: r.active_buses,
          rating: Number(r.rating),
        };
      });

      setRoutes(mapped);
      setLoading(false);
    }

    fetch();
  }, []);

  return { routes, loading, error };
}
