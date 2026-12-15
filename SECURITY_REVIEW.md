# Public repository security review

## Authentication and data storage
- The application uses Supabase Auth and Supabase Database.
- Keep Row Level Security enabled and validate owner-scoped policies for user profiles, chat sessions, saved apps, uploaded files, and payment-related records.
- Supabase service-role keys and all provider credentials must remain server-side environment variables.

## Repository hygiene
- Do not commit live `.env` files, private keys, SMTP passwords, API secrets, payment credentials, user chat history, uploaded files, payment records, or private app source.
- Keep `.env.example` limited to blank placeholders.
- Review generated exports and published app data before committing them to a public repository.

## Scope
This review covers repository source and configuration files only. It does not inspect live Supabase records, deployment environment variables, GitHub secrets, or external payment services.
