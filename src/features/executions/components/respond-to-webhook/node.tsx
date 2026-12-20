"use client";

import { type NodeProps, useReactFlow } from "@xyflow/react";
import { ReplyIcon } from "lucide-react";
import { memo, useState } from "react";
import { ConfigDialog } from "@/components/config-dialog";
import { BaseExecutionNode } from "../base-execution-node";

export const RespondToWebhookNode = memo((props: NodeProps) => {
    const [open, setOpen] = useState(false);
    const { setNodes } = useReactFlow();
    const data = props.data as Record<string, string | undefined>;

    return (
        <>
            <ConfigDialog
                open={open}
                onOpenChange={setOpen}
                title="Respond to Webhook"
                description='Sets the HTTP response returned to the webhook caller.'
                values={data}
                fields={[
                    {
                        name: "status", label: "Status", type: "select", defaultValue: "200",
                        options: ["200 OK", "201 Created", "202 Accepted", "400 Bad Request", "404 Not Found", "500 Server Error"].map((label) => ({ value: label.slice(0, 3), label })),
                    },
                    {
                        name: "contentType", label: "Format", type: "select", defaultValue: "application/json",
                        options: [{ value: "application/json", label: "JSON" }, { value: "text/plain", label: "Text" }, { value: "text/html", label: "HTML" }],
                    },
                    { name: "body", label: "Response body", type: "textarea", placeholder: '{"ok": true}', help: "You can use {{variables}}." },
                ]}
                onSubmit={(values) => {
                    setNodes((nodes) =>
                        nodes.map((n) => (n.id === props.id ? { ...n, data: { ...n.data, ...values } } : n)),
                    );
                }}
            />
            <BaseExecutionNode
                {...props}
                icon={ReplyIcon}
                name="Respond to Webhook"
                description={`HTTP ${data.status || 200}`}
                onSettings={() => setOpen(true)}
                onDoubleClick={() => setOpen(true)}
            />
        </>
    );
});

RespondToWebhookNode.displayName = "RespondToWebhookNode";
