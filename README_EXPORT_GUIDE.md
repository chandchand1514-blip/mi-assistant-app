# M.I Assistant - Complete Source Code Export

Generated: 2026-12-07T20:41:00.169Z
Package: `MI-Assistant-Full-Source-Code.zip`

---

## 1. Project Overview & Architecture

M.I Assistant is a full-stack React + TypeScript + Express + Vite AI coding studio, voice assistant, PWA, and native Android APK builder.

### Core Tech Stack
- **Frontend**: React 19, TypeScript, Vite 6, Tailwind CSS v4, Motion (`motion/react`), Lucide Icons, `react-markdown` + `remark-gfm`, `jszip`
- **Backend**: Node.js + Express (`server.ts`), TSX runtime, `@google/genai` SDK, `nodemailer`, `sharp`, Android SDK build tools (`server/apkBuilder.ts`)
- **Databases**:
  - Firebase Firestore + Firebase Auth (`firebase`, `firebase-admin`, `firebase-applet-config.json`, `firebase-blueprint.json`, `firestore.rules`)
  - PostgreSQL + Drizzle ORM (`src/db/schema.ts`, `src/db/index.ts`, `src/db/users.ts`, `src/db/drizzle.config.ts`)
- **PWA**: `public/manifest.json`, `public/sw.js`, `index.html`

---

## 2. Frontend Components, Pages & Features

### Main Application (`src/App.tsx`)
- **AI Coding Studio & Live Preview**: Self-contained HTML/CSS/JS + `<model-viewer>` 3D generation in sandboxed live iframe, split/full preview, and open-in-new-tab flow.
- **Chat & Multi-Session Management**: Session creation, switching, deletion, renaming, search, and cloud/local persistence.
- **Voice & Audio Engine**: Speech-to-Text via mic + `/api/transcribe`, Text-to-Speech via Sarvam AI (`/api/tts`) and Gemini TTS with Web Audio API waveform visualization (`AudioWaveformVisualizer.tsx`).
- **Image & File Processing**: Multi-file upload, vision prompt analysis, image generation via `/api/generate-image`, and image lightbox.
- **Authentication & Login**:
  - Google Sign-In / Sign-Up (Popup, Redirect, Chrome Custom Tabs)
  - Email + Password Login / Signup / Forgot Password
  - 6-digit Email OTP verification (`/api/send-email-otp`, `/api/verify-email-otp`)
  - Guest mode fallback & `requireAuth` backend middleware (`src/middleware/auth.ts`)
- **Standalone Routes**:
  - `/?page=builder` or `/builder` -> Full-screen 5-step App Builder Studio
  - `/?page=apk` or `/apk` -> Standalone APK download page (`ApkStandalonePage.tsx`)
  - `/pub/:id` -> Publicly hosted published web apps (`VercelDeployPlatform.tsx` + `server.ts`)

### Component Modules (`src/components/`)
- `AppBuilderModal.tsx` — 5-Step Android App Builder (Basic Info, Logo & Photo, Splash Screen, Dynamic Permissions, Download APK / Studio ZIP)
- `ApkStandalonePage.tsx` — Direct standalone APK build & download page
- `FullPageSettingsModal.tsx` — AI Model selector, Sarvam/Studio Voices, Language & Locale, Feature Toggles, Account & Cloud Status
- `VercelDeployPlatform.tsx` — One-click web app publishing, slug management, live URLs, and unpublish/delete controls
- `UserProfileModal.tsx` & `UserAvatar.tsx` — Profile management, avatar upload, 1-Day Pass status
- `AppVersionsModal.tsx` — Prompt-level version history & instant restore
- `AgentToolModal.tsx` — Step/tool execution inspector
- `AudioWaveformVisualizer.tsx` — Real-time canvas waveform for mic & TTS playback
- `GoogleChatModal.tsx` & `GoogleSlidesModal.tsx` — Google Workspace OAuth integrations
- `SourceExportModal.tsx` — Full project ZIP exporter UI with manifest & excluded files report

### Android Native Generator (`src/utils/androidProjectGenerator.ts` & `server/apkBuilder.ts`)
- Generates full Android Java/Gradle project ZIPs and compiles signed native `.apk` packages on the server using `aapt2`, `javac`, `d8`, `zipalign`, and `apksigner`.
- Dynamically injects only the permissions enabled by the user in Step 4 into `AndroidManifest.xml` and `MainActivity.java`.

