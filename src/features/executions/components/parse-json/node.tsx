"use client";

import { type Node, type NodeProps, useReactFlow } from "@xyflow/react";
import { BracesIcon } from "lucide-react";
import { memo, useState } from "react";
import { BaseExecutionNode } from "../base-execution-node";
import { ParseJsonDialog, type ParseJsonFormValues } from "./dialog";

type ParseJsonNodeType = Node<Partial<ParseJsonFormValues>>;

export const ParseJsonNode = memo((props: NodeProps<ParseJsonNodeType>) => {
    const [dialogOpen, setDialogOpen] = useState(false);
    const { setNodes } = useReactFlow();

    const handleOpenSettings = () => setDialogOpen(true);

    const handleSubmit = (values: ParseJsonFormValues) => {
        setNodes((nodes) =>
            nodes.map((node) =>
                node.id === props.id
                    ? { ...node, data: { ...node.data, ...values } }
                    : node,
            ),
        );
    };

    const description = props.data?.variableName
        ? `Parse → ${props.data.variableName}`
        : "Not configured";

    return (
        <>
            <ParseJsonDialog
                open={dialogOpen}
                onOpenChange={setDialogOpen}
                onSubmit={handleSubmit}
                defaultValues={props.data}
            />
            <BaseExecutionNode
                {...props}
                id={props.id}
                icon={BracesIcon}
                name="Parse JSON"
                description={description}
                status="initial"
                onSettings={handleOpenSettings}
                onDoubleClick={handleOpenSettings}
            />
        </>
    );
});

ParseJsonNode.displayName = "ParseJsonNode";
