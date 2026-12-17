import { realtime } from "inngest/realtime";
import { z } from "zod";

export const NODE_STATUSES = ["initial", "loading", "success", "error"] as const;

export const workflowChannel = realtime.channel({
    name: (workflowId: string) => `workflow-${workflowId}`,
    topics: {
        status: {
            schema: z.object({
                nodeId: z.string(),
                status: z.enum(NODE_STATUSES),
            }),
        },
    },
});
