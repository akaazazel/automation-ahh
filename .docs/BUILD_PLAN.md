# Build Plan (Phase 2) — v2

Status: draft for team review. Items marked **DECISION** need a team yes/no before work on them starts.

Written for two readers: the four of us, and AI coding agents working in this repo. Agents: read sections 1, 3, 4 and 9 before writing code.

---

## 1. Goal and scope

A **self-hosted, local-first workflow automation platform**. Everything runs on one machine with `docker compose up`: no cloud accounts, no payments, no external SaaS required. Hosted LLM providers are optional; a local model must work.

Phase 2 delivers:

1. A visual editor that saves real workflows.
2. An execution engine that runs them in dependency order, with live status and full history.
3. Triggers (manual, webhook), AI nodes (local-model first), and action nodes.
4. Validation of every workflow before it runs.
5. AI generation of workflows from natural language, plus an evaluation of how reliable that generation is.

Out of scope: payments or subscriptions, social login, cloud deployment, Google Forms and Stripe triggers, error-tracking SaaS. **ToolScope** comes after the core is complete; the architecture must not block it (section 10).

---

## 2. Stack

We follow the Code With Antonio "Nodebase" course (Part 1 and Part 2). This **replaces the stack in the Phase 1 report** (FastAPI, Celery, Pydantic). The Phase 2 report must say so and explain why.

| Concern              | Choice                                                                                                                     |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| App                  | Next.js 15 (App Router), React, TypeScript                                                                                 |
| UI                   | Tailwind + shadcn/ui                                                                                                       |
| Canvas               | React Flow                                                                                                                 |
| Editor state         | Jotai                                                                                                                      |
| API                  | tRPC + TanStack React Query                                                                                                |
| Database / ORM       | PostgreSQL (local container) + Prisma                                                                                      |
| Auth                 | Better Auth, email/password only                                                                                           |
| Background execution | Inngest, **self-hosted** (`inngest start`)                                                                                 |
| Validation           | Zod (everywhere a shape is checked)                                                                                        |
| Templating           | Handlebars: `{{variableName.field}}`                                                                                       |
| LLM calls            | Vercel AI SDK; OpenAI-compatible provider pointed at Ollama / llama.cpp server / LM Studio, plus optional hosted providers |
| Secrets              | AES-256-GCM encryption of stored credentials with `ENCRYPTION_KEY`                                                         |
| Packaging            | Docker Compose                                                                                                             |

What changes from the course because we run locally:

| Course                       | Us                                                                                                                                    |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Neon (cloud Postgres)        | Postgres container                                                                                                                    |
| Inngest Cloud                | Inngest server in Compose (needs its own Postgres + Redis for durable state; the default SQLite mode is single-node beta and fragile) |
| Polar payments, paywalls     | Removed                                                                                                                               |
| Sentry, CodeRabbit           | Removed (use the Inngest dashboard and our own execution history)                                                                     |
| GitHub/Google OAuth          | Removed                                                                                                                               |
| Google Form, Stripe triggers | Removed; the generic webhook trigger replaces them                                                                                    |
| Vercel deployment            | Replaced by Compose + a "run it yourself" doc                                                                                         |

_The course chapter list used for this plan came from a roadmap document derived from the videos. Check details (field names, package versions) against the videos and the course source before relying on them._

---

## 3. How a workflow is represented

There are **three views of the same thing**, and the code must keep them consistent.

### 3.1 In the database (Prisma): normalised tables, as in the course

```prisma
model Workflow {
  id          String   @id @default(cuid())
  name        String
  userId      String
  settings    Json     @default("{}")   // room for future per-workflow options
  nodes       Node[]
  connections Connection[]
  executions  Execution[]
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
}

model Node {
  id         String   @id @default(cuid())
  workflowId String
  type       String            // e.g. "HTTP_REQUEST"; validated against the node registry, NOT a Prisma enum
  name       String
  position   Json              // { x, y }
  data       Json     @default("{}")  // the node's config, including its variableName
  workflow   Workflow @relation(fields: [workflowId], references: [id], onDelete: Cascade)
}

model Connection {
  id         String @id @default(cuid())
  workflowId String
  fromNodeId String
  toNodeId   String
  fromOutput String @default("main")  // "main", or "true"/"false" for a condition node
  toInput    String @default("main")
  @@unique([fromNodeId, toNodeId, fromOutput, toInput])
}
```

Deliberate difference from the course: `Node.type` is a **string checked against the registry**, not a Prisma enum. An enum forces a database migration for every new node type, which is exactly what we want to avoid (sections 5 and 10).

This also settles the open item from the Phase 1 report: edges live in their own table (`Connection`).

