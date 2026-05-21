"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import {
  Radio,
  MapPin,
  Battery,
  Wifi,
  WifiOff,
  ChevronDown,
  Bus,
  AlertTriangle,
  CheckCircle2,
  ArrowLeft,
  LogIn,
} from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { useAuth } from "@/context/AuthContext";
import { useRoutes } from "@/hooks/useRoutes";
import type { Unit } from "@/lib/supabase/types";

type LivePos = { lat: number; lng: number; speed: number; heading: number };

export default function ConductorPage() {
  const { user, loading: authLoading } = useAuth();
  const { routes, loading: loadingRoutes } = useRoutes();

  const [units, setUnits] = useState<Unit[]>([]);
  const [loadingUnits, setLoadingUnits] = useState(true);

  const [tracking, setTracking] = useState(false);
  const [selectedRouteId, setSelectedRouteId] = useState<string>("");
  const [selectedUnitId, setSelectedUnitId] = useState<string>("");
  const [activeTripId, setActiveTripId] = useState<string | null>(null);

  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [transmissions, setTransmissions] = useState(0);
  const [connected, setConnected] = useState(true);
  const [battery, setBattery] = useState(78);
  const [position, setPosition] = useState<{ lat: number; lng: number } | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const elapsedRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const latestPosRef = useRef<LivePos | null>(null);

  useEffect(() => {
    supabase
      .from("units")
      .select("*")
      .order("unit_number")
      .then(({ data }) => {
        setUnits(data ?? []);
        setLoadingUnits(false);
      });
  }, []);

  // Set defaults when data loads
  useEffect(() => {
    if (routes.length > 0 && !selectedRouteId) setSelectedRouteId(routes[0].id);
  }, [routes, selectedRouteId]);

  useEffect(() => {
    if (units.length > 0 && !selectedUnitId) setSelectedUnitId(units[0].id);
  }, [units, selectedUnitId]);

  // Wake lock
  useEffect(() => {
    if (!tracking) { wakeLockRef.current?.release().catch(() => {}); return; }
    if ("wakeLock" in navigator) {
      navigator.wakeLock.request("screen").then((lock) => { wakeLockRef.current = lock; }).catch(() => {});
    }
    return () => { wakeLockRef.current?.release().catch(() => {}); };
  }, [tracking]);

  // Battery drain simulation
  useEffect(() => {
    if (!tracking) return;
    const t = setInterval(() => setBattery((b) => Math.max(0, b - 0.1)), 60000);
    return () => clearInterval(t);
  }, [tracking]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null) navigator.geolocation.clearWatch(watchIdRef.current);
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (elapsedRef.current) clearInterval(elapsedRef.current);
    };
  }, []);

  const insertGpsPosition = useCallback(async (tripId: string, unitId: string, pos: LivePos) => {
    const { error } = await supabase.from("gps_positions").insert({
      trip_id: tripId,
      unit_id: unitId,
      lat: pos.lat,
      lng: pos.lng,
      speed_kmh: pos.speed,
      heading: pos.heading,
    });
    setConnected(!error);
    if (!error) setTransmissions((t) => t + 1);
  }, []);

  const startTracking = useCallback(async () => {
    if (!user) { setError("Debes iniciar sesión para transmitir."); return; }
    if (!selectedRouteId || !selectedUnitId) { setError("Selecciona ruta y unidad."); return; }
    setError(null);

    // Create trip in Supabase
    const { data: trip, error: tripErr } = await supabase
      .from("trips")
      .insert({
        route_id: selectedRouteId,
        unit_id: selectedUnitId,
        driver_id: user.id,
        status: "active",
      })
      .select("id")
      .single();

    if (tripErr || !trip) {
      setError(tripErr?.message ?? "No se pudo crear el viaje.");
      return;
    }

    const tripId = trip.id;
    setActiveTripId(tripId);
    setTracking(true);
    setTransmissions(0);
    setElapsed(0);

    // Watch real GPS
    if (navigator.geolocation) {
      watchIdRef.current = navigator.geolocation.watchPosition(
        (pos) => {
          const livePos: LivePos = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            speed: pos.coords.speed != null ? Math.round(pos.coords.speed * 3.6) : 0,
            heading: pos.coords.heading ?? 0,
          };
          latestPosRef.current = livePos;
          setPosition({ lat: livePos.lat, lng: livePos.lng });
          setGpsAccuracy(Math.round(pos.coords.accuracy));
        },
        () => {
          // GPS not available — seed a simulated starting position
          if (!latestPosRef.current) {
            latestPosRef.current = {
              lat: 9.9281,
              lng: -84.0907,
              speed: 0,
              heading: 0,
            };
          }
        },
        { enableHighAccuracy: true, maximumAge: 5000 }
      );
    }

    // Transmit to Supabase every 10 seconds
    intervalRef.current = setInterval(async () => {
      let pos = latestPosRef.current;
      if (!pos) {
        // Full simulation fallback
        pos = {
          lat: 9.9281 + (Math.random() - 0.5) * 0.01,
          lng: -84.0907 + (Math.random() - 0.5) * 0.01,
          speed: Math.round(10 + Math.random() * 40),
          heading: Math.round(Math.random() * 360),
        };
      } else {
        // Slightly drift simulated position if GPS gave a fix
        pos = {
          ...pos,
          lat: pos.lat + (Math.random() - 0.5) * 0.0002,
          lng: pos.lng + (Math.random() - 0.5) * 0.0002,
          speed: Math.max(0, pos.speed + Math.round((Math.random() - 0.5) * 10)),
        };
      }
      latestPosRef.current = pos;
      setPosition({ lat: pos.lat, lng: pos.lng });
      await insertGpsPosition(tripId, selectedUnitId, pos);
    }, 10000);

    elapsedRef.current = setInterval(() => setElapsed((e) => e + 1), 1000);
  }, [user, selectedRouteId, selectedUnitId, insertGpsPosition]);

  const stopTracking = useCallback(async () => {
    if (activeTripId) {
      await supabase
        .from("trips")
        .update({ status: "completed", ended_at: new Date().toISOString() })
        .eq("id", activeTripId);
    }
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (intervalRef.current) { clearInterval(intervalRef.current); intervalRef.current = null; }
    if (elapsedRef.current) { clearInterval(elapsedRef.current); elapsedRef.current = null; }

    setActiveTripId(null);
    setTracking(false);
    setTransmissions(0);
    setElapsed(0);
    latestPosRef.current = null;
  }, [activeTripId]);

  const formatElapsed = (s: number) => {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  };

  const batteryColor = battery < 20 ? "#eb0000" : battery < 40 ? "#c66b00" : "#1b6b43";
  const selectedRoute = routes.find((r) => r.id === selectedRouteId);
  const selectedUnit = units.find((u) => u.id === selectedUnitId);

  return (
    <div
      className="min-h-full flex flex-col"
      style={{ background: tracking ? "#0d0d14" : "#f9f9fc" }}
    >
      {/* Header */}
      <div
        className="flex items-center gap-3 px-4 py-4 pt-safe"
        style={{ background: tracking ? "#111120" : "#6e00c7" }}
      >
        <Link href="/pasajero" className="p-2 rounded-lg hover:bg-white/10 transition-colors">
          <ArrowLeft size={20} className="text-white" />
        </Link>
        <div className="flex-1">
          <h1 className="text-white font-bold text-lg leading-tight">Rumbo Driver</h1>
          <p className="text-white/60 text-xs">
            {authLoading ? "Cargando..." : user ? user.email : "Sin sesión"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {connected ? (
            <Wifi size={16} className="text-[#44ddc1]" />
          ) : (
            <WifiOff size={16} className="text-[#eb0000]" />
          )}
          <div className="flex items-center gap-1">
            <Battery size={16} style={{ color: batteryColor }} />
            <span className="text-xs font-medium" style={{ color: batteryColor }}>
              {Math.round(battery)}%
            </span>
          </div>
        </div>
      </div>

      <div className="flex-1 p-4 space-y-4">
        {/* Auth required */}
        {!authLoading && !user && (
          <div className="flex items-center gap-2 bg-[#ffdad6] rounded-xl p-3">
            <AlertTriangle size={16} className="text-[#ba1a1a] shrink-0" />
            <p className="text-xs font-semibold text-[#ba1a1a] flex-1">
              Inicia sesión para transmitir GPS
            </p>
            <Link
              href="/login"
              className="flex items-center gap-1 text-[#ba1a1a] text-xs font-bold shrink-0"
            >
              <LogIn size={14} /> Entrar
            </Link>
          </div>
        )}

        {/* Error message */}
        {error && (
          <div className="flex items-center gap-2 bg-[#ffdad6] rounded-xl p-3">
            <AlertTriangle size={16} className="text-[#ba1a1a] shrink-0" />
            <p className="text-xs font-semibold text-[#ba1a1a]">{error}</p>
          </div>
        )}

        {/* Battery warning */}
        {battery < 20 && (
          <div className="flex items-center gap-2 bg-[#ffdad6] rounded-xl p-3">
            <AlertTriangle size={16} className="text-[#ba1a1a] shrink-0" />
            <p className="text-xs font-semibold text-[#ba1a1a]">
              Batería baja ({Math.round(battery)}%). Conecte el cargador.
            </p>
          </div>
        )}

        {/* Route + Unit selectors */}
        {!tracking && (
          <div className="space-y-3">
            <div>
              <label className="text-xs font-semibold text-[#4d4356] uppercase tracking-wider mb-1.5 block">
                Ruta
              </label>
              <div className="relative">
                <select
                  className="w-full appearance-none bg-white border border-[#cfc2d9] rounded-xl px-4 py-3.5 text-sm font-medium text-[#1a1c1e] outline-none focus:border-[#6e00c7]"
                  value={selectedRouteId}
                  onChange={(e) => setSelectedRouteId(e.target.value)}
                  disabled={loadingRoutes}
                >
                  {loadingRoutes ? (
                    <option>Cargando rutas...</option>
                  ) : (
                    routes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.number} — {r.name}
                      </option>
                    ))
                  )}
                </select>
                <ChevronDown
                  size={16}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7e7388] pointer-events-none"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-[#4d4356] uppercase tracking-wider mb-1.5 block">
                Unidad
              </label>
              <div className="relative">
                <select
                  className="w-full appearance-none bg-white border border-[#cfc2d9] rounded-xl px-4 py-3.5 text-sm font-medium text-[#1a1c1e] outline-none focus:border-[#6e00c7]"
                  value={selectedUnitId}
                  onChange={(e) => setSelectedUnitId(e.target.value)}
                  disabled={loadingUnits}
                >
                  {loadingUnits ? (
                    <option>Cargando unidades...</option>
                  ) : (
                    units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.unit_number}
                        {u.license_plate ? ` · ${u.license_plate}` : ""}
                      </option>
                    ))
                  )}
                </select>
                <ChevronDown
                  size={16}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7e7388] pointer-events-none"
                />
              </div>
            </div>
          </div>
        )}

        {/* Live status */}
        {tracking && (
          <div className="space-y-3">
            <div className="rounded-2xl p-4 border border-[#1b3a2e]" style={{ background: "#0d1f17" }}>
              <div className="flex items-center gap-2 mb-3">
                <div className="w-2.5 h-2.5 rounded-full bg-[#44ddc1] animate-pulse" />
                <span className="text-[#44ddc1] font-semibold text-sm">TRANSMITIENDO EN VIVO</span>
              </div>
              <p className="text-3xl font-bold text-white font-mono">{formatElapsed(elapsed)}</p>
              <p className="text-[#44ddc1]/60 text-xs mt-1">
                {transmissions} transmisiones · cada 10s
              </p>
            </div>

            <div
              className="rounded-2xl p-4 border"
              style={{ background: "#111120", borderColor: "#1e1e3a" }}
            >
              <div className="flex items-center gap-2 mb-2">
                <Bus size={16} className="text-[#dab9ff]" />
                <span className="text-white font-semibold text-sm">
                  {selectedUnit?.unit_number ?? "—"}
                </span>
              </div>
              <p className="text-[#7e7388] text-xs mb-3">
                {selectedRoute ? `${selectedRoute.number} — ${selectedRoute.name}` : ""}
              </p>
              {position && (
                <div className="flex items-center gap-1.5 text-xs text-[#7e7388]">
                  <MapPin size={12} className="text-[#dab9ff]" />
                  <span>
                    {position.lat.toFixed(5)}, {position.lng.toFixed(5)}
                  </span>
                  {gpsAccuracy !== null && (
                    <span className="ml-auto text-[#44ddc1]">±{Math.round(gpsAccuracy)}m</span>
                  )}
                </div>
              )}
            </div>

            <div
              className="rounded-2xl p-3 flex items-center gap-3 border"
              style={{ background: "#111120", borderColor: "#1e1e3a" }}
            >
              {connected ? (
                <>
                  <CheckCircle2 size={18} className="text-[#44ddc1] shrink-0" />
                  <div>
                    <p className="text-white text-sm font-medium">Conectado a Supabase</p>
                    <p className="text-[#7e7388] text-xs">Última transmisión hace &lt;10s</p>
                  </div>
                </>
              ) : (
                <>
                  <WifiOff size={18} className="text-[#eb0000] shrink-0" />
                  <div>
                    <p className="text-[#eb0000] text-sm font-medium">Sin conexión</p>
                    <p className="text-[#7e7388] text-xs">Reintentando en el próximo ciclo</p>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* CTA */}
        <button
          onClick={tracking ? stopTracking : startTracking}
          disabled={authLoading || (!tracking && (loadingRoutes || loadingUnits || !user))}
          className="w-full py-5 rounded-2xl font-bold text-lg text-white transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center gap-3"
          style={{
            background: tracking ? "#b91c1c" : "#6e00c7",
            boxShadow: tracking
              ? "0 0 32px rgba(185,28,28,0.4)"
              : "0 0 32px rgba(110,0,199,0.4)",
          }}
        >
          <Radio size={22} className={tracking ? "animate-pulse" : ""} />
          {tracking ? "Detener transmisión" : "Iniciar transmisión GPS"}
        </button>

        {!tracking && (
          <p className="text-center text-xs text-[#7e7388]">
            Al iniciar, tu ubicación se transmitirá cada 10 segundos a los pasajeros de Rumbo.
          </p>
        )}
      </div>
    </div>
  );
}
