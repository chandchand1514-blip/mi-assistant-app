import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';

export interface ExportedFileEntry {
  relativePath: string;
  sizeBytes: number;
  category: 'frontend' | 'backend' | 'config' | 'database' | 'public' | 'scripts' | 'data' | 'docs';
  redacted: boolean;
}

export interface ExcludedFileEntry {
  relativePath: string;
  reason: string;
}

export interface SourceExportManifest {
  packageName: string;
  generatedAt: string;
  totalFiles: number;
  totalUncompressedBytes: number;
  estimatedZipBytes?: number;
  files: ExportedFileEntry[];
  excludedFiles: ExcludedFileEntry[];
  environmentVariables: string[];
  externalServices: Array<{
    name: string;
    purpose: string;
    configLocation: string;
  }>;
}

const EXCLUDED_DIRS = new Set([
  'node_modules',
  'dist',
  'build',
  '.git',
  '.aistudio',
  'coverage',
  '.next',
  '.vite',
]);

const TEXT_EXTENSIONS = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs',
  '.json', '.html', '.css', '.scss', '.md', '.txt',
  '.rules', '.py', '.sh', '.env', '.example', '.xml',
  '.yaml', '.yml', '.svg', '.sql'
]);

const KNOWN_SECRET_LITERALS = [
  {
    pattern: /'re_[A-Za-z0-9_]+'/g,
    replacement: `'' /* REDACTED: Configure RESEND_API_KEY in environment variables */`,
  },
  {
    pattern: /"re_[A-Za-z0-9_]+"/g,
    replacement: `""`,
  },
  {
    pattern: /re_[A-Za-z0-9_]{16,}/g,
    replacement: `YOUR_RESEND_API_KEY`,
  },
  {
    pattern: /tsk_[A-Za-z0-9_]{16,}/g,
    replacement: `YOUR_TRIPO3D_API_KEY`,
  },
];

function classifyFile(relPath: string): ExportedFileEntry['category'] {
  const norm = relPath.replace(/\\/g, '/');
  if (norm.startsWith('src/db/') || norm === 'firebase-blueprint.json' || norm === 'firestore.rules' || norm === 'firebase-applet-config.json' || norm === 'src/firebase.ts' || norm === 'src/lib/firebase-admin.ts') {
    return 'database';
  }
  if (norm.startsWith('server/') || norm === 'server.ts' || norm.startsWith('src/middleware/')) {
    return 'backend';
  }
  if (norm.startsWith('src/')) {
    return 'frontend';
  }
  if (norm.startsWith('public/') || norm === 'index.html') {
    return 'public';
  }
  if (norm.endsWith('.py') || norm.startsWith('test-') || norm === 'update-tab.js') {
    return 'scripts';
  }
  if (norm === 'published_apps.json') {
    return 'data';
  }
  return 'config';
}

function redactSensitiveText(relPath: string, content: string): { content: string; redacted: boolean } {
  let updated = content;
  let redacted = false;

  for (const rule of KNOWN_SECRET_LITERALS) {
    if (rule.pattern.test(updated)) {
      updated = updated.replace(rule.pattern, rule.replacement);
      redacted = true;
    }
  }

  return { content: updated, redacted };
}

