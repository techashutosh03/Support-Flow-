# SupportFlow API

Base URL: `/api/v1`

## Authentication

- `POST /auth/register` — create a normal user account.
- `POST /auth/login` — log in with email and password.
- `POST /auth/google` — exchange a Google Identity Services credential.
- `POST /auth/refresh` — rotate the refresh token and issue a new access token.
- `POST /auth/logout` — revoke the current session.
- `GET /auth/me` — get the signed-in user.
- `POST /auth/forgot-password` — request a password-reset email.
- `POST /auth/reset-password` — consume a one-time reset token.

Access token: send `Authorization: Bearer <accessToken>`.
Refresh token: stored in a secure, HttpOnly cookie by the server.

## Tickets

- `GET /tickets` — list own tickets; admins see all tickets.
- `POST /tickets` — create a ticket.
- `GET /tickets/:id` — view an accessible ticket.
- `PATCH /tickets/:id` — edit ticket content.
- `DELETE /tickets/:id` — delete an open own ticket; admins may manage any ticket.
- `PATCH /tickets/:id/status` — admin-only status change.
- `PATCH /tickets/:id/priority` — admin-only priority change.
- `GET /tickets/admin/stats` — admin-only counts by status and priority.

List query parameters: `q`, `status`, `priority`, `category`, `page`, `limit`, and `sort` (`newest`, `oldest`, or `updated`).

## Comments and activity

- `GET /tickets/:id/comments`
- `POST /tickets/:id/comments` with `{ "body": "..." }`
- `GET /tickets/:id/activity`

Users can access only their own tickets. Admin permissions are checked on the server, not just in the frontend.
