# tlin41390.github.io

A terminal-themed developer portfolio built with Next.js, PostgreSQL, Prisma, and Docker Compose.

```bash
terence@portfolio:~$ whoami
terence_lin — Software Engineer
```

Live site: **https://tlin41390.github.io/terence_lin_portfolio/**

## About Me

I'm a full-stack developer passionate about building applications and exploring
new technologies. From a young age, I was fascinated by programming — spending
countless hours on the computer led me to explore how technology works under
the hood, shaping my journey into software development.

I hold an **M.S. in Information Systems** from Santa Clara University (expected
June 2027) and a **B.S. in Computer Science** from the University of San
Francisco.

### What I'm Looking For

- **Backend Engineer** — designing APIs, services, and data pipelines
- **DevOps** — CI/CD pipelines, containerization, and cloud infrastructure

## Skills

| Category | Technologies |
| --- | --- |
| **Languages** | Java, Python, TypeScript, JavaScript, C, SQL, Dart, HTML/CSS |
| **Backend & Frameworks** | Spring Boot, FastAPI, Flask, Node.js, Express.js, REST APIs, React.js, Next.js, Flutter |
| **Cloud & DevOps** | AWS, Microsoft Azure, Docker, Docker Compose, GitHub Actions (CI/CD), Linux/Unix, Git, Apify |
| **Databases** | PostgreSQL, Supabase, MySQL, MongoDB, Pinecone |
| **AI & Automation** | OpenAI API, Claude API, RAG, AI Governance, Selenium, Codex, Claude Code |

## Site Features

- **Terminal theme** — green-phosphor CRT look with scanlines and a blinking block cursor
- **Interactive shell** — a bash-like terminal docked at the bottom of every page:
  navigate with `cd /projects`, list with `ls`, read the inbox with `mail`,
  sign the guestbook with `sign`, and more (type `help`; Tab completes, ↑/↓ walks history)
- **Dynamic project routes** — case studies served from `/projects/[slug]`
- **Blog with comments** — posts stored in PostgreSQL, visitors can comment
- **Guestbook** — visitors sign and others read the thread
- **Contact form + mail inbox** — submissions saved to PostgreSQL, read/mark/delete behind an admin key
- **Resume page** — embedded viewer with direct download at `/resume`

## Data Model (Prisma + PostgreSQL)

Six models in `prisma/schema.prisma`, all connected by declared relations:

```
Author 1──N Post 1──N Comment N──1 Visitor
  │                                   │ 1
  └──1──N Project                     ├──N GuestbookEntry
                                      └──N ContactSubmission
```

| Model | Purpose | Relations |
| --- | --- | --- |
| `Author` | the portfolio owner who writes posts and showcases projects | 1:N `Post` (Cascade), 1:N `Project` (Cascade) |
| `Post` | blog articles, unique `slug` | N:1 `Author`, 1:N `Comment` (Cascade) |
| `Comment` | visitor comments on a post | N:1 `Post`, N:1 `Visitor` (both Cascade) |
| `Visitor` | anyone who interacts with the site (unique `name`) | 1:N `Comment`, 1:N `GuestbookEntry`, 1:N `ContactSubmission` |
| `GuestbookEntry` | guestbook signatures | N:1 `Visitor` (Cascade) |
| `ContactSubmission` | contact-form messages with a `read` flag | N:1 `Visitor` (Cascade) |

Every relation uses a foreign key (`visitorId`, `postId`, `authorId`, …) with
`onDelete: Cascade`, so deleting an author or visitor cleans up everything they own.

## API Endpoints

All user actions go through REST endpoints backed by Prisma:

| Method | Endpoint | Purpose | Auth |
| --- | --- | --- | --- |
| GET/POST | `/api/blogs` | list posts (with author + comment count) / create post | public |
| PUT/DELETE | `/api/blogs/[slug]` | update / delete a post | public |
| GET/POST | `/api/blogs/[slug]/comments` | list / add comments on a post | public |
| GET/POST | `/api/projects` | list / create projects | public |
| PUT/DELETE | `/api/projects/[slug]` | update / delete a project | public |
| POST | `/api/contacts` | submit a contact message | public |
| GET/PATCH/DELETE | `/api/mail` | read inbox / mark read / delete | `x-admin-key` header |
| GET/POST | `/api/guestbook` | list / add guestbook signatures | public |
| DELETE | `/api/guestbook?id=` | delete one signature (no `id` = clear all) | public |