function buildReadmeExportGuide(
  files: ExportedFileEntry[],
  excludedFiles: ExcludedFileEntry[]
): string {
  const fileListText = files
    .map((f) => `- \`${f.relativePath}\` (${f.category}, ${(f.sizeBytes / 1024).toFixed(1)} KB${f.redacted ? ', secrets redacted' : ''})`)
    .join('\n');

  const excludedListText = excludedFiles
    .map((f) => `- \`${f.relativePath}\` — ${f.reason}`)
    .join('\n');

  return [
    '# M.I Assistant - Complete Source Code Export',
    '',
    `Generated: ${new Date().toISOString()}`,
    'Package: `MI-Assistant-Full-Source-Code.zip`',
    '',
    '---',
    '',
    '## 1. Project Overview & Architecture',
    '',
    'M.I Assistant is a full-stack React + TypeScript + Express + Vite AI coding studio, voice assistant, PWA, and native Android APK builder.',
    '',
    '### Core Tech Stack',
    '- **Frontend**: React 19, TypeScript, Vite 6, Tailwind CSS v4, Motion (`motion/react`), Lucide Icons, `react-markdown` + `remark-gfm`, `jszip`',
    '- **Backend**: Node.js + Express (`server.ts`), TSX runtime, `@google/genai` SDK, `nodemailer`, `sharp`, Android SDK build tools (`server/apkBuilder.ts`)',
    '- **Databases**:',
    '  - Firebase Firestore + Firebase Auth (`firebase`, `firebase-admin`, `firebase-applet-config.json`, `firebase-blueprint.json`, `firestore.rules`)',
    '  - PostgreSQL + Drizzle ORM (`src/db/schema.ts`, `src/db/index.ts`, `src/db/users.ts`, `src/db/drizzle.config.ts`)',
    '- **PWA**: `public/manifest.json`, `public/sw.js`, `index.html`',
    '',
    '---',
    '',
    '## 2. Frontend Components, Pages & Features',
    '',
    '### Main Application (`src/App.tsx`)',
    '- **AI Coding Studio & Live Preview**: Self-contained HTML/CSS/JS + `<model-viewer>` 3D generation in sandboxed live iframe, split/full preview, and open-in-new-tab flow.',
    '- **Chat & Multi-Session Management**: Session creation, switching, deletion, renaming, search, and cloud/local persistence.',
    '- **Voice & Audio Engine**: Speech-to-Text via mic + `/api/transcribe`, Text-to-Speech via Sarvam AI (`/api/tts`) and Gemini TTS with Web Audio API waveform visualization (`AudioWaveformVisualizer.tsx`).',
    '- **Image & File Processing**: Multi-file upload, vision prompt analysis, image generation via `/api/generate-image`, and image lightbox.',
    '- **Authentication & Login**:',
    '  - Google Sign-In / Sign-Up (Popup, Redirect, Chrome Custom Tabs)',
    '  - Email + Password Login / Signup / Forgot Password',
    '  - 6-digit Email OTP verification (`/api/send-email-otp`, `/api/verify-email-otp`)',
    '  - Guest mode fallback & `requireAuth` backend middleware (`src/middleware/auth.ts`)',
    '- **Standalone Routes**:',
    '  - `/?page=builder` or `/builder` -> Full-screen 5-step App Builder Studio',
    '  - `/?page=apk` or `/apk` -> Standalone APK download page (`ApkStandalonePage.tsx`)',
    '  - `/pub/:id` -> Publicly hosted published web apps (`VercelDeployPlatform.tsx` + `server.ts`)',
    '',
    '### Component Modules (`src/components/`)',
    '- `AppBuilderModal.tsx` — 5-Step Android App Builder (Basic Info, Logo & Photo, Splash Screen, Dynamic Permissions, Download APK / Studio ZIP)',
    '- `ApkStandalonePage.tsx` — Direct standalone APK build & download page',
    '- `FullPageSettingsModal.tsx` — AI Model selector, Sarvam/Studio Voices, Language & Locale, Feature Toggles, Account & Cloud Status',
    '- `VercelDeployPlatform.tsx` — One-click web app publishing, slug management, live URLs, and unpublish/delete controls',
    '- `UserProfileModal.tsx` & `UserAvatar.tsx` — Profile management, avatar upload, 1-Day Pass status',
    '- `AppVersionsModal.tsx` — Prompt-level version history & instant restore',
    '- `AgentToolModal.tsx` — Step/tool execution inspector',
    '- `AudioWaveformVisualizer.tsx` — Real-time canvas waveform for mic & TTS playback',
    '- `GoogleChatModal.tsx` & `GoogleSlidesModal.tsx` — Google Workspace OAuth integrations',
    '- `SourceExportModal.tsx` — Full project ZIP exporter UI with manifest & excluded files report',
    '',
    '### Android Native Generator (`src/utils/androidProjectGenerator.ts` & `server/apkBuilder.ts`)',
    '- Generates full Android Java/Gradle project ZIPs and compiles signed native `.apk` packages on the server using `aapt2`, `javac`, `d8`, `zipalign`, and `apksigner`.',
    '- Dynamically injects only the permissions enabled by the user in Step 4 into `AndroidManifest.xml` and `MainActivity.java`.',
    '',
    '---',
    '',
    '## 3. Backend API Endpoints (`server.ts`)',
    '',
    '| Method | Endpoint | Purpose |',
    '|---|---|---|',
    '| GET | `/api/health`, `/_health`, `/healthz` | Health check & Android build tools status |',
    '| ALL | `/api/auth/google/callback` | Google OAuth/GSI redirect callback |',
    '| POST | `/api/chat` | Server-side Gemini chat streaming/generation |',
    '| POST | `/api/transcribe` | Audio-to-text transcription |',
    '| POST | `/api/generate-image` | AI image generation |',
    '| POST / GET | `/api/tts` | Sarvam AI & Gemini Indian Text-to-Speech |',
    '| POST | `/api/build-apk` | Native Android APK compilation & download |',
    '| POST / GET | `/api/db/sync-user`, `/api/db/apps` | Authenticated PostgreSQL user & app sync |',
    '| GET / POST | `/api/gmail-smtp/status`, `/config`, `/test` | Gmail SMTP App Password verification & status |',
    '| POST | `/api/send-password-email` | Automated password + OTP delivery via SMTP |',
    '| POST | `/api/send-email-otp`, `/api/verify-email-otp` | Resend + Gmail SMTP 6-digit OTP verification |',
    '| POST | `/api/phonepe/live-gateway`, `/initiate`, `/verify`, `/callback` | PhonePe UPI payment gateway & status check |',
    '| POST / GET / ALL | `/api/verify-utr`, `/api/utr/submit`, `/status`, `/approve`, `/reject`, `/history` | 12-digit UTR payment submission & Telegram admin approval sync |',
    '| POST / GET / DELETE | `/api/publish`, `/api/published-apps`, `/api/unpublish/:id`, `/api/republish/:id` | Web app hosting & publishing registry |',
    '| GET | `/pub/:id` | Serves live published single-file web apps |',
    '| GET | `/api/export-source-zip`, `/MI-Assistant-Full-Source-Code.zip` | Downloads complete sanitized project ZIP |',
    '| GET | `/api/export-source-manifest` | JSON inventory of included & excluded files |',
    '',
    '---',
    '',
    '## 4. Database Configuration & External Services',
    '',
    '### A. Firebase Firestore & Auth (Outside AI Studio Sandbox)',
    '- **Project ID**: `fluted-voyager-004qf`',
    '- **Firestore Database ID**: `ai-studio-remixremixmiassi-f70af2ae-2dd9-4358-a50f-c7c48e8a4e3d`',
    '- **Collections** (defined in `firebase-blueprint.json` & `firestore.rules`):',
    '  - `sessions`, `user_files`, `user_profiles`, `published_apps`, `created_android_apps`, `payment_utrs`',
    '- **To Export Firestore Data**:',
    '```bash',
    'gcloud firestore export gs://YOUR_BUCKET_NAME --project=fluted-voyager-004qf --database=ai-studio-remixremixmiassi-f70af2ae-2dd9-4358-a50f-c7c48e8a4e3d',
    '```',
    '- **To Deploy Rules**:',
    '```bash',
    'firebase deploy --only firestore:rules --project=fluted-voyager-004qf',
    '```',
    '',
    '### B. Cloud SQL PostgreSQL (Drizzle ORM)',
    '- Schema defined in `src/db/schema.ts` (`users`, `created_apps`, `chat_sessions`).',
    '- Push schema to a new PostgreSQL DB after setting `SQL_HOST`, `SQL_DB_NAME`, `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD`:',
    '```bash',
    'npx drizzle-kit push --config=src/db/drizzle.config.ts',
    '```',
    '',
    '### C. External Vercel Payment Gateway',
    '- Live endpoint used by PhonePe/UTR flows: `https://mi-payment.vercel.app/payment.php`',
    '- Hosted separately on Vercel (not stored inside this workspace). Replace or host your own PHP endpoint if migrating payments.',
    '',
    '### D. Environment Variables Required (See `.env.example`)',
    '- `GEMINI_API_KEY` — Google Gemini AI API key',
    '- `SARVAM_API_KEY` — Sarvam AI TTS key',
    '- `RESEND_API_KEY` — Resend Email API key',
    '- `TRIPO3D_API_KEY` — Tripo3D text-to-3D API key',
    '- `GMAIL_USER`, `GMAIL_APP_PASSWORD` (or `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`)',
    '- `PHONEPE_MERCHANT_ID`',
    '- `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`, `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD`',
    '- `APP_URL`, `PORT`',
    '',
    '---',
    '',
    '## 5. Setup, Build & Deployment',
    '',
    '```bash',
    '# 1. Install dependencies',
    'npm install',
    '',
    '# 2. Configure environment',
    'cp .env.example .env',
    '# Fill in your own GEMINI_API_KEY and optional integration secrets inside .env',
    '',
    '# 3. Run in development mode (Port 3000)',
    'npm run dev',
    '',
    '# 4. Build for production',
    'npm run build',
    '',
    '# 5. Start production server',
    'npm start',
    '```',
    '',
    '*(Note: Real server-side APK compilation in `server/apkBuilder.ts` requires Android SDK build-tools (`aapt2`, `d8`, `zipalign`, `apksigner`), JDK (`javac`), and `keystore/debug.keystore` on Linux; without them, the browser-based Android Studio Gradle Project ZIP generator in `src/utils/androidProjectGenerator.ts` works everywhere.)*',
    '',
    '---',
    '',
    `## 6. Complete Exported Files (${files.length} Files)`,
    '',
    fileListText,
    '',
    '---',
    '',
    `## 7. Excluded / Non-Exported Files (${excludedFiles.length} Entries)`,
    '',
    excludedListText,
    '',
  ].join('\n');
}

