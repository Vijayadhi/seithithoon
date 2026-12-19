# Render deployment

Use the repository's `render.yaml` Blueprint. The application is intentionally
deployed as one Express service so API requests, secure session cookies, member
images, QR verification and the React frontend remain on one origin.

## Required secrets

Set `APP_ORIGIN` to the final HTTPS URL without a trailing slash. Set
`MONGODB_URI` to the MongoDB Atlas application connection string. Add unique
production admin credentials, SMTP credentials and a reachable private ClamAV
host. Generate `JWT_SECRET` as at least 64 random characters and
`DATA_ENCRYPTION_KEY` as exactly 32 random bytes encoded as 64 hexadecimal
characters. Keep the encryption key backed up separately: changing it makes
encrypted identity files and queued mail unreadable.

The Blueprint runs the idempotent bootstrap command after the first successful
deploy. It creates the first administrator only when no administrator exists.
It never overwrites an existing account.

The Blueprint uses Render's `checksPass` deployment trigger. Each push to
`main` runs the GitHub audit, integration tests and production build; Render
deploys only after those checks pass. No deploy hook secret is required.

## Vercel

Do not deploy only the current `dist` folder to Vercel: it would omit the API,
mail worker, GridFS files and server-side security controls. If Vercel is needed
for DNS or marketing redirects, point the public domain to this Render service.
A future frontend/backend split requires an explicit cross-origin cookie, CSRF,
mail-worker and private-upload redesign before it is safe.
