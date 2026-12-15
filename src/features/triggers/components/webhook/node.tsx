"use client";

import type { NodeProps } from "@xyflow/react";
import { WebhookIcon } from "lucide-react";
import { memo, useState } from "react";
import { BaseTriggerNode } from "../base-trigger-node";
import { WebhookDialog } from "./dialog";

export const WebhookNode = memo((props: NodeProps) => {
    const [dialogOpen, setDialogOpen] = useState(false);

    const handleOpenSettings = () => setDialogOpen(true);

    return (
        <>
            <WebhookDialog open={dialogOpen} onOpenChange={setDialogOpen} />
            <BaseTriggerNode
                {...props}
                icon={WebhookIcon}
                name="Webhook"
                description="Runs when its URL is called"
                status="initial"
                onSettings={handleOpenSettings}
                onDoubleClick={handleOpenSettings}
            />
        </>
    );
});

WebhookNode.displayName = "WebhookNode";
