// src/inngest/functions.ts
import { NonRetriableError } from "inngest";
import { inngest } from "./client";
import prisma from "@/lib/db";
import { topologicalSort } from "./utils";
import { NodeType } from "@/generated/prisma/enums";
import { getExecutor } from "@/features/executions/lib/executor-registry";
import { BranchResult } from "@/features/executions/types";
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

        const { sortedNodes, connections } = await step.run(
            "prepare-workflow",
            async () => {
                const workflow = await prisma.workflow.findUniqueOrThrow({
                    where: { id: workflowId },
                    include: {
                        nodes: true,
                        connections: true,
                    },
                });

                return {
                    sortedNodes: topologicalSort(
                        workflow.nodes,
                        workflow.connections,
                    ),
                    connections: workflow.connections.map((c) => ({
                        fromNodeId: c.fromNodeId,
                        toNodeId: c.toNodeId,
                        fromOutput: c.fromOutput,
                    })),
                };
            },
        );

        const incoming = new Map<string, typeof connections>();
        for (const conn of connections) {
            const list = incoming.get(conn.toNodeId) ?? [];
            list.push(conn);
            incoming.set(conn.toNodeId, list);
        }

        // Output handles each executed node chose to follow. A node absent
        // from this map was skipped (or hasn't run). A node that ran without
        // branching follows every output (null).
        const activeOutputs = new Map<string, Set<string> | null>();

        let context = event.data.initialData || {};

        const statusTopic = workflowChannel(workflowId).status;
        const publish = (
            nodeId: string,
            status: "initial" | "loading" | "success" | "error",
        ) =>
            step.realtime.publish(`status-${nodeId}-${status}`, statusTopic, {
                nodeId,
                status,
            });

        await publish("*", "initial");

        for (const node of sortedNodes) {
            const parents = incoming.get(node.id);

            // Entry nodes (no incoming connections) always run. Any other
            // node runs only if at least one incoming connection is live:
            // its source ran and chose the handle the connection leaves from.
            if (parents && parents.length > 0) {
                const isLive = parents.some((conn) => {
                    if (!activeOutputs.has(conn.fromNodeId)) return false;
                    const active = activeOutputs.get(conn.fromNodeId);
                    return active === null || active?.has(conn.fromOutput);
                });

                if (!isLive) continue;
            }

            const executor = getExecutor(node.type as NodeType);
            await publish(node.id, "loading");
            try {
                const result = await executor({
                    data: node.data as Record<string, unknown>,
                    nodeId: node.id,
                    context,
                    step,
                });

                if (result instanceof BranchResult) {
                    context = result.context;
                    activeOutputs.set(node.id, new Set(result.activeOutputs));
                } else {
                    context = result;
                    activeOutputs.set(node.id, null);
                }
            } catch (error) {
                await publish(node.id, "error");
                throw error;
            }
            await publish(node.id, "success");
        }

        return { workflowId, result: context };
    },
);
