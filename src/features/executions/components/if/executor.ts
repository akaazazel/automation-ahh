import { NonRetriableError } from "inngest";
import {
    CONDITION_OPERATOR_VALUES,
    type ConditionOperator,
    evaluateCondition,
} from "@/features/executions/lib/conditions";
import { resolveTemplate } from "@/features/executions/lib/template";
import { BranchResult, type NodeExecutor } from "@/features/executions/types";

type IfData = {
    left?: string;
    operator?: ConditionOperator;
    right?: string;
};

export const ifExecutor: NodeExecutor<IfData> = async ({
    data,
    nodeId,
    context,
    step,
}) => {
    if (!data.left) {
        throw new NonRetriableError("If node: No value to check configured!");
    }

    const operator = data.operator;
    if (!operator || !CONDITION_OPERATOR_VALUES.includes(operator)) {
        throw new NonRetriableError("If node: No valid operator configured!");
    }

    // Only the boolean is memoized by Inngest; the context never leaves
    // this process, so it is not re-serialized for a node that doesn't change it.
    const result = await step.run(`if-${nodeId}`, async () => {
        const left = resolveTemplate(data.left as string, context);
        const right = resolveTemplate(data.right ?? "", context);

        try {
            return evaluateCondition(left, operator, right);
        } catch (error) {
            const reason = error instanceof Error ? error.message : "unknown error";
            throw new NonRetriableError(`If node: ${reason}`);
        }
    });

    return new BranchResult(context, [result ? "true" : "false"]);
};
