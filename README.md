<div align="center">

# ❖ SUPPORTFLOW
### Enterprise-Grade Customer Support & Ticket Orchestration System

[![TypeScript](https://img.shields.io/badge/TypeScript-5.0+-6C7A89?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-1E2630?style=for-the-badge&logo=react&logoColor=6C7A89)](https://react.dev/)
[![Express](https://img.shields.io/badge/Express-5-6C7A89?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose-1E2630?style=for-the-badge&logo=mongodb&logoColor=6C7A89)](https://www.mongodb.com/)
[![License](https://img.shields.io/badge/License-MIT-6C7A89?style=for-the-badge)](LICENSE)

<br/>

```
      ▲
     / \
    /   \        S U P P O R T F L O W
   /  S  \       Intelligent Ticket Desk & Ops Platform
  /_______\      Built with Slate Blue (#6C7A89) & Pure White (#FFFFFF)
  \       /
   \     /
    \   /
     \ /
      ▼
```

<p align="center">
  <b>A full-stack, secure, high-performance customer support desk.</b><br/>
  Featuring role-based ticket lifecycle management, rotating cryptographic JWT sessions,<br/>
  NoSQL injection prevention, Argon2id hashing, and an unslopped React interface.
</p>

[Explore API Docs](docs/api.md) • [Database Architecture](docs/database-design.md) • [Report Issue](https://github.com/techashutosh03/Support-Flow-/issues)

---

</div>

<br/>

## ⬡ 3D System Architecture

```
                                  +---------------------------------------+
                                 /  PRESENTATION LAYER                   /|
                                +---------------------------------------+ |
                                |  React 19 + TypeScript + Vite         | |
                                |  Fluid Slate Blue & White UI          | |
                                |  Framer Motion Micro-Interactions     | |
                                |  Lucide Iconography + Strict 4px Grid | |
                                +---------------------------------------+ |
                                   |        |        |                    |
                  HTTP/S (JSON)    |        |        |   HttpOnly Cookie  |
                                   v        v        v                    /
                           +---------------------------------------+     +
                          /  API GATEWAY & SECURITY PERIMETER     /|
                         +---------------------------------------+ |
                         |  Helmet (HSTS, CSP, Sniff Guard)      | |
                         |  CORS Origin Whitelist Enforcement    | |
                         |  Express Rate Limiting (DDoS Shield)  | |
                         |  Jose HS256 Access Token Verification | |
                         +---------------------------------------+ |
                            |        |        |                  |
           Validated Payloads|        |        |                  |
                            v        v        v                  /
                    +---------------------------------------+   +
                   /  APPLICATION CORE & DOMAIN SERVICES   /|
                  +---------------------------------------+ |
                  |  Auth Service (Argon2id + Session Mgmt) | |
                  |  Ticket Engine (RBAC, Triage, Workflow)| |
                  |  Event Bus & Audit Trail Producer      | |
                  |  Zod Strict Schema Validation Guard   | |
                  +---------------------------------------+ |
                     |        |        |                  |
                     | Mongoose ODM    | Native Driver    |
                     v        v        v                  /
             +---------------------------------------+   +
            /  PERSISTENCE & STORAGE TIER           /|
           +---------------------------------------+ |
           |  MongoDB Multi-Collection Engine      | |
           |  - users (Argon2id Hashes, Roles)     | |
           |  - sessions (SHA-256 Token Hashes)    | |
           |  - tickets (Indexed Status & Owner)   | |
           |  - comments & activities (Audit Log)  | |
           +---------------------------------------+ /
                     +-----------------------+
```

---

## ❖ Key Architectural Capabilities

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>🛡️ Cryptographic Security & Auth</h3>
      <ul>
        <li><b>Rotating Session Tokens:</b> 10-minute short-lived JWT access tokens bound to session records in MongoDB.</li>
        <li><b>Argon2id Password Security:</b> Hardened with memory-cost (64MB), 3 time-cost iterations, and parallelism=1.</li>
        <li><b>Session Revocation:</b> Immediate invalidation on password reset or explicit logout.</li>
        <li><b>Dual Auth Providers:</b> Native email/password authentication + Google Identity Services OAuth.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>🎫 Enterprise Ticket Lifecycle</h3>
      <ul>
        <li><b>Role-Based Access Control:</b> Strict separation between standard end-users and administrators.</li>
        <li><b>State Machine:</b> Enforces transitions across <code>open</code> ➔ <code>in_progress</code> ➔ <code>resolved</code> ➔ <code>closed</code>.</li>
        <li><b>Prioritization Matrix:</b> Categorized by <code>low</code>, <code>medium</code>, <code>high</code>, and <code>urgent</code>.</li>
        <li><b>Sanitized Search:</b> Regular expression query escaping eliminates regex-based NoSQL injection risks.</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>📊 Observability & Audit Trail</h3>
      <ul>
        <li><b>Event-Driven Activity Log:</b> Automatic timestamped audit logging on every ticket creation, status shift, and edit.</li>
        <li><b>Isolated Comments Collection:</b> Prevents document bloat by isolating threaded ticket discussions from ticket headers.</li>
        <li><b>Admin Triage Analytics:</b> Real-time workload distribution aggregation by status and priority.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>🎨 Unslopped Design System</h3>
      <ul>
        <li><b>Slate Blue & White:</b> Built from <code>#6C7A89</code> (Slate Blue) and <code>#FFFFFF</code> (Crisp White).</li>
        <li><b>Strict 4px Spacing:</b> Elimination of arbitrary paddings; consistent vertical rhythm and component heights.</li>
        <li><b>Unified Line Icons:</b> Lucide line icons with consistent 1.5 stroke and zero emoji slop.</li>
        <li><b>Conditional UX:</b> Zero redundant pagination displays on single-page results.</li>
      </ul>
    </td>
  </tr>
</table>

---

## ⬡ Database Domain Model

```mermaid
erDiagram
    USER ||--o{ SESSION : owns
    USER ||--o{ PASSWORD_RESET : requests
    USER ||--o{ TICKET : creates
    TICKET ||--o{ COMMENT : contains
    TICKET ||--o{ ACTIVITY : records
    USER ||--o{ COMMENT : writes
    USER ||--o{ ACTIVITY : triggers

    USER {
        ObjectId _id PK
        string name
        string email UK
        string passwordHash
        string role "user | admin"
        string googleId
        boolean emailVerified
        boolean isDisabled
        Date createdAt
    }

    SESSION {
        ObjectId _id PK
        ObjectId userId FK
        string tokenHash "SHA-256"
        Date expiresAt
        Date revokedAt
    }

    TICKET {
        ObjectId _id PK
        ObjectId ownerId FK
        string title
        string description
        string category "account | billing | technical | general"
        string priority "low | medium | high | urgent"
        string status "open | in_progress | resolved | closed"
        Date resolvedAt
        Date createdAt
        Date updatedAt
    }

    COMMENT {
        ObjectId _id PK
        ObjectId ticketId FK
        ObjectId authorId FK
        string body
        Date createdAt
    }

    ACTIVITY {
        ObjectId _id PK
        ObjectId ticketId FK
        ObjectId actorId FK
        string type
        string message
        Date createdAt
    }
```

---

## ❖ API Surface Matrix

| Method | Endpoint | Access Role | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register` | Public | Register standard user with Argon2id hash |
| `POST` | `/api/v1/auth/login` | Public | Authenticate credentials & issue rotating cookie |
| `POST` | `/api/v1/auth/google` | Public | Google Identity Services OAuth exchange |
| `POST` | `/api/v1/auth/refresh` | Public (Cookie) | Rotate refresh token & issue fresh JWT |
| `POST` | `/api/v1/auth/logout` | Authenticated | Revoke active session and clear cookie |
| `GET` | `/api/v1/auth/me` | Authenticated | Retrieve profile and role of authenticated user |
| `POST` | `/api/v1/auth/forgot-password` | Public | Generate timed one-time recovery token |
| `POST` | `/api/v1/auth/reset-password` | Public | Consume reset token and assign new password |
| `GET` | `/api/v1/tickets` | Authenticated | Query tickets (owner tickets or all for admins) |
| `POST` | `/api/v1/tickets` | Authenticated | File a new support ticket |
| `GET` | `/api/v1/tickets/:id` | Owner / Admin | Retrieve full ticket document |
| `PATCH` | `/api/v1/tickets/:id` | Owner / Admin | Edit title, category, or description |
| `DELETE` | `/api/v1/tickets/:id` | Owner / Admin | Permanently purge ticket |
| `PATCH` | `/api/v1/tickets/:id/status` | **Admin Only** | Change status (`open`, `in_progress`, etc.) |
| `PATCH` | `/api/v1/tickets/:id/priority` | **Admin Only** | Elevate or downgrade priority level |
| `GET` | `/api/v1/tickets/admin/stats` | **Admin Only** | Retrieve workload counts grouped by category |
| `GET` | `/api/v1/tickets/:id/comments` | Owner / Admin | Fetch chronological conversation thread |
| `POST` | `/api/v1/tickets/:id/comments` | Owner / Admin | Post reply to ticket discussion |
| `GET` | `/api/v1/tickets/:id/activity` | Owner / Admin | Retrieve audit timeline of ticket events |

---

## ⬡ Quick Start Guide

### 1. Prerequisites
- **Node.js**: v22 LTS or higher
- **MongoDB**: v6.0+ (or local daemon running on `127.0.0.1:27017`)
- **Package Manager**: npm v10+

### 2. Backend Initialization
```bash
# Navigate to backend workspace
cd server

# Install verified dependencies
npm install

# Initialize local environment variables
cp .env.example .env
```
> Configure your local `JWT_SECRET` (minimum 32 random characters), `MONGODB_URI`, and `PORT` inside `server/.env`.

### 3. Frontend Initialization
```bash
# Navigate to frontend workspace
cd ../client

# Install frontend dependencies
npm install

# Initialize frontend environment variables
cp .env.example .env
```
> Set `VITE_API_URL=http://localhost:5050/api/v1` in `client/.env`.

### 4. Provisioning Administrative Account
SupportFlow enforces zero default admin credentials. Run the dedicated seed CLI with operator-supplied credentials:
```bash
cd server
ADMIN_EMAIL="admin@example.com" \
ADMIN_NAME="Operations Admin" \
ADMIN_PASSWORD="ChooseAStrongPassword123" \
npm run seed:admin
```

### 5. Launch Development Services
```bash
# Terminal 1: Backend API Engine (Port 5050)
cd server
npm run dev

# Terminal 2: React Vite Dev Server (Port 5174 / 5173)
cd client
npm run dev
```

Visit **`http://localhost:5174`** in your browser.

---

## ❖ Production Hardening Checklist

- [x] **Secrets Isolation:** `.env` files strictly ignored in root `.gitignore`; zero secrets in repo.
- [x] **Client Perimeter:** Frontend bundle contains only public `VITE_` variables; tokens stored in memory.
- [x] **NoSQL Injection Resistance:** Input parsed via strict Zod schemas with escaped search regex.
- [x] **XSS Mitigation:** React JSX text binding without `dangerouslySetInnerHTML`.
- [x] **Memory-Hard Hashing:** Argon2id with 65,536 KiB memory cost and 3 iterations.
- [x] **Dependency Integrity:** Separate `package-lock.json` committed for both client and server; 0 audit vulnerabilities.
- [x] **Design Craft:** Slate Blue (`#6C7A89`) & White (`#FFFFFF`) palette with strict 4px grid.

---

<div align="center">
  <sub>Engineered with care by <a href="https://github.com/techashutosh03">techashutosh03</a>. Licensed under MIT.</sub>
</div>
