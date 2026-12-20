"use client";

import { type NodeProps, Position } from "@xyflow/react";
import type { LucideIcon } from "lucide-react";
import Image from "next/image";
import { memo, type ReactNode, useCallback } from "react";
import { useNodeStatus } from "@/features/editor/hooks/use-node-status";
import { BaseNode, BaseNodeContent } from "@/components/react-flow/base-node";
import { BaseHandle } from "@/components/react-flow/base-handle";
import { WorkflowNode } from "@/components/workflow-node";
import { useReactFlow } from "@xyflow/react";
import {
    NodeStatus,
    NodeStatusIndicator,
} from "@/components/react-flow/node-status-indicator";

interface BaseExecutionNodeProps extends NodeProps {
    icon: LucideIcon | string;
    name: string;
    description?: string;
    children?: string;
    status?: NodeStatus;
    onSettings?: () => void;
    onDoubleClick?: () => void;
    /** Custom output handles. Defaults to a single "source-1" handle. */
    outputs?: { id: string; label: string }[];
}

export const BaseExecutionNode = memo(
    ({
        id,
        icon: Icon,
        name,
        description,
        children,
        status: statusProp = "initial",
        onSettings,
        onDoubleClick,
        outputs,
    }: BaseExecutionNodeProps) => {
        const { setNodes, setEdges } = useReactFlow();
        const status = useNodeStatus(id) ?? statusProp;

        const handleDelete = () => {
            setNodes((currentNodes) => {
                const updatedNodes = currentNodes.filter(
                    (node) => node.id !== id,
                );
                return updatedNodes;
            });

            setEdges((currentEdges) => {
                const updatedEdges = currentEdges.filter(
                    (edge) => edge.source !== id && edge.target !== id,
                );
                return updatedEdges;
            });
        };

        return (
            <WorkflowNode
                name={name}
                description={description}
                onDelete={handleDelete}
                onSettings={onSettings}
            >
                <NodeStatusIndicator status={status} variant="border">
                    <BaseNode status={status} onDoubleClick={onDoubleClick}>
                        <BaseNodeContent
                            style={outputs ? { minHeight: outputs.length * 20 } : undefined}
                        >
                            {typeof Icon === "string" ? (
                                <Image
                                    src={Icon}
                                    alt={name}
                                    width={16}
                                    height={16}
                                />
                            ) : (
                                <Icon className="size-4 text-muted-foreground" />
                            )}
                            {children}
                            <BaseHandle
                                id="target-1"
                                type="target"
                                position={Position.Left}
                            />
                            {outputs ? (
                                outputs.map((output, index) => (
                                    <BaseHandle
                                        key={output.id}
                                        id={output.id}
                                        type="source"
                                        position={Position.Right}
                                        title={output.label}
                                        style={{
                                            top: `${((index + 1) * 100) / (outputs.length + 1)}%`,
                                        }}
                                    >
                                        <span className="pointer-events-none absolute left-full top-1/2 ml-1.5 -translate-y-1/2 text-[10px] text-muted-foreground">
                                            {output.label}
                                        </span>
                                    </BaseHandle>
                                ))
                            ) : (
                                <BaseHandle
                                    id="source-1"
                                    type="source"
                                    position={Position.Right}
                                />
                            )}
                        </BaseNodeContent>
                    </BaseNode>
                </NodeStatusIndicator>
            </WorkflowNode>
        );
    },
);

BaseExecutionNode.displayName = "BaseExecutionNode";
