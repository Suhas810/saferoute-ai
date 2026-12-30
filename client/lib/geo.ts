import {
  AccidentRecord,
  CameraNode,
  DispatchLog,
  EmergencyFacility,
  NearestFacilities,
  RouteResult,
} from "@/types/saferoute";
import {
  buildDefaultDispatch,
  buildDefaultValidation,
  FALLBACK_ACCIDENTS,
  FALLBACK_CAMERAS,
  FALLBACK_DISPATCH_LOGS,
  FALLBACK_FACILITIES,
  normalizeSeverity,
} from "./saferouteData";

export const BACKEND_URL = (
  process.env.NEXT_PUBLIC_BACKEND_URL || "http://127.0.0.1:8080"
).replace(/\/$/, "");

export function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function findNearestFacilities(
  lat: number,
  lon: number,
  facilities: EmergencyFacility[]
): NearestFacilities {
  const nearestOfType = (type: EmergencyFacility["type"]) => {
    const candidates = facilities.filter((f) => f.type === type);
    if (candidates.length === 0) return null;
    candidates.sort(
      (a, b) =>
        haversineKm(lat, lon, a.latitude, a.longitude) -
        haversineKm(lat, lon, b.latitude, b.longitude)
    );
    return candidates[0];
  };
  return {
    ambulance: nearestOfType("ambulance"),
    hospital: nearestOfType("hospital"),
    police: nearestOfType("police"),
  };
}

const nominatimCache = new Map<string, string>();

export async function reverseGeocodeNominatim(
  lat: number,
  lon: number
): Promise<string> {
  const key = `${lat.toFixed(5)},${lon.toFixed(5)}`;
  const cached = nominatimCache.get(key);
  if (cached) return cached;

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}`,
      {
        headers: {
          Accept: "application/json",
        },
      }
    );
    if (!res.ok) throw new Error(`Nominatim ${res.status}`);
    const data = await res.json();
    const display =
      data?.display_name || `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
    nominatimCache.set(key, display);
    return display;
  } catch {
    return `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
  }
}

export async function fetchOsrmRoute(
  fromLat: number,
  fromLon: number,
  facility: EmergencyFacility
): Promise<RouteResult> {
  const fallbackDist = Math.max(
    0.2,
    haversineKm(fromLat, fromLon, facility.latitude, facility.longitude) * 1.25
  );
  const fallbackEta = Math.max(1, Math.round((fallbackDist / 35) * 60));

  try {
    const url =
      `https://router.project-osrm.org/route/v1/driving/` +
      `${fromLon},${fromLat};${facility.longitude},${facility.latitude}` +
      `?overview=full&geometries=geojson`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`OSRM ${res.status}`);
    const data = await res.json();
    const route = data?.routes?.[0];
    if (!route?.geometry?.coordinates?.length) {
      throw new Error("No route returned");
    }
    const coordinates: [number, number][] = route.geometry.coordinates.map(
      ([lon, lat]: [number, number]) => [lat, lon]
    );
    return {
      facility,
      coordinates,
      distanceKm: Number((route.distance / 1000).toFixed(2)),
      durationMin: Math.max(1, Math.round(route.duration / 60)),
      isEstimated: false,
    };
  } catch {
    return {
      facility,
      coordinates: [
        [fromLat, fromLon],
        [facility.latitude, facility.longitude],
      ],
      distanceKm: Number(fallbackDist.toFixed(2)),
      durationMin: fallbackEta,
      isEstimated: true,
    };
  }
}

