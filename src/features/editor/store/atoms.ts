import type { ReactFlowInstance } from "@xyflow/react";
import type { NodeStatus } from "@/components/react-flow/node-status-indicator";
import { atom } from "jotai";

export const editorAtom = atom<ReactFlowInstance | null>(null);

export const nodeStatusesAtom = atom<Record<string, NodeStatus>>({});
