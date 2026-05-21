"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { useAuth } from "@/context/AuthContext";

interface TestResult {
  name: string;
  status: "ok" | "error" | "pending";
  detail: string;
}

export default function TestConexionPage() {
  const { user, loading: authLoading } = useAuth();
  const [results, setResults] = useState<TestResult[]>([]);
  const [running, setRunning] = useState(false);

  const runTests = async () => {
    setRunning(true);
    setResults([]);
    const tests: TestResult[] = [];

    // 1. Rutas
    try {
      const { data, error } = await supabase
        .from("routes")
        .select("route_number, name")
        .limit(4);
      if (error) throw error;
      tests.push({
        name: "Tabla routes",
        status: "ok",
        detail: `${data?.length ?? 0} rutas: ${data?.map((r) => r.route_number).join(", ")}`,
      });
    } catch (e) {
      tests.push({ name: "Tabla routes", status: "error", detail: String(e) });
    }
    setResults([...tests]);

    // 2. GPS positions
    try {
      const { data, error } = await supabase
        .from("gps_positions")
        .select("unit_id, lat, lng, speed_kmh, recorded_at")
        .order("recorded_at", { ascending: false })
        .limit(3);
      if (error) throw error;
      tests.push({
        name: "Tabla gps_positions",
        status: "ok",
        detail: `${data?.length ?? 0} pings recientes`,
      });
    } catch (e) {
      tests.push({ name: "Tabla gps_positions", status: "error", detail: String(e) });
    }
    setResults([...tests]);

    // 3. Trips activos
    try {
      const { data, error } = await supabase
        .from("trips")
        .select("id, status")
        .eq("status", "active");
      if (error) throw error;
      tests.push({
        name: "Trips activos",
        status: "ok",
        detail: `${data?.length ?? 0} viajes en curso`,
      });
    } catch (e) {
      tests.push({ name: "Trips activos", status: "error", detail: String(e) });
    }
    setResults([...tests]);

    // 4. Stops via route_stops
    try {
      const { data, error } = await supabase
        .from("route_stops")
        .select("sequence, stops(name)")
        .limit(3);
      if (error) throw error;
      tests.push({
        name: "Paradas (route_stops + stops)",
        status: "ok",
        detail: `${data?.length ?? 0} registros`,
      });
    } catch (e) {
      tests.push({ name: "Paradas (route_stops + stops)", status: "error", detail: String(e) });
    }
    setResults([...tests]);

    // 5. Auth
    try {
      const { data: { session }, error } = await supabase.auth.getSession();
      if (error) throw error;
      tests.push({
        name: "Auth session",
        status: "ok",
        detail: session ? `Sesión activa — ${session.user.email}` : "Sin sesión (normal si no estás logueado)",
      });
    } catch (e) {
      tests.push({ name: "Auth session", status: "error", detail: String(e) });
    }
    setResults([...tests]);

    // 6. Realtime
    try {
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error("timeout")), 4000);
        const ch = supabase.channel("test-realtime").subscribe((status) => {
          if (status === "SUBSCRIBED") {
            clearTimeout(timeout);
            supabase.removeChannel(ch);
            resolve();
          }
        });
      });
      tests.push({ name: "Realtime WebSocket", status: "ok", detail: "Conexión establecida" });
    } catch {
      tests.push({ name: "Realtime WebSocket", status: "error", detail: "No se pudo conectar" });
    }
    setResults([...tests]);

    setRunning(false);
  };

  useEffect(() => {
    if (!authLoading) runTests();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading]);

  const statusColor = (s: TestResult["status"]) =>
    s === "ok" ? "#1b6b43" : s === "error" ? "#ba1a1a" : "#c66b00";
  const statusBg = (s: TestResult["status"]) =>
    s === "ok" ? "#d7f4e3" : s === "error" ? "#ffdad6" : "#ffefd3";
  const statusLabel = (s: TestResult["status"]) =>
    s === "ok" ? "✓ OK" : s === "error" ? "✗ Error" : "⚠ Info";

  return (
    <div className="min-h-full bg-[#f9f9fc] p-6">
      <div className="max-w-lg mx-auto">
        <h1 className="text-2xl font-bold text-[#1a1c1e] mb-1">Test de Conexión</h1>
        <p className="text-[#4d4356] text-sm mb-6">Verifica el schema real de Supabase</p>

        <div className="bg-white border border-[#cfc2d9] rounded-xl p-4 mb-6">
          <p className="text-xs font-semibold text-[#4d4356] uppercase tracking-wider mb-2">Auth</p>
          {authLoading ? (
            <p className="text-sm text-[#7e7388]">Cargando...</p>
          ) : user ? (
            <p className="text-sm font-semibold text-[#1a1c1e]">{user.email}</p>
          ) : (
            <p className="text-sm text-[#7e7388]">Sin sesión</p>
          )}
        </div>

        <div className="space-y-3 mb-6">
          {results.map((r, i) => (
            <div key={i} className="bg-white border border-[#cfc2d9] rounded-xl p-4">
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-semibold text-[#1a1c1e]">{r.name}</p>
                <span
                  className="text-xs font-bold px-2 py-0.5 rounded-full shrink-0"
                  style={{ color: statusColor(r.status), background: statusBg(r.status) }}
                >
                  {statusLabel(r.status)}
                </span>
              </div>
              <p className="text-xs text-[#4d4356] mt-1">{r.detail}</p>
            </div>
          ))}
          {running && results.length < 6 && (
            <div className="bg-white border border-[#cfc2d9] rounded-xl p-4 animate-pulse">
              <div className="h-4 bg-[#eeeef0] rounded w-1/2" />
            </div>
          )}
        </div>

        <button
          onClick={runTests}
          disabled={running || authLoading}
          className="w-full py-4 rounded-xl font-bold text-white transition-all active:scale-95 disabled:opacity-60"
          style={{ background: "#6e00c7" }}
        >
          {running ? "Ejecutando..." : "Volver a ejecutar"}
        </button>

        <div className="mt-4 flex gap-3">
          <a href="/login" className="flex-1 py-3 rounded-xl font-semibold text-center text-sm text-[#6e00c7] border border-[#6e00c7] hover:bg-[#f3eeff] transition-colors">Login</a>
          <a href="/pasajero" className="flex-1 py-3 rounded-xl font-semibold text-center text-sm text-[#6e00c7] border border-[#6e00c7] hover:bg-[#f3eeff] transition-colors">App</a>
        </div>
      </div>
    </div>
  );
}
