from functools import lru_cache
from typing import Any

from supabase import create_client

from app.config import get_settings


@lru_cache
def admin_client() -> Any:
    """Server-side Supabase client using the service-role key.

    Never expose this client/key to the frontend.
    """
    s = get_settings()
    return create_client(s.supabase_url, s.supabase_secret_key)


@lru_cache
def public_client() -> Any:
    """Supabase client used for Auth operations with the anon key."""
    s = get_settings()
    return create_client(s.supabase_url, s.supabase_publishable_key)
