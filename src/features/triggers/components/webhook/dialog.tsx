"use client";

import { CheckIcon, CopyIcon } from "lucide-react";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useTunnelStatus } from "@/features/tunnel/hooks/use-tunnel-status";

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export const WebhookDialog = ({ open, onOpenChange }: Props) => {
    const params = useParams<{ workflowId: string }>();
    const [copied, setCopied] = useState(false);

    const { data: tunnel } = useTunnelStatus();

    const localBase =
        typeof window !== "undefined" ? window.location.origin : "";
    const publicBase = tunnel?.publicBaseUrl ?? null;
    const webhookUrl = `${publicBase ?? localBase}/api/webhooks/${params.workflowId}`;

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(webhookUrl);
            setCopied(true);
            toast.success("Webhook URL copied");
            setTimeout(() => setCopied(false), 2000);
        } catch {
            toast.error("Failed to copy URL");
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Webhook Trigger</DialogTitle>
                    <DialogDescription>
                        Send a POST (or GET) request to this URL to run the
                        workflow.
                    </DialogDescription>
                </DialogHeader>
                <div className="space-y-3 py-2">
                    <div className="flex gap-2">
                        <Input
                            readOnly
                            value={webhookUrl}
                            className="font-mono text-xs"
                        />
                        <Button type="button" size="icon" variant="outline" onClick={copy}>
                            {copied ? (
                                <CheckIcon className="size-4" />
                            ) : (
                                <CopyIcon className="size-4" />
                            )}
                        </Button>
                    </div>
                    <p className="text-xs text-muted-foreground">
                        {publicBase
                            ? "Public URL: reachable from services like GitHub."
                            : tunnel?.status === "starting"
                              ? "Starting tunnel…"
                              : tunnel?.status === "error"
                                ? `Tunnel failed: ${tunnel.error}. Showing the local URL, which external services cannot reach.`
                                : "Local URL only. Set TUNNEL_PROVIDER in .env to get a public URL for GitHub and other services."}
                    </p>
                    <p className="text-xs text-muted-foreground">
                        The request is available in later nodes as{" "}
                        {"{{webhook.body}}"}, {"{{webhook.query}}"} and{" "}
                        {"{{webhook.headers}}"}. Save the workflow before
                        calling the URL.
                    </p>
                </div>
            </DialogContent>
        </Dialog>
    );
};
