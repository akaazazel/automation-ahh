import type { NodeExecutor } from "@/features/executions/types";

type ManualTriggerData = Record<string, unknown>;

export const manualTriggerExecutor: NodeExecutor<ManualTriggerData> = async ({
    nodeId,
    context,
    step,
}) => {
    // TODO: publish loading

    const result = await step.run("manual-trigger", async () => context);

    // TODO: publish success

    return result;
};
