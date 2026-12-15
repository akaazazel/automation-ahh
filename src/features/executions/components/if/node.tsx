"use client";

import { type Node, type NodeProps, useReactFlow } from "@xyflow/react";
import { GitBranchIcon } from "lucide-react";
import { memo, useState } from "react";
import { CONDITION_OPERATORS } from "@/features/executions/lib/conditions";
import { BaseExecutionNode } from "../base-execution-node";
import { IfDialog, type IfFormValues } from "./dialog";

type IfNodeType = Node<Partial<IfFormValues>>;

const OUTPUTS = [
    { id: "true", label: "True" },
    { id: "false", label: "False" },
];

export const IfNode = memo((props: NodeProps<IfNodeType>) => {
    const [dialogOpen, setDialogOpen] = useState(false);
    const { setNodes } = useReactFlow();

    const handleOpenSettings = () => setDialogOpen(true);

    const handleSubmit = (values: IfFormValues) => {
        setNodes((nodes) =>
            nodes.map((node) =>
                node.id === props.id
                    ? { ...node, data: { ...node.data, ...values } }
                    : node,
            ),
        );
    };

    const operatorLabel = CONDITION_OPERATORS.find(
        (op) => op.value === props.data?.operator,
    )?.label;

    const description =
        props.data?.left && operatorLabel
            ? `${props.data.left} ${operatorLabel} ${props.data.right ?? ""}`.trim()
            : "Not configured";

    return (
        <>
            <IfDialog
                open={dialogOpen}
                onOpenChange={setDialogOpen}
                onSubmit={handleSubmit}
                defaultValues={props.data}
            />
            <BaseExecutionNode
                {...props}
                id={props.id}
                icon={GitBranchIcon}
                name="If / Else"
                description={description}
                status="initial"
                outputs={OUTPUTS}
                onSettings={handleOpenSettings}
                onDoubleClick={handleOpenSettings}
            />
        </>
    );
});

IfNode.displayName = "IfNode";
