import type { NodeExecutor } from "@/features/executions/types";

export const scheduleExecutor: NodeExecutor = async ({ nodeId, context, step }) =>
    step.run(`schedule-${nodeId}`, async () => context);
