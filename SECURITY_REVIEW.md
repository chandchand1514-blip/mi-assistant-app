# Public repository security review

This source export was reviewed before publication to the public GitHub repository.

## Sanitization applied
- Replaced `published_apps.json` with an empty JSON array. The original file contained user-created published app HTML/code and author metadata, so it is not included in this public source archive. Runtime publishing continues to use the configured Firestore/API storage.
- No `.env`, live Gmail SMTP password file, private key, or obvious live API token was found in the archive.
- `.env.example` contains blank placeholders only.

## Important follow-up actions
- `firebase-applet-config.json` contains a Firebase web API key and OAuth client ID. These are client-side identifiers, not server secrets, but restrict the API key in Google Cloud to the required APIs and authorized application referrers.
- `firestore.rules` currently grants public read/write access to `published_apps`, `created_android_apps`, and `payment_utrs`. Do not deploy these rules as-is. Replace them with authenticated, owner-scoped rules and validate all access paths first.
- Keep all Gemini, Sarvam, Resend, Tripo3D, SMTP, PhonePe, and SQL credentials in server-side environment variables only. Never add real `.env` or credential JSON files to this public repository.
- Review any future app registry/data export before committing it; do not commit user chat history, uploaded files, payment records, phone numbers, email addresses, or private app source unless explicitly intended to be public.

## Scope
This review covers the files in the sanitized source ZIP only. It does not inspect live Firebase/Cloud SQL data, cloud environment variables, GitHub secrets, or external payment services.
