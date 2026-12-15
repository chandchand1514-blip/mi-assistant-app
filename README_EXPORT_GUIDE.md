# M.I Assistant — Source Export Guide

This repository uses **Supabase Auth and Supabase Database** for account sign-in, user profiles, chat sessions, saved apps, and related user-scoped records.

## Authentication and database

- Authentication is handled through Supabase Auth.
- Google sign-in uses the Supabase OAuth flow.
- Database access uses the Supabase client and authenticated user sessions.
- Row Level Security (RLS) policies must restrict private records to their owning user.
- Configure the Supabase project URL and publishable/anon key using environment variables. Never commit service-role keys or other secrets.

## Main application

- Frontend: React, TypeScript, Vite.
- Backend: Node.js and Express.
- AI features: Google Gemini API through server-side environment configuration.
- Android project generation: `src/utils/androidProjectGenerator.ts`.
- Source export packaging: `server/sourceExporter.ts`.

## Build

```bash
npm install
npm run build
```

Set the required Supabase and AI environment variables in the deployment environment before running the app. Existing user data should remain in the configured Supabase project; this guide does not instruct you to reset or delete database records.
