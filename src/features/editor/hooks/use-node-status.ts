"use client";

import { useAtomValue, useSetAtom } from "jotai";
import { useEffect } from "react";
import { useRealtime } from "inngest/react";
import type { NodeStatus } from "@/components/react-flow/node-status-indicator";
import { workflowChannel } from "@/inngest/channels";
import { fetchWorkflowStatusToken } from "../actions";
import { nodeStatusesAtom } from "../store/atoms";

/** Live status of a single node (undefined until a run reports it). */
export const useNodeStatus = (nodeId: string) =>
    useAtomValue(nodeStatusesAtom)[nodeId];

/** Subscribes to realtime node statuses for a workflow. Mount once in the editor. */
export const useNodeStatusSubscription = (workflowId: string) => {
    const setStatuses = useSetAtom(nodeStatusesAtom);

    const { messages } = useRealtime({
        channel: workflowChannel(workflowId),
        topics: ["status"],
        token: () => fetchWorkflowStatusToken(workflowId),
        historyLimit: 0,
    });

    useEffect(() => {
        if (!messages.delta.length) return;
        setStatuses((prev) => {
            let next = { ...prev };
            for (const msg of messages.delta) {
                const { nodeId, status } = msg.data as {
                    nodeId: string;
                    status: NodeStatus;
                };
                if (nodeId === "*") {
                    next = {};
                } else {
                    next[nodeId] = status;
                }
            }
            return next;
        });
    }, [messages.delta, setStatuses]);
};