---

## 3. Backend API Endpoints (`server.ts`)

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health`, `/_health`, `/healthz` | Health check & Android build tools status |
| ALL | `/api/auth/google/callback` | Google OAuth/GSI redirect callback |
| POST | `/api/chat` | Server-side Gemini chat streaming/generation |
| POST | `/api/transcribe` | Audio-to-text transcription |
| POST | `/api/generate-image` | AI image generation |
| POST / GET | `/api/tts` | Sarvam AI & Gemini Indian Text-to-Speech |
| POST | `/api/build-apk` | Native Android APK compilation & download |
| POST / GET | `/api/db/sync-user`, `/api/db/apps` | Authenticated PostgreSQL user & app sync |
| GET / POST | `/api/gmail-smtp/status`, `/config`, `/test` | Gmail SMTP App Password verification & status |
| POST | `/api/send-password-email` | Automated password + OTP delivery via SMTP |
| POST | `/api/send-email-otp`, `/api/verify-email-otp` | Resend + Gmail SMTP 6-digit OTP verification |
| POST | `/api/phonepe/live-gateway`, `/initiate`, `/verify`, `/callback` | PhonePe UPI payment gateway & status check |
| POST / GET / ALL | `/api/verify-utr`, `/api/utr/submit`, `/status`, `/approve`, `/reject`, `/history` | 12-digit UTR payment submission & Telegram admin approval sync |
| POST / GET / DELETE | `/api/publish`, `/api/published-apps`, `/api/unpublish/:id`, `/api/republish/:id` | Web app hosting & publishing registry |
| GET | `/pub/:id` | Serves live published single-file web apps |
| GET | `/api/export-source-zip`, `/MI-Assistant-Full-Source-Code.zip` | Downloads complete sanitized project ZIP |
| GET | `/api/export-source-manifest` | JSON inventory of included & excluded files |

---

## 4. Database Configuration & External Services

### A. Firebase Firestore & Auth (Outside AI Studio Sandbox)
- **Project ID**: `fluted-voyager-004qf`
- **Firestore Database ID**: `ai-studio-remixremixmiassi-f70af2ae-2dd9-4358-a50f-c7c48e8a4e3d`
- **Collections** (defined in `firebase-blueprint.json` & `firestore.rules`):
  - `sessions`, `user_files`, `user_profiles`, `published_apps`, `created_android_apps`, `payment_utrs`
- **To Export Firestore Data**:
```bash
gcloud firestore export gs://YOUR_BUCKET_NAME --project=fluted-voyager-004qf --database=ai-studio-remixremixmiassi-f70af2ae-2dd9-4358-a50f-c7c48e8a4e3d
```
- **To Deploy Rules**:
```bash
firebase deploy --only firestore:rules --project=fluted-voyager-004qf
```

### B. Cloud SQL PostgreSQL (Drizzle ORM)
- Schema defined in `src/db/schema.ts` (`users`, `created_apps`, `chat_sessions`).
- Push schema to a new PostgreSQL DB after setting `SQL_HOST`, `SQL_DB_NAME`, `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD`:
```bash
npx drizzle-kit push --config=src/db/drizzle.config.ts
```

### C. External Vercel Payment Gateway
- Live endpoint used by PhonePe/UTR flows: `https://mi-payment.vercel.app/payment.php`
- Hosted separately on Vercel (not stored inside this workspace). Replace or host your own PHP endpoint if migrating payments.

### D. Environment Variables Required (See `.env.example`)
- `GEMINI_API_KEY` — Google Gemini AI API key
- `SARVAM_API_KEY` — Sarvam AI TTS key
- `RESEND_API_KEY` — Resend Email API key
- `TRIPO3D_API_KEY` — Tripo3D text-to-3D API key
- `GMAIL_USER`, `GMAIL_APP_PASSWORD` (or `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`)
- `PHONEPE_MERCHANT_ID`
- `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`, `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD`
- `APP_URL`, `PORT`

---

## 5. Setup, Build & Deployment

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env
# Fill in your own GEMINI_API_KEY and optional integration secrets inside .env

# 3. Run in development mode (Port 3000)
npm run dev

# 4. Build for production
npm run build