export function mapBackendAccident(raw: any): AccidentRecord {
  const confidence = Number(
    raw.confidence ?? raw.confidence_score * 100 ?? raw.severityInPercentage ?? 80
  );
  const clampedConfidence = Number.isFinite(confidence)
    ? Math.min(100, Math.max(0, confidence))
    : 80;
  const severity = normalizeSeverity(raw.severity);
  const date = raw.date || raw.detected_at || new Date().toISOString();

  return {
    id: String(raw.id),
    cameraId: raw.camera_id || raw.cameraId || "CAM-DVG-01",
    address: raw.address || `${Number(raw.latitude).toFixed(4)}, ${Number(raw.longitude).toFixed(4)}`,
    city: raw.city || "Davangere",
    latitude: Number(raw.latitude),
    longitude: Number(raw.longitude),
    confidence: clampedConfidence,
    severityInPercentage: Number(raw.severityInPercentage ?? clampedConfidence),
    severity,
    date,
    image_url: raw.image_url || "",
    video_url: raw.video_url || "",
    dispatchStatus: raw.dispatchStatus || buildDefaultDispatch(severity, date),
    validation: raw.validation || buildDefaultValidation(clampedConfidence),
    isDemo: false,
  };
}

export async function fetchAccidentsWithFallback(): Promise<{
  items: AccidentRecord[];
  isFallback: boolean;
}> {
  try {
    const res = await fetch(`${BACKEND_URL}/api/v1/accident/all`, {
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    const rows = Array.isArray(json?.datas) ? json.datas : [];
    if (rows.length > 0) {
      return {
        items: rows.map(mapBackendAccident),
        isFallback: false,
      };
    }
  } catch {
    // Fall back cleanly to demo data if backend is unavailable or empty.
  }
  return { items: FALLBACK_ACCIDENTS, isFallback: true };
}

export async function fetchSingleAccidentWithFallback(id: string): Promise<{
  item: AccidentRecord | null;
  isFallback: boolean;
}> {
  const demoMatch = FALLBACK_ACCIDENTS.find((a) => a.id === id);
  if (demoMatch) {
    return { item: demoMatch, isFallback: true };
  }

  try {
    const res = await fetch(`${BACKEND_URL}/api/v1/accident/${id}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const json = await res.json();
      if (json?.data) {
        return { item: mapBackendAccident(json.data), isFallback: false };
      }
    }
  } catch {
    // Ignore and check fallback below.
  }

  return { item: FALLBACK_ACCIDENTS[0] || null, isFallback: true };
}

export async function fetchCamerasWithFallback(): Promise<{
  items: CameraNode[];
  isFallback: boolean;
}> {
  try {
    const res = await fetch(`${BACKEND_URL}/api/v1/cameras`, {
      cache: "no-store",
    });
    if (res.ok) {
      const json = await res.json();
      const rows = json?.datas || json?.data || [];
      if (Array.isArray(rows) && rows.length > 0) {
        return { items: rows, isFallback: false };
      }
    }
  } catch {
    // Endpoint optional; fall back cleanly.
  }
  return { items: FALLBACK_CAMERAS, isFallback: true };
}

export async function fetchFacilitiesWithFallback(): Promise<{
  items: EmergencyFacility[];
  isFallback: boolean;
}> {
  try {
    const res = await fetch(`${BACKEND_URL}/api/v1/facilities`, {
      cache: "no-store",
    });
    if (res.ok) {
      const json = await res.json();
      const rows = json?.datas || json?.data || [];
      if (Array.isArray(rows) && rows.length > 0) {
        return { items: rows, isFallback: false };
      }
    }
  } catch {
    // Endpoint optional; fall back cleanly.
  }
  return { items: FALLBACK_FACILITIES, isFallback: true };
}

export async function fetchDispatchesWithFallback(): Promise<{
  items: DispatchLog[];
  isFallback: boolean;
}> {
  try {
    const res = await fetch(`${BACKEND_URL}/api/v1/dispatches`, {
      cache: "no-store",
    });
    if (res.ok) {
      const json = await res.json();
      const rows = json?.datas || json?.data || [];
      if (Array.isArray(rows) && rows.length > 0) {
        return { items: rows, isFallback: false };
      }
    }
  } catch {
    // Endpoint optional; fall back cleanly.
  }
  return { items: FALLBACK_DISPATCH_LOGS, isFallback: true };
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
