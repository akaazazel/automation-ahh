import { resolveTemplate } from "@/features/executions/lib/template";
import type { NodeExecutor } from "@/features/executions/types";

export const outputExecutor: NodeExecutor<{ value?: string }> = async ({ data, nodeId, context, step }) => {
    await step.run(`output-${nodeId}`, async () => {
        console.log(
            `[output ${nodeId}]`,
            data.value ? resolveTemplate(data.value, context) : JSON.stringify(context, null, 2),
        );
    });

    return context;
};