### 3.2 In the editor (React Flow)

React Flow works with `nodes[]` and `edges[]`. The mapping is mechanical: `Node.position` to `position`, `Node.type` to the React Flow node type, `Node.data` to `data`, and each `Connection` to an edge with `sourceHandle = fromOutput` and `targetHandle = toInput`. The editor holds this in Jotai atoms; **Save** writes it back to the tables in one database transaction (replace nodes and connections together).

### 3.3 As a canonical definition (Zod): what everything else uses

```ts
const WorkflowDefinition = z.object({
    name: z.string(),
    nodes: z.array(
        z.object({
            id: z.string(),
            type: z.string(), // must exist in the registry
            name: z.string(),
            position: z.object({ x: z.number(), y: z.number() }),
            data: z.record(z.unknown()), // checked per-type by that node's configSchema
        }),
    ),
    connections: z.array(
        z.object({
            fromNodeId: z.string(),
            toNodeId: z.string(),
            fromOutput: z.string().default("main"),
            toInput: z.string().default("main"),
        }),
    ),
});
```

The validator, the executor, the AI generator, and import/export all work on `WorkflowDefinition`, built from the tables by one function (`loadWorkflowDefinition`). The LLM is asked to produce exactly this shape, so what it generates drops straight onto the canvas.

### 3.4 At run time: the execution context

The executor topologically sorts the graph and runs nodes one by one. Each node writes its output into a shared context under its own **`variableName`**, and later nodes read it with templates.

```ts
// context after running  trigger -> http -> llm
{
  trigger:  { body: { ... } },
  fetchPage: { status: 200, data: "..." },     // variableName = "fetchPage"
  summary:  { text: "..." }                    // variableName = "summary"
}
// a later node's config:   "Summarise: {{fetchPage.data}}"
```

`variableName` must be unique within a workflow (validator rule). Executor contract, same as the course:

```ts
type Executor = (args: {
    nodeData: unknown;
    context: Context;
    step: InngestStep;
    publish: Publish;
}) => Promise<{ context: Context; activeOutputs?: string[] }>;
```

`activeOutputs` is our addition: a condition node returns `["true"]` or `["false"]`, and the scheduler follows only connections whose `fromOutput` is active.

---

## 4. Repo layout and rules

```
prisma/schema.prisma
docker-compose.yml          app, postgres, redis, inngest
src/
  app/                      routes: (auth), (dashboard)/workflows|credentials|executions,
                            api/trpc, api/inngest, api/auth, api/webhooks/[workflowId]
  trpc/                     routers, context
  inngest/                  client, functions (execute-workflow), realtime channels
  lib/                      db, auth, crypto, templating, llm
  nodes/
    registry.server.ts      type -> { configSchema, executor, meta }
    registry.client.ts      type -> { Node component, config dialog, icon }
    http-request/           schema.ts  executor.ts  node.tsx  dialog.tsx  index.ts
    manual-trigger/ webhook-trigger/ llm-prompt/ condition/ discord/ slack/ ...
  features/                 workflows, editor, executions, credentials, generation
```

Rules for everyone, humans and agents:

- **Schema first.** Changing `schema.prisma` or `WorkflowDefinition` means: edit, run `npx prisma migrate dev`, regenerate the client, update the Zod types, and only then touch routers and UI. Note the change in `docs/decisions/`.
- **A new node type is one folder** plus one line in each registry. It must not require edits to the engine, validator, generator, or database schema.
- **Server and client registries are separate** so executor code never ships to the browser.
- Every PR has tests for what it changes. The validator and executor need unit tests before their milestone is done.
- No secrets in the repo. `.env.example` stays current.
- Small PRs, one concern each. No new dependency without saying so in the PR description.

---

## 5. Milestones

Owners and dates are filled in at the team meeting. Each milestone has a "done when" check.

**M0. Local foundation and two spikes.** Next.js 15 project, Tailwind/shadcn, Prisma, Docker Compose with Postgres, Redis and `inngest start`. Env validation.
_Spike 1:_ a function runs on the self-hosted Inngest server and its realtime channel updates a React component. Realtime on a self-hosted server is the thing most likely to differ from the course, so prove it now. Fallback if it fails: publish node status to Redis and stream it to the browser with Server-Sent Events.
_Spike 2:_ the AI SDK calls a local model through an OpenAI-compatible endpoint.
_Done when:_ `docker compose up` brings up everything, and both spikes pass or have a chosen fallback.

**M1. Database, tRPC, auth.** Prisma models (section 3.1 plus `Credential`, `Execution`, `ExecutionStep`), tRPC with server prefetching, Better Auth email/password, protected routes. A `DISABLE_SIGNUP` option so a self-hosted instance can lock registration after the first user.
_Done when:_ register, log in, and see only your own data.

