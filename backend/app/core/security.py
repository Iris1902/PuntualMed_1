import logging
from functools import lru_cache
from urllib.request import urlopen

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwk, jwt

from app.core.config import get_settings

logger = logging.getLogger("puntualmed.auth")
bearer = HTTPBearer(auto_error=False)

SUPABASE_JWKS_URL = f"{get_settings().supabase_url}/auth/v1/.well-known/jwks.json"


@lru_cache(maxsize=1)
def _get_jwks_key() -> jwk.Key | None:
    try:
        resp = urlopen(SUPABASE_JWKS_URL, timeout=5)
        data = resp.read().decode()
        import json
        keys = json.loads(data).get("keys", [])
        if not keys:
            logger.warning("No keys in JWKS")
            return None
        return jwk.construct(keys[0])
    except Exception as exc:
        logger.warning("Failed to fetch JWKS: %s", exc)
        return None


def _decode_token(token: str) -> dict:
    settings = get_settings()
    # Try HS256 first (old Supabase tokens)
    try:
        return jwt.decode(token, settings.supabase_jwt_secret, algorithms=["HS256"], options={"verify_aud": False})
    except JWTError:
        pass
    # Try ES256 with JWKS public key (new Supabase tokens)
    pub_key = _get_jwks_key()
    if pub_key:
        try:
            return jwt.decode(token, pub_key, algorithms=["ES256"], options={"verify_aud": False})
        except JWTError:
            pass
    raise JWTError("Token could not be verified with any algorithm")


def current_user_id(credentials: HTTPAuthorizationCredentials | None = Depends(bearer)) -> str:
    if credentials is None:
        logger.warning("No bearer token provided")
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing bearer token")
    token_preview = credentials.credentials[:30] + "..." if len(credentials.credentials) > 30 else credentials.credentials
    try:
        payload = _decode_token(credentials.credentials)
        logger.info("Token decoded OK, sub=%s", payload.get("sub"))
    except JWTError as exc:
        logger.warning("JWT decode failed for token %s: %s", token_preview, exc)
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token") from exc
    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token without subject")
    return str(user_id)
