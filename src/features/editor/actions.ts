"use server";

import { headers } from "next/headers";
import { getSubscriptionToken } from "inngest/realtime";
import { auth } from "@/lib/auth";
import prisma from "@/lib/db";
import { inngest } from "@/inngest/client";
import { workflowChannel } from "@/inngest/channels";

export async function fetchWorkflowStatusToken(workflowId: string) {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session) throw new Error("Unauthorized");

    await prisma.workflow.findUniqueOrThrow({
        where: { id: workflowId, userId: session.user.id },
        select: { id: true },
    });

    const token = await getSubscriptionToken(inngest, {
        channel: workflowChannel(workflowId),
        topics: ["status"],
    });
    if (!token.key) throw new Error("No realtime token key returned");

    // Plain object only: the full token holds zod schemas, which can't cross
    // the server -> client boundary.
    return { key: token.key, apiBaseUrl: token.apiBaseUrl };
}
