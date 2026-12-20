import { inngest } from "./client";
import prisma from "@/lib/db";
import { NodeType } from "@/generated/prisma/enums";
import { isDue } from "@/features/triggers/components/schedule/matcher";

// Schedules are user data, so one per-minute cron checks all of them.
export const runSchedules = inngest.createFunction(
    { id: "run-schedules", triggers: { cron: "* * * * *" } },
    async ({ step }) => {
        const events = await step.run("find-due", async () => {
            const now = new Date(Math.floor(Date.now() / 60000) * 60000);
            const nodes = await prisma.node.findMany({ where: { type: NodeType.SCHEDULE } });

            return nodes
                .filter((node) => {
                    try {
                        return isDue(node.data as Record<string, string>, now);
                    } catch {
                        return false; // one bad timezone must not block the rest
                    }
                })
                .map((node) => ({
                    id: `schedule-${node.workflowId}-${now.getTime()}`,
                    name: "workflows/execute.workflow",
                    data: {
                        workflowId: node.workflowId,
                        initialData: { schedule: { firedAt: now.toISOString() } },
                    },
                }));
        });

        if (events.length > 0) await step.sendEvent("trigger-due", events);
    },
);
