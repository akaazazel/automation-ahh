// src/inngest/functions.ts
import { NonRetriableError } from "inngest";
import { inngest } from "./client";
import prisma from "@/lib/db";
import { topologicalSort } from "./utils";
import { NodeType } from "@/generated/prisma/enums";
import { getExecutor } from "@/features/executions/lib/executor-registry";
import {
    BranchResult,
    LoopResult,
    type WorkflowContext,
} from "@/features/executions/types";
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
        // Step IDs must be unique within a run, and Loop bodies run repeatedly.
        // Execution is sequential, so these counters are stable across replays.
        let publishCount = 0;
        let stepCount = 0;
        const publish = (
            nodeId: string,
            status: "initial" | "loading" | "success" | "error",
        ) =>
            step.realtime.publish(
                `status-${nodeId}-${status}-${publishCount++}`,
                statusTopic,
                { nodeId, status },
            );

        // The same `step`, with a unique suffix on every `step.run` ID.
        const nodeStep = {
            ...step,
            run: ((id: string, fn: () => unknown) =>
                step.run(`${id}-${stepCount++}`, fn)) as typeof step.run,
        };

        // Last outcome of every node that ran.
        const finalStatuses = new Map<string, "success" | "error">();

        await publish("*", "initial");

        // Every node reachable from the given output handle of a node.
        const reachable = (fromId: string, output: string) => {
            const seen = new Set<string>();
            const queue = connections
                .filter(
                    (c) => c.fromNodeId === fromId && c.fromOutput === output,
                )
                .map((c) => c.toNodeId);
            for (let id = queue.pop(); id; id = queue.pop()) {
                if (seen.has(id)) continue;
                seen.add(id);
                queue.push(
                    ...connections
                        .filter((c) => c.fromNodeId === id)
                        .map((c) => c.toNodeId),
                );
            }
            return seen;
        };

        const runNodes = async (nodes: typeof sortedNodes, inLoop = false) => {
            // Loop bodies are run by their Loop node, not by this pass.
            const handled = new Set<string>();

            for (const node of nodes) {
                if (handled.has(node.id)) continue;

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
                if (!inLoop) await publish(node.id, "loading");
                try {
                    const result = await executor({
                        data: node.data as Record<string, unknown>,
                        nodeId: node.id,
                        context,
                        step: nodeStep,
                    });

                    if (result instanceof BranchResult) {
                        context = result.context;
                        activeOutputs.set(
                            node.id,
                            new Set(result.activeOutputs),
                        );
                    } else if (result instanceof LoopResult) {
                        const bodyIds = reachable(node.id, "loop");
                        const doneIds = reachable(node.id, "done");
                        const body = nodes.filter((n) => bodyIds.has(n.id));

                        for (const n of body) {
                            const outside = incoming
                                .get(n.id)
                                ?.some(
                                    (c) =>
                                        c.fromNodeId !== node.id &&
                                        !bodyIds.has(c.fromNodeId),
                                );
                            if (doneIds.has(n.id) || outside) {
                                throw new NonRetriableError(
                                    "Loop node: the Loop branch cannot merge with other branches!",
                                );
                            }
                            handled.add(n.id);
                        }

                        const base = result.context;
                        const results: WorkflowContext[] = [];

                        for (const [index, item] of result.items.entries()) {
                            context = {
                                ...base,
                                [result.itemName]: item,
                                [`${result.itemName}Index`]: index,
                            };
                            const start = context;
                            for (const n of body) activeOutputs.delete(n.id);
                            activeOutputs.set(node.id, new Set(["loop"]));

                            await runNodes(body, true);

                            // Keep only what this iteration added or changed.
                            results.push(
                                Object.fromEntries(
                                    Object.entries(context).filter(
                                        ([key, value]) =>
                                            JSON.stringify(value) !==
                                            JSON.stringify(start[key]),
                                    ),
                                ),
                            );
                        }

                        context = { ...base, [result.resultName]: results };
                        activeOutputs.set(node.id, new Set(["done"]));
                    } else {
                        context = result;
                        activeOutputs.set(node.id, null);
                    }
                } catch (error) {
                    finalStatuses.set(node.id, "error");
                    await publish(node.id, "error");
                    throw error;
                }
                finalStatuses.set(node.id, "success");
                if (!inLoop) await publish(node.id, "success");
            }
        };

        try {
            await runNodes(sortedNodes);
        } finally {
            // Realtime messages are not replayed, so send each outcome again to
            // repair any node whose update the editor missed during the run.
            for (const [nodeId, status] of finalStatuses) {
                await publish(nodeId, status);
            }
        }

        return { workflowId, result: context };
    },
);
