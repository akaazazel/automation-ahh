"use client";

import { type Node, type NodeProps, useReactFlow } from "@xyflow/react";
import { VariableIcon } from "lucide-react";
import { memo, useState } from "react";
import { BaseExecutionNode } from "../base-execution-node";
import { VariableDialog, type VariableFormValues } from "./dialog";

type VariableNodeType = Node<Partial<VariableFormValues>>;

export const VariableNode = memo((props: NodeProps<VariableNodeType>) => {
    const [dialogOpen, setDialogOpen] = useState(false);
    const { setNodes } = useReactFlow();

    const handleOpenSettings = () => setDialogOpen(true);

    const handleSubmit = (values: VariableFormValues) => {
        setNodes((nodes) =>
            nodes.map((node) =>
                node.id === props.id
                    ? { ...node, data: { ...node.data, ...values } }
                    : node,
            ),
        );
    };

    const description = props.data?.variableName
        ? `${props.data.variableName} = ${props.data.value ?? ""}`
        : "Not configured";

    return (
        <>
            <VariableDialog
                open={dialogOpen}
                onOpenChange={setDialogOpen}
                onSubmit={handleSubmit}
                defaultValues={props.data}
            />
            <BaseExecutionNode
                {...props}
                id={props.id}
                icon={VariableIcon}
                name="Variable"
                description={description}
                status="initial"
                onSettings={handleOpenSettings}
                onDoubleClick={handleOpenSettings}
            />
        </>
    );
});

VariableNode.displayName = "VariableNode";
