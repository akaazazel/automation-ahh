import { NonRetriableError } from "inngest";
import { resolveTemplate } from "@/features/executions/lib/template";
import { BranchResult, type NodeExecutor } from "@/features/executions/types";
import { parseCases } from "./cases";

export const switchExecutor: NodeExecutor<{ value?: string; cases?: string }> = async ({ data, nodeId, context, step }) => {
    if (!data.value) throw new NonRetriableError("Switch node: No value configured!");

    const output = await step.run(`switch-${nodeId}`, async () => {
        const value = resolveTemplate(data.value as string, context).trim();
        return parseCases(data.cases).includes(value) ? `case:${value}` : "default";
    });

    return new BranchResult(context, [output]);
};
