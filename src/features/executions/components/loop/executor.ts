import { NonRetriableError } from "inngest";
import { resolveTemplate, VARIABLE_NAME_REGEX } from "@/features/executions/lib/template";
import { LoopResult, type NodeExecutor } from "@/features/executions/types";

type LoopData = { items?: string; itemName?: string; resultName?: string };

// Inngest limits steps per run, so keep loops bounded.
const MAX_ITEMS = 100;

export const loopExecutor: NodeExecutor<LoopData> = async ({ data, nodeId, context, step }) => {
    const itemName = data.itemName || "item";
    const resultName = data.resultName || "loopResults";

    if (!data.items) throw new NonRetriableError("Loop node: No array configured!");
    if (![itemName, resultName].every((n) => VARIABLE_NAME_REGEX.test(n))) {
        throw new NonRetriableError("Loop node: Invalid variable name!");
    }

    const items = await step.run(`loop-${nodeId}`, async () => {
        let parsed: unknown;
        try {
            parsed = JSON.parse(resolveTemplate(data.items as string, context));
        } catch {
            throw new NonRetriableError("Loop node: Items must be JSON, e.g. {{json users}}");
        }
        if (!Array.isArray(parsed)) throw new NonRetriableError("Loop node: Items is not an array!");
        if (parsed.length > MAX_ITEMS) throw new NonRetriableError(`Loop node: Max ${MAX_ITEMS} items!`);
        return parsed as unknown[];
    });

    return new LoopResult(context, items, itemName, resultName);
};
