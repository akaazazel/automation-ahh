# automation-ahh

**AI Workflow Automation Platform** - a web-based, no-code platform for building workflows on a visual node-based canvas and running them as Directed Acyclic Graphs (DAGs) in the background. The long-term goal is validated, dependency-aware execution with AI nodes and LLM-assisted workflow generation from natural language.

> **Status: early development.** Auth, workflow CRUD and a basic React Flow canvas work today. The execution engine, node registry, credentials, triggers and AI generation are planned but not built. See [Current status](#current-status) and the [Roadmap](#roadmap).

## Tech stack

| Concern         | Choice                                                   |
| --------------- | -------------------------------------------------------- |
| App framework   | Next.js 15 (App Router, Turbopack), React 19, TypeScript |
| UI              | Tailwind CSS v4, shadcn/ui (Radix + Base UI)             |
| Canvas          | React Flow (`@xyflow/react`)                             |
| API             | tRPC v11 + TanStack React Query (with `superjson`)       |
| Database / ORM  | PostgreSQL + Prisma 6                                    |
| Auth            | Better Auth (email/password)                             |
| Background jobs | Inngest                                                  |
| AI              | Vercel AI SDK (`ai`) + `@ai-sdk/google` (Gemini)         |
| Validation      | Zod                                                      |
| URL state       | nuqs                                                     |
| Lint / format   | Biome                                                    |

## Prerequisites

- Node.js 20+
- npm
- A PostgreSQL database
- Docker (to run the Inngest Dev Server)
- A Google Generative AI API key (only needed for the AI test function)

## Getting started

1. **Start the Inngest Dev Server**

    ```bash
    docker run --rm -p 8288:8288 -p 8289:8289 inngest/inngest
    ```

    Dashboard: http://localhost:8288

2. **Install dependencies**

    ```bash
    npm install
    ```

3. **Configure environment**

    ```bash
    cp .env.example .env
    ```

    | Variable                       | Purpose                                        |
    | ------------------------------ | ---------------------------------------------- |
    | `DATABASE_URL`                 | PostgreSQL connection string                   |
    | `BETTER_AUTH_SECRET`           | Secret used by Better Auth to sign sessions    |
    | `BETTER_AUTH_URL`              | App base URL (`http://localhost:3000` locally) |
    | `INNGEST_DEV`                  | Set to `1` to use the local Inngest Dev Server |
    | `GOOGLE_GENERATIVE_AI_API_KEY` | Gemini API key                                 |

4. **Run migrations** (this also generates the Prisma client into `src/generated/prisma`)

    ```bash
    npx prisma migrate dev
    ```

5. **Start the dev server**

    ```bash
    npm run dev
    ```

    Open http://localhost:3000. Register an account, then create a workflow from the dashboard.

6. **Make Inngest discover the app.** With the app running, the Inngest Dev Server should pick up `http://localhost:3000/api/inngest`. If it doesn't, add it manually in the Inngest dashboard under _Apps_.

## Webhook tunnel

Services like GitHub can't reach `localhost`. Set `TUNNEL_PROVIDER` in `.env` and `npm run dev` also opens a public tunnel; the Webhook node dialog then shows the public URL.

| Variable                   | Purpose                                                                  |
| -------------------------- | ------------------------------------------------------------------------ |
| `TUNNEL_PROVIDER`          | `cloudflared` (free, no account) or `ngrok`. Empty disables the tunnel   |
| `TUNNEL_NGROK_DOMAIN`      | ngrok reserved domain (stable URL)                                       |
| `TUNNEL_CLOUDFLARED_TOKEN` | Cloudflare named-tunnel token (stable URL, also needs `WEBHOOK_BASE_URL`) |
| `WEBHOOK_BASE_URL`         | Your own public base URL; overrides the tunnel URL shown in the UI       |

The provider CLI must be installed (`cloudflared` or `ngrok`). The tunnel points at a small local gateway (`src/lib/tunnel/gateway.ts`) that forwards only `GET`/`POST /api/webhooks/<id>` to the app, so the dashboard, auth and tRPC are never exposed. Quick-tunnel URLs change on every restart, so update the URL in GitHub when that happens.

## Scripts

| Command          | Description                 |
| ---------------- | --------------------------- |
| `npm run dev`    | Dev server with Turbopack   |
| `npm run build`  | Production build            |
| `npm run start`  | Start the production server |
| `npm run lint`   | Biome checks                |
| `npm run format` | Format with Biome           |

## Project structure

```
.
├── .docs/
│   └── BUILD_PLAN.md          # Architecture, stack decisions, milestones, guardrails
├── prisma/
│   ├── schema.prisma          # Data model
│   └── migrations/
├── public/                    # Static assets, integration logos (OpenAI, Slack, Discord, ...)
└── src/
    ├── app/                   # Next.js App Router
    │   ├── (auth)/            # /login, /signup
    │   ├── (dashboard)/
    │   │   ├── (editor)/workflows/[workflowId]/   # Full-screen canvas editor
    │   │   └── (rest)/                            # Dashboard pages with sidebar layout
    │   │       ├── workflows/
    │   │       ├── credentials/        # Placeholder
    │   │       └── executions/         # Placeholder
    │   └── api/
    │       ├── auth/[...all]/          # Better Auth handler
    │       ├── trpc/[trpc]/            # tRPC handler
    │       └── inngest/                # Inngest function endpoint
    ├── components/
    │   ├── ui/                # shadcn/ui primitives (generated, avoid hand-editing)
    │   ├── react-flow/        # Base/placeholder node building blocks
    │   ├── app-sidebar.tsx, app-header.jsx
    │   ├── entity-component.tsx   # Shared list/loading/error/pagination building blocks
    │   ├── initial-node.tsx       # The INITIAL (starter) node
    │   └── workflow-node.tsx
    ├── config/
    │   ├── constants.ts           # Pagination defaults
    │   └── node-components.ts     # Maps NodeType -> React Flow node component
    ├── features/              # Feature-sliced code: one folder per domain
    │   ├── auth/components/       # Login / register forms
    │   ├── editor/components/     # Canvas, editor header, add-node button
    │   └── workflows/
    │       ├── components/        # List UI
    │       ├── hooks/             # Query/mutation hooks, URL-param hooks
    │       ├── server/            # tRPC router, prefetch, param loader
    │       └── params.ts          # nuqs search-param definitions
    ├── hooks/                 # Generic hooks (e.g. use-mobile)
    ├── inngest/
    │   ├── client.ts              # Inngest client
    │   └── functions.ts           # Background functions (currently a Gemini test function)
    ├── lib/
    │   ├── auth.ts                # Better Auth server config
    │   ├── auth-client.ts         # Better Auth client
    │   ├── auth-utils.ts          # Session helpers for pages
    │   ├── db.ts                  # Prisma client singleton
    │   └── utils.ts
    └── trpc/
        ├── init.ts                # tRPC context, router, `protectedProcedure`
        ├── routers/_app.ts        # Root router (merges feature routers)
        ├── client.tsx             # Client provider
        ├── server.tsx             # Server-side caller / prefetch helpers
        └── query-client.ts
```

### Conventions

- **Feature folders.** Domain code lives in `src/features/<feature>/` (`components/`, `hooks/`, `server/`). Shared UI stays in `src/components/`.
- **Adding an API endpoint.** Create a router in `src/features/<feature>/server/routers.ts`, then register it in `src/trpc/routers/_app.ts`. Use `protectedProcedure` for anything that needs a logged-in user, and always scope queries by `ctx.auth.user.id`.
- **Data fetching.** Prefetch on the server (`server/prefetch.ts`), then consume with suspense hooks on the client (`hooks/use-*.ts`).
- **Prisma client** is generated to `src/generated/prisma` (git-ignored). Re-run `npx prisma generate` after schema changes.

## Data model

Defined in `prisma/schema.prisma`:

- **`User`, `Session`, `Account`, `Verification`** — Better Auth tables.
- **`Workflow`** — owned by a `User`; has many `Node`s and `Connection`s (cascade delete).
- **`Node`** — `type` (`NodeType` enum, currently only `INITIAL`), `position` (JSON `{x, y}`), `data` (JSON config).
- **`Connection`** — directed edge between two nodes (`fromNodeId` → `toNodeId`) with `fromOutput` / `toInput` handle names (default `"main"`). Unique per `(from, to, fromOutput, toInput)`.

`workflows.getOne` converts these rows into React Flow `nodes[]` / `edges[]` (`fromOutput` → `sourceHandle`, `toInput` → `targetHandle`).

## Current status

**Working**

- Email/password signup and login (Better Auth)
- Dashboard shell with sidebar
- Workflow create / rename / delete / list with search and pagination
- React Flow canvas that loads a workflow's nodes and edges, with a starter `INITIAL` node

**Not built yet**

- Saving canvas changes back to the database (edits are in local state only)
- Node registry, node config dialogs, execution engine, live status
- Credentials, triggers (webhook), action nodes, execution history
- Workflow validator and AI workflow generation

The Inngest function in `src/inngest/functions.ts` is a spike that calls Gemini with a hardcoded prompt; it is not part of a workflow execution yet.

## Roadmap

Full details in [`.docs/BUILD_PLAN.md`](.docs/BUILD_PLAN.md).

- [x] **M1.** Database, tRPC, auth
- [x] **M2.** Dashboard shell and workflows CRUD
- [ ] **M3.** Node registry and editor (canvas started; registry, state management, config dialogs, Save pending)
- [ ] **M4.** Execution engine (topological sort, `execute-workflow` Inngest function, templating)
- [ ] **M5.** Live per-node status
- [ ] **M6.** Credentials and AI nodes
- [ ] **M7.** Triggers and actions (webhook, Discord, Slack)
- [ ] **M8.** Execution history
- [ ] **M9.** Branching, parallelism, retries
- [ ] **M10.** Validator and AI workflow generation
- [ ] **M11.** Evaluation
- [ ] **M12.** Hardening and docs

## Contributing

1. Branch from `main` and open a pull request.
2. Run `npm run lint` and `npm run format` before pushing.
3. Read sections 1, 3, 4 and 9 of the [Build Plan](.docs/BUILD_PLAN.md) before changing the data model or adding node types.