export async function buildSourceExportPackage(rootDir: string = process.cwd()): Promise<{
  zipBuffer: Buffer;
  manifest: SourceExportManifest;
}> {
  const resolvedRoot = path.resolve(rootDir);
  const zip = new JSZip();
  const files: ExportedFileEntry[] = [];
  const excludedFiles: ExcludedFileEntry[] = [
    { relativePath: 'node_modules/', reason: 'Installed npm dependencies (reinstall via npm install)' },
    { relativePath: 'dist/', reason: 'Compiled build output (rebuilt via npm run build)' },
    { relativePath: '.aistudio/', reason: 'AI Studio platform runtime internal state' },
    { relativePath: '.env / .env.*', reason: 'Runtime environment secrets excluded for security (use .env.example)' },
    { relativePath: 'gmail-smtp-config.json', reason: 'Contains live Gmail appPassword secret (replaced with redacted gmail-smtp-config.example.json)' },
    { relativePath: '.email_otp_cache.json', reason: 'Ephemeral runtime OTP cache' },
    { relativePath: 'prev_app.tsx', reason: '0-byte empty temporary file' },
    { relativePath: 'public/assets/aistudio/', reason: '35 MB chat attachment video & test screenshots (not part of app source code)' },
  ];

  function walkDir(currentDir: string) {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.resolve(currentDir, entry.name);
      // Strict path confinement inside workspace root
      if (!fullPath.startsWith(resolvedRoot + path.sep)) continue;

      const relPath = path.relative(resolvedRoot, fullPath).replace(/\\/g, '/');

      if (entry.isDirectory()) {
        if (EXCLUDED_DIRS.has(entry.name) || relPath === 'public/assets/aistudio') {
          continue;
        }
        walkDir(fullPath);
        continue;
      }

      // Exclude sensitive, runtime, temporary, or recursive zip files
      if (
        entry.name === 'MI-Assistant-Full-Source-Code.zip' ||
        entry.name === '.email_otp_cache.json' ||
        entry.name === 'gmail-smtp-config.json' ||
        entry.name === 'prev_app.tsx' ||
        (entry.name.startsWith('.env') && entry.name !== '.env.example')
      ) {
        continue;
      }

      const ext = path.extname(entry.name).toLowerCase();
      const isText = TEXT_EXTENSIONS.has(ext) || entry.name === '.gitignore' || entry.name === '.env.example';

      if (isText) {
        const rawText = fs.readFileSync(fullPath, 'utf-8');
        const { content, redacted } = redactSensitiveText(relPath, rawText);
        const buf = Buffer.from(content, 'utf-8');
        zip.file(relPath, buf);
        files.push({
          relativePath: relPath,
          sizeBytes: buf.length,
          category: classifyFile(relPath),
          redacted,
        });
      } else {
        const rawBuf = fs.readFileSync(fullPath);
        zip.file(relPath, rawBuf);
        files.push({
          relativePath: relPath,
          sizeBytes: rawBuf.length,
          category: classifyFile(relPath),
          redacted: false,
        });
      }
    }
  }

  walkDir(resolvedRoot);

  // Add safe redacted template for gmail-smtp-config.json
  const smtpExample = JSON.stringify(
    {
      gmailUser: 'your-email@gmail.com',
      appPassword: 'YOUR_16_CHAR_GOOGLE_APP_PASSWORD',
      senderName: 'M.i Assistant Security',
      isVerified: false,
    },
    null,
    2
  );
  zip.file('gmail-smtp-config.example.json', smtpExample);
  files.push({
    relativePath: 'gmail-smtp-config.example.json',
    sizeBytes: Buffer.byteLength(smtpExample, 'utf-8'),
    category: 'config',
    redacted: true,
  });

  files.sort((a, b) => a.relativePath.localeCompare(b.relativePath));

  const readmeContent = buildReadmeExportGuide(files, excludedFiles);
  zip.file('README_EXPORT_GUIDE.md', readmeContent);
  files.push({
    relativePath: 'README_EXPORT_GUIDE.md',
    sizeBytes: Buffer.byteLength(readmeContent, 'utf-8'),
    category: 'docs',
    redacted: false,
  });

  const manifest: SourceExportManifest = {
    packageName: 'MI-Assistant-Full-Source-Code.zip',
    generatedAt: new Date().toISOString(),
    totalFiles: files.length + 1,
    totalUncompressedBytes: files.reduce((acc, f) => acc + f.sizeBytes, 0),
    files,
    excludedFiles,
    environmentVariables: [
      'GEMINI_API_KEY',
      'SARVAM_API_KEY',
      'RESEND_API_KEY',
      'TRIPO3D_API_KEY',
      'GMAIL_USER',
      'GMAIL_APP_PASSWORD',
      'SMTP_HOST',
      'SMTP_PORT',
      'SMTP_USER',
      'SMTP_PASS',
      'PHONEPE_MERCHANT_ID',
      'SQL_HOST',
      'SQL_PORT',
      'SQL_DB_NAME',
      'SQL_USER',
      'SQL_PASSWORD',
      'SQL_ADMIN_USER',
      'SQL_ADMIN_PASSWORD',
      'APP_URL',
      'APP_NAME',
      'PORT',
    ],
    externalServices: [
      {
        name: 'Firebase Auth & Firestore',
        purpose: 'Authentication, sessions, user files, profiles, published apps, Android apps, payment UTRs',
        configLocation: 'firebase-applet-config.json, firebase-blueprint.json, firestore.rules, src/firebase.ts',
      },
      {
        name: 'Cloud SQL (PostgreSQL + Drizzle ORM)',
        purpose: 'Relational user, created_apps, and chat_sessions storage',
        configLocation: 'src/db/schema.ts, src/db/index.ts, src/db/drizzle.config.ts, src/db/users.ts',
      },
      {
        name: 'Vercel PHP Payment Gateway',
        purpose: 'PhonePe & UTR payment processing (https://mi-payment.vercel.app/payment.php)',
        configLocation: 'server.ts (/api/phonepe/live-gateway, /api/verify-utr)',
      },
      {
        name: 'Google Gemini & Sarvam AI & Resend & Tripo3D',
        purpose: 'AI generation, Indian TTS voice engine, OTP email dispatch, 3D GLB generation',
        configLocation: 'server.ts, src/App.tsx (.env secrets required)',
      },
    ],
  };

  const manifestJson = JSON.stringify(manifest, null, 2);
  zip.file('EXPORT_MANIFEST.json', manifestJson);
  manifest.totalUncompressedBytes += Buffer.byteLength(manifestJson, 'utf-8');

  const zipBuffer = await zip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  manifest.estimatedZipBytes = zipBuffer.length;

  return { zipBuffer, manifest };
}
