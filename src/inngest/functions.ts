// src/inngest/functions.ts
import { NonRetriableError } from "inngest";
import { inngest } from "./client";
import prisma from "@/lib/db";
import { topologicalSort } from "./utils";
import { NodeType } from "@/generated/prisma/enums";
import { getExecutor } from "@/features/executions/lib/executor-registry";
import { workflowChannel } from "./channels";

export const executeWorkflow = inngest.createFunction(
    {
        id: "execute-workflow",
        // retries: 1,
        triggers: { event: "workflows/execute.workflow" },
    },
    async ({ event, step }) => {
        const workflowId = event.data.workflowId;

        if (!workflowId) {
            throw new NonRetriableError("Workflow ID is missing!");
        }

        const sortedNodes = await step.run("prepare-workflow", async () => {
            const workflow = await prisma.workflow.findUniqueOrThrow({
                where: { id: workflowId },
                include: {
                    nodes: true,
                    connections: true,
                },
            });

            return topologicalSort(workflow.nodes, workflow.connections);
        });

        let context = event.data.initialData || {};

        const statusTopic = workflowChannel(workflowId).status;
        const publish = (
            nodeId: string,
            status: "loading" | "success" | "error",
        ) =>
            step.realtime.publish(`status-${nodeId}-${status}`, statusTopic, {
                nodeId,
                status,
            });

        for (const node of sortedNodes) {
            const executor = getExecutor(node.type as NodeType);
            await publish(node.id, "loading");
            try {
                context = await executor({
                    data: node.data as Record<string, unknown>,
                    nodeId: node.id,
                    context,
                    step,
                });
            } catch (error) {
                await publish(node.id, "error");
                throw error;
            }
            await publish(node.id, "success");
        }

        return { workflowId, result: context };
    },
);
