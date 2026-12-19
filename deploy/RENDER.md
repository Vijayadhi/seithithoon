# Render deployment

Use the repository's `render.yaml` Blueprint. The application is intentionally
deployed as one Express service so API requests, secure session cookies, member
images, QR verification and the React frontend remain on one origin.

## Required secrets

Set `APP_ORIGIN` to the final HTTPS URL without a trailing slash. Set
`MONGODB_URI` to the MongoDB Atlas application connection string. Add unique
production admin credentials. Generate `JWT_SECRET` as at least 64 random characters and
`DATA_ENCRYPTION_KEY` as exactly 32 random bytes encoded as 64 hexadecimal
characters. Keep the encryption key backed up separately: changing it makes
encrypted identity files and queued mail unreadable.

The Blueprint runs the idempotent bootstrap command after the first successful
deploy. It creates the first administrator only when no administrator exists.
It never overwrites an existing account.

The Blueprint uses Render's `checksPass` deployment trigger. Each push to
`main` runs the GitHub audit, integration tests and production build; Render
deploys only after those checks pass. No deploy hook secret is required.

## Optional services

The default Blueprint disables automatic email. To enable it, set
`SMTP_ENABLED` to `"true"` in the Blueprint and configure `SMTP_HOST`,
`SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` and `SMTP_FROM` in
the service's Render Environment settings as required by your provider.
Use a provider and port supported by your Render compute plan. Account
approval, emailed password resets and creation of accounts with emailed
credentials are unavailable while email is disabled.

Production uploads use the authenticated Cloud Run scanner documented in
`deploy/GCP-ANTIVIRUS.md`. Set `MALWARE_SCANNER_URL` to its HTTPS URL and set
`MALWARE_SCANNER_SECRET` to the same generated secret used by Cloud Run. Never
put the secret in Git. Production rejects uploads whenever the scanner is
unavailable or authentication fails.

## Vercel

Do not deploy only the current `dist` folder to Vercel: it would omit the API,
mail worker, GridFS files and server-side security controls. If Vercel is needed
for DNS or marketing redirects, point the public domain to this Render service.
A future frontend/backend split requires an explicit cross-origin cookie, CSRF,
mail-worker and private-upload redesign before it is safe.
