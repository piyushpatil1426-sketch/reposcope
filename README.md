# RepoScope

**Global GitHub Repository Intelligence & On-Demand AI Pull Request Auditor**

RepoScope is a zero-setup web platform for exploring unfamiliar GitHub repositories and auditing open Pull Requests. It searches public repositories, generates commit-SHA-cached architecture guides with visual diagrams, and runs security and code-quality audits on open PRs.

---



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




**Errors**

| Status | Meaning |
|---|---|
| `400` | Missing `q` |
| `403` / `429` | GitHub rate limit reached |
| `422` | Invalid search query |






