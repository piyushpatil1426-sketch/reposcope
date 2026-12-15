# RepoScope

**Global GitHub Repository Intelligence & On-Demand AI Pull Request Auditor**

RepoScope is a zero-setup web platform for exploring unfamiliar GitHub repositories and auditing open Pull Requests. It searches public repositories, generates commit-SHA-cached architecture guides with visual diagrams, and runs security and code-quality audits on open PRs.

---

## Table of Contents

1. [Problem Statement](#problem-statement)
2. [Features](#features)
3. [Project Status](#project-status)
4. [Tech Stack](#tech-stack)
5. [Architecture](#architecture)
6. [Project Structure](#project-structure)
7. [Database Schema](#database-schema)
8. [Getting Started](#getting-started)
9. [Environment Variables](#environment-variables)
10. [API Reference](#api-reference)
11. [How Caching Works](#how-caching-works)
12. [Security Notes](#security-notes)
13. [Deployment](#deployment)
14. [Troubleshooting](#troubleshooting)
15. [Roadmap](#roadmap)
16. [License](#license)

---

## Problem Statement

Developers, open-source contributors and technical recruiters routinely inspect unfamiliar repositories and open Pull Requests. This is slow and error-prone:

- Understanding a multi-folder codebase means manually tracing entry points, dependencies and configuration files.
- Large PR diffs are full of noise (lockfiles, minified bundles), and accidental secret leaks are easy to miss.

RepoScope addresses both: instant repository onboarding guides and on-demand PR risk and security audits, with no setup required from the user.

---

## Features

### Module 1: Global Repository Search
- Searches public GitHub repositories using qualifier syntax (`language:`, `stars:`, and so on).
- Sort by stars, forks or recently updated.
- 400 ms input debounce with `AbortController` cancellation of in-flight requests.
- Server-side 5-minute TTL cache for identical queries.

### Module 2: Repository Health & Activity Dashboard
- Repository metadata, star and fork counts.
- Open vs. closed issue ratio and language distribution.
- List of active open Pull Requests.
- Charts built with Recharts.

### Module 3: AI Architecture & Onboarding Mapper ("Explain This Repo")
- Traverses the default branch file tree and README.
- Produces a breakdown of tech stack, core modules and entry points.
- Renders an auto-generated Mermaid.js system diagram.
- Cached per `(repo, commit SHA)`, so a new commit on the default branch invalidates the cache automatically.

### Module 4: On-Demand Pull Request Risk & Security Auditor
- Fetches the raw diff of any open PR.
- Strips noisy files (lockfiles, minified assets) and truncates oversized diffs.
- Static regex scan for leaked credentials (`.env` files, API keys, private keys).
- AI-generated review with a risk score and a severity rating (low, medium, high).

### Module 5: Guest Mode & GitHub OAuth
- Immediate guest exploration with no login.
- Optional GitHub OAuth 2.0 login (HTTP-only JWT cookies) for higher personal rate limits and saved bookmarks.

---

## Project Status

| Area | Status |
|---|---|
| Express server, health check, security middleware | Done |
| MySQL schema, connection pool, migration script | Done |
| GitHub search endpoint with 5-minute cache | Done |
| React (Vite) client, debounced search UI | Done |
| Repository dashboard and charts | Planned |
| AI architecture mapper (Gemini + Mermaid) | Planned |
| PR diff sanitizer, secret scanner, AI audit | Planned |
| GitHub OAuth, JWT cookies, bookmarks | Planned |
| Tests | Planned |
| Production deployment | Planned |

---

## Tech Stack

| Layer | Technologies | Purpose |
|---|---|---|
| Frontend | React, Vite, plain CSS, Axios, React Router, Recharts, Mermaid.js, React Markdown | UI, debounced search, charts, diagram and Markdown rendering |
| Backend | Node.js, Express 5, `@octokit/rest`, `jsonwebtoken`, `cookie-parser`, `helmet`, `cors`, `express-rate-limit`, `node-cache` | REST API, GitHub orchestration, caching, auth, hardening |
| AI | `@google/genai` (Gemini API), custom diff sanitizer and regex scanner | Structured architecture and PR analysis, secret detection |
| Database | MySQL 8 via `mysql2` (connection pool) | Persistence, SHA-based caching, audit deduplication |
| Hosting (planned) | Vercel or Netlify (client), Render (server), Aiven or TiDB Cloud (MySQL) | Public deployment |

---

## Architecture

```mermaid
flowchart LR
    U[User Browser<br/>React + Vite] -->|/api/*| API[Express API<br/>Node.js]
    API -->|search, repos, trees, diffs| GH[(GitHub REST API)]
    API -->|sanitized context| AI[Gemini API]
    API <-->|cached guides and audits| DB[(MySQL)]
    API --- MC[In-memory cache<br/>node-cache, 5 min]
```

**Client layer.** Captures search queries, debounces them (400 ms), cancels stale requests, and renders health metrics, Mermaid diagrams and Markdown reports.

**API gateway.** Proxies all GitHub calls. It uses a server fallback token for guests, or the user's OAuth token when logged in, so the token never reaches the browser. Identical searches are cached in memory for 5 minutes, and the API itself is rate limited.

**Analysis pipeline.**
1. *Tree traversal*: fetch the recursive file tree and README, filtering out build artifacts and binaries.
2. *Diff sanitizer and static scanner*: fetch the raw PR diff, scan it for secrets, strip noisy files and truncate to a token budget.
3. *Structured AI synthesis*: send sanitized context to Gemini and receive structured JSON.

**Persistence.** Architecture guides are keyed by `(repo_full_name, commit_sha)`. PR audits are keyed by `(repo_full_name, pr_number)` and store `head_sha` so a PR with new commits is re-audited.

---

## Project Structure

```
reposcope/
├── .gitignore
├── README.md
├── server/
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── app.js              # Express app, middleware, route mounting
│       ├── server.js           # DB check + app.listen
│       ├── db/
│       │   ├── pool.js         # mysql2 connection pool
│       │   ├── schema.sql      # table definitions
│       │   └── migrate.js      # runs schema.sql
│       ├── routes/
│       │   └── search.js       # GET /api/search
│       ├── services/
│       │   ├── cache.js        # node-cache instance (5 min TTL)
│       │   └── github.js       # Octokit factory
│       └── middleware/         # auth, error handling (planned)
└── client/
    ├── package.json
    ├── vite.config.js          # dev proxy: /api -> localhost:5000
    └── src/
        ├── main.jsx
        ├── App.jsx
        ├── index.css
        ├── api/client.js       # Axios instance
        ├── hooks/useDebouncedSearch.js
        └── pages/SearchPage.jsx
```

---

## Database Schema

Four tables, defined in `server/src/db/schema.sql`:

| Table | Purpose | Key constraint |
|---|---|---|
| `users` | GitHub-authenticated users (encrypted OAuth token) | `UNIQUE (github_id)` |
| `bookmarks` | A user's saved repositories | `PRIMARY KEY (user_id, repo_full_name)`, cascade delete |
| `architecture_guides` | AI repository guides | `UNIQUE (repo_full_name, commit_sha)` |
| `pr_audits` | AI and static PR audit results | `UNIQUE (repo_full_name, pr_number)`, stores `head_sha` |

The migration is idempotent (`CREATE TABLE IF NOT EXISTS`), so it is safe to run repeatedly.

---

## Getting Started

### Prerequisites

- Node.js 20 or newer (Node 22 LTS recommended)
- MySQL 8 running locally
- Git
- A GitHub personal access token (no scopes needed for public data)
- A Gemini API key (needed from the AI modules onward)

### 1. Clone

```bash
git clone https://github.com/<your-username>/reposcope.git
cd reposcope
```

### 2. Create the database

```bash
mysql -u root -p
```

```sql
CREATE DATABASE reposcope CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
EXIT;
```

### 3. Set up the server

```bash
cd server
npm install
cp .env.example .env        # Windows PowerShell: copy .env.example .env
```

Edit `server/.env` (see [Environment Variables](#environment-variables)), then:

```bash
npm run migrate             # creates the 4 tables
npm run dev                 # starts the API on http://localhost:5000
```

Check `http://localhost:5000/api/health`. It should return `{"ok":true}`.

### 4. Set up the client

In a second terminal:

```bash
cd client
npm install
npm run dev                 # http://localhost:5173
```

The Vite dev server proxies `/api` to `http://localhost:5000`, so no CORS configuration is needed during development.

### 5. Try it

Open `http://localhost:5173` and search for `react language:javascript stars:>1000`.

### Scripts

| Location | Command | What it does |
|---|---|---|
| `server` | `npm run dev` | Start with nodemon (auto-restart on changes) |
| `server` | `npm start` | Start with Node (production) |
| `server` | `npm run migrate` | Apply `schema.sql` to the database |
| `client` | `npm run dev` | Start the Vite dev server |
| `client` | `npm run build` | Production build into `client/dist` |
| `client` | `npm run preview` | Preview the production build locally |

---

## Environment Variables

### Server (`server/.env`)

| Variable | Required | Description |
|---|---|---|
| `PORT` | No | API port (default `5000`) |
| `CLIENT_URL` | Yes | Allowed CORS origin, for example `http://localhost:5173` (no trailing slash) |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Yes | MySQL connection details |
| `DB_SSL_CA` | Production | CA certificate PEM (newlines as `\n`) for managed MySQL |
| `GITHUB_FALLBACK_TOKEN` | Yes | Token used for guest requests |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | Auth phase | GitHub OAuth app credentials |
| `GEMINI_API_KEY` | AI phase | Google Gemini API key |
| `JWT_SECRET` | Auth phase | Long random string for signing session JWTs |
| `TOKEN_ENC_KEY` | Auth phase | 32-byte hex key for AES-256-GCM encryption of stored OAuth tokens |

### Client (`client/.env`, production only)

| Variable | Description |
|---|---|
| `VITE_API_URL` | Public URL of the deployed API. Leave empty in development. |

Never commit `.env` files. `.env.example` documents the variables with no real values.

---

## API Reference

Base URL (development): `http://localhost:5000`

### `GET /api/health`

Liveness check.

```json
{ "ok": true }
```

### `GET /api/search`

Search public GitHub repositories.

| Query param | Required | Default | Description |
|---|---|---|---|
| `q` | Yes | | Search text and qualifiers, for example `react language:javascript stars:>1000` |
| `sort` | No | `stars` | `stars`, `forks`, `updated` or `best` |
| `order` | No | `desc` | `asc` or `desc` |
| `page` | No | `1` | Page number (20 results per page) |

**Response `200`**

```json
{
  "total": 123456,
  "items": [
    {
      "id": 1,
      "fullName": "owner/repo",
      "description": "…",
      "stars": 1000,
      "forks": 100,
      "language": "JavaScript",
      "updatedAt": "2026-01-01T00:00:00Z",
      "avatar": "https://…"
    }
  ],
  "rateLimitRemaining": "28",
  "cached": false
}
```

**Errors**

| Status | Meaning |
|---|---|
| `400` | Missing `q` |
| `403` / `429` | GitHub rate limit reached |
| `422` | Invalid search query |

### Planned endpoints

| Endpoint | Purpose |
|---|---|
| `GET /api/repo/:owner/:name` | Metadata, languages, issue counts, open PRs |
| `POST /api/analyze/repo` | AI architecture guide (cached by commit SHA) |
| `POST /api/analyze/pr` | PR risk and security audit (cached by head SHA) |
| `GET /api/auth/github`, `GET /api/auth/github/callback` | OAuth login |
| `GET /api/auth/me`, `POST /api/auth/logout` | Session |
| `POST/DELETE /api/bookmarks`, `GET /api/bookmarks` | Saved repositories |

---

## How Caching Works

| Layer | Key | Lifetime | Purpose |
|---|---|---|---|
| In-memory (`node-cache`) | search query + sort + order + page + user | 5 minutes | Protect the GitHub Search rate limit |
| MySQL `architecture_guides` | `(repo_full_name, commit_sha)` | Until the default branch gets a new commit | Avoid repeated AI calls |
| MySQL `pr_audits` | `(repo_full_name, pr_number)` plus `head_sha` check | Until the PR gets a new commit | Avoid repeated AI calls |

Repeat inspections load from the database in milliseconds, with no GitHub tree fetch and no Gemini call.

---

## Security Notes

- **Tokens stay on the server.** All GitHub calls go through the API. The fallback token is never sent to the browser.
- **Secrets are never stored or echoed.** The scanner reports the type and file of a finding, not the matched value. Matches should be redacted before any diff is sent to the AI.
- **Scan before truncating.** The secret scanner runs on the full raw diff, so leaks in the cut-off portion are not missed.
- **Diffs and READMEs are untrusted input.** Prompts must instruct the model to treat them strictly as data, to reduce prompt-injection risk.
- **Parameterized SQL only.** All queries use `?` placeholders.
- **Hardening.** `helmet`, a strict CORS origin with credentials, and API rate limiting are enabled.
- **Sessions (planned).** HTTP-only JWT cookies. OAuth tokens encrypted with AES-256-GCM. A random `state` value is verified in the OAuth callback.
- **Never commit** `.env`, private keys or certificates. If a secret is ever pushed, rotate it immediately.

---

## Deployment

Planned topology: **Managed MySQL + Render (API) + Vercel or Netlify (client).**

### 1. Database (Aiven or TiDB Cloud)
1. Create a MySQL service and a database named `reposcope`.
2. Download the CA certificate.
3. Run `npm run migrate` from your machine with the cloud credentials.

### 2. API on Render
1. New **Web Service**, root directory `server`.
2. Build command `npm install`, start command `npm start`.
3. Set all server environment variables, plus `NODE_ENV=production` and `CLIENT_URL=https://<your-frontend-domain>`.
4. `app.set('trust proxy', 1)` is already set, which is required behind Render's proxy.
5. The free tier sleeps when idle, so the first request after inactivity can be slow.

### 3. Client on Vercel or Netlify
1. Root directory `client`, build command `npm run build`, output directory `dist`.
2. Environment variable `VITE_API_URL=https://<your-render-service>.onrender.com`.
3. Add an SPA rewrite so deep links do not 404:
   - Vercel: `client/vercel.json` with `{ "rewrites": [{ "source": "/(.*)", "destination": "/" }] }`
   - Netlify: `client/public/_redirects` containing `/* /index.html 200`

### 4. Cookies across domains
With the frontend and API on different domains, production cookies need `httpOnly: true, secure: true, sameSite: 'none'`. Some browsers block third-party cookies regardless, so the most robust setup is a custom domain with subdomains (`app.example.com` and `api.example.com`) and `sameSite: 'lax'`.

### 5. OAuth callback
Set the GitHub OAuth app callback URL to `https://<api-domain>/api/auth/github/callback`, or use a separate OAuth app for production.

---

## Troubleshooting

| Problem | Likely cause | Fix |
|---|---|---|
| `Cannot find module '…/server.js'` | File missing, misnamed (`server.js.txt`) or in the wrong folder | Check with `dir src`, and enable file name extensions in Explorer |
| `ECONNREFUSED 127.0.0.1:3306` | MySQL service not running | Start the MySQL service |
| `Access denied for user` | Wrong `DB_PASSWORD` | Match `.env` to your MySQL password |
| `Unknown database 'reposcope'` | Database not created | Create it (see Getting Started, step 2) |
| Search returns "GitHub rate limit reached" | Token missing or not loaded | Set `GITHUB_FALLBACK_TOKEN` and restart the server (nodemon does not watch `.env`) |
| Client shows "API not reachable" | API not running, or Vite not restarted after config change | Start the server, restart `npm run dev` in `client` |
| Odd tooling errors | Very new Node version | Use Node 22 LTS |

---

## Roadmap

- [x] Project scaffold, MySQL schema and migration
- [x] Express API with health check and security middleware
- [x] Cached GitHub repository search
- [x] Debounced search UI with request cancellation
- [ ] Repository dashboard (metadata, issues, languages, open PRs) with Recharts
- [ ] "Explain This Repo": tree filtering, Gemini JSON output, Mermaid rendering, SHA-keyed cache
- [ ] PR auditor: diff sanitizer, secret scanner, Gemini review, severity badges
- [ ] GitHub OAuth, JWT cookie sessions, bookmarks
- [ ] Unit tests for the sanitizer and secret scanner
- [ ] Deployment (managed MySQL, Render, Vercel or Netlify)
- [ ] Stretch: cleanup job for stale guides, per-user usage quotas

---

## License

Choose a license before publishing, for example MIT. Add a `LICENSE` file at the repository root and update this section.
