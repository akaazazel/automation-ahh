import { NonRetriableError } from "inngest";
import prisma from "@/lib/db";
import { resolveTemplate } from "@/features/executions/lib/template";
import type { NodeExecutor } from "@/features/executions/types";

type RespondData = { status?: string; contentType?: string; body?: string };

export const respondToWebhookExecutor: NodeExecutor<RespondData> = async ({ data, nodeId, context, step }) => {
    const status = Number(data.status || 200);
    if (!Number.isInteger(status) || status < 200 || status > 599) {
        throw new NonRetriableError("Respond to Webhook: Status must be 200-599!");
    }

    await step.run(`respond-${nodeId}`, async () => {
        const id = (context.webhook as { requestId?: string } | undefined)?.requestId;
        if (!id) return; // not started by a webhook

        // First response wins.
        await prisma.webhookResponse.createMany({
            data: {
                id,
                status,
                contentType: data.contentType || "application/json",
                body: resolveTemplate(data.body ?? "", context),
            },
            skipDuplicates: true,
        });
    });

    return context;
};