## Environment Variables

| Variable | File | Example (safe) value | Purpose |
| --- | --- | --- | --- |
| `DATABASE_URL` | `.env` | `postgresql://portfolio:portfolio@localhost:5432/portfolio?schema=public` | PostgreSQL connection used by Prisma (host dev) |
| `ADMIN_KEY` | `.env.local` | `change-me-to-a-long-random-string` | Unlocks the mail inbox API (`mail login <key>` in the terminal) |

Both files are gitignored — create them from the examples below. Inside the
Docker network the app's `DATABASE_URL` host is overridden to `db` by
`docker-compose.yml`, so the same repo runs in both places unchanged.

## Running from a Fresh Checkout

```bash
git clone https://github.com/tlin41390/terence_lin_portfolio.git NextJSPortfolio
cd NextJSPortfolio
npm install

# create the env files (safe example values):
Set-Content .env 'DATABASE_URL=postgresql://portfolio:portfolio@localhost:5432/portfolio?schema=public'
Set-Content .env.local 'ADMIN_KEY=change-me-to-a-long-random-string'

# start PostgreSQL, apply the checked-in migrations, seed demo data:
docker compose up -d db
npx prisma migrate deploy
node --env-file=.env scripts/seed-prisma.mjs

# start the app in dev mode:
npm run dev          # http://localhost:3000
```

(On macOS/Linux use `echo '…' > .env` instead of `Set-Content`.)

## Running Locally (established setup)

Prerequisites: Node.js 22+, Docker Desktop (for PostgreSQL).

```bash
# 1. start PostgreSQL + the app containerized, or just the database:
docker compose up -d db

# 2. apply migrations and seed demo data:
npx prisma migrate deploy
node --env-file=.env scripts/seed-prisma.mjs

# 3. run the app:
npm run dev          # http://localhost:3000
```

`.env.local` holds `ADMIN_KEY` — the terminal command `mail login <key>`
unlocks the mail inbox API.

## Running with Docker Compose

The full stack (PostgreSQL + app) runs with one command:

```bash
docker compose up -d
# app:  http://localhost:3001
# db:   localhost:5432 (portfolio/portfolio)
```

`docker-compose.yml` starts two services:

- `db` — PostgreSQL 16 (alpine) with a named volume for data and a `pg_isready` healthcheck
- `portfolio` — the app built from the `Dockerfile` (3-stage: deps → builder → runner),
  waits for the db healthcheck, then runs `prisma migrate deploy`,
  the idempotent seed script (`scripts/seed-prisma.mjs`), and `npm start`

The seed script upserts demo data (posts, comments, projects, guestbook entries,
mail, and the visitors related to them) from `data/*.json` and is safe to re-run.

Stored records live in the `nextjsportfolio_pgdata` volume: `docker compose down`
keeps the volume, so data survives container restarts (`docker compose down -v`
is the only command that wipes it).

## Deployment

The site can also be built as a static export deployed by GitHub Actions
(`.github/workflows/deploy.yml`). Every push to `main` rebuilds and republishes:

```bash
npm run build:static   # exports the site to out/ (API routes excluded)
```

When the database is unreachable at build time, dynamic routes fall back to a
placeholder and the client components surface the error at runtime.

## Contact

- Email: [linterence4@gmail.com](mailto:linterence4@gmail.com)
- LinkedIn: [terence-lin](https://www.linkedin.com/in/terence-lin-22b023197/)
- GitHub: [tlin41390](https://github.com/tlin41390)
- Or use the form at [/contact-me](https://tlin41390.github.io/terence_lin_portfolio/contact-me/)

---

© 2026 Terence Lin
