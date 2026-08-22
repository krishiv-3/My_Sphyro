from dataclasses import dataclass
from fastapi import Header, HTTPException, status
from app.supabase_client import public_client

@dataclass(frozen=True)
class CurrentUser:
    id: str
    email: str | None = None

def current_user(authorization: str | None = Header(default=None)) -> CurrentUser:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing Bearer token")
    token = authorization.split(" ", 1)[1].strip()
    try:
        result = public_client().auth.get_user(token)
        user = result.user
        if not user:
            raise ValueError("No user returned")
        return CurrentUser(id=str(user.id), email=getattr(user, "email", None))
    except Exception as exc:
        raise HTTPException(status_code=401, detail="Invalid or expired authentication token") from exc
