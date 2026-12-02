# ApiVault

ApiVault is a public catalog of APIs. Users browse, search, and like APIs, and
they can submit new ones for moderation.

- `frontend/`: Next.js + Tailwind (see "Frontend"). It talks to the backend only
  through `frontend/src/services/api/`. It replaced the Nuxt 3 frontend, which is in
  the git history before the swap if a reference is needed.
- `backend/`: the current Django REST Framework backend. It is **being replaced**
  and is kept only as the reference implementation until the Rust backend
  reaches parity.
- `server/`: the new backend, written in Rust with [Axum](https://github.com/tokio-rs/axum).
  All new backend work goes here.
- `docker-compose.yml` + `docker-compose.dev.yml`: Postgres, the backend (port 9001),
  and the frontend (port 3000).

## Code Guidelines

The `john-code-patterns` skill (`.claude/skills/john-code-patterns/SKILL.md`) is the
coding standard of this repository and it is **dogma, not a suggestion**. Load it before
writing code and follow it for every implementation, refactoring, and review, in every
part of the repo (frontend and backend). When a choice conflicts with it, the skill wins
over personal taste, habits, or patterns copied from other projects. Run its "Final
Review" checklist before considering a change complete. Deviate only when the user
explicitly asks for it, and say so in the summary. In short:

- Implement the concrete behavior needed today. Do not add traits, generics, config
  layers, or "strategies" for hypothetical variations.
- Keep single-use logic inline. Extract only when you share a real rule, isolate a
  responsibility, or make a boundary explicit (DB, HTTP, Google).
- Write explicit control flow: early returns with `?` and `let ... else`, no clever
  combinator chains that hide side effects.
- Use domain names (`api_id`, `category_name`, `access_token_lifetime`), not
  `data`/`helper`/`manager`. Put the unit in the name when it matters (`_secs`, `_days`).
- Write comments that explain *why*: invariants, ordering, compatibility with the Django
  schema or the frontend contract. Do not narrate the code.
- Never swallow errors. Do not use `unwrap()` outside of startup code and tests.
  Add context and keep the cause.
- Write tests that would fail on a real regression, such as a wrong status code, a
  broken JSON shape, a missing auth check, or a bad counter update.
- Keep changes within the requested scope.

## Backend Migration: Django → Axum

### Target Stack

Introduce a dependency only when a concrete need appears.

| Concern        | Crate                                                                     |
| -------------- | ------------------------------------------------------------------------- |
| HTTP           | `axum = "0.8"` (pin to 0.8; `main` is heading to a breaking 0.9)          |
| Runtime        | `tokio` (`rt-multi-thread`, `macros`, `net`, `signal`)                    |
| Middleware     | `tower-http = "0.6"` (`cors`, `trace`, `timeout`), the line axum and reqwest use; `tower` only in tests |
| Database       | `sqlx = "0.9"` (Postgres, `runtime-tokio`, `tls-rustls`, `macros`, `migrate`) |
| Serialization  | `serde`, `serde_json`                                                     |
| Errors         | `thiserror` for the app error enum                                        |
| Observability  | `tracing`, `tracing-subscriber`                                           |
| JWT            | `jsonwebtoken = "12"` with the `rust_crypto` backend                      |
| Outbound HTTP  | `reqwest = "0.13"` (`rustls`, `json`), only for Google's signing keys     |
| Randomness     | `rand` (JWT `jti`, username suffix)                                       |
| Validation     | `url` (submitted API URLs)                                                |

The crate uses edition 2024 (MSRV for axum 0.8 is Rust 1.80). Commit `Cargo.lock`.

sqlx 0.9 only accepts `&'static str` queries. Dynamic SQL must be wrapped in
`sqlx::AssertSqlSafe(...)`, and it may only interpolate constants or fragments chosen
from a fixed list (see `category_apis`). User input is always bound with `$n`. Queries
are runtime-checked (`query_as` + `FromRow`), not `query!` macros: the build needs no
database, and the `#[sqlx::test]` suite exercises every query.

### Axum 0.8 Conventions

- Path parameters use `/{id}`. The old `/:id` form is not valid in 0.8.
- Use one `AppState` (`#[derive(Clone)]`) holding the `PgPool` and config, with
  `Router::with_state`. Wrap anything that is expensive to clone in `Arc`.
- Extractors: parts extractors (`State`, `Path`, `Query`, `HeaderMap`, auth) can appear
  in any order. A body-consuming extractor (`Json`) must be the **last** argument.
- Custom extractors implement `FromRequestParts` with a plain `async fn`. `#[async_trait]`
  is no longer needed. Model authentication as an extractor:
  `AuthUser` (required, rejects with 401) and `Option<AuthUser>` (optional, for
  `liked_by_user`).
- Handlers return `Result<impl IntoResponse, AppError>`. `AppError` is a single
  `thiserror` enum that implements `IntoResponse` and `From<sqlx::Error>`. It maps
  variants to status codes and a `{"detail": "..."}` body, which matches DRF. It logs
  internal errors and never leaks them to the client.
- Use `tower-http` layers for cross-cutting concerns (`CorsLayer`, `TraceLayer`,
  `TimeoutLayer`). Use `middleware::from_fn` only when no existing layer fits.
- Serve with `tokio::net::TcpListener` + `axum::serve(...).with_graceful_shutdown(...)`,
  stopping on SIGINT/SIGTERM.
- Test handlers through the real `Router` with `tower::ServiceExt::oneshot` and
  `http_body_util::BodyExt::collect`. Use a real Postgres (`#[sqlx::test]`) for anything
  that touches queries. Do not mock the database.

### Module Layout

Organize by domain, mirroring the Django apps. Do not use technical layers
(`controllers/`, `services/`, `repositories/`):

```
server/
  Cargo.toml
  migrations/          # sqlx migrations
  src/
    main.rs            # AppState, app() router, startup (migrations), graceful shutdown
    config.rs          # env → typed Config, validated once at startup
    error.rs           # AppError + IntoResponse, DRF-shaped bodies
    validation.rs      # field checks with DRF messages (FieldErrors)
    test_support.rs    # TestApp: real router + #[sqlx::test] database, fixtures
    auth/              # Google login, JWT (simplejwt-compatible), AuthUser/AdminUser, /api/auth/*
    vault/             # mod.rs: ApiItem + shared select
                       # catalog.rs: public reads; submissions.rs: /api/create, my_api, pending
                       # moderation.rs: /api/admin/* for the internal moderation panel
    interaction/       # likes + feedback, /api/interaction/*
```

Each domain module exposes `pub fn router() -> Router<AppState>`. Handlers keep their
SQL next to them unless a query is genuinely shared.

### Database

The first goal is to run against the **existing Postgres schema** created by Django. This
avoids a data migration. The first sqlx migration must be a baseline that describes the
current tables, and it must not change them. `migrations/0001_django_baseline.sql`
does this: it is a no-op when `authentication_defaultuser` exists (production), and
otherwise creates the same schema (dev, tests). It was checked against a database built
by the Django migrations, and the columns and constraints are identical. Migrations
run at server startup.

After the migrations, `vault::seed_catalog_if_empty` loads `seeds/catalog.sql` when the
`category` table is empty. The file is a snapshot of the public catalog from production
(`/api/categories` + `/api/all` on 2026-12-02: 51 categories and 1454 APIs, with their
production ids, likes zeroed). A fresh database therefore starts with the real catalog,
and production, which already has data, is untouched. Users, likes, feedback and pending
submissions are not public and are not in the seed. Moving production to a new Postgres
means a `pg_dump`/`pg_restore` of the existing database, not the seed.
`backend/fixtures/*.json` are the older Django fixtures (1431 APIs) and are superseded.

| Django model             | Table                         |
| ------------------------ | ----------------------------- |
| `authentication.DefaultUser` | `authentication_defaultuser` |
| `vault.Category`         | `category`                    |
| `vault.API`              | `vault_api`                   |
| `vault.APIPending`       | `vault_apipending`            |
| `interaction.Like`       | `interaction_like` (unique `user_id, api_id`) |
| `interaction.Feedback`   | `interaction_feedback`        |

IDs are `BIGINT` (`i64`). Treat Django-managed columns that the new backend does not use
(`password`, `is_staff`, `last_login`, …) as legacy. Keep them filled with valid values
on insert, and do not build features on them.

Rules that live in Django signals/ORM today and must become explicit SQL:

- `vault_api.likes_count` is a denormalized counter. Insert or delete the like and update
  the counter in the **same transaction**. In Django this was done by
  `post_save`/`post_delete` signals.
- `vault_api.view_count` is incremented on each `GET /api/detail/{id}`. Use an atomic
  `UPDATE ... SET view_count = view_count + 1 ... RETURNING`, not read-modify-write.

### Authentication

- Login is Google-only. `POST /api/auth/google/` receives `{"auth_token": "<google id token>"}`.
  The backend verifies the signature against Google's certs, checks that `iss` is
  `accounts.google.com`, and checks that `aud` equals `GOOGLE_CLIENT_ID`. It then finds or
  creates the user by email (username = name without spaces, lowercased, plus a random
  0..=1000 suffix) and returns
  `{username, email, picture, tokens: {refresh, access}}`.
- JWTs are HS256 with a `user_id` claim and a `token_type` claim (`access`/`refresh`), and
  are sent as `Authorization: Bearer <token>`. Access tokens last 15 days and refresh tokens
  16 days. To keep existing sessions valid during the switch, use the same claims as
  `djangorestframework-simplejwt` and the same signing key.
- Read secrets (`JWT_SECRET`, `GOOGLE_CLIENT_ID`, `DATABASE_URL`) from the environment.
  Never hardcode them as `backend/apivault/settings.py` does. `PORT` is optional (9001).
- Unlike Django, the login requires `email_verified` in the Google token, because
  accounts are matched by email.
- New users get Django's unusable password marker (`!`).
- Admins are users with `type = 'A'` (`DefaultUser.Type.ADMIN`), not `is_staff`.
  Promote one with `UPDATE authentication_defaultuser SET type = 'A' WHERE email = '...'`.

### HTTP Contract to Preserve

The frontend depends on these exact paths, including the trailing slashes under
`/api/auth/` and the missing slashes elsewhere, and on these JSON shapes. Changing
them requires a matching change in `frontend/src/services/api/`.

`ApiItem` is `{id, name, auth, category (name string), cors, description, https, url, likes_count, liked_by_user}`.
`liked_by_user` is `true` only when the request is authenticated and the user liked that API.

| Method | Path                               | Auth     | Response                                                         |
| ------ | ---------------------------------- | -------- | ---------------------------------------------------------------- |
| GET    | `/api/all`                         | –        | `ApiItem[]`                                                      |
| GET    | `/api/random`                      | optional | 9 random `ApiItem[]`                                             |
| GET    | `/api/search?query=`               | optional | `ApiItem[]`, case-insensitive match on name, description, category name |
| GET    | `/api/detail/{id}`                 | optional | `ApiItem`, increments `view_count`; 404 if missing                |
| GET    | `/api/count`                       | –        | `{"api_count": n}`                                               |
| GET    | `/api/categories`                  | –        | `[{id, name}]`                                                   |
| GET    | `/api/categories/trending`         | –        | top 10 `[{name, api_count}]` by API count (Django cached it for 1 day) |
| GET    | `/api/category/{name}?order=`      | optional | `ApiItem[]`; `order` is `name`/`likes_count`, optionally `-`-prefixed, otherwise ignored; 404 if unknown |
| POST   | `/api/create`                      | required | creates an `APIPending` owned by the user; 201 with `{name, auth, category (id), cors, description, https, url}` |
| GET    | `/api/my_api`                      | required | `ApiItem[]` owned by the user                                    |
| GET    | `/api/pending/my_api`              | required | `[{id, name, auth, category (name), cors, description, https, url}]` |
| POST   | `/api/interaction/like/{id}`       | required | 201 empty; 400 `{"detail"}` if already liked; 404 if API missing |
| DELETE | `/api/interaction/like/{id}`       | required | 204; 400 `{"detail"}` if not liked; 404 if API missing           |
| POST   | `/api/interaction/feedback`        | required | 201 `{name, email, message}` (message ≤ 150 chars, name ≤ 30)    |
| POST   | `/api/auth/google/`                | –        | see Authentication                                               |
| GET    | `/api/auth/user/`                  | required | `{username, email, picture}`                                     |
| POST   | `/api/auth/token/refresh/`         | –        | `{"refresh"}` → `{"access"}`                                     |
| POST   | `/api/auth/token/verify/`          | –        | `{"token"}` → 200 `{}` or 401                                    |
| GET    | `/api/admin/pending`               | admin    | pending submissions, oldest first, plus `owner_username`, `owner_email` |
| POST   | `/api/admin/pending/{id}/approve`  | admin    | moves it to `vault_api` (same owner, zero counters); 201 `ApiItem`; 404 if missing |
| DELETE | `/api/admin/pending/{id}`          | admin    | rejects (deletes) it; 204; 404 if missing                         |

"admin" means 401 without a token and 403 for non-admin users. There are no
pagination parameters: every list returns all rows, as with Django.

New submissions must use an `auth` of `"apiKey"`, `"OAuth"`, or `""`. Seven published APIs
carry legacy values (`"X-Mashape-Key"`, `"User-Agent"`), so readers must not assume the
three choices. Validate request bodies at the handler boundary and return 400 with field
errors instead of a 500.

Known Django defects. Fix them in the new backend and do not replicate them:

- `/api/category/{name}` with an unknown category returns 500. It should return 404.
- `/api/random` crashes when fewer than 9 APIs exist. It should return what exists.
- `/api/pending/my_api` serializes `APIPending` with the `API` serializer, which has
  no `likes_count`. It should return the pending fields with no like data.
- `/api/my_api` always returns `liked_by_user: false`. Compute it like the other lists.

Moderation: an internal panel replaces the Django admin. The backend side is
`/api/admin/*` above. The UI is `frontend/src/app/admin/page.tsx` (data from
`src/services/api/moderation.ts`, actions in `src/components/admin/moderation-queue.tsx`):
admins see the queue and approve or reject through the `/api/backend` proxy, and anyone
else gets the 404 page. There is no navigation link to it, because `/api/auth/user/` does
not expose the user type. Approval publishes the submission as-is; editing before
approval is not implemented.

Not ported, on purpose:
- The 1-day cache on trending/categories: the queries are cheap.
- The Django admin's other views (users, feedback).
- OpenAPI docs (drf-spectacular at `/api/schema/`): the only consumer is our frontend,
  and the contract is the table above. Add `utoipa` only if third parties need the API.
- The management commands: `populate_api_data` is superseded by the catalog seed, and
  `add_apis_guru_data` was a one-off import.

## Frontend

`frontend/` uses the same stack as Avely (`../Avely/avely.me`). Introduce a
dependency only when a concrete need appears.

- Next.js 16 (App Router, `output: 'standalone'`, Cache Components), React 19,
  TypeScript strict. Next 16 differs from older versions: read the relevant guide in
  `frontend/node_modules/next/dist/docs/` before using an API (see `frontend/AGENTS.md`).
- Tailwind v4 with design tokens in `src/app/globals.css`, `tailwind-variants`,
  `tailwind-merge`. UI primitives from react-aria-components / Intent UI.
- Pages read backend data in Server Components (`src/services/api/vault.ts`), so the
  HTML is indexable. TanStack Query v5 is used only on the client: likes (optimistic
  with rollback), "Load More", the categories in the submit dialog.
  Search and ordering live in the URL (`?q=`, `?order=`) via `next/form` and links.
  react-hook-form + zod, lucide-react, sonner.
- Backend reads call `connection()` before `'use cache'`: the backend is not reachable
  during `next build`, so nothing that needs it may be prerendered.
- Package manager: **Bun** (`packageManager` in `package.json`, `mise.toml`). Do not add
  npm/yarn lockfiles.
- Removed on purpose, do not reintroduce: Bootstrap, FontAwesome, SCSS, Firebase
  Analytics, the Enzuzo cookie banner, `next-auth`, `gsap`.
- Auth: the browser never sees the JWT. A Server Action (`src/services/auth/actions.ts`)
  exchanges the Google credential with the backend and stores the access token in the
  `httpOnly` cookie `apivault_access` (15 days, like the token). The refresh token is
  discarded: when the access token expires the user signs in again. Client-side backend
  calls go through the proxy `src/app/api/backend/[...path]/route.ts`, which attaches
  the token; public reads retry anonymously on 401 so an expired cookie does not break
  browsing. The HTTP contract above is consumed from `frontend/src/services/api/`.
- Configuration is read by the Next.js server **at runtime** (`API_URL`,
  `GOOGLE_CLIENT_ID`, see `frontend/.env.example`). Do not use `NEXT_PUBLIC_*`
  variables: they are frozen at build time and would break the single Docker image.
  The canonical site URL is the constant in `src/lib/site.ts`.
- The theme key in `localStorage` (`APIVaultTheme`) and the public paths
  (`/categories/{name}`, `/user/apis`, …) are the ones the Nuxt frontend used: keep
  them, users and search engines already have them.

## Commands

Backend (Rust), run from `server/`:

```bash
cargo fmt                         # formatter: always run before committing
cargo clippy --all-targets -- -D warnings
cargo test                        # needs DATABASE_URL, see below
cargo run                         # needs DATABASE_URL, JWT_SECRET, GOOGLE_CLIENT_ID; PORT defaults to 9001
```

`#[sqlx::test]` creates a throwaway database per test, so `DATABASE_URL` must point at
a Postgres server where the user can create databases. Any free host port works:

```bash
docker run -d --name apivault-test-db -e POSTGRES_USER=apivault -e POSTGRES_PASSWORD=apivault \
  -p 127.0.0.1:55439:5432 postgres:15-alpine
DATABASE_URL=postgres://apivault:apivault@127.0.0.1:55439/apivault cargo test
```

Frontend, run from `frontend/`:

```bash
bun install
bun run dev                       # http://localhost:3000, needs .env.local (copy .env.example)
bun run lint && bun run typecheck
bun run test                      # Vitest
bun run format                    # Prettier: always run before committing
bun run build                     # standalone output; production runs it via Docker
```

Full stack: `docker compose up` (uses `.env.dev`, which selects the dev compose override).

## Git

- Use Conventional-style subjects as in the history: `feat(scope): ...`, `fix(scope): ...`,
  `refactoring(scope): ...`. Use `server` as the scope for the Rust backend.
- Branch off `main`. Do not commit secrets, `.env` files with real values, or `target/`.
