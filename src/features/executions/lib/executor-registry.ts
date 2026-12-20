import { NodeType } from "@/generated/prisma/enums";
import { NodeExecutor } from "../types";
import { manualTriggerExecutor } from "@/features/triggers/components/manual-trigger/executor";
import { httpRequestExecutor } from "../components/http-request/executor";
import { variableExecutor } from "../components/variable/executor";
import { parseJsonExecutor } from "../components/parse-json/executor";
import { ifExecutor } from "../components/if/executor";
import { webhookExecutor } from "@/features/triggers/components/webhook/executor";
import { scheduleExecutor } from "@/features/triggers/components/schedule/executor";
import { switchExecutor } from "@/features/executions/components/switch/executor";
import { loopExecutor } from "@/features/executions/components/loop/executor";
import { respondToWebhookExecutor } from "@/features/executions/components/respond-to-webhook/executor";
import { outputExecutor } from "../components/output/executor";

export const executorRegistry: Record<NodeType, NodeExecutor> = {
    [NodeType.MANUAL_TRIGGER]: manualTriggerExecutor,
    [NodeType.INITIAL]: manualTriggerExecutor,
    [NodeType.WEBHOOK]: webhookExecutor,
    [NodeType.HTTP_REQUEST]: httpRequestExecutor as NodeExecutor,
    [NodeType.VARIABLE]: variableExecutor,
    [NodeType.PARSE_JSON]: parseJsonExecutor,
    [NodeType.IF]: ifExecutor,
    [NodeType.OUTPUT]: outputExecutor as NodeExecutor,
    [NodeType.RESPOND_TO_WEBHOOK]: respondToWebhookExecutor as NodeExecutor,
    [NodeType.LOOP]: loopExecutor as NodeExecutor,
    [NodeType.SWITCH]: switchExecutor as NodeExecutor,
    [NodeType.SCHEDULE]: scheduleExecutor as NodeExecutor,
};

export const getExecutor = (type: NodeType): NodeExecutor => {
    const executor = executorRegistry[type];
    if (!executor) {
        throw new Error(`No executor found for node type: ${type}`);
    }

    return executor;
};
