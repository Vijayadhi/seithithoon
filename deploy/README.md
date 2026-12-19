# Production deployment

Deploy to a Linux server with Docker Compose, DNS pointed at the server, and ports 80/443 reachable. Only Caddy exposes ports. MongoDB and ClamAV have no host port mappings. Use an environment file outside version control and restrict its OS permissions.

## Configure

Start with `.env.example` or `node scripts/setup.js`. Add:

```dotenv
DOMAIN=press.example.com
MONGO_ROOT_PASSWORD=<independent random hex secret>
MONGO_APP_PASSWORD=<independent random hex secret>
JWT_SECRET=<at least 64 random characters>
DATA_ENCRYPTION_KEY=<32 random bytes encoded as 64 hex characters>
SMTP_HOST=your-smtp-host
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-smtp-user
SMTP_PASS=your-smtp-password
SMTP_FROM=Seithi Thoon <noreply@press.example.com>
```

Generate secrets independently using `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Never reuse the signing key, data key, or database passwords. Database passwords should be hex so they are valid unescaped URI components. `compose.yaml` sets production mode, the HTTPS app origin, the internal database connection, and antivirus host explicitly.

```sh
docker compose up -d --build
docker compose ps
```

MongoDB initializes a replica set, root maintenance account, and a database-scoped `readWrite` application account. Initialization scripts run only on a fresh database volume. Caddy obtains and renews TLS certificates. ClamAV downloads signatures on its first start; uploads return a retryable error until scanning is ready.

Create the first administrator using temporary environment values passed into the running app container. For example, set `ADMIN_EMAIL`, `ADMIN_NAME`, and `ADMIN_PASSWORD` in your shell and use:

```sh
docker compose exec -e ADMIN_EMAIL -e ADMIN_NAME -e ADMIN_PASSWORD app node server/bootstrap.js
```

Remove those values from the shell afterward. The API never has a public administrator-registration endpoint. Log in at `/login`, then configure publication details and review the privacy notice.

## Verify before accepting real data

1. Check `/api/health`, the public pages, and administrator sign-in over HTTPS.
2. Submit a test application, confirm the actual email arrives, approve it, and complete the emailed password setup.
3. Upload fabricated test identity files; confirm ClamAV accepts safe files and rejects its standard EICAR test fixture. Never use a real Aadhaar card as a deployment test fixture.
4. Confirm the printed member QR works from a phone, the shared registration QR points to the intended PRGI reference, and Aadhaar is only visible in administration.
5. Deactivate a test member and confirm sign-in, image and public card are denied.
6. Leave an account idle for two minutes; confirm it expires. Continue active interaction for longer than five minutes; confirm renewal.
7. Test a MongoDB/GridFS backup and restore and retain the matching data encryption key separately.

The provided automated tests do not establish that your live SMTP, DNS, TLS, antivirus service, server firewall, and backup system are correctly configured.

## Operations and scaling

- Begin with a single instance. Size RAM for MongoDB plus ClamAV signatures; antivirus is a significant baseline resource consumer. Measure this workload rather than assuming it fits the smallest server.
- Database transactions preserve recruitment and onboarding email consistency. The outbox has atomic leases, exponential retry and eight-attempt failure handling. Delivery is **at least once**: a process crash after SMTP accepts mail but before MongoDB records success can produce a duplicate. A stable Message-ID is supplied but does not guarantee receiver deduplication.
- Mail delivery status is available in administration. Retrying an old message does not extend its reset link; generate a new reset link for an expired invitation.
- A single-node replica set provides transactions, **not high availability**. Replicate MongoDB across hosts and automate tested backups before availability requirements increase.
- Session state, identities and documents live in MongoDB, so API replicas share revocation and files. The current express-rate-limit store is process-local. Add a shared rate-limit store or enforce global limits at the proxy before running multiple API replicas. Do not assume per-process limits are global.
- Consider a separate mail-worker process and object storage behind the private-file authorization layer when traffic warrants it. The current GridFS approach keeps initial operations simple.
- `TRUST_PROXY=1` assumes exactly the one trusted Caddy hop in this compose stack and that the application port is not publicly reachable. Revisit it if adding another proxy.
- Keep `APP_ORIGIN` stable after printing QR codes. If changing the domain, retain HTTPS redirects from the old domain so printed member cards still work.
- No access logs with request bodies or secret URLs are configured. If adding observability, redact cookies, authorization headers, Aadhaar, mail contents and URL query/fragment tokens.
- An encryption-key rotation requires decrypting and re-encrypting existing Aadhaar records, GridFS files, and queued email payloads. Replacing the environment key alone destroys access to existing encrypted content.
- Add backups, monitoring, an agreed retention schedule, and administrator MFA before broader organizational rollout. MFA is not included in this initial implementation.

## Persistent volumes

`mongo-data` contains accounts, documents, news, sessions and mail jobs. `mongo-config` contains the internal MongoDB replica-set key. `clamav-data` caches antivirus signatures. `caddy-data` contains TLS state. Back up application data and the encryption key independently. Do not remove database volumes to resolve ordinary startup problems.

The Docker stack was supplied as deployable source. It must be exercised in an environment with Docker; no remote deployment is implied.
