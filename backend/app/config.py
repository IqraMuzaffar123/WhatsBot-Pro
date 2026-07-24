from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str = "postgresql://whatsbot:whatsbot_dev@localhost:5432/whatsbot"
    redis_url: str = "redis://localhost:6379/0"
    twilio_account_sid: str = ""
    twilio_auth_token: str = ""
    twilio_whatsapp_number: str = "whatsapp:+14155238886"
    openai_api_key: str = ""
    app_env: str = "development"
    cors_origins: str = "http://localhost:3000"

    class Config:
        env_file = ".env"


settings = Settings()
