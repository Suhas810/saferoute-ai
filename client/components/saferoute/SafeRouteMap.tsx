"use client";

import React, { useEffect, useMemo } from "react";
import {
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  Tooltip,
  useMap,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import Link from "next/link";
import {
  AccidentRecord,
  CameraNode,
  EmergencyFacility,
  RouteResult,
} from "@/types/saferoute";
import { DAVANGERE_CENTER } from "@/lib/saferouteData";

export type SafeRouteMapProps = {
  accidents?: AccidentRecord[];
  cameras?: CameraNode[];
  facilities?: EmergencyFacility[];
  selectedAccidentId?: string | null;
  highlightedFacilityIds?: string[];
  routes?: RouteResult[];
  showAccidents?: boolean;
  showCameras?: boolean;
  showHospitals?: boolean;
  showAmbulances?: boolean;
  showPolice?: boolean;
  center?: [number, number];
  zoom?: number;
  heightClassName?: string;
  onSelectAccident?: (accident: AccidentRecord) => void;
};

const ROUTE_COLORS: Record<EmergencyFacility["type"], string> = {
  ambulance: "#ea580c",
  hospital: "#059669",
  police: "#4f46e5",
};

function createBadgeIcon(
  label: string,
  bg: string,
  size: number,
  extraClass = "",
  ringColor = "#ffffff"
): L.DivIcon {
  return L.divIcon({
    className: "saferoute-custom-div-icon",
    html: `<div class="${extraClass}" style="
      width:${size}px;
      height:${size}px;
      border-radius:9999px;
      background:${bg};
      color:#ffffff;
      font-weight:800;
      font-size:${Math.max(10, Math.round(size * 0.42))}px;
      display:flex;
      align-items:center;
      justify-content:center;
      border:2.5px solid ${ringColor};
      box-shadow:0 3px 10px rgba(15,23,42,0.35);
      line-height:1;
    ">${label}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });
}

function MapViewportSync({
  focusPoints,
  fallbackCenter,
  fallbackZoom,
}: {
  focusPoints: [number, number][];
  fallbackCenter: [number, number];
  fallbackZoom: number;
}) {
  const map = useMap();

  useEffect(() => {
    if (focusPoints.length === 1) {
      map.setView(focusPoints[0], Math.max(fallbackZoom, 14), {
        animate: true,
      });
    } else if (focusPoints.length > 1) {
      const bounds = L.latLngBounds(focusPoints);
      map.fitBounds(bounds, { padding: [48, 48], maxZoom: 15, animate: true });
    } else {
      map.setView(fallbackCenter, fallbackZoom);
    }
  }, [focusPoints, fallbackCenter, fallbackZoom, map]);

  return null;
}

export default function SafeRouteMap({
  accidents = [],
  cameras = [],
  facilities = [],
  selectedAccidentId = null,
  highlightedFacilityIds = [],
  routes = [],
  showAccidents = true,
  showCameras = true,
  showHospitals = true,
  showAmbulances = true,
  showPolice = true,
  center = DAVANGERE_CENTER,
  zoom = 13,
  heightClassName = "h-[460px]",
  onSelectAccident,
}: SafeRouteMapProps) {
  const icons = useMemo(() => {
    return {
      accident: createBadgeIcon("!", "#dc2626", 30, "saferoute-accident-pin"),
      accidentSelected: createBadgeIcon(
        "!",
        "#991b1b",
        38,
        "saferoute-accident-pin",
        "#fde047"
      ),
      cameraOnline: createBadgeIcon("C", "#2563eb", 24),
      cameraDegraded: createBadgeIcon("C", "#d97706", 24),
      cameraOffline: createBadgeIcon("C", "#64748b", 22),
      hospital: createBadgeIcon("H", "#059669", 26),
      hospitalHighlight: createBadgeIcon("H", "#047857", 34, "", "#a7f3d0"),
      ambulance: createBadgeIcon("A", "#ea580c", 26),
      ambulanceHighlight: createBadgeIcon("A", "#c2410c", 34, "", "#fed7aa"),
      police: createBadgeIcon("P", "#4f46e5", 26),
      policeHighlight: createBadgeIcon("P", "#3730a3", 34, "", "#c7d2fe"),
    };
  }, []);

  const visibleFacilities = useMemo(() => {
    return facilities.filter((f) => {
      if (f.type === "hospital") return showHospitals;
      if (f.type === "ambulance") return showAmbulances;
      if (f.type === "police") return showPolice;
      return false;
    });
  }, [facilities, showHospitals, showAmbulances, showPolice]);

  const highlightedSet = useMemo(
    () => new Set(highlightedFacilityIds),
    [highlightedFacilityIds]
  );

  const focusPoints = useMemo<[number, number][]>(() => {
    if (routes.length > 0) {
      const pts: [number, number][] = [];
      routes.forEach((r) => {
        if (r.coordinates.length > 0) {
          pts.push(r.coordinates[0]);
          pts.push([r.facility.latitude, r.facility.longitude]);
        }
      });
      if (pts.length > 0) return pts;
    }
    if (selectedAccidentId) {
      const acc = accidents.find((a) => a.id === selectedAccidentId);
      if (acc) return [[acc.latitude, acc.longitude]];
    }
    const pts: [number, number][] = [];
    if (showAccidents) {
      accidents.forEach((a) => pts.push([a.latitude, a.longitude]));
    }
    if (showCameras && pts.length === 0) {
      cameras.forEach((c) => pts.push([c.latitude, c.longitude]));
    }
    if (pts.length === 0) {
      visibleFacilities.forEach((f) => pts.push([f.latitude, f.longitude]));
    }
    return pts;
  }, [
    routes,
    selectedAccidentId,
    accidents,
    cameras,
    visibleFacilities,
    showAccidents,
    showCameras,
  ]);

  return (
    <div
      className={`relative w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100 shadow-sm ${heightClassName}`}
    >
      <MapContainer
        center={center}
        zoom={zoom}
        scrollWheelZoom={true}
        className="h-full w-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <MapViewportSync
          focusPoints={focusPoints}
          fallbackCenter={center}
          fallbackZoom={zoom}
        />

        {/* OSRM Driving Route Polylines */}
        {routes.map((route) => {
          const color = ROUTE_COLORS[route.facility.type];
          return (
            <Polyline
              key={`route-${route.facility.id}`}
              positions={route.coordinates}
              pathOptions={{
                color,
                weight: 5,
                opacity: 0.85,
                dashArray: route.isEstimated ? "8, 8" : undefined,
              }}
            >
              <Tooltip sticky>
                <span className="font-semibold">
                  {route.facility.name}: {route.distanceKm} km • ~
                  {route.durationMin} min
                  {route.isEstimated ? " (est.)" : ""}
                </span>
              </Tooltip>
            </Polyline>
          );
        })}

        {/* CCTV Cameras */}
        {showCameras &&
          cameras.map((cam) => {
            const icon =
              cam.status === "Online"
                ? icons.cameraOnline
                : cam.status === "Degraded"
                ? icons.cameraDegraded
                : icons.cameraOffline;
            return (
              <Marker
                key={cam.id}
                position={[cam.latitude, cam.longitude]}
                icon={icon}
              >
                <Popup>
                  <div className="min-w-[200px] space-y-1 text-xs">
                    <p className="font-bold text-slate-900 text-sm">
                      {cam.code} — {cam.name}
                    </p>
                    <p className="text-slate-600">{cam.address}</p>
                    <p>
                      <span className="font-semibold">Status:</span>{" "}
                      {cam.status} ({cam.fps} FPS)
                    </p>
                    <p className="text-slate-500">
                      {cam.latitude.toFixed(5)}, {cam.longitude.toFixed(5)}
                    </p>
                  </div>
                </Popup>
              </Marker>
            );
          })}

        {/* Emergency Facilities */}
        {visibleFacilities.map((fac) => {
          const isHighlighted = highlightedSet.has(fac.id);
          const icon =
            fac.type === "hospital"
              ? isHighlighted
                ? icons.hospitalHighlight
                : icons.hospital
              : fac.type === "ambulance"
              ? isHighlighted
                ? icons.ambulanceHighlight
                : icons.ambulance
              : isHighlighted
              ? icons.policeHighlight
              : icons.police;

          return (
            <Marker
              key={fac.id}
              position={[fac.latitude, fac.longitude]}
              icon={icon}
              zIndexOffset={isHighlighted ? 500 : 100}
            >
              <Popup>
                <div className="min-w-[210px] space-y-1 text-xs">
                  <p className="uppercase tracking-wide font-bold text-[10px] text-slate-500">
                    {fac.type}
                    {isHighlighted ? " • Nearest Unit" : ""}
                  </p>
                  <p className="font-bold text-slate-900 text-sm">{fac.name}</p>
                  <p className="text-slate-600">{fac.address}</p>
                  <p>
                    <span className="font-semibold">Phone:</span> {fac.phone}
                  </p>
                  <p className="text-slate-600">{fac.capacityNote}</p>
                </div>
              </Popup>
            </Marker>
          );
        })}

        {/* Accidents */}
        {showAccidents &&
          accidents.map((acc) => {
            const isSelected = acc.id === selectedAccidentId;
            return (
              <Marker
                key={acc.id}
                position={[acc.latitude, acc.longitude]}
                icon={isSelected ? icons.accidentSelected : icons.accident}
                zIndexOffset={isSelected ? 1000 : 700}
                eventHandlers={
                  onSelectAccident
                    ? { click: () => onSelectAccident(acc) }
                    : undefined
                }
              >
                <Popup>
                  <div className="min-w-[220px] space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-red-700 text-sm">
                        Accident ({acc.severity})
                      </span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px]">
                        {acc.cameraId}
                      </span>
                    </div>
                    <p className="text-slate-700">{acc.address}</p>
                    <p>
                      <span className="font-semibold">Confidence:</span>{" "}
                      {acc.confidence.toFixed(1)}%
                    </p>
                    <p>
                      <span className="font-semibold">Dispatch:</span>{" "}
                      {acc.dispatchStatus.overall}
                    </p>
                    <div className="pt-1">
                      <Link
                        href={`/dashboard/accident/${acc.id}`}
                        className="font-semibold text-red-600 hover:underline"
                      >
                        View Incident Details →
                      </Link>
                    </div>
                  </div>
                </Popup>
              </Marker>
            );
          })}
      </MapContainer>
    </div>
  );
}
