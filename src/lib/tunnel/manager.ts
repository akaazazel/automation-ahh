import { getTunnelSettings, type TunnelProviderType } from "./config";
import { startGateway, type Gateway } from "./gateway";
import {
    isProviderName,
    type RunningTunnel,
    startProvider,
} from "./providers";

export type TunnelState =
    | { status: "disabled" }
    | { status: "starting"; provider: TunnelProviderType }
    | { status: "ready"; provider: TunnelProviderType; url: string }
    | { status: "error"; provider: TunnelProviderType; error: string };

interface Runtime {
    state: TunnelState;
    gateway?: Gateway;
    tunnel?: RunningTunnel;
    started: boolean;
    shutdownHooked: boolean;
}

// Survive dev-mode module reloads: keep one tunnel per server process.
const g = globalThis as typeof globalThis & { __tunnelRuntime?: Runtime };
const runtime: Runtime = (g.__tunnelRuntime ??= {
    state: { status: "disabled" },
    started: false,
    shutdownHooked: false,
});

export function getTunnelState(): TunnelState {
    return runtime.state;
}

/** Public base URL for webhooks, or null when none is configured. */
export function getPublicBaseUrl(): string | null {
    if (runtime.state.status === "ready") {
        return runtime.state.url;
    }
    if (process.env.WEBHOOK_BASE_URL) {
        return process.env.WEBHOOK_BASE_URL.replace(/\/+$/, "");
    }
    return null;
}

export async function stopTunnel() {
    runtime.tunnel?.process.kill();
    await runtime.gateway?.close();
    runtime.tunnel = undefined;
    runtime.gateway = undefined;
    runtime.started = false;
    runtime.state = { status: "disabled" };
}

export async function restartTunnel() {
    await stopTunnel();
    await startTunnel({ force: true });
}

export async function startTunnel(options?: { force?: boolean }) {
    if (runtime.started) return;

    const settings = await getTunnelSettings();
    if (!options?.force && !settings.autoStart) {
        runtime.state = { status: "disabled" };
        return;
    }

    const provider = settings.provider;
    if (provider === "none") {
        runtime.state = { status: "disabled" };
        return;
    }

    runtime.started = true;

    // External / cloud-deployed mode: no local tunnel process needed.
    if (provider === "external") {
        if (settings.webhookBaseUrl) {
            const url = settings.webhookBaseUrl.replace(/\/+$/, "");
            runtime.state = { status: "ready", provider: "external", url };
            console.log(`[tunnel] external URL ready — webhooks: ${url}/api/webhooks/<workflowId>`);
        } else {
            runtime.state = {
                status: "error",
                provider: "external",
                error: "Public Webhook Base URL is required for external mode.",
            };
        }
        return;
    }

    if (!isProviderName(provider)) {
        console.error(`[tunnel] Unknown tunnel provider "${provider}".`);
        runtime.started = false;
        return;
    }

    runtime.state = { status: "starting", provider };

    const fail = (error: string) => {
        console.error(`[tunnel] ${error}`);
        runtime.state = { status: "error", provider, error };
    };

    try {
        const appPort = Number(process.env.PORT ?? 3000);
        runtime.gateway = await startGateway(appPort);
        runtime.tunnel = startProvider(provider, runtime.gateway.port, settings);

        const url = await runtime.tunnel.url;
        runtime.state = { status: "ready", provider, url };
        console.log(`[tunnel] ${provider} ready — webhooks: ${url}/api/webhooks/<workflowId>`);

        // If the tunnel dies later, surface it instead of showing a dead URL.
        runtime.tunnel.process.once("exit", (code) => {
            if (runtime.state.status === "ready") {
                fail(`${provider} exited unexpectedly (code ${code})`);
            }
        });
    } catch (err) {
        fail(err instanceof Error ? err.message : String(err));
        runtime.tunnel?.process.kill();
        await runtime.gateway?.close();
        runtime.tunnel = undefined;
        runtime.gateway = undefined;
        runtime.started = false;
    }

    if (!runtime.shutdownHooked) {
        runtime.shutdownHooked = true;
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
}
