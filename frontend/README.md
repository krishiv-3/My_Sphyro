# MYSPHYRO — Production-Style Frontend Prototype

A React + Vite + GSAP frontend for an AI-powered Personal Life Operating System.

## Module sequence

1. Smart Dashboard
2. College
3. Productivity
4. Finance
5. Documents
6. Personal
7. Growth & Consistency
8. Savings Tracker
9. AI Assistant (Voice + Chat)

## Included frontend interactions

- Premium MYSPHYRO landing page, login, affirmation flow and theme system
- College tabs: timetable, attendance calculations, assignments, exams, notices, deadlines
- Productivity: to-do CRUD, daily/weekly planner, explainable priority scoring, reminders
- Finance: budgets, expenses, demo auto-categorization, anomaly flagging, spending analysis, saving goals and recommendations
- Documents: upload metadata, categorization, extraction status, summaries, search, important dates and document chat demo
- Personal: shopping, requirements, goals, notes and reminders
- Growth: daily/weekly consistency, progress, completion rate, goal progress, habits, productivity score and comparison
- Savings: amount saved, monthly target, percentage, previous month comparison, streak, goals and projection
- Voice commands using browser SpeechRecognition plus speech synthesis feedback
- Full architecture pipeline shown in-product
- LocalStorage persistence for frontend demo data

## Demo login

- Email: `demo@mysphyro.app`
- Password: `mysphyro123`

## Run

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

## Important production note

This package is intentionally the complete **frontend** requested here. LocalStorage, demo authentication, heuristic frontend ML-like scoring, document metadata extraction demos and browser voice APIs are suitable for hackathon/frontend demonstration only. A production deployment should connect these screens to the FastAPI/PostgreSQL/ML backend, use real authentication/authorization, secure file storage, server-side OCR/NLP, model inference, notifications and audit logging.


## Final functional update

This update intentionally preserves the existing MYSPHYRO visual language and leaves the Profile implementation unchanged.

Added/fixed:
- Dashboard: removed the architecture pipeline from the everyday dashboard and added compact Today at a Glance + date-based Daily Journal.
- About: moved Detailed System Architecture / Data-to-Action sequence here.
- Productivity: working Weekly Planner task creation with date/time/duration/priority/reminder, conflict warning, editable Smart Reminders, duplicate prevention, and task history linkage.
- Finance: replaced repetitive money nudges with actionable recommendations, forecast reasoning, direct savings action, and explainability.
- Documents: original uploaded file persistence in IndexedDB, working preview/download, PDF/DOCX/TXT text extraction, visible extracted text, search over extracted content, summaries, document actions, and editable date reminders with duplicate prevention.
- Settings → Notifications: browser/device permission, test notification, reminder frequency, active hours, quiet hours, and urgent exception controls.
- Settings → Account & Data: working local JSON export and local assistant-history clearing.

### Frontend-only limitations
Browser notification checks run while MYSPHYRO is open. Reliable background push after the browser is closed requires the production backend/service-worker push architecture.
Image OCR (JPG/PNG/scanned-only PDFs) should be connected to the production OCR service; browser PDF text extraction works for text-based PDFs.

## Final UX consolidation
- Removed the viewer-facing architecture/data-to-action sequence from the product About experience and replaced it with a user-focused About MYSPHYRO introduction.
- Removed the separate Documents Summarization tab; summarization remains available through grounded Chat with Documents.
- Document Q&A now distinguishes summaries, deadlines and keyword-relevant questions, shows the source document, and avoids inventing missing answers.
- Document Search is visually separated at the far-right of the document tabs.
- Removed Savings Tracker from the main sidebar and consolidated its metrics, comparisons, streak, goals and projection inside Finance → Savings.
