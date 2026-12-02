# ApiVault frontend

Next.js (App Router) + Tailwind. The architecture, conventions and the backend
contract are described in the repository `CLAUDE.md` (sections "Frontend" and
"HTTP Contract to Preserve").

```bash
bun install
cp .env.example .env.local        # API_URL, GOOGLE_CLIENT_ID
bun run dev                       # http://localhost:3000
bun run lint && bun run typecheck && bun run test
bun run build
```

In production the frontend runs from the Docker image (`Dockerfile`), configured at
container start through `API_URL` and `GOOGLE_CLIENT_ID`.
