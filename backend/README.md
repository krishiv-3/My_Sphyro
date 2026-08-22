# MYSPHYRO Backend

FastAPI backend using Supabase Auth/PostgreSQL/Storage and Gemini.

See the root `README.md` for the complete frontend-backend pipeline and setup.

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
uvicorn app.main:app --reload --port 8000
```
