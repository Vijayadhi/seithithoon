# Seithi Thoon — press & media

A self-hosted React website and Express API with a **direct MongoDB connection**. No Firebase, Supabase, hosted auth, paid UI kits, or mandatory SaaS services. Public pages, magazine subscriptions, recruitment, member onboarding, printable press cards, live QR verification, news publishing, and administration are implemented.

## Start locally

Requirements: Node.js 22.13+ and MongoDB 7+ configured as a replica set. Transactions make application/approval state and the email outbox consistent. Docker is optional for development and the recommended deployment path.

```sh
npm ci
node scripts/setup.js
docker compose -f compose.dev.yaml up -d
```

Edit `.env`: set `ADMIN_EMAIL`, a unique `ADMIN_PASSWORD` of at least 12 characters, and optionally `ADMIN_NAME`. The setup script creates random signing/encryption secrets without printing them or replacing an existing `.env`.

```sh
npm run bootstrap
npm run dev
```

- Website: `http://localhost:5173` (use **localhost**, matching `APP_ORIGIN`).
- API: `http://localhost:4000/api/health`.
- Local email inbox: `http://localhost:8025` (Mailpit captures mail; it does not deliver externally).
- Member/admin sign-in: `/login`. Administrators are routed to `/admin`.
- Remove `ADMIN_PASSWORD` from `.env` after bootstrap. Bootstrap refuses to overwrite an existing administrator.
- In development only, document antivirus scanning is skipped if `CLAMAV_HOST` is absent. Use fabricated identity data for local development.

For an existing MongoDB replica set, configure `MONGODB_URI` directly and omit the Docker development services. An unauthenticated standalone `mongod` is insufficient for transactions.

### Isolated preview without configuring services

```sh
npm run build
npm run preview:local
```

Opens a real Express app backed by an ephemeral MongoDB replica set at `http://127.0.0.1:4173`. The demo administrator and synthetic completed member configured in `.env` are created on every preview start and copied to ignored `.work/preview.json`. The member has a generated placeholder portrait and an encrypted image clearly marked as a synthetic non-identity document. The example values are intentionally public demo credentials and must be changed before any shared or production deployment. The first run may download a MongoDB test binary. **All preview data is discarded on shutdown.** Email is queued, not sent. This is for demonstration/testing, never production or real Aadhaar data.

## Included workflows

| Area                  | Behavior                                                                                                                                                                |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public site           | Home, About, Join us, Careers, Advertise (coming soon), Contact, Privacy                                                                                                |
| Magazine subscriptions | Public name/email/phone/address request; private admin list; monthly/yearly assignment; dashboard total                                                               |
| Careers               | Name, email, phone, alternate mobile, blood group, address, city, state, PIN code, desired role, consent                                                                |
| Application           | Confirmation email queued atomically with the new application; duplicates receive a generic response                                                                    |
| Approval              | Admin assigns designation; a member ID and opaque verification ID are created; 24-hour password-setup link emailed                                                      |
| Member onboarding     | Set password, sign in, upload 3:4 photo up to 2 MB and Aadhaar image/PDF up to 1 MB                                                                                     |
| Profiles              | Red/white press card, member data, “Aadhaar added”, printable card, downloadable QR                                                                                     |
| Verification          | QR opens a live public URL exposing only name, portrait, designation, blood group, phone, and member ID, plus publication details and shared PRGI QR                    |
| Administration        | Filter/search/paginate applications and members; approve/reject; change designation; activate/deactivate; homepage feature toggle                                       |
| Admin-created members | Full details and documents required; unique temporary password emailed; mandatory first-login change enforced by the API                                                |
| Password reset        | Admin can revoke sessions and email a one-hour reset link; members can request a link from sign-in                                                                      |
| Publication settings  | Admin-managed career roles, contact email/phone, chief editor, registration, office, logo, government registration QR/link, WhatsApp/Facebook/Instagram/YouTube/Threads |
| Newsroom              | Image, PDF, or DOCX upload; required 16:9 cover; drafts, publish/unpublish, delete; category filtering                                                                  |
| Email operations      | Encrypted MongoDB outbox; retries; delivery history and manual retry for failed messages                                                                                |
| Audit trail           | Login, approval, member updates, document reads, publishing, and settings events; 180-day expiry                                                                        |

### Upload formats

- **Portrait:** JPEG/PNG/WebP, 3:4 ratio, minimum 300 × 400 pixels, maximum 2 MB. The backend validates dimensions after considering EXIF orientation, strips metadata and re-encodes.
- **Aadhaar:** JPEG/PNG/WebP/PDF, maximum 1 MB. Number is validated using length, initial digit and Verhoeff checksum. This validates format only; it is **not Aadhaar authentication**.
- **News cover:** JPEG/PNG/WebP, 16:9 ratio, minimum 800 × 450 pixels, maximum 5 MB; recommended 1600 × 900.
- **News attachment:** JPEG/PNG/WebP/PDF/DOCX, maximum 10 MB. Images preserve their page ratio. PDF retains magazine layout and has an open-in-new-tab fallback. DOCX becomes sanitized, readable text; embedded images and arbitrary active HTML are not retained. Use PDF for faithful magazine reproduction.
- **Logo/shared registration QR:** JPEG/PNG/WebP, maximum 2 MB.

