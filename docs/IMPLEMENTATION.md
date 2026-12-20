# Implementation plan and architecture

## Delivered phases

1. **Brand and public shell:** inspect supplied references; establish red/white identity, Tamil masthead, responsive navigation, Home, About, Join, Careers, Advertise and Contact.
2. **Data and recruitment:** direct MongoDB models, validated application form, persistent email outbox, administrative review and designation assignment.
3. **Member lifecycle:** expiring password invitations, initial setup, document upload, unique member IDs, profile cards and live QR lookup; administrators can add a documented member directly.
4. **Publication operations:** member filters, enable/disable, homepage team selection, private document viewing, password reset, publication settings and image/PDF/DOCX publishing.
5. **Security and delivery:** encrypted document storage, CSRF/origin checks, idle sessions, role authorization, guarded uploads, mail retries, audit trail, integration and browser tests, container deployment instructions.

## System

```mermaid
flowchart LR
    B[React browser] --> C[Caddy HTTPS]
    C --> A[Express API and React assets]
    A --> M[(MongoDB replica set)]
    A --> G[(GridFS files)]
    A --> V[ClamAV]
    M --> W[Leased email outbox worker]
    W --> S[SMTP server]
    Q[Printed member QR] --> P[Public live verification page]
    P --> A
```

GridFS is in the same MongoDB deployment. Aadhaar file contents and numbers are encrypted using the application's environment-held key. Public news files and portraits remain separate asset kinds with explicit read authorization. All email payloads are encrypted at rest until delivered.

## State transitions

```mermaid
stateDiagram-v2
    [*] --> pending: Career application
    pending --> approved: Administrator approves and assigns ID
    pending --> rejected: Administrator rejects
    approved --> active: Password set, then documents submitted
    [*] --> active: Admin adds member with documents and temporary password
    active --> inactive: Administrator deactivates
    inactive --> active: Administrator reactivates completed profile
```

`mustChangePassword` restricts an admin-added member to password/logout/session operations even though their document-complete profile is active. API permission checks enforce this independently of the React UI. Member IDs are allocated with an atomic counter, never derived from phone numbers or Aadhaar.

The card QR stores only an opaque verification URL. The lookup returns an explicit public-field projection, making it possible to revoke a physical card by changing its live status. Aadhaar numbers, copies, addresses, email and alternate phones are never returned by that endpoint. Public URLs are not searchable by a sequential member ID. Verification routes send `noindex` metadata.

## Reference provenance

- `docs/WhatsApp Image 2026-11-19 at 2.57.45 PM.jpeg` is the supplied publication emblem. It is copied to `public/brand-logo.jpg` and used for branding/favicon. No external image service is required.
- `docs/J. VIGNESHWARAN 0026 ST ID card_20261130_172511_0000.pdf` establishes the red/white press card, Tamil masthead, `TNST/` member-ID format, `TNTAM/26/A4282` registration and registered office address. The sample member's name, portrait and signature are **not** seeded or published. The new template does not forge a publisher signature or stamp.
- The front-side QR in that ID reference decodes to `https://prgi.gov.in/registration-title-details-data/5b562aa0-6226-4022-b453-361f17c909e0`. `public/registration-qr.png` is a fresh QR of that exact supplied destination. It is independent from the new per-member QR. The registration's current status has not been independently certified by this application.
- `docs/Navatkudah sivan temple.pdf` is another magazine's visual reference. It informed the readable PDF/page presentation but is **not** seeded as Seithi Thoon journalism. The newsroom intentionally starts empty until an administrator publishes content they are authorized to use.
- Chief editor, email, phone and social links were not established from the supplied documents and are left unconfigured rather than invented.

## Scope and follow-up choices

- Authenticated sessions expire after 15 minutes without user activity. Active browser sessions renew both the signed JWT cookie and the server-side idle timestamp, while an eight-hour absolute server-side cap remains as a defense against indefinitely persistent sessions.
- News documents retain their reading aspect ratio. Covers use a fixed 16:9 presentation; passport photographs use 3:4. Large image exports must be resized before uploading; arbitrary HTML/SVG uploads are not accepted.
- Admin review currently assigns/updates designation, controls lifecycle, and shows submitted details. Correcting submitted biographical details and handling erasure requests require an authorized database maintenance workflow; no general-purpose profile editing/deletion interface is included.
- Approving membership is the publication's decision, not government accreditation or Aadhaar verification. The public card explicitly makes this distinction.
- SMTP credentials, production database secrets, a domain and server must be configured by the operator. No external account or paid hosting dependency is embedded.
- The application is ready for functional review, with production infrastructure validation and organizational privacy/retention review remaining deployment responsibilities.
