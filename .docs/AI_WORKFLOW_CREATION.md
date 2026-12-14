# AI Workflow Generation — Build Plan

This document expands **M10 (validator and AI generation)** and **M11 (evaluation)** of [BUILD_PLAN.md](BUILD_PLAN.md). It does not replace it: the stack, `WorkflowDefinition`, the node registry, the security rules (section 9) and the evaluation conditions (section 8) all come from there. If this document and `BUILD_PLAN.md` disagree, flag it in a PR instead of silently choosing one.

Written for two readers: the team, and AI coding agents working in this repo. Agents: read sections 2, 4 and 10 before writing code.

---

## 1. Goal and scope

Let a user type a natural-language request ("when a webhook arrives, summarise the body with the local model and post it to Slack") and get an **editable, valid workflow graph on the canvas**. The user reviews it, edits it, saves it and runs it. Nothing runs automatically.

**In scope**

1. A prompt builder that describes the available nodes to the model, generated from the registry.
2. A generation pipeline: structured model output, validation, one repair attempt.
3. A full validator, shared with save and run (BUILD_PLAN M10 rules 1–5).
4. Auto-layout of the generated graph, and a review UI on the canvas.
5. A reproducible evaluation of how reliable this generation is (the research contribution).

**Out of scope for this plan** (stretch only if time remains)

- Editing or extending an existing workflow by prompt.
- Multi-turn chat refinement ("now add a Discord step").
- Streaming partial graphs onto the canvas.
- Fine-tuning any model.

---

## 2. How it works

```mermaid
flowchart LR
    A[User prompt] --> B[Prompt builder<br/>from registry]
    B --> C[LLM, structured output]
    C --> D[Validator]
    D -- errors --> E[One repair attempt<br/>errors fed back]
    E --> D
    D -- valid --> F[Auto-layout +<br/>temp ids to cuid]
    F --> G[Unsaved draft on canvas]
    G --> H[User reviews, edits, Saves]
    H --> I[User presses Run]
    D -- still invalid --> J[Show issues,<br/>nothing saved or run]
```

Key rules, all inherited from BUILD_PLAN:

- **LLM output is untrusted input.** It must pass the validator before it reaches the canvas as a valid graph, and is never saved or executed otherwise.
- **The generator is built from the registry.** Registering a new node makes it available to generation with no change to generation code. If a node needs generation-specific code, the registry metadata is missing something: fix the metadata.
- **All model calls go through `runModel()`** in `src/lib/llm`.

---

## 3. Start gates: what must exist before each part can start

The team does not wait for the whole platform. Each part starts when its gate is met.

| Part                                    | Needs                                                       | Earliest start |
| --------------------------------------- | ----------------------------------------------------------- | -------------- |
| Benchmark prompts and references (eval) | Only the planned node list                                  | **Now**        |
| Contracts and stubs (section 4)         | Team agreement                                              | **Now**        |
| Validator                               | Node registry with `configSchema` (M3)                      | After M3       |
| Prompt builder                          | Registry with node metadata (section 4.1)                   | After M3       |
| Generation pipeline + tRPC procedure    | `runModel()` (M6), validator, prompt builder                | After M6       |
| Generation UI                           | Editor with unsaved-draft state and transactional Save (M3) | After M3       |
| Auto-layout                             | `WorkflowDefinition` to React Flow mapping (M3)             | After M3       |
| Executability harness (eval)            | Execution engine (M4) and the node set                      | After M4       |
| Full evaluation runs                    | Frozen prompt, frozen node set, M6 + M7 nodes               | After M7       |

### Gate checklist (G0): fix these before generation work starts

These are problems in the current repo or plan that would block or corrupt the work:

- [ ] **`NodeType` is still a Prisma enum with one value (`INITIAL`).** BUILD_PLAN §3.1 says `Node.type` must be a string checked against the registry. Generation cannot work with an enum: every new node type would need a migration. Convert it first (schema decision, note in `docs/decisions/`).
- [ ] **Zod version mismatch in BUILD_PLAN §3.3.** The repo uses Zod 4. The snippet `z.record(z.unknown())` is Zod 3 style; Zod 4 requires a key schema, `z.record(z.string(), z.unknown())`. Fix the snippet and the code.
- [ ] **`ai` is pinned at `^7`.** BUILD_PLAN names `generateObject`. Structured-output APIs have changed between major versions of the AI SDK, so confirm the exact call in the installed version before writing the pipeline.
- [ ] **Registry metadata is sufficient for generation** (section 4.1).
- [ ] **At least six node types exist**: manual trigger, webhook trigger, HTTP request, LLM prompt, condition, and one of Slack or Discord. Fewer than that and the benchmark is too easy to mean anything.

---

## 4. Contracts: agree these in week 1

Four people can only work in parallel if the interfaces are fixed first. Each contract below gets a stub implementation in week 1 so nobody waits for anybody.

### 4.1 Registry metadata the generator needs

The model can only produce correct graphs if it knows what each node does, what it outputs, and which handles it has. The server registry entry must expose (names are a proposal):

```ts
meta: {
  label: string;
  description: string;        // one or two sentences, written for the model
  category: "trigger" | "action" | "ai" | "logic";
  inputs: string[];           // handle names, e.g. ["main"]
  outputs: string[];          // e.g. ["main"], or ["true", "false"] for condition
  contextShape: ZodType;      // what the node writes under its variableName
                              // (needed so the model writes {{fetchPage.data}} correctly)
}
```

This is a change to the registry owned by the Engine track. Treat it as a schema decision.

### 4.2 Validator

```ts
type ValidationIssue = {
  code:
    | "SHAPE"
    | "UNKNOWN_NODE_TYPE"
    | "INVALID_NODE_CONFIG"
    | "UNKNOWN_NODE_REF"
    | "INVALID_HANDLE"
    | "CYCLE"
    | "DUPLICATE_VARIABLE_NAME"
    | "TEMPLATE_REF_NOT_UPSTREAM"
    | "MISSING_CREDENTIAL";
  severity: "error" | "warning";   // MISSING_CREDENTIAL is a warning
  message: string;                 // names the node/connection and the reason
  nodeId?: string;
  connection?: { fromNodeId: string; toNodeId: string; fromOutput: string; toInput: string };
  path?: (string | number)[];
};

type ValidationReport = { ok: boolean; issues: ValidationIssue[] };

validateWorkflowDefinition(def: unknown): ValidationReport;  // pure, no DB access
```

The `code` values map directly onto the evaluation's failure categories (hallucinated node type = `UNKNOWN_NODE_TYPE`, missing config = `INVALID_NODE_CONFIG`, cycle = `CYCLE`, wrong connection = `INVALID_HANDLE` / `UNKNOWN_NODE_REF`). "Wrong branch" is semantic and can only be scored against the reference.

### 4.3 Generator

```ts
type GenerationOptions = {
  includeRegistrySchemas: boolean;  // evaluation condition switches
  validate: boolean;
  repair: boolean;                  // at most one repair attempt
  model: { provider: string; name: string; baseUrl?: string };
};

type GenerationResult = {
  definition: WorkflowDefinition | null;
  validation: ValidationReport | null;
  unsupported?: string[];           // parts of the request no registered node can do
  attempts: { raw: unknown; report: ValidationReport | null;
              usage: { inputTokens: number; outputTokens: number }; latencyMs: number }[];
};

generateWorkflow(prompt: string, options: GenerationOptions): Promise<GenerationResult>;
```

The three evaluation conditions from BUILD_PLAN §8 are just option presets, so the evaluation never needs a forked code path:

| Condition                       | `includeRegistrySchemas` | `validate` | `repair` |
| ------------------------------- | ------------------------ | ---------- | -------- |
| 1. Free-form                    | false                    | false      | false    |
| 2. Schemas in prompt            | true                     | false      | false    |
| 3. Schemas + validator + repair | true                     | true       | true     |

### 4.4 Generated shape (**DECISION**)

BUILD_PLAN says the LLM produces exactly `WorkflowDefinition`. Two proposed refinements:

