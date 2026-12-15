import { startGateway, type Gateway } from "./gateway";
import {
    isProviderName,
    type RunningTunnel,
    startProvider,
    type TunnelProviderName,
} from "./providers";

export type TunnelState =
    | { status: "disabled" }
    | { status: "starting"; provider: TunnelProviderName }
    | { status: "ready"; provider: TunnelProviderName; url: string }
    | { status: "error"; provider: TunnelProviderName; error: string };

interface Runtime {
    state: TunnelState;
    gateway?: Gateway;
    tunnel?: RunningTunnel;
    started: boolean;
}

// Survive dev-mode module reloads: keep one tunnel per server process.
const g = globalThis as typeof globalThis & { __tunnelRuntime?: Runtime };
const runtime: Runtime = (g.__tunnelRuntime ??= {
    state: { status: "disabled" },
    started: false,
});

export function getTunnelState(): TunnelState {
    return runtime.state;
}

/** Public base URL for webhooks, or null when none is configured. */
export function getPublicBaseUrl(): string | null {
    if (process.env.WEBHOOK_BASE_URL) {
        return process.env.WEBHOOK_BASE_URL.replace(/\/+$/, "");
    }
    return runtime.state.status === "ready" ? runtime.state.url : null;
}

export async function stopTunnel() {
    runtime.tunnel?.process.kill();
    await runtime.gateway?.close();
    runtime.tunnel = undefined;
    runtime.gateway = undefined;
    runtime.started = false;
    runtime.state = { status: "disabled" };
}

export async function startTunnel() {
    if (runtime.started) return;

    const raw = process.env.TUNNEL_PROVIDER?.trim().toLowerCase();
    if (!raw || raw === "none") return;

    if (!isProviderName(raw)) {
        console.error(
            `[tunnel] Unknown TUNNEL_PROVIDER "${raw}". Use "cloudflared" or "ngrok".`,
        );
        return;
    }

    runtime.started = true;
    runtime.state = { status: "starting", provider: raw };

    const fail = (error: string) => {
        console.error(`[tunnel] ${error}`);
        runtime.state = { status: "error", provider: raw, error };
    };

    try {
        const appPort = Number(process.env.PORT ?? 3000);
        runtime.gateway = await startGateway(appPort);
        runtime.tunnel = startProvider(raw, runtime.gateway.port);

        const url = await runtime.tunnel.url;
        runtime.state = { status: "ready", provider: raw, url };
        console.log(`[tunnel] ${raw} ready — webhooks: ${url}/api/webhooks/<workflowId>`);

        // If the tunnel dies later, surface it instead of showing a dead URL.
        runtime.tunnel.process.once("exit", (code) => {
            if (runtime.state.status === "ready") {
                fail(`${raw} exited unexpectedly (code ${code})`);
            }
        });
    } catch (err) {
        fail(err instanceof Error ? err.message : String(err));
        runtime.tunnel?.process.kill();
        await runtime.gateway?.close();
        runtime.tunnel = undefined;
        runtime.gateway = undefined;
    }

    const shutdown = () => {
        runtime.tunnel?.process.kill();
    };
    process.once("exit", shutdown);
    process.once("SIGINT", () => {
        shutdown();
        process.exit(0);
    });
    process.once("SIGTERM", () => {
        shutdown();
        process.exit(0);
    });
}
