# automation-ahh

**AI Workflow Automation Platform** - a web-based no-code platform for creating, validating, and executing intelligent workflows using a visual node-based editor and LLM-assisted workflow generation. Workflows are validated for structural and data compatibility, and executed as Directed Acyclic Graphs (DAGs) with dependency-aware scheduling, AI processing nodes, external triggers/actions, and execution monitoring.

Built with Next.js, TypeScript, Prisma (PostgreSQL), Better Auth, tRPC, TanStack React Query, Inngest, and Tailwind CSS.

## Prerequisites

- **Docker** (for running the Inngest Dev Server)
- **Node.js** 20 or later
- **npm**
- **PostgreSQL** database

## Running Locally

1. **Install Docker and run Inngest**

    Install [Docker](https://www.docker.com/get-started/) if you haven't already, then pull and run the official [Inngest Docker image](https://hub.docker.com/r/inngest/inngest) (see the [Inngest Dev Server docs](https://www.inngest.com/docs/local-development) for details):

    ```bash
    docker run --rm -p 8288:8288 -p 8289:8289 inngest/inngest
    ```

    Once running, the Inngest Dev Server UI will be available at [http://localhost:8288](http://localhost:8288).

2. **Install dependencies**

    ```bash
    npm install
    ```

3. **Configure environment variables**

    Copy `.env.example` to `.env` and fill in your values:

    ```bash
    cp .env.example .env
    ```

    Update `.env` with your PostgreSQL connection string and Better Auth settings.

4. **Run database migrations**

    Apply the Prisma migrations to your database:

    ```bash
    npx prisma migrate dev
    ```

5. **Start the development server**

    ```bash
    npm run dev
    ```

    Open [http://localhost:3000](http://localhost:3000) in your browser.

## Roadmap & Progress

This checklist tracks progress against the [Build Plan](.docs/BUILD_PLAN.md) (Phase 2). See `.docs/BUILD_PLAN.md` for architecture, stack decisions, and milestone details.

- [x] **M0. Local foundation** — Next.js 15, Tailwind/shadcn, Prisma, Docker Compose (Postgres + App), Inngest container
- [x] **M0 Spikes** — Self-hosted Inngest realtime channel + AI Integration
- [x] **M1. Database, tRPC, auth** — Prisma models, tRPC + TanStack Query, Better Auth (email/password)
- [ ] **M2. Shell and workflows CRUD** — Dashboard layout, workflow create/list/rename/delete with search & pagination
- [ ] **M3. Node registry and editor** — Node registry, React Flow canvas, Jotai state, config dialogs, transactional Save
- [ ] **M4. Execution engine (sequential)** — Topological sort, `execute-workflow` Inngest function, Handlebars templating
- [ ] **M5. Live status** — Per-node `loading / success / error` live updates on the canvas
- [ ] **M6. Credentials and AI nodes** — Encrypted `Credential` store, local-first LLM Prompt node (`runModel()`)
- [ ] **M7. Triggers and actions** — Webhook trigger (`/api/webhooks/[workflowId]`), Discord & Slack action nodes
- [ ] **M8. Execution history** — `Execution` & `ExecutionStep` models and inspectable history UI
- [ ] **M9. Logic, branching, parallelism, retries** — Condition node, `SKIPPED` step status, parallel branches, retries/timeouts
- [ ] **M10. Validator and AI generation** — Full `WorkflowDefinition` validator + natural-language workflow generation
- [ ] **M11. Evaluation and paper** — Benchmark prompt set & generation reliability evaluation
- [ ] **M12. Hardening and docs** — Security pass, execution retention, backup/restore notes, demo workflows

## Available Scripts

- `npm run dev` — Start the Next.js development server with Turbopack
- `npm run build` — Build the application for production
- `npm run start` — Start the production server
- `npm run lint` — Run Biome checks
- `npm run format` — Format code with Biome
