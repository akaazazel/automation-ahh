import { InitialNode } from "@/components/initial-node";
import { NodeType } from "@/generated/prisma/enums";
import { NodeTypes } from "@xyflow/react";
import { HttpRequestNode } from "@/features/executions/components/http-request/node";
import { ManualTriggerNode } from "@/features/triggers/components/manual-trigger/node";
import { WebhookNode } from "@/features/triggers/components/webhook/node";
import { VariableNode } from "@/features/executions/components/variable/node";
import { ParseJsonNode } from "@/features/executions/components/parse-json/node";
import { IfNode } from "@/features/executions/components/if/node";
import { ScheduleNode } from "@/features/triggers/components/schedule/node";
import { SwitchNode } from "@/features/executions/components/switch/node";
import { LoopNode } from "@/features/executions/components/loop/node";
import { RespondToWebhookNode } from "@/features/executions/components/respond-to-webhook/node";
import { OutputNode } from "@/features/executions/components/output/node";

export const nodeComponents = {
    [NodeType.INITIAL]: InitialNode,
    [NodeType.HTTP_REQUEST]: HttpRequestNode,
    [NodeType.MANUAL_TRIGGER]: ManualTriggerNode,
    [NodeType.WEBHOOK]: WebhookNode,
    [NodeType.VARIABLE]: VariableNode,
    [NodeType.PARSE_JSON]: ParseJsonNode,
    [NodeType.IF]: IfNode,
    [NodeType.OUTPUT]: OutputNode,
    [NodeType.RESPOND_TO_WEBHOOK]: RespondToWebhookNode,
    [NodeType.LOOP]: LoopNode,
    [NodeType.SWITCH]: SwitchNode,
    [NodeType.SCHEDULE]: ScheduleNode,
} as const satisfies NodeTypes;

export type RegisteredNodeType = keyof typeof nodeComponents;
