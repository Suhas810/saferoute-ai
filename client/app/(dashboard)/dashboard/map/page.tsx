"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import React, { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  Cctv,
  MapPin,
  Navigation,
  Shield,
  Siren,
} from "lucide-react";
import {
  fetchAccidentsWithFallback,
  fetchCamerasWithFallback,
  fetchFacilitiesWithFallback,
  fetchOsrmRoute,
  findNearestFacilities,
  formatShortDate,
  reverseGeocodeNominatim,
} from "@/lib/geo";
import { AccidentRecord, RouteResult } from "@/types/saferoute";
import {
  DataSourceBadge,
  SeverityBadge,
} from "@/components/saferoute/StatusBadges";
import { cn } from "@/lib/clsxTwMerge";

const SafeRouteMap = dynamic(
  () => import("@/components/saferoute/SafeRouteMap"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[calc(100vh-220px)] min-h-[520px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-500">
        Loading Live Response Map...
      </div>
    ),
  }
);

export default function LiveMapPage() {
  const [showAccidents, setShowAccidents] = useState(true);
  const [showCameras, setShowCameras] = useState(true);
  const [showHospitals, setShowHospitals] = useState(true);
  const [showAmbulances, setShowAmbulances] = useState(true);
  const [showPolice, setShowPolice] = useState(true);

  const [selectedAccident, setSelectedAccident] =
    useState<AccidentRecord | null>(null);
  const [nominatimAddress, setNominatimAddress] = useState<string>("");
  const [routes, setRoutes] = useState<RouteResult[]>([]);
  const [routingLoading, setRoutingLoading] = useState(false);

  const accidentsQuery = useQuery({
    queryKey: ["accidents"],
    queryFn: fetchAccidentsWithFallback,
  });
  const camerasQuery = useQuery({
    queryKey: ["cameras"],
    queryFn: fetchCamerasWithFallback,
  });
  const facilitiesQuery = useQuery({
    queryKey: ["facilities"],
    queryFn: fetchFacilitiesWithFallback,
  });

  const accidents = accidentsQuery.data?.items || [];
  const cameras = camerasQuery.data?.items || [];
  const facilities = facilitiesQuery.data?.items || [];

  // Default to the newest accident so routes are visible right away on demo load.
  useEffect(() => {
    if (!selectedAccident && accidents.length > 0) {
      setSelectedAccident(accidents[0]);
    }
  }, [accidents, selectedAccident]);

  const nearest = useMemo(() => {
    if (!selectedAccident || facilities.length === 0) return null;
    return findNearestFacilities(
      selectedAccident.latitude,
      selectedAccident.longitude,
      facilities
    );
  }, [selectedAccident, facilities]);

  const highlightedFacilityIds = useMemo(() => {
    if (!nearest) return [];
    return [
      nearest.ambulance?.id,
      nearest.hospital?.id,
      nearest.police?.id,
    ].filter(Boolean) as string[];
  }, [nearest]);

  useEffect(() => {
    if (!selectedAccident) return;
    let active = true;
    setNominatimAddress("Resolving address via Nominatim...");
    reverseGeocodeNominatim(
      selectedAccident.latitude,
      selectedAccident.longitude
    ).then((addr) => {
      if (active) setNominatimAddress(addr);
    });
    return () => {
      active = false;
    };
  }, [selectedAccident]);

  useEffect(() => {
    if (!selectedAccident || !nearest) {
      setRoutes([]);
      return;
    }
    const targets = [nearest.ambulance, nearest.hospital, nearest.police].filter(
      Boolean
    );
    if (targets.length === 0) return;

    let active = true;
    setRoutingLoading(true);
    Promise.all(
      targets.map((fac) =>
        fetchOsrmRoute(
          selectedAccident.latitude,
          selectedAccident.longitude,
          fac!
        )
      )
    )
      .then((res) => {
        if (active) setRoutes(res);
      })
      .finally(() => {
        if (active) setRoutingLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedAccident, nearest]);

  const toggles = [
    {
      label: "Accidents",
      active: showAccidents,
      onClick: () => setShowAccidents((v) => !v),
      dot: "bg-red-600",
      icon: AlertTriangle,
    },
    {
      label: "Cameras",
      active: showCameras,
      onClick: () => setShowCameras((v) => !v),
      dot: "bg-blue-600",
      icon: Cctv,
    },
    {
      label: "Hospitals",
      active: showHospitals,
      onClick: () => setShowHospitals((v) => !v),
      dot: "bg-emerald-600",
      icon: Building2,
    },
    {
      label: "Ambulances",
      active: showAmbulances,
      onClick: () => setShowAmbulances((v) => !v),
      dot: "bg-orange-600",
      icon: Siren,
    },
    {
      label: "Police",
      active: showPolice,
      onClick: () => setShowPolice((v) => !v),
      dot: "bg-indigo-600",
      icon: Shield,
    },
  ];

  return (
    <div className="space-y-4">
      {/* Header + Filter Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {toggles.map((t) => (
            <button
              key={t.label}
              type="button"
              onClick={t.onClick}
              className={cn(
                "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition",
                t.active
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
              )}
            >
              <span className={cn("h-2.5 w-2.5 rounded-full", t.dot)} />
              {t.label}
            </button>
          ))}
        </div>
        <DataSourceBadge
          isFallback={
            Boolean(accidentsQuery.data?.isFallback) ||
            Boolean(facilitiesQuery.data?.isFallback)
          }
        />
      </div>

      {/* Main Split: Full-Height Map + Routing Side Panel */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="xl:col-span-8">
          <SafeRouteMap
            accidents={accidents}
            cameras={cameras}
            facilities={facilities}
            selectedAccidentId={selectedAccident?.id || null}
            highlightedFacilityIds={highlightedFacilityIds}
            routes={routes}
            showAccidents={showAccidents}
            showCameras={showCameras}
            showHospitals={showHospitals}
            showAmbulances={showAmbulances}
            showPolice={showPolice}
            heightClassName="h-[calc(100vh-220px)] min-h-[520px]"
            onSelectAccident={(acc) => setSelectedAccident(acc)}
          />
        </div>

        <aside className="xl:col-span-4 space-y-4">
          {/* Selected Incident & OSRM Routes */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 inline-flex items-center gap-1.5">
                <Navigation className="h-4 w-4 text-red-600" />
                OSRM Nearest Dispatch Routes
              </h2>
              {routingLoading && (
                <span className="text-[11px] font-medium text-blue-600">
                  Routing...
                </span>
              )}
            </div>

            {!selectedAccident ? (
              <p className="text-xs text-slate-500">
                Click any accident marker on the map to resolve its Nominatim
                address and calculate driving routes to the nearest Ambulance,
                Hospital, and Police station.
              </p>
            ) : (
              <div className="space-y-3">
                <div className="rounded-lg border border-red-200 bg-red-50/50 p-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold text-red-700">
                      {selectedAccident.cameraId}
                    </span>
                    <SeverityBadge severity={selectedAccident.severity} />
                  </div>
                  <p className="text-xs font-semibold text-slate-900">
                    {nominatimAddress || selectedAccident.address}
                  </p>
                  <p className="text-[11px] text-slate-600 inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3 text-red-500" />
                    {selectedAccident.latitude.toFixed(5)},{" "}
                    {selectedAccident.longitude.toFixed(5)} •{" "}
                    {selectedAccident.confidence.toFixed(1)}%
                  </p>
                  <div className="pt-1">
                    <Link
                      href={`/dashboard/accident/${selectedAccident.id}`}
                      className="inline-flex items-center gap-1 text-xs font-bold text-red-700 hover:underline"
                    >
                      Open Incident Detail <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>

                <div className="space-y-2">
                  {routes.map((route) => {
                    const colorBorder =
                      route.facility.type === "ambulance"
                        ? "border-l-orange-500"
                        : route.facility.type === "hospital"
                        ? "border-l-emerald-500"
                        : "border-l-indigo-500";
                    return (
                      <div
                        key={route.facility.id}
                        className={cn(
                          "rounded-lg border border-slate-200 border-l-4 bg-white p-3",
                          colorBorder
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                              Nearest {route.facility.type}
                            </p>
                            <p className="text-xs font-bold text-slate-900">
                              {route.facility.name}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {route.facility.phone}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="text-sm font-black text-slate-900">
                              ~{route.durationMin} min
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {route.distanceKm} km
                              {route.isEstimated ? " est." : ""}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Accident Quick Selector */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Select Incident ({accidents.length})
            </h3>
            <div className="max-h-[240px] space-y-1.5 overflow-y-auto pr-1">
              {accidents.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => setSelectedAccident(acc)}
                  className={cn(
                    "w-full rounded-lg border px-3 py-2 text-left text-xs transition",
                    selectedAccident?.id === acc.id
                      ? "border-red-400 bg-red-50"
                      : "border-slate-200 hover:bg-slate-50"
                  )}
                >
                  <p className="truncate font-semibold text-slate-900">
                    {acc.address}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {acc.cameraId} • {formatShortDate(acc.date)}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
