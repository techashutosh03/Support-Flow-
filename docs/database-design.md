# Database design

- **User** — account identity, Argon2id password hash, role, Google ID, disabled state, and email-verification state.
- **Session** — user reference, SHA-256 hash of the rotating refresh token, expiry, and revocation timestamp.
- **PasswordReset** — user reference, hashed one-time reset token, expiry, and consumed timestamp.
- **Ticket** — owner, title, description, category, priority, status, timestamps, and resolution timestamp.
- **Comment** — ticket reference, author reference, message, and timestamp.
- **Activity** — ticket reference, actor reference, event type, message, metadata, and timestamp.

Comments and activity entries are separate collections so ticket conversations and audit history can grow independently. Indexes support ticket ownership, status/priority filtering, refresh-session expiry, and timeline ordering.
