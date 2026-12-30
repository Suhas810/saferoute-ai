import os
from functools import lru_cache
from dotenv import load_dotenv
from supabase import Client, create_client

load_dotenv()


class SupabaseConfigError(RuntimeError):
    """Raised when required Supabase environment variables are missing."""


@lru_cache(maxsize=1)
def get_supabase() -> Client:
    """Return a lazily initialized Supabase client using server-side credentials."""
    url = (os.getenv("SUPABASE_URL") or "").strip()
    key = (os.getenv("SUPABASE_KEY") or "").strip()

    if not url or not key:
        raise SupabaseConfigError(
            "Supabase is not configured. Set SUPABASE_URL and SUPABASE_KEY in server/.env."
        )

    return create_client(url, key)


def make_point_ewkt(latitude: float, longitude: float) -> str:
    """Format GPS coordinates as PostGIS EWKT using (longitude, latitude) order."""
    return f"SRID=4326;POINT({longitude} {latitude})"