1. **The model does not produce `position`.** Models are bad at canvas coordinates and it wastes tokens. The model outputs nodes with temporary ids (`n1`, `n2`, …); the server runs auto-layout and replaces ids with `cuid`s when the draft is created. Cost: the generated schema is `WorkflowDefinition` minus `position`.
2. **`unsupported: string[]`** lets the model say "no node can do X" instead of inventing one. This gives the benchmark a way to test hallucination directly (section 9).

A further option (**DECISION**, test early): generate a **discriminated union on `type`** from the registry, so each node's `data` is constrained to that node's own `configSchema`, instead of a generic `data: record`. This should cut config errors, but some providers support only a subset of JSON Schema, and Zod-to-JSON-Schema conversion of large unions can fail. Spike it in G1. If it works, it becomes an additional evaluation condition (2b).

### 4.5 tRPC procedure

```ts
generation.generate: protectedProcedure
  .input(z.object({ prompt: z.string().min(1).max(2000), workflowId: z.string() }))
  // returns GenerationResult with positions applied and ids remapped
```

It returns the draft. It does **not** write to the database. Saving goes through the normal transactional Save from the editor.

---

## 5. Repo layout

```
src/
  lib/
    llm/                       runModel() (exists from M6); structured-output adapter added by Member A
    workflow/
      definition.ts            WorkflowDefinition, loadWorkflowDefinition
      validate.ts              validateWorkflowDefinition         (Member B)
      layout.ts                auto-layout, id remapping          (Member B)
  features/generation/
    server/                    prompt-builder.ts, generate.ts, router.ts      (Member A)
    components/                generate-dialog, draft banner, issues panel   (Member C)
eval/                          (Member D)
  benchmark/                   one JSON file per prompt + reference definition
  run.ts                       runner CLI
  score.ts                     scoring
  harness/                     mocked services for the executability check
  results/                     raw outputs, validator reports, scores, per run
docs/decisions/                one short note per schema or contract change
```

A new dependency (for example `dagre` or `elkjs` for layout) is allowed, but must be named in the PR description.

---

## 6. Milestones

Each has a "done when" check. Weeks are relative to when G0 is complete; adjust to the Phase 2 deadline.

**G0. Gate checklist** (section 3). _Done when:_ every box is ticked.

**G1. Contracts, stubs, benchmark started (week 1).** Section 4 agreed and written down. Stub `validateWorkflowDefinition` (returns ok), stub `generateWorkflow` (returns a canned graph), stub tRPC procedure. Per-type union spike. First 15 benchmark prompts with references.
_Done when:_ the UI can render a canned generated draft end-to-end through the stub procedure.

**G2. Validator and prompt builder (weeks 1–2).** Real validator with all rules and unit tests. Prompt builder producing the node catalogue from the registry.
_Done when:_ every rule has a passing and a failing test fixture, and the prompt for the current registry is reviewed by the whole team.

**G3. Generation pipeline (weeks 2–3).** Structured model call, validation, one repair attempt, token and latency capture, rate limiting, tRPC procedure, auto-layout.
_Done when:_ a prompt produces a valid draft for the easy benchmark tier on the hosted model, and invalid output after repair is returned with issues and never as a valid draft.

**G4. Generation UI (weeks 2–4).** Prompt dialog, draft review on the canvas, issues panel, accept / discard / regenerate.
_Done when:_ a user can go from prompt to saved workflow without touching the API, and every failure mode (timeout, rate limit, model down, invalid result) shows a clear message.

**G5. Evaluation runs (weeks 4–5).** Runner, scorer, executability harness, dev-set pilot, **freeze**, full runs on the held-out set, failure categorisation.
_Done when:_ results for all conditions are reproducible from `eval/` with one command each.

**G6. Hardening, write-up, demo (week 6).** Security checks (section 10), evaluation chapter, demo prompts, README section for generation.
_Done when:_ a fresh clone can run the demo prompts and the evaluation, following the README only.

**Cut order if time runs short:** polish in G4, local-vs-hosted comparison in G5, the per-type union condition, then repair. Do not cut the validator, the held-out evaluation, or the benchmark.

---

## 7. Work plans per member

Four members. Track D (evaluation) is the research contribution and needs a person from week 1, not only at the end.

### Member A — Generation core

**Owns:** prompt builder, generation pipeline, structured-output adapter, tRPC procedure.

