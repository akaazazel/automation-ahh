"use client";

import { type NodeProps, useReactFlow, useUpdateNodeInternals } from "@xyflow/react";
import { SplitIcon } from "lucide-react";
import { memo, useEffect, useState } from "react";
import { ConfigDialog } from "@/components/config-dialog";
import { BaseExecutionNode } from "../base-execution-node";
import { parseCases } from "./cases";

export const SwitchNode = memo((props: NodeProps) => {
    const [open, setOpen] = useState(false);
    const { setNodes, setEdges } = useReactFlow();
    const data = props.data as Record<string, string | undefined>;
    const updateNodeInternals = useUpdateNodeInternals();
    const outputs = [
        ...parseCases(data.cases).map((c) => ({ id: `case:${c}`, label: c })),
        { id: "default", label: "Default" },
    ];
    // biome-ignore lint/correctness/useExhaustiveDependencies: re-measure when cases change
    useEffect(() => updateNodeInternals(props.id), [data.cases]);

    return (
        <>
            <ConfigDialog
                open={open}
                onOpenChange={setOpen}
                title="Switch"
                description='Follows the output whose case equals the value, else default.'
                values={data}
                fields={[
                    { name: "value", label: "Check this value", placeholder: "{{webhook.body.type}}", required: true, help: "Use {{name}} to read data from earlier nodes." },
                    { name: "cases", label: "Paths", type: "list", placeholder: "e.g. order", help: "Each entry becomes an output. An exact match takes that path, anything else takes Default." },
                ]}
                onSubmit={(values) => {
                    setNodes((nodes) =>
                        nodes.map((n) => (n.id === props.id ? { ...n, data: { ...n.data, ...values } } : n)),
                    );
                    // Drop edges from removed cases, then re-measure handles.
                    const ids = [...parseCases(values.cases).map((c) => `case:${c}`), "default"];
                    setEdges((edges) =>
                        edges.filter((e) => e.source !== props.id || ids.includes(e.sourceHandle ?? "")),
                    );
                }}
            />
            <BaseExecutionNode
                {...props}
                icon={SplitIcon}
                name="Switch"
                description={data.value || "Not configured"} outputs={outputs}
                onSettings={() => setOpen(true)}
                onDoubleClick={() => setOpen(true)}
            />
        </>
    );
});

SwitchNode.displayName = "SwitchNode";
