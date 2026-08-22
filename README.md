# MYSPHYRO — Full-Stack Setup

This project contains the existing React/Vite frontend plus a new FastAPI backend built for **Supabase + Gemini**.

## Final stack

- Frontend: React + Vite + GSAP
- Backend: FastAPI / Python
- Authentication: Supabase Auth
- Database: Supabase PostgreSQL
- File storage: Supabase Storage
- AI: Gemini API
- ML/analytics: Python service layer (task scoring, expense classification, anomaly checks)
- Frontend deployment: Vercel
- Backend deployment: Render / Railway / Fly.io

## Core pipeline

```text
USER
  ↓
React + Vite frontend (Vercel)
  ↓ HTTPS / REST
FastAPI backend
  ├── validates Supabase JWT
  ├── business logic
  ├── task/planner/reminder engine
  ├── finance + savings logic
  ├── document extraction/search/chat
  ├── journal/college/growth/settings
  ├── ML/analytics
  └── Gemini service
       ↓
Supabase
  ├── Auth
  ├── PostgreSQL
  └── Private Storage
```

**Security rule:** `GEMINI_API_KEY` and `SUPABASE_SECRET_KEY` stay in the backend only.

---

## Feature pipelines

### Authentication

```text
React login
  ↓
POST /api/auth/login
  ↓
Supabase Auth
  ↓
JWT access token
  ↓
React stores token
  ↓
Authorization: Bearer <token>
  ↓
FastAPI verifies token
  ↓
Authenticated user_id is used for every database operation
```

### Tasks / Planner / Reminders

```text
Add task
  ↓
FastAPI validation
  ↓
Priority score
  ↓
Supabase tasks
  ↓
Task history

Weekly Planner
  ↓
Conflict detection
  ↓
Planner event
  ├── linked task (optional)
  └── linked reminder (optional)
```

### Finance + Savings

Savings Tracker is intentionally merged into Finance.

```text
Expense
  ↓
Category logic
  ↓
Anomaly check
  ↓
Supabase
  ↓
Budget + Savings + Goal + Forecast calculation
  ↓
Actionable recommendation
```

### Documents

```text
PDF / DOCX / TXT / image upload
  ↓
FastAPI validates size/type
  ↓
Supabase private Storage
  ↓
Text extraction / OCR when available
  ↓
Date extraction
  ↓
Categorization
  ↓
PostgreSQL metadata + extracted text
  ↓
Search / Download / Important Dates / Chat
```

There is **no separate Summarization backend module**. A summary is a question asked inside Document Chat.

### Document Chat

```text
Question
  ↓
POST /api/documents/{id}/chat
  ↓
Retrieve relevant chunks from the selected document
  ↓
Gemini receives only the question + document context
  ↓
Grounded, question-specific answer
```

Examples:

- “Summarize this document” → useful document insight.
- “What is the deadline?” → exact deadline and what it refers to.
- “What are the requirements?” → requirements from the document.
- If missing → `I couldn't find that information in <document>.`

### Journal

```text
Dashboard journal
  ↓
PUT /api/journals
  ↓
One entry per user per date
  ↓
Supabase
  ↓
Journal History
```

### Dashboard

```text
GET /api/dashboard
  ↓
Backend aggregates tasks + reminders + journal
  ↓
React receives one compact payload
```

---

## Supabase setup

1. Create a Supabase project.
2. Open **SQL Editor**.
3. Run `backend/supabase/schema.sql`.
4. Go to Storage and create a **private** bucket named `documents`.
5. Copy your Project URL, anon key and service-role key.

Never put the service-role key in the frontend.

## Gemini setup

Create a Gemini API key and place it only in `backend/.env`:

```env
GEMINI_API_KEY=your_key_here
GEMINI_MODEL=gemini-2.5-flash
```

## Backend setup (Windows PowerShell)

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
```

Fill `.env`:

```env
SUPABASE_URL=...
SUPABASE_PUBLISHABLE_KEY=...
SUPABASE_SECRET_KEY=...
GEMINI_API_KEY=...
FRONTEND_URL=http://localhost:5173
```

Run:

```powershell
uvicorn app.main:app --reload --port 8000
```

Swagger: `http://127.0.0.1:8000/docs`

Health: `http://127.0.0.1:8000/health`

## Frontend setup

```powershell
cd frontend
npm install
npm run dev
```

Create `frontend/.env`:

```env
VITE_API_BASE_URL=http://127.0.0.1:8000
VITE_SUPABASE_URL=...
VITE_SUPABASE_PUBLISHABLE_KEY=...
```

`frontend/src/services/api.js` is included as the central FastAPI connection helper.

### Migration order from localStorage to backend

Do not replace everything at once. Connect in this order:

1. Login
2. Profile Save
3. Tasks
4. Weekly Planner
5. Smart Reminders
6. Finance + Savings
7. Documents
8. Journal
9. College
10. Settings
11. Dashboard
12. AI Assistant

Keep the existing frontend fallback until each endpoint is verified in Swagger.

---

## Main API endpoints

### Auth
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`

### Profile
- `GET /api/profile`
- `PATCH /api/profile`

### Tasks
- `GET /api/tasks`
- `POST /api/tasks`
- `PATCH /api/tasks/{id}`
- `DELETE /api/tasks/{id}`
- `GET /api/tasks/history/all`

### Planner
- `GET /api/planner`
- `POST /api/planner`

### Reminders
- `GET /api/reminders`
- `POST /api/reminders`
- `PATCH /api/reminders/{id}`
- `DELETE /api/reminders/{id}`

### Finance + Savings
- `GET /api/finance/overview`
- `GET /api/finance/expenses`
- `POST /api/finance/expenses`
- `PUT /api/finance/budget`
- `GET /api/finance/saving-goals`
- `POST /api/finance/saving-goals`
- `POST /api/finance/savings/contribute`

### Documents
- `GET /api/documents`
- `POST /api/documents/upload`
- `GET /api/documents/search?q=...`
- `GET /api/documents/{id}`
- `GET /api/documents/{id}/download`
- `GET /api/documents/{id}/dates`
- `POST /api/documents/{id}/chat`
- `DELETE /api/documents/{id}`

### Journal
- `GET /api/journals`
- `GET /api/journals/{date}`
- `PUT /api/journals`
- `DELETE /api/journals/{id}`

### College
- `GET /api/college/timetable`
- `GET /api/college/attendance`
- `POST /api/college/attendance`
- `GET /api/college/assignments`
- `GET /api/college/exams`
- `GET /api/college/notices`

### Growth
- `GET /api/growth/overview`

### Settings
- `GET /api/settings`
- `PATCH /api/settings`

### Dashboard
- `GET /api/dashboard`

### AI Assistant
- `POST /api/assistant/message`

---

## Deployment pipeline

```text
GitHub
  ├── frontend/ → Vercel
  └── backend/  → Render / Railway / Fly.io

Backend
  ├── Supabase Auth
  ├── Supabase PostgreSQL
  ├── Supabase Storage
  └── Gemini
```

Production frontend:

```env
VITE_API_BASE_URL=https://YOUR_BACKEND_DOMAIN
```

Production backend:

```env
FRONTEND_URL=https://YOUR_VERCEL_DOMAIN
```

## Before public deployment

- Verify every endpoint in Swagger.
- Test two separate users to confirm user isolation.
- Never commit `.env`.
- Keep Storage bucket private.
- Add a background worker/service worker for reliable push notifications when the browser is closed.
- Add rate limiting and audit logging.
- For scanned PDFs/images, install Tesseract on the backend host or replace OCR with a managed OCR pipeline.
