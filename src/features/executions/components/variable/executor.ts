import { NonRetriableError } from "inngest";
import type { NodeExecutor } from "@/features/executions/types";
import { resolveTemplate } from "@/features/executions/lib/template";

type VariableData = {
    variableName?: string;
    value?: string;
};

export const variableExecutor: NodeExecutor<VariableData> = async ({
    data,
    nodeId,
    context,
    step,
}) => {
    if (!data.variableName) {
        throw new NonRetriableError("Variable node: No variable name configured!");
    }

    return step.run(`variable-${nodeId}`, async () => ({
        ...context,
        [data.variableName as string]: resolveTemplate(data.value ?? "", context),
    }));
};
