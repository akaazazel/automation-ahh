import { NodeType } from "@/generated/prisma/enums";
import { NodeExecutor } from "../types";
import { manualTriggerExecutor } from "@/features/triggers/components/manual-trigger/executor";
import { httpRequestExecutor } from "../components/http-request/executor";
import { variableExecutor } from "../components/variable/executor";
import { parseJsonExecutor } from "../components/parse-json/executor";
import { ifExecutor } from "../components/if/executor";
import { webhookExecutor } from "@/features/triggers/components/webhook/executor";

export const executorRegistry: Record<NodeType, NodeExecutor> = {
    [NodeType.MANUAL_TRIGGER]: manualTriggerExecutor,
    [NodeType.INITIAL]: manualTriggerExecutor,
    [NodeType.WEBHOOK]: webhookExecutor,
    [NodeType.HTTP_REQUEST]: httpRequestExecutor as NodeExecutor,
    [NodeType.VARIABLE]: variableExecutor,
    [NodeType.PARSE_JSON]: parseJsonExecutor,
    [NodeType.IF]: ifExecutor,
};

export const getExecutor = (type: NodeType): NodeExecutor => {
    const executor = executorRegistry[type];
    if (!executor) {
        throw new Error(`No executor found for node type: ${type}`);
    }

    return executor;
};
