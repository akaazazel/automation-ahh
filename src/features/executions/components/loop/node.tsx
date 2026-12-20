"use client";

import { type NodeProps, useReactFlow } from "@xyflow/react";
import { RepeatIcon } from "lucide-react";
import { memo, useState } from "react";
import { ConfigDialog } from "@/components/config-dialog";
import { BaseExecutionNode } from "../base-execution-node";

export const LoopNode = memo((props: NodeProps) => {
    const [open, setOpen] = useState(false);
    const { setNodes } = useReactFlow();
    const data = props.data as Record<string, string | undefined>;
    const outputs = [
        { id: "loop", label: "Loop" },
        { id: "done", label: "Done" },
    ];

    return (
        <>
            <ConfigDialog
                open={open}
                onOpenChange={setOpen}
                title="Loop"
                description='Runs the nodes on the Loop output once per item, then follows Done.'
                values={data}
                fields={[
                    { name: "items", label: "List to loop over", placeholder: "{{json webhook.body.users}}", required: true, help: "Must be an array. Wrap it in {{json ...}}." },
                    { name: "itemName", label: "Name for each item", defaultValue: "item", help: "Inside the loop use {{item}} or {{item.email}}. {{itemIndex}} starts at 0." },
                    { name: "resultName", label: "Name for results", defaultValue: "loopResults", help: "Available after Done." },
                ]}
                onSubmit={(values) => {
                    setNodes((nodes) =>
                        nodes.map((n) => (n.id === props.id ? { ...n, data: { ...n.data, ...values } } : n)),
                    );
                }}
            />
            <BaseExecutionNode
                {...props}
                icon={RepeatIcon}
                name="Loop"
                description={data.items || "Not configured"} outputs={outputs}
                onSettings={() => setOpen(true)}
                onDoubleClick={() => setOpen(true)}
            />
        </>
    );
});

LoopNode.displayName = "LoopNode";
