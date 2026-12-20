"use client";

import { type NodeProps, useReactFlow } from "@xyflow/react";
import { TerminalIcon } from "lucide-react";
import { memo, useState } from "react";
import { ConfigDialog } from "@/components/config-dialog";
import { BaseExecutionNode } from "../base-execution-node";

export const OutputNode = memo((props: NodeProps) => {
    const [open, setOpen] = useState(false);
    const { setNodes } = useReactFlow();
    const data = props.data as { value?: string };

    return (
        <>
            <ConfigDialog
                open={open}
                onOpenChange={setOpen}
                title="Output"
                description="Prints to the server terminal (not the browser console)."
                values={data}
                fields={[{ name: "value", label: "What to print", type: "textarea", placeholder: "{{json loopResults}}", help: "Leave empty to print all workflow data." }]}
                onSubmit={(values) =>
                    setNodes((nodes) =>
                        nodes.map((n) => (n.id === props.id ? { ...n, data: { ...n.data, ...values } } : n)),
                    )
                }
            />
            <BaseExecutionNode
                {...props}
                icon={TerminalIcon}
                name="Output"
                description={data.value || "All data"}
                onSettings={() => setOpen(true)}
                onDoubleClick={() => setOpen(true)}
            />
        </>
    );
});

OutputNode.displayName = "OutputNode";
