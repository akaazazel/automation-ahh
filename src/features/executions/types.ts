import type { GetStepTools, Inngest } from "inngest";

export type WorkflowContext = Record<string, unknown>;

export type StepTools = GetStepTools<Inngest.Any>;

export interface NodeExecutorParams<TData = Record<string, unknown>> {
    data: TData;
    nodeId: string;
    context: WorkflowContext;
    step: StepTools;
}

/**
 * Returned by branching nodes (e.g. If). `activeOutputs` lists the output
 * handle ids the scheduler should follow; connections leaving any other
 * handle are skipped, along with everything only reachable through them.
 */
export class BranchResult {
    constructor(
        public readonly context: WorkflowContext,
        public readonly activeOutputs: string[],
    ) {}
}

/** Returned by the Loop node; the scheduler runs the "loop" branch once per item. */
export class LoopResult {
    constructor(
        public readonly context: WorkflowContext,
        public readonly items: unknown[],
        public readonly itemName: string,
        public readonly resultName: string,
    ) {}
}

export type NodeExecutorResult = WorkflowContext | BranchResult | LoopResult;

export type NodeExecutor<TData = Record<string, unknown>> = (
    params: NodeExecutorParams<TData>,
) => Promise<NodeExecutorResult>;
