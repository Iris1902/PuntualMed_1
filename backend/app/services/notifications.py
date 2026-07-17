import httpx

from app.core.config import get_settings


async def send_expo_push(token: str, title: str, body: str, data: dict | None = None) -> None:
    payload = {"to": token, "title": title, "body": body, "data": data or {}, "sound": "default"}
    async with httpx.AsyncClient(timeout=15) as client:
      await client.post(str(get_settings().expo_push_url), json=payload)


async def send_telegram(chat_id: str, text: str) -> None:
    token = get_settings().telegram_bot_token
    if not token:
        return
    url = f"https://api.telegram.org/bot{token}/sendMessage"
    async with httpx.AsyncClient(timeout=15) as client:
        await client.post(url, json={"chat_id": chat_id, "text": text})
