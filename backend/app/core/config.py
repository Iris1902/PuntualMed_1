from functools import lru_cache

from pydantic import AnyHttpUrl
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "PuntualMed API"
    api_prefix: str = "/api/v1"
    database_url: str
    supabase_url: str
    supabase_jwt_secret: str
    supabase_storage_bucket: str = "intake-photos"
    supabase_s3_endpoint: str | None = None
    supabase_s3_access_key: str | None = None
    supabase_s3_secret_key: str | None = None
    gemini_api_key: str | None = None
    openai_api_key: str | None = None
    openai_model: str = "gpt-4o-mini"
    expo_push_url: AnyHttpUrl = "https://exp.host/--/api/v2/push/send"
    telegram_bot_token: str | None = None
    missed_grace_minutes: int = 30
    auto_create_tables: bool = False

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")


@lru_cache
def get_settings() -> Settings:
    return Settings()
