-- =============================================================================
-- Accident Detection Web App - Supabase (PostgreSQL + PostGIS) Schema
-- Paste this entire file into the Supabase Dashboard -> SQL Editor and run it.
-- Safe to re-run (uses IF NOT EXISTS / CREATE OR REPLACE).
-- =============================================================================

-- 1. Extensions
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 2. Trigger helper: keep updated_at current
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

-- 3. Trigger helper: keep PostGIS GEOGRAPHY(Point, 4326) synced from lon/lat
-- Note: PostGIS ST_MakePoint expects (longitude, latitude) order.
CREATE OR REPLACE FUNCTION public.sync_geography_point()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.longitude IS NOT NULL AND NEW.latitude IS NOT NULL THEN
        NEW.location = ST_SetSRID(ST_MakePoint(NEW.longitude, NEW.latitude), 4326)::geography;
    END IF;
    RETURN NEW;
END;
$$;

-- =============================================================================
-- 4. Tables
-- =============================================================================

-- Users (preserves existing auth.py username + SHA-256 password hash fields)
CREATE TABLE IF NOT EXISTS public.users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    email TEXT,
    full_name TEXT,
    role TEXT NOT NULL DEFAULT 'operator',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Cameras (optional helper table for camera-to-GPS mapping)
CREATE TABLE IF NOT EXISTS public.cameras (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    code TEXT UNIQUE,
    address TEXT,
    city TEXT,
    latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
    longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
    location GEOGRAPHY(Point, 4326),
    stream_url TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Accidents (core incident table)
CREATE TABLE IF NOT EXISTS public.accidents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    camera_id UUID REFERENCES public.cameras(id) ON DELETE SET NULL,
    address TEXT NOT NULL,
    city TEXT,
    latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
    longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
    location GEOGRAPHY(Point, 4326),
    confidence_score NUMERIC(5, 4) CHECK (confidence_score IS NULL OR (confidence_score >= 0 AND confidence_score <= 1)),
    severity_in_percentage NUMERIC(5, 2) NOT NULL CHECK (severity_in_percentage BETWEEN 0 AND 100),
    severity TEXT NOT NULL,
    image_url TEXT,
    video_url TEXT,
    dispatch_status TEXT NOT NULL DEFAULT 'pending'
        CHECK (dispatch_status IN ('pending', 'dispatched', 'acknowledged', 'resolved', 'false_alarm')),
    detected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Emergency Facilities (hospitals, ambulances, police stations, fire stations)
CREATE TABLE IF NOT EXISTS public.emergency_facilities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    facility_type TEXT NOT NULL
        CHECK (facility_type IN ('hospital', 'ambulance', 'police', 'fire_station')),
    phone TEXT,
    email TEXT,
    address TEXT,
    city TEXT,
    latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
    longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
    location GEOGRAPHY(Point, 4326),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- 5. Indexes
-- =============================================================================

CREATE INDEX IF NOT EXISTS idx_cameras_location
    ON public.cameras USING GIST (location);

CREATE INDEX IF NOT EXISTS idx_accidents_location
    ON public.accidents USING GIST (location);

CREATE INDEX IF NOT EXISTS idx_accidents_detected_at
    ON public.accidents (detected_at DESC);

CREATE INDEX IF NOT EXISTS idx_accidents_dispatch_status
    ON public.accidents (dispatch_status);

CREATE INDEX IF NOT EXISTS idx_accidents_camera_id
    ON public.accidents (camera_id);

CREATE INDEX IF NOT EXISTS idx_emergency_facilities_location
    ON public.emergency_facilities USING GIST (location);

CREATE INDEX IF NOT EXISTS idx_emergency_facilities_type
    ON public.emergency_facilities (facility_type);

-- =============================================================================
-- 6. Triggers
-- =============================================================================

DROP TRIGGER IF EXISTS trg_users_updated_at ON public.users;
CREATE TRIGGER trg_users_updated_at
    BEFORE UPDATE ON public.users
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_cameras_updated_at ON public.cameras;
CREATE TRIGGER trg_cameras_updated_at
    BEFORE UPDATE ON public.cameras
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_cameras_sync_location ON public.cameras;
CREATE TRIGGER trg_cameras_sync_location
    BEFORE INSERT OR UPDATE OF latitude, longitude, location ON public.cameras
    FOR EACH ROW EXECUTE FUNCTION public.sync_geography_point();

DROP TRIGGER IF EXISTS trg_accidents_updated_at ON public.accidents;
CREATE TRIGGER trg_accidents_updated_at
    BEFORE UPDATE ON public.accidents
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_accidents_sync_location ON public.accidents;
CREATE TRIGGER trg_accidents_sync_location
    BEFORE INSERT OR UPDATE OF latitude, longitude, location ON public.accidents
    FOR EACH ROW EXECUTE FUNCTION public.sync_geography_point();

DROP TRIGGER IF EXISTS trg_emergency_facilities_updated_at ON public.emergency_facilities;
CREATE TRIGGER trg_emergency_facilities_updated_at
    BEFORE UPDATE ON public.emergency_facilities
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_emergency_facilities_sync_location ON public.emergency_facilities;
CREATE TRIGGER trg_emergency_facilities_sync_location
    BEFORE INSERT OR UPDATE OF latitude, longitude, location ON public.emergency_facilities
    FOR EACH ROW EXECUTE FUNCTION public.sync_geography_point();

-- =============================================================================
-- 7. PostGIS RPC Helper: Find nearby emergency facilities
-- Call from Flask with:
--   supabase.rpc("find_nearby_emergency_facilities", {
--       "p_latitude": lat,
--       "p_longitude": lon,
--       "p_radius_meters": 10000,
--       "p_facility_types": ["hospital", "ambulance", "police"],
--       "p_limit": 10,
--   }).execute()
-- =============================================================================

CREATE OR REPLACE FUNCTION public.find_nearby_emergency_facilities(
    p_latitude DOUBLE PRECISION,
    p_longitude DOUBLE PRECISION,
    p_radius_meters DOUBLE PRECISION DEFAULT 10000,
    p_facility_types TEXT[] DEFAULT NULL,
    p_limit INTEGER DEFAULT 10
)
RETURNS TABLE (
    id UUID,
    name TEXT,
    facility_type TEXT,
    phone TEXT,
    email TEXT,
    address TEXT,
    city TEXT,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    distance_meters DOUBLE PRECISION
)
LANGUAGE sql
STABLE
AS $$
    WITH origin AS (
        SELECT ST_SetSRID(ST_MakePoint(p_longitude, p_latitude), 4326)::geography AS geog
    )
    SELECT
        ef.id,
        ef.name,
        ef.facility_type,
        ef.phone,
        ef.email,
        ef.address,
        ef.city,
        ef.latitude,
        ef.longitude,
        ST_Distance(ef.location, o.geog) AS distance_meters
    FROM public.emergency_facilities ef
    CROSS JOIN origin o
    WHERE ef.is_active = TRUE
      AND ef.location IS NOT NULL
      AND ST_DWithin(ef.location, o.geog, p_radius_meters)
      AND (p_facility_types IS NULL OR ef.facility_type = ANY(p_facility_types))
    ORDER BY distance_meters ASC
    LIMIT p_limit;
$$;

-- =============================================================================
-- 8. Row Level Security (RLS)
-- RLS is enabled with no public anon/authenticated policies by default.
-- The Flask backend connects with the Supabase service_role key (server-side
-- only — never expose it to the frontend), which bypasses RLS safely.
-- =============================================================================

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cameras ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.accidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emergency_facilities ENABLE ROW LEVEL SECURITY;

-- =============================================================================
-- 9. Grants for backend service_role
-- Newer Supabase projects do not always auto-grant privileges on tables created
-- in SQL Editor to service_role; grant explicitly (anon/authenticated stay locked).
-- =============================================================================

GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
    public.users,
    public.cameras,
    public.accidents,
    public.emergency_facilities
TO service_role;
GRANT EXECUTE ON FUNCTION public.find_nearby_emergency_facilities(
    DOUBLE PRECISION, DOUBLE PRECISION, DOUBLE PRECISION, TEXT[], INTEGER
) TO service_role;
