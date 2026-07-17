# PuntualMed

Aplicacion de recordatorios medicos para personas con Alzheimer y sus familiares.

## Arquitectura

- App movil: React Native + Expo + TypeScript.
- Backend: monolito modular FastAPI en `backend/app`.
- Worker: APScheduler en `backend/app/worker.py`, desplegado como Background Worker separado.
- Base de datos: PostgreSQL Supabase.
- Storage: Supabase Storage compatible S3 para fotos de confirmacion.
- Auth: Supabase Auth y JWT.
- IA: `AIProvider` con implementacion Zhipu GLM en `backend/app/services/ai_provider.py`.
- Notificaciones: Expo Push y Telegram Bot API.

## Modulos backend

- `users`: perfil, familiar, push token y chat id de Telegram.
- `meds`: CRUD de medicamentos y OCR de receta.
- `reminders`: tomas programadas y confirmacion con foto.
- `symptoms`: registro de sintomas inusuales.
- `calendar`: adherencia diaria agregada.
- `ai`: chat, resumen de adherencia y analisis de sintomas.
- `telegram`: webhook `/start <user_id>` para vincular al familiar.

## Comandos

```bash
npm install
npm run start
npm run lint
npx tsc --noEmit
```

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload
python -m app.worker
```

## Variables

La app movil usa:

```bash
EXPO_PUBLIC_API_URL=http://localhost:8000
```

El backend usa `backend/.env.example` como base:

```bash
DATABASE_URL=postgresql+psycopg://...
SUPABASE_JWT_SECRET=...
SUPABASE_STORAGE_BUCKET=intake-photos
SUPABASE_S3_ENDPOINT=...
SUPABASE_S3_ACCESS_KEY=...
SUPABASE_S3_SECRET_KEY=...
ZHIPU_API_KEY=...
TELEGRAM_BOT_TOKEN=...
MISSED_GRACE_MINUTES=30
```

## Despliegue

`render.yaml` define dos servicios:

- `puntualmed-api`: Web Service Docker ejecutando FastAPI.
- `puntualmed-worker`: Background Worker Docker ejecutando `python -m app.worker`.

Ambos servicios deben compartir las variables de Supabase, Zhipu y Telegram.
