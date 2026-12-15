import type { NodeExecutor } from "@/features/executions/types";

type WebhookData = Record<string, unknown>;

// The webhook route puts the request into the initial context
// (`webhook.body`, `webhook.headers`, `webhook.query`), so this is a passthrough.
export const webhookExecutor: NodeExecutor<WebhookData> = async ({
    nodeId,
    context,
    step,
}) => {
    return step.run(`webhook-${nodeId}`, async () => context);
};
