from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    app_name: str = "MYSPHYRO API"
    environment: str = "development"
    api_prefix: str = "/api"
    frontend_url: str = "http://localhost:5173"
    supabase_url: str
    supabase_publishable_key: str
    supabase_secret_key: str
    supabase_storage_bucket: str = "documents"
    gemini_api_key: str
    gemini_model: str = "gemini-2.5-flash"
    max_upload_mb: int = 15
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

@lru_cache
def get_settings() -> Settings:
    return Settings()