# 5. Start production server
npm start
```

*(Note: Real server-side APK compilation in `server/apkBuilder.ts` requires Android SDK build-tools (`aapt2`, `d8`, `zipalign`, `apksigner`), JDK (`javac`), and `keystore/debug.keystore` on Linux; without them, the browser-based Android Studio Gradle Project ZIP generator in `src/utils/androidProjectGenerator.ts` works everywhere.)*

---

## 6. Complete Exported Files (48 Files)

- `.env.example` (config, 1.3 KB)
- `.gitignore` (config, 0.1 KB)
- `bun.lock` (config, 167.3 KB)
- `firebase-applet-config.json` (database, 0.5 KB)
- `firebase-blueprint.json` (database, 8.2 KB)
- `firestore.rules` (database, 2.0 KB)
- `gmail-smtp-config.example.json` (config, 0.2 KB, secrets redacted)
- `index.html` (public, 1.4 KB)
- `metadata.json` (config, 0.3 KB)
- `package.json` (config, 1.4 KB)
- `public/google4c7c29694a2e951b.html` (public, 0.1 KB)
- `public/manifest.json` (public, 0.9 KB)
- `public/sw.js` (public, 0.7 KB)
- `published_apps.json` (data, 50.6 KB)
- `sarvam_test.py` (scripts, 0.8 KB)
- `server.ts` (backend, 121.9 KB, secrets redacted)
- `server/apkBuilder.js` (backend, 47.6 KB)
- `server/apkBuilder.ts` (backend, 50.1 KB)
- `server/sourceExporter.ts` (backend, 18.1 KB)
- `src/App.tsx` (frontend, 585.0 KB, secrets redacted)
- `src/components/AgentToolModal.tsx` (frontend, 8.7 KB)
- `src/components/ApkStandalonePage.tsx` (frontend, 9.0 KB)
- `src/components/AppBuilderModal.tsx` (frontend, 171.5 KB)
- `src/components/AppVersionsModal.tsx` (frontend, 9.9 KB)
- `src/components/AudioWaveformVisualizer.tsx` (frontend, 17.2 KB)
- `src/components/FullPageSettingsModal.tsx` (frontend, 44.3 KB)
- `src/components/GoogleChatModal.tsx` (frontend, 18.7 KB)
- `src/components/GoogleSlidesModal.tsx` (frontend, 33.2 KB)
- `src/components/SourceExportModal.tsx` (frontend, 18.8 KB)
- `src/components/UserAvatar.tsx` (frontend, 2.2 KB)
- `src/components/UserProfileModal.tsx` (frontend, 18.0 KB)
- `src/components/VercelDeployPlatform.tsx` (frontend, 83.7 KB)
- `src/db/drizzle.config.ts` (database, 1.0 KB)
- `src/db/index.ts` (database, 0.7 KB)
- `src/db/schema.ts` (database, 1.9 KB)
- `src/db/users.ts` (database, 2.3 KB)
- `src/firebase.ts` (database, 35.5 KB)
- `src/index.css` (frontend, 2.9 KB)
- `src/lib/firebase-admin.ts` (database, 0.3 KB)
- `src/main.tsx` (frontend, 0.2 KB)
- `src/middleware/auth.ts` (backend, 0.8 KB)
- `src/utils/androidProjectGenerator.ts` (frontend, 50.1 KB)
- `test-msg.js` (scripts, 1.2 KB)
- `test-regex.js` (scripts, 0.2 KB)
- `test-tts.ts` (scripts, 0.5 KB)
- `tsconfig.json` (config, 0.5 KB)
- `update-tab.js` (scripts, 1.7 KB)
- `vite.config.ts` (config, 0.7 KB)

---

## 7. Excluded / Non-Exported Files (8 Entries)

- `node_modules/` — Installed npm dependencies (reinstall via npm install)
- `dist/` — Compiled build output (rebuilt via npm run build)
- `.aistudio/` — AI Studio platform runtime internal state
- `.env / .env.*` — Runtime environment secrets excluded for security (use .env.example)
- `gmail-smtp-config.json` — Contains live Gmail appPassword secret (replaced with redacted gmail-smtp-config.example.json)
- `.email_otp_cache.json` — Ephemeral runtime OTP cache
- `prev_app.tsx` — 0-byte empty temporary file
- `public/assets/aistudio/` — 35 MB chat attachment video & test screenshots (not part of app source code)