**M2. Shell and workflows CRUD.** Dashboard layout (Workflows, Credentials, Executions), workflow create/list/rename/delete with search and pagination.
_Done when:_ the workflows list works against the real database.

**M3. Node registry and editor.** Registry (section 4), React Flow canvas, node selector drawer, Jotai editor state, config dialogs, transactional Save. First nodes: Manual Trigger and HTTP Request.
_Done when:_ build a two-node workflow, save, refresh, and it reloads identically.

**M4. Execution engine (sequential).** `loadWorkflowDefinition`, topological sort (a cycle makes the sort fail, which is our first cycle check), the `execute-workflow` Inngest function, variable names in context, Handlebars templating, Execute button. Each node runs in its own Inngest `step` so it retries independently.
_Done when:_ Manual Trigger -> HTTP Request runs, and a downstream template reads the upstream output.

**M5. Live status.** Per-node `loading / success / error` on the canvas through realtime (or the SSE fallback from M0).
_Done when:_ watching a run shows nodes change state live.

**M6. Credentials and AI nodes.** `Credential` model, CRUD, encrypted at rest from the first commit (never store plaintext "for now"), decrypted only inside executors. LLM Prompt node with system/user prompt templating: **local model first** via the OpenAI-compatible provider, hosted providers as optional extras. All model calls go through one `runModel()` wrapper in `lib/llm`.
_Done when:_ a workflow calls a local model and a later node uses its answer.

**M7. Triggers and actions.** Webhook trigger (`/api/webhooks/[workflowId]`, secret per workflow, payload into context), Discord and Slack webhook message nodes.
_Done when:_ an external `curl` with the secret starts a run, and one without it is rejected.

**M8. Execution history.** `Execution` (status, timestamps, output, error, stack) and `ExecutionStep` (per node: status, input, output, error, timings). History list and detail UI.
_Done when:_ every run, successful or failed, is inspectable node by node.

**M9. Logic, branching, parallelism, retries.** Condition node with structured config (`left`, `op`, `right`, no `eval`), `activeOutputs` routing, a `SKIPPED` step status for nodes on untaken branches (otherwise they stay pending forever), parallel execution of independent branches, per-node retry settings and timeouts.
Rule (**DECISION**, proposed): a node runs when all its parents are resolved (completed or skipped) and at least one incoming connection is active; otherwise it is skipped.
_Done when:_ tests cover fan-out, join, a skipped branch, and a node that fails twice then succeeds.

**M10. Validator and AI generation.** Full validator, run before save-as-active, before execution, and on generated output:

1. Zod shape of `WorkflowDefinition`.
2. Every `type` exists in the registry and its `data` passes that node's `configSchema`.
3. Connections reference existing nodes and valid outputs.
4. No cycles; `variableName`s are unique.
5. Template references point only to upstream nodes.

Errors name the node or connection and the reason, and show on the canvas.
Generation: a tRPC procedure builds a prompt from the registry's schemas, calls `generateObject` with the `WorkflowDefinition` schema, validates, makes **one repair attempt** by feeding back the error report, then lays the graph out on the canvas for review. Nothing runs until the user presses Run.
_Done when:_ a prompt produces an editable valid graph in most cases, and invalid output is never saved as active or run.

**M11. Evaluation and paper.** Section 8. **Start the benchmark prompt set during M3**, while the node set is small; it is cheap then and painful at the end.

**M12. Hardening and docs.** Security pass (section 9), backup/restore notes, retention for old executions (Inngest and Postgres rows grow), README with a "run it yourself" guide, demo workflows.

Order: M0 to M10 as listed. M10's prompt builder can start once M3's registry exists. If time runs short, cut from M9's parallelism and M12 before touching M4, M8, M10 or M11.

---

## 6. Team tracks

Suggested split; owners to be filled in.

| Track                        | Covers                                       | Owner  |
| ---------------------------- | -------------------------------------------- | ------ |
| A. Editor and UI             | M2, M3 UI, M5, M8 UI, canvas error display   | \_\_\_ |
| B. Engine                    | M4, M9, Inngest, executors                   | \_\_\_ |
| C. Generation and evaluation | M6 `runModel`, M10, M11, benchmark           | \_\_\_ |
| D. Platform                  | M0, M1, credentials, webhooks, Compose, docs | \_\_\_ |

Track C owns the research contribution. It needs people early, not only at the end.

---

## 7. Local deployment notes

