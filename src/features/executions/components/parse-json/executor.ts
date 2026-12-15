import { NonRetriableError } from "inngest";
import type { NodeExecutor } from "@/features/executions/types";
import { resolveTemplate } from "@/features/executions/lib/template";

type ParseJsonData = {
    variableName?: string;
    source?: string;
};

export const parseJsonExecutor: NodeExecutor<ParseJsonData> = async ({
    data,
    nodeId,
    context,
    step,
}) => {
    if (!data.variableName) {
        throw new NonRetriableError("Parse JSON node: No variable name configured!");
    }

    if (!data.source) {
        throw new NonRetriableError("Parse JSON node: No source configured!");
    }

    return step.run(`parse-json-${nodeId}`, async () => {
        const raw = resolveTemplate(data.source as string, context);

        let parsed: unknown;
        try {
            parsed = JSON.parse(raw);
        } catch (error) {
            const reason = error instanceof Error ? error.message : "unknown error";
            throw new NonRetriableError(
                `Parse JSON node: Invalid JSON (${reason})`,
            );
        }

        return { ...context, [data.variableName as string]: parsed };
    });
};