| When  | Tasks                                                                                                                                                                                                                                                       |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| G1    | Write `GenerationOptions`/`GenerationResult` types. Stub `generateWorkflow` with a canned graph. Lead the per-type union spike. Confirm the structured-output call in the installed `ai` version. Add env config for model provider, name and base URL.     |
| G2    | Prompt builder: system prompt with the node catalogue from registry metadata, rules for `variableName` and `{{template}}` syntax, handle names, the `unsupported` instruction, and 2–3 few-shot examples. Few-shot examples come from the **dev set only**. |
| G3    | Pipeline: call, parse, validate, one repair attempt (feed the validator's issues back), usage and latency capture, request timeout, per-user rate limit and prompt length cap. tRPC `generation.generate`.                                                  |
| G4–G5 | Prompt tuning using Member D's pilot results on the dev set. Support the local-model path (see section 9).                                                                                                                                                  |
| G6    | Remove debug logging, write the generation section of the README.                                                                                                                                                                                           |

**Depends on:** Member B (validator, layout), registry metadata from the Engine track, `runModel()`.
**Done when:** G3 check passes and the three condition presets (section 4.3) all run from the same function.

### Member B — Validator and layout

**Owns:** `validateWorkflowDefinition`, `loadWorkflowDefinition` coordination, auto-layout, id remapping, mapping issues onto the canvas.

| When  | Tasks                                                                                                                                                                                                                                                                    |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| G1    | Fix the issue and report types. Write ~20 JSON fixtures: valid graphs plus at least one invalid graph per issue code. These are shared with Member D as repair test cases.                                                                                               |
| G2    | Implement all rules: shape, registry type and `configSchema`, connection references and handles, cycles, unique `variableName`, template references pointing only to upstream nodes (parse templates with the Handlebars parser, do not use regex). Unit tests for each. |
| G3    | Auto-layout (left-to-right layered layout), temp-id to `cuid` remapping, conversion to React Flow nodes and edges. Wire the same validator into Save and Run so there is one validator, not two.                                                                         |
| G4    | Issue-to-canvas mapping: highlight the offending node or edge, tooltip with the message. Pair with Member C.                                                                                                                                                             |
| G5–G6 | Fix validator bugs found by evaluation; check that failure categories are correct.                                                                                                                                                                                       |

**Depends on:** registry (M3), Member C for canvas display.
**Done when:** every issue code has a failing fixture that is caught, no valid fixture is rejected, and the generated draft is readable without manual rearranging.

### Member C — Generation UI

**Owns:** everything the user sees for generation.

| When  | Tasks                                                                                                                                                                                                               |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| G1    | Sketch the flow. Add a "Generate with AI" entry point on the workflows page and in the editor, wired to the stub procedure.                                                                                         |
| G2    | Prompt dialog: textarea with length counter, a few example prompts, clear states (idle, generating, validating, repairing, failed).                                                                                 |
| G3    | Draft review: load the result into the editor as an **unsaved draft** with a banner ("AI-generated, review before saving"). Actions: Save, Discard, Regenerate (keeps the prompt). Show `unsupported` notes.        |
| G4    | Issues panel listing validator issues; clicking one focuses the node. Error states: timeout, rate limit, model unavailable, invalid after repair (show issues, offer to edit the prompt). Empty and loading states. |
| G5–G6 | Usability pass with someone outside the team, demo flow, accessibility check on the dialog and panel.                                                                                                               |

**Depends on:** Member A's procedure shape (stub first), Member B's layout and issues.
**Done when:** G4 check passes. A generation that fails is never presented as a success.

### Member D — Evaluation

**Owns:** benchmark, runner, scorer, harness, results, the evaluation chapter.

| When | Tasks                                                                                                                                                                                                                                                                                                    |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| G1   | Define the benchmark file format. Write the first 15 prompts with reference `WorkflowDefinition`s: this is the **dev set**. Cover difficulty tiers: linear (2–3 nodes), branching, multi-service, and **unsupported** requests that no registered node can satisfy.                                      |
| G2   | Write the remaining prompts (target 40 total; the other 25 are the **held-out test set**, never used for prompt tuning). Where more than one valid solution exists, record alternatives. Have another member check every reference.                                                                      |
| G3   | Runner CLI (`tsx` is already a dev dependency): takes a condition, model and set, runs with backoff and resume, saves raw output, validator report, usage and latency per run. Scorer: first-pass validity, validity after repair, node-type accuracy, connection precision and recall, tokens, latency. |
| G4   | Pilot on the dev set, report failure categories to Member A for prompt tuning. Build the executability harness (mocked HTTP, LLM, Slack/Discord) once M4 exists.                                                                                                                                         |
| G5   | **Freeze** prompt, registry and node set; record the git commit hash. Run all conditions on the held-out set, 3 repeats each. Local vs hosted model under condition 3 if time allows. Categorise failures.                                                                                               |
| G6   | Tables and figures, confidence intervals, write the evaluation chapter.                                                                                                                                                                                                                                  |

**Depends on:** the generator's condition presets (Member A), validator codes (Member B), the engine for the harness.
**Done when:** every number in the report can be regenerated from `eval/` and the held-out set was run exactly once per condition after the freeze.

### If there are only three members

| Member | Takes                                                                                                             |
| ------ | ----------------------------------------------------------------------------------------------------------------- |
| A      | Generation core (as above)                                                                                        |
| B      | Validator, layout, and a **minimal** UI: dialog, draft banner, issues panel. Defer polish and the usability pass. |
| C      | Evaluation (as above) plus security checks in G6                                                                  |

Cut first: streaming, the per-type union condition, the local-vs-hosted comparison.

---

## 8. Schedule at a glance

| Week | A: Core                  | B: Validator + layout             | C: UI                      | D: Evaluation          |
| ---- | ------------------------ | --------------------------------- | -------------------------- | ---------------------- |
| 1    | Types, stub, union spike | Types, fixtures                   | Entry point, flow sketch   | Format, dev set (15)   |
| 2    | Prompt builder           | Validator rules                   | Prompt dialog              | Test set (25), reviews |
| 3    | Pipeline, tRPC           | Layout, remap, wire into Save/Run | Draft review               | Runner, scorer         |
| 4    | Prompt tuning            | Issues on canvas                  | Issues panel, error states | Dev pilot, harness     |
| 5    | Local-model path         | Fix from eval                     | Usability pass             | **Freeze**, full runs  |
| 6    | README, cleanup          | Fix from eval                     | Demo flow                  | Analysis, write-up     |

---

## 9. Evaluation notes (additions to BUILD_PLAN §8)

BUILD_PLAN §8 defines the benchmark size, three conditions and metrics. Additions:

- **Dev and test split.** Tune the prompt only on the dev set. Report results only on the held-out set. Otherwise the numbers measure overfitting to your own prompts.
- **Freeze before test runs.** After the freeze, a prompt or registry change means rerunning, and the held-out set stops being untouched. Record the commit hash with every result.
- **Condition 1 needs a decision.** It should still be told the output shape (`WorkflowDefinition`) but not the node catalogue. Otherwise almost every output fails the shape check and the condition measures nothing useful.
- **Include unsupported prompts**, for example "post this to Telegram" when no Telegram node exists. The correct behaviour is to say so via `unsupported`. Count a hallucinated node here separately.
- **Score against alternatives.** Several valid graphs often exist. Match nodes by type and key config fields, accept the recorded alternatives, and do not penalise node order or `variableName` choice.
- **Repeat runs.** Model output varies. Run each condition 3 times and report the spread, not a single run.
- **Small sample.** With about 25 held-out prompts, report counts alongside percentages (for example 19/25) and use a confidence interval for proportions. Do not claim differences the sample cannot support.
- **Cost and limits.** 3 conditions × 25 prompts × 3 repeats is about 225 generations, plus repairs. The runner must handle rate limits and resume, or one interrupted run wastes the rest.
- **Local models.** A small quantised model on a modest GPU will struggle with long structured output. Check what the team's weakest GPU can actually run, and try the llama.cpp server's JSON-schema constrained output through the OpenAI-compatible endpoint before concluding the local model is "too weak". Verify that it works through the AI SDK provider, because the spike (M0) only proved a plain call.

---

## 10. Security and guardrails for generation

All of BUILD_PLAN §9 applies. Specific to generation:

- **Validator gate.** Invalid output is never presented as a valid draft, never saved, never run. Enforce it on the server, not only in the UI.
- **No secrets in prompts.** Never put credentials, stored credential names with values, or environment values into the prompt. Generated nodes that need a credential leave it empty; the validator raises `MISSING_CREDENTIAL` as a warning and the user selects it.
- **User prompt is untrusted.** It can try to override the system prompt. The output is still checked by the validator, which is the real defence. Do not rely on prompt wording.
- **HTTP Request nodes in generated graphs** are subject to the same private-network rule as manual ones (`ALLOW_PRIVATE_NETWORK_REQUESTS`, default off). A generated workflow must not be a route to internal services.
- **Limits.** Prompt length cap, per-user rate limit, request timeout, and a cap on generated node count (proposed: 25) so a runaway output cannot flood the canvas.
- **Logging.** Do not log full prompts or raw outputs in production logs by default. Evaluation runs store them in `eval/results/` only.

For AI agents working on this:

- Do not invent node types, config fields or registry metadata. If it is not in the registry, say so and stop.
- Do not add generation-specific branches for individual node types. Fix the registry metadata instead.
- Never use benchmark **test-set** prompts as few-shot examples, in tests, or in demos.
- Do not change `WorkflowDefinition`, the validator contract or the generated schema without a note in `docs/decisions/`.
- Run lint, type-check and tests before saying a task is done, and report what you ran.

---

## 11. Decisions needed

| #   | Decision                                                                              | Proposed                        | Needed by |
| --- | ------------------------------------------------------------------------------------- | ------------------------------- | --------- |
| 1   | Model omits `position` and uses temp ids (section 4.4)                                | Yes                             | G1        |
| 2   | Add `unsupported: string[]` to the generated schema                                   | Yes                             | G1        |
| 3   | Per-type discriminated union vs generic `data` record                                 | Spike in G1, then decide        | End of G1 |
| 4   | Extra validator rules: at least one trigger node; orphan nodes as a warning           | Yes                             | G2        |
| 5   | Invalid result after repair: show read-only with issues, or show nothing but an error | Show issues, read-only          | G3        |
| 6   | Generated node-count cap                                                              | 25                              | G3        |
| 7   | Hosted baseline model for evaluation (Gemini is already integrated)                   | Gemini                          | G3        |
| 8   | Condition 1 definition (section 9)                                                    | Shape given, catalogue withheld | G1        |
| 9   | Repeats per condition                                                                 | 3                               | G5        |

---

## 12. Risks

| Risk                                                                      | Mitigation                                                |
| ------------------------------------------------------------------------- | --------------------------------------------------------- |
| Registry metadata too thin, so the model writes wrong template references | G0 gate item; review the generated prompt as a team in G2 |
| Per-type union schema not supported by the provider or too large          | Spike in G1; fall back to generic shape plus validator    |
| Local model too weak for structured output                                | Hosted baseline, constrained output, keep the repair step |
| Prompt overfits to the dev set                                            | Held-out set, freeze rule, few-shots from dev only        |
| Node set changes mid-evaluation                                           | Freeze before full runs; record commit hash               |
| Reference definitions wrong or ambiguous                                  | Second-person review, recorded alternatives               |
| API rate limits or cost interrupt evaluation                              | Resumable runner with backoff and cached raw outputs      |
| UI blocked waiting on backend                                             | Stub procedure from week 1                                |
| Validator and executor drift apart                                        | One validator, used by Save, Run and generation           |
| Scope grows into a chat assistant                                         | Out-of-scope list (section 1); cut order (section 6)      |

---

## 13. Working agreements

- Branch per task, small PRs, one concern each. Name the milestone in the PR title (for example `G3: repair attempt`).
- Schema, contract or registry changes: edit first, note in `docs/decisions/`, tell the team, then build on top.
- Short sync twice a week: what is blocked, which contract changed, what is frozen.
- A generation task is done when its "done when" check passes, tests pass, and lint and type-check are clean.
- Keep `.env.example` current if you add model configuration.
