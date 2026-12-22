"use client";

import { useAtomValue, useSetAtom } from "jotai";
import { useEffect, useRef } from "react";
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
        // `messages.delta` is overwritten by each message, so updates arriving
        // between two renders are lost. `messages.all` keeps every one of them.
        historyLimit: null,
        // Pausing drops the socket, and messages sent meanwhile are not replayed.
        pauseOnHidden: false,
    });

    // Number of messages from `messages.all` already applied.
    const applied = useRef(0);

    useEffect(() => {
        // The hook empties its history when the channel changes.
        if (messages.all.length < applied.current) applied.current = 0;

        const pending = messages.all.slice(applied.current);
        if (!pending.length) return;
        applied.current = messages.all.length;

        setStatuses((prev) => {
            let next = { ...prev };
            for (const msg of pending) {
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
    }, [messages.all, setStatuses]);
};