## Security behavior

- JWTs last **five minutes**. A database session enforces **two minutes of inactivity** and an eight-hour absolute lifetime. Actual browser interaction sends a heartbeat no more than once every 25 seconds and refreshes the JWT. Passive polling and image requests do not renew sessions. Enforcement is server-side; JavaScript also signs the user out and shows a warning.
- JWT cookies are HttpOnly, SameSite=Strict, and Secure in production (`__Host-session`). Tokens are never stored in browser localStorage.
- Same-origin checks protect mutations, including sign-in; authenticated writes also require a session-bound CSRF token.
- Passwords use bcrypt with cost 12. Reset tokens are random, hashed in MongoDB, time-limited, consumed atomically, and placed in URL fragments to avoid access-log/referrer leaks. Password changes invalidate sessions and outstanding reset links.
- AES-256-GCM encrypts Aadhaar numbers, Aadhaar file contents, and queued email payloads. Keys stay outside the database. Losing the encryption key makes these records unrecoverable; back it up separately.
- Files are stored in GridFS, never a public upload folder. Every file read is checked. Public member data uses an explicit allowlist; Aadhaar access requires admin authorization and creates an audit event. Deactivation immediately disables verification and photo access and revokes sign-ins.
- MIME sniffing, file/field limits, image pixel limits, re-encoding, bounded DOCX archive expansion, HTML allowlisting, and ClamAV protect upload processing. Production fails closed when scanning is unavailable. Scanning is not a guarantee that every malicious document can be detected.
- Helmet/CSP, no-store API responses, MongoDB-backed session revocation, bounded inputs, login/application/IP limits, and generic public recovery responses are included.
- The QR is intentionally accessible without sign-in. Anyone with the printed card can see the listed public fields, including blood group and phone. The document form explicitly obtains consent for this.
- Client input, Aadhaar, passwords, reset links, and email payloads are not logged. Mail contents are removed after successful delivery; mail records expire after 30 days.

Implemented controls are not a penetration-test certification. Before handling real identity documents, have the deployment and the publication’s lawful collection/retention practices reviewed. The privacy notice explains actual behavior; it is not a claim of legal certification. Background: [OWASP session guidance](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) and [UIDAI Aadhaar Act](https://uidai.gov.in/en/aadhaar-act).

## Deploy

See [self-hosted deployment instructions](deploy/README.md) or the [Render Blueprint guide](deploy/RENDER.md). The application serves the React build and API from one origin. GitHub Actions audits, tests and builds every change; Render is configured to deploy `main` only after those checks pass.

Configure real SMTP before launch. Approval means the email is **queued**, not necessarily delivered; administrators can inspect delivery status. Ensure the sender domain has appropriate SPF, DKIM and DMARC records with its mail service.

## Verification

```sh
npm test
npm run build
npm audit
# In a second terminal, with npm run preview:local running:
npm run test:e2e
```

Backend tests use a real ephemeral MongoDB 7.0 replica set, Supertest, generated image fixtures, and a test email transport. Browser tests use the built React application and real preview API. Production SMTP, Docker orchestration, public DNS/TLS, and real ClamAV delivery must also be verified in the target deployment.

Completed checks: 13 backend tests, 2 browser acceptance workflows (including mobile navigation, admin onboarding, homepage featuring, live card revocation and DOCX publication), a production build, and a dependency audit reporting zero known vulnerabilities. Browser previews use explicitly synthetic data; they do not represent live publication content.

## Project map

```text
src/                 React pages, forms, admin UI, responsive/print styles
server/app.js        API routes and authorization boundaries
server/security.js   JWT sessions, password hashing, encryption, safe profile DTOs
server/storage.js    File validation, antivirus scanning, GridFS
server/mail.js       Persistent encrypted email queue and retry worker
server/models.js     MongoDB schemas and indexes
server/validation.js Request schemas and Aadhaar checksum validation
server/bootstrap.js One-time administrator creation
tests/               Backend integration/security workflows
e2e/                 Browser acceptance tests
public/              Supplied logo and registration QR
deploy/              Docker, MongoDB bootstrap and Caddy configuration
docs/IMPLEMENTATION.md Architecture, reference provenance and scaling plan
```

Most application libraries use MIT/Apache/BSD-family licenses. MongoDB Community Server is **source-available under SSPL**, not an OSI-approved open-source license; it is retained because direct MongoDB was explicitly requested. There is no compulsory paid product dependency. Hosting, domain registration and email infrastructure can still have operating costs. The supplied logo and publication reference assets belong to their respective owners; no rights to those assets are implied.
