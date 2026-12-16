"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
    CheckCircle2Icon,
    CopyIcon,
    GlobeIcon,
    Loader2Icon,
    PlayIcon,
    RefreshCwIcon,
    SquareIcon,
    XCircleIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useTunnelStatus } from "@/features/tunnel/hooks/use-tunnel-status";
import type { TunnelProviderType } from "@/lib/tunnel/config";
import { useTRPC } from "@/trpc/client";

export const TunnelSettings = () => {
    const trpc = useTRPC();
    const queryClient = useQueryClient();

    const { data: statusData } = useTunnelStatus();
    const { data: configData, isLoading } = useQuery(
        trpc.tunnel.getConfig.queryOptions(),
    );

    const [provider, setProvider] = useState<TunnelProviderType>("none");
    const [autoStart, setAutoStart] = useState(true);
    const [webhookBaseUrl, setWebhookBaseUrl] = useState("");
    const [cfMode, setCfMode] = useState<"quick" | "named">("quick");
    const [cfToken, setCfToken] = useState("");
    const [ngrokAuthtoken, setNgrokAuthtoken] = useState("");
    const [ngrokDomain, setNgrokDomain] = useState("");

    useEffect(() => {
        if (!configData) return;
        setProvider(configData.provider);
        setAutoStart(configData.autoStart);
        setWebhookBaseUrl(configData.webhookBaseUrl ?? "");
        setCfMode(configData.cloudflared.mode);
        setCfToken(configData.cloudflared.token ?? "");
        setNgrokAuthtoken(configData.ngrok.authtoken ?? "");
        setNgrokDomain(configData.ngrok.domain ?? "");
    }, [configData]);

    const invalidateTunnel = () => {
        void queryClient.invalidateQueries(trpc.tunnel.status.queryFilter());
        void queryClient.invalidateQueries(trpc.tunnel.getConfig.queryFilter());
    };

    const updateConfig = useMutation(
        trpc.tunnel.updateConfig.mutationOptions({
            onSuccess: () => {
                invalidateTunnel();
                toast.success("Tunnel configuration saved and applied");
            },
            onError: (err) => {
                toast.error(`Failed to save configuration: ${err.message}`);
            },
        }),
    );

    const startMutation = useMutation(
        trpc.tunnel.start.mutationOptions({
            onSuccess: () => {
                invalidateTunnel();
                toast.success("Tunnel started");
            },
            onError: (err) => toast.error(err.message),
        }),
    );

    const stopMutation = useMutation(
        trpc.tunnel.stop.mutationOptions({
            onSuccess: () => {
                invalidateTunnel();
                toast.success("Tunnel stopped");
            },
            onError: (err) => toast.error(err.message),
        }),
    );

    const restartMutation = useMutation(
        trpc.tunnel.restart.mutationOptions({
            onSuccess: () => {
                invalidateTunnel();
                toast.success("Tunnel restarted");
            },
            onError: (err) => toast.error(err.message),
        }),
    );

    const handleSave = (e: React.FormEvent) => {
        e.preventDefault();
        updateConfig.mutate({
            provider,
            autoStart,
            webhookBaseUrl: webhookBaseUrl.trim() || null,
            cloudflared: {
                mode: cfMode,
                token: cfToken.trim() || undefined,
            },
            ngrok: {
                authtoken: ngrokAuthtoken.trim() || undefined,
                domain: ngrokDomain.trim() || undefined,
            },
        });
    };

    const copyUrl = async () => {
        if (!statusData?.publicBaseUrl) return;
        await navigator.clipboard.writeText(statusData.publicBaseUrl);
        toast.success("Public URL copied to clipboard");
    };

    const isBusy =
        updateConfig.isPending ||
        startMutation.isPending ||
        stopMutation.isPending ||
        restartMutation.isPending;

    return (
        <Card>
            <CardHeader>
                <div className="flex items-center justify-between gap-4">
                    <div>
                        <CardTitle className="flex items-center gap-2">
                            <GlobeIcon className="size-5" />
                            Webhook Tunneling
                        </CardTitle>
                        <CardDescription>
                            Expose local webhook endpoints to the internet or configure
                            a public URL for cloud deployments.
                        </CardDescription>
                    </div>
                    <StatusBadge status={statusData?.status} />
                </div>
            </CardHeader>

            <CardContent className="space-y-6">
                {/* Live status bar */}
                <div className="rounded-lg border bg-muted/40 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-sm">
                            <span className="text-muted-foreground">Public Base URL: </span>
                            {statusData?.publicBaseUrl ? (
                                <code className="font-mono text-xs bg-background px-2 py-0.5 rounded border">
                                    {statusData.publicBaseUrl}
                                </code>
                            ) : (
                                <span className="text-muted-foreground italic">
                                    Not active
                                </span>
                            )}
                        </div>
                        <div className="flex items-center gap-2">
                            {statusData?.publicBaseUrl && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={copyUrl}
                                >
                                    <CopyIcon className="size-3.5 mr-1.5" />
                                    Copy
                                </Button>
                            )}
                            {statusData?.status === "disabled" ? (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={isBusy || provider === "none"}
                                    onClick={() => startMutation.mutate()}
                                >
                                    <PlayIcon className="size-3.5 mr-1.5" />
                                    Start
                                </Button>
                            ) : (
                                <>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        disabled={isBusy}
                                        onClick={() => restartMutation.mutate()}
                                    >
                                        <RefreshCwIcon className="size-3.5 mr-1.5" />
                                        Restart
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        disabled={isBusy}
                                        onClick={() => stopMutation.mutate()}
                                    >
                                        <SquareIcon className="size-3.5 mr-1.5" />
                                        Stop
                                    </Button>
                                </>
                            )}
                        </div>
                    </div>
                    {statusData?.status === "error" && statusData.error && (
                        <p className="text-xs text-destructive">{statusData.error}</p>
                    )}
                </div>

                {isLoading ? (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
                        <Loader2Icon className="size-4 animate-spin" />
                        Loading tunnel configuration...
                    </div>
                ) : (
                    <form onSubmit={handleSave} className="space-y-5">
                        <div className="space-y-2">
                            <Label htmlFor="tunnel-provider">Tunnel Provider</Label>
                            <Select
                                value={provider}
                                onValueChange={(v) =>
                                    setProvider(v as TunnelProviderType)
                                }
                            >
                                <SelectTrigger id="tunnel-provider">
                                    <SelectValue placeholder="Select provider" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="none">Disabled</SelectItem>
                                    <SelectItem value="cloudflared">
                                        Cloudflare Tunnel (cloudflared)
                                    </SelectItem>
                                    <SelectItem value="ngrok">ngrok</SelectItem>
                                    <SelectItem value="external">
                                        External / Cloud Platform URL
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        {provider === "cloudflared" && (
                            <div className="space-y-4 rounded-lg border p-4">
                                <div className="space-y-2">
                                    <Label htmlFor="cf-mode">Cloudflare Tunnel Mode</Label>
                                    <Select
                                        value={cfMode}
                                        onValueChange={(v) =>
                                            setCfMode(v as "quick" | "named")
                                        }
                                    >
                                        <SelectTrigger id="cf-mode">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="quick">
                                                Quick Tunnel (Free, random trycloudflare.com URL)
                                            </SelectItem>
                                            <SelectItem value="named">
                                                Named Tunnel (Stable custom domain with token)
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>

                                {cfMode === "named" && (
                                    <>
                                        <div className="space-y-2">
                                            <Label htmlFor="cf-token">
                                                Cloudflare Tunnel Token
                                            </Label>
                                            <Input
                                                id="cf-token"
                                                type="password"
                                                placeholder="eyJhIjoi..."
                                                value={cfToken}
                                                onChange={(e) =>
                                                    setCfToken(e.target.value)
                                                }
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="cf-base-url">
                                                Public Webhook Base URL
                                            </Label>
                                            <Input
                                                id="cf-base-url"
                                                type="url"
                                                placeholder="https://webhooks.yourdomain.com"
                                                value={webhookBaseUrl}
                                                onChange={(e) =>
                                                    setWebhookBaseUrl(e.target.value)
                                                }
                                            />
                                        </div>
                                    </>
                                )}
                            </div>
                        )}

                        {provider === "ngrok" && (
                            <div className="space-y-4 rounded-lg border p-4">
                                <div className="space-y-2">
                                    <Label htmlFor="ngrok-authtoken">
                                        Authtoken (optional if already configured)
                                    </Label>
                                    <Input
                                        id="ngrok-authtoken"
                                        type="password"
                                        placeholder="2abc...xyz"
                                        value={ngrokAuthtoken}
                                        onChange={(e) => setNgrokAuthtoken(e.target.value)}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="ngrok-domain">
                                        Reserved Domain (optional)
                                    </Label>
                                    <Input
                                        id="ngrok-domain"
                                        placeholder="my-app.ngrok-free.app"
                                        value={ngrokDomain}
                                        onChange={(e) => setNgrokDomain(e.target.value)}
                                    />
                                </div>
                            </div>
                        )}

                        {provider === "external" && (
                            <div className="space-y-2 rounded-lg border p-4">
                                <Label htmlFor="external-url">
                                    Public Webhook Base URL
                                </Label>
                                <Input
                                    id="external-url"
                                    type="url"
                                    placeholder="https://your-app.example.com"
                                    value={webhookBaseUrl}
                                    onChange={(e) => setWebhookBaseUrl(e.target.value)}
                                />
                                <p className="text-xs text-muted-foreground">
                                    Use this when deployed to a cloud platform or behind a
                                    reverse proxy. No local tunnel process will be started.
                                </p>
                            </div>
                        )}

                        <div className="flex items-center justify-between rounded-lg border p-4">
                            <div className="space-y-0.5">
                                <Label htmlFor="auto-start">
                                    Auto-start on app startup
                                </Label>
                                <p className="text-xs text-muted-foreground">
                                    Automatically start this tunnel when the server boots.
                                </p>
                            </div>
                            <Switch
                                id="auto-start"
                                checked={autoStart}
                                onCheckedChange={setAutoStart}
                            />
                        </div>

                        <div className="flex justify-end">
                            <Button type="submit" disabled={isBusy}>
                                {updateConfig.isPending && (
                                    <Loader2Icon className="size-4 mr-2 animate-spin" />
                                )}
                                Save & Apply
                            </Button>
                        </div>
                    </form>
                )}
            </CardContent>
        </Card>
    );
};

function StatusBadge({ status }: { status?: string }) {
    if (status === "ready") {
        return (
            <Badge variant="default" className="gap-1 bg-emerald-600">
                <CheckCircle2Icon className="size-3" />
                Connected
            </Badge>
        );
    }
    if (status === "starting") {
        return (
            <Badge variant="secondary" className="gap-1">
                <Loader2Icon className="size-3 animate-spin" />
                Starting
            </Badge>
        );
    }
    if (status === "error") {
        return (
            <Badge variant="destructive" className="gap-1">
                <XCircleIcon className="size-3" />
                Error
            </Badge>
        );
    }
    return <Badge variant="outline">Disabled</Badge>;
}
