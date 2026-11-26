# SupportFlow

A full-stack support-ticket system built with React, Express, TypeScript, and MongoDB.

## Features

- User registration, login, logout, JWT access tokens, and rotating refresh sessions.
- Optional Google sign-in and SMTP password-reset email.
- User/admin roles enforced by the backend.
- Ticket creation, viewing, editing, deletion, filtering, search, and pagination.
- Admin status/priority management and dashboard statistics.
- Ticket comments and activity logs.
- Animated React interface.

## Requirements

- Node.js 22 LTS
- MongoDB
- Optional Google OAuth client ID for Google sign-in.
- Optional SMTP credentials for password-reset emails.

## Install

From the project root:

```bash
cd server
npm install
cp .env.example .env
```

Set the local MongoDB URI, client origin, and a randomly generated `JWT_SECRET` in `server/.env`. Do not commit `.env` or share its values.

Then install the frontend packages:

```bash
cd ../client
npm install
npm install react-router-dom axios framer-motion @react-oauth/google
cp .env.example .env
```

Set `VITE_API_URL` to the backend API URL. Add the same Google web client ID to the server's `GOOGLE_CLIENT_ID` and the frontend's `VITE_GOOGLE_CLIENT_ID` to enable Google sign-in.

## Run locally

Terminal 1:
```bash
cd server
npm run dev
```

Terminal 2:
```bash
cd client
npm run dev
```

Open the Vite URL, normally `http://localhost:5173`. The backend health check is `http://localhost:5000/api/v1/health`.

## Provision an admin

Set `ADMIN_EMAIL`, `ADMIN_NAME`, and `ADMIN_PASSWORD` privately in the server environment, then run:

```bash
cd server
npm run seed:admin
```

The seed script requires an operator-provided password. It does not create a default password. Public registration always creates a regular user.

## Production notes

- Store secrets in the hosting provider's environment-variable settings.
- Set `NODE_ENV=production`.
- Set `CLIENT_ORIGIN` to the exact deployed frontend origin.
- For cross-site frontend/API deployments, set `COOKIE_SAME_SITE=none`; production cookies are Secure. Custom domains on the same site can often use `lax`.
- Configure HTTPS, MongoDB access restrictions, Google OAuth origins, and SMTP.
- A private GitHub repository can still be connected to supported deployment providers. Invite reviewers to the private repository if they need source access.

This project includes standard security measures but cannot guarantee that any application is completely secure. Review configuration and test the deployed application before using real user data.