- Bind the Inngest dashboard and app to `localhost` or a trusted network. The self-hosted Inngest dashboard has no authentication of its own.
- Give Inngest its own Postgres database and Redis in Compose, with volumes, so run state survives restarts.
- Single-node `inngest start` is labelled beta; keep the version pinned in Compose and note it in the README.
- GPU users: a local model server (Ollama or llama.cpp server) runs outside Compose; the app reaches it through a configurable base URL.

---

## 8. Evaluation plan

Without this, the project is a good implementation of known ideas. With it, it is a study of how reliable constrained LLM workflow generation is.

- **Benchmark:** 30 to 50 natural-language prompts, 2 to 8 nodes each, with a hand-written reference `WorkflowDefinition` for each.
- **Conditions:** (1) free-form prompt, no registry schemas, no validation; (2) registry schemas in the prompt; (3) schemas + validator + one repair attempt; optionally (4) a local model against a hosted model under condition 3.
- **Metrics:** first-pass validity rate; validity after repair; node-type accuracy; connection precision and recall; executable success on a harness with mocked services; tokens and latency per generation.
- Report **failure categories** (hallucinated node type, missing config, cycle, wrong connection, wrong branch), not only totals.
- Store prompts, raw model outputs, validator reports and scores in `eval/` so results can be reproduced.

---

## 9. Security and agent guardrails

- **LLM output is untrusted input.** It passes the validator and is never executed or saved as active without passing.
- **No `eval`** anywhere. Conditions are structured; templates are Handlebars only.
- **HTTP Request node:** timeouts and response size limits. Requests to private and loopback addresses are controlled by a setting (`ALLOW_PRIVATE_NETWORK_REQUESTS`, default off): on a local platform a user may legitimately call a service on their own network, but webhook-triggered or LLM-generated workflows must not be able to reach internal services by default.
- **Credentials:** encrypted at rest, decrypted only inside executors, never logged, never returned by the API. Do not write credentials into `ExecutionStep` input or output.
- **Webhooks:** secret per workflow, compared in constant time.
- **Executors:** every network call has a timeout; one failing node must not crash the function or other runs.

For AI agents:

- Do not invent node types, config fields, tRPC procedures or Prisma fields. If it is not in the schema or registry, say so and stop.
- Strict order: do not build executors before transactional save (M3) and Inngest setup (M0) exist.
- Every executor takes `(nodeData, context)` and returns an updated context keyed by the node's `variableName`.
- Do not change `schema.prisma`, `WorkflowDefinition`, or the executor contract without a note in `docs/decisions/`.
- Run lint, type-check and tests before saying a task is done, and report what you ran.
- Stay within the milestone you were given. If this document conflicts with the code, flag it instead of silently choosing.

---

## 10. ToolScope: where it can attach

ToolScope's behaviour is not defined in this document. The architecture reserves these attachment points so that none of them requires reworking the core:

| Attachment point                   | How it works                                                                                                                      |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| New node types                     | One folder + registry entries; free-form `Node.data`; `type` is a string, not an enum                                             |
| New node categories and handles    | `fromOutput` / `toInput` are free strings; the editor and scheduler read them from the node definition                            |
| New trigger kinds                  | The webhook route dispatches on the trigger node's type                                                                           |
| New credential types               | `Credential.type` is a string with a per-type Zod schema                                                                          |
| Observing or restricting execution | A single wrapper around every executor call (start, end, error events); all model calls go through `runModel()`                   |
| Per-workflow options               | `Workflow.settings` JSON column                                                                                                   |
| Generation                         | The generation prompt and schemas are built from the registry, so anything registered is available to AI generation automatically |

Before ToolScope starts: write a one-page description of what it does and where it plugs in, check it against the table above, and if it needs a change to `WorkflowDefinition` or the database, treat that as a schema decision.

---

## 11. Risks

| Risk                                                                                      | Mitigation                                                                                        |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Self-hosted Inngest behaves differently from the course (realtime, beta single-node mode) | M0 spike; SSE fallback; pin versions                                                              |
| Team follows the course so closely the project becomes "an n8n clone with an LLM node"    | Keep M10 and M11 protected; re-read section 8 before each milestone                               |
| Phase 1 report documents a different stack                                                | State the change and reason in the Phase 2 report; tell the guide early                           |
| Schema churn breaks editor, validator and generator together                              | One `WorkflowDefinition`; decisions written down                                                  |
| Local model too weak for reliable structured output                                       | Test a hosted model as a baseline; use `generateObject` with the Zod schema; keep the repair step |
| Parallel execution bugs                                                                   | M4 sequential first; in M9 test fan-out and join explicitly                                       |
| Scope                                                                                     | Cut order in section 5                                                                            |
