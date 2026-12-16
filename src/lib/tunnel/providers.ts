import { type ChildProcess, spawn } from "node:child_process";
import { bin as cloudflaredBin } from "cloudflared";
import type { TunnelSettings } from "./config";

export type TunnelProviderName = "cloudflared" | "ngrok";

export interface RunningTunnel {
    process: ChildProcess;
    /** Resolves with the public https URL once the tunnel is up. */
    url: Promise<string>;
}

interface ProviderSpec {
    command: string;
    args: (port: number, settings: TunnelSettings) => string[];
    /** Extracts the public URL from a line of process output. */
    parseUrl: (line: string) => string | null;
    /** If the provider uses a pre-configured URL instead of stdout, return it here (or throw). */
    staticUrl?: (settings: TunnelSettings) => string | null;
    /** Optional extra environment variables for the spawned process. */
    env?: (settings: TunnelSettings) => Record<string, string>;
    installHint: string;
}

const TRYCLOUDFLARE = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/i;
const NGROK_URL = /"url":"(https:\/\/[^"]+)"|url=(https:\/\/\S+)/;

const PROVIDERS: Record<TunnelProviderName, ProviderSpec> = {
    cloudflared: {
        command: cloudflaredBin || "cloudflared",
        args: (port, settings) => {
            if (
                settings.cloudflared.mode === "named" &&
                settings.cloudflared.token
            ) {
                return [
                    "tunnel",
                    "--no-autoupdate",
                    "run",
                    "--token",
                    settings.cloudflared.token,
                ];
            }
            // Quick tunnel: free, no account, random *.trycloudflare.com URL.
            return [
                "tunnel",
                "--no-autoupdate",
                "--url",
                `http://127.0.0.1:${port}`,
            ];
        },
        parseUrl: (line) => line.match(TRYCLOUDFLARE)?.[0] ?? null,
        staticUrl: (settings) => {
            if (settings.cloudflared.mode !== "named") return null;
            if (!settings.cloudflared.token) {
                throw new Error(
                    "Cloudflare tunnel token is required for named tunnel mode",
                );
            }
            if (!settings.webhookBaseUrl) {
                throw new Error(
                    "Public Webhook Base URL is required when using a named Cloudflare tunnel",
                );
            }
            return settings.webhookBaseUrl.replace(/\/+$/, "");
        },
        installHint:
            "Install cloudflared: https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/",
    },
    ngrok: {
        command: "ngrok",
        args: (port, settings) => {
            const args = [
                "http",
                `127.0.0.1:${port}`,
                "--log=stdout",
                "--log-format=json",
            ];
            if (settings.ngrok.domain) {
                args.push(`--url=https://${settings.ngrok.domain}`);
            }
            return args;
        },
        parseUrl: (line) => {
            if (!line.includes("started tunnel")) return null;
            const m = line.match(NGROK_URL);
            return m?.[1] ?? m?.[2] ?? null;
        },
        env: (settings): Record<string, string> =>
            settings.ngrok.authtoken
                ? { NGROK_AUTHTOKEN: settings.ngrok.authtoken }
                : {},
        installHint:
            "Install ngrok and set your authtoken in Tunnel Settings: https://ngrok.com/download",
    },
};

export function isProviderName(value: string): value is TunnelProviderName {
    return value in PROVIDERS;
}

export function startProvider(
    name: TunnelProviderName,
    port: number,
    settings: TunnelSettings,
    timeoutMs = 30_000,
): RunningTunnel {
    const spec = PROVIDERS[name];

    // Validate static URL before spawning if applicable (e.g. named cloudflared tunnel).
    let resolvedStaticUrl: string | null = null;
    if (spec.staticUrl) {
        resolvedStaticUrl = spec.staticUrl(settings);
    }

    const extraEnv = spec.env ? spec.env(settings) : {};
    const child = spawn(spec.command, spec.args(port, settings), {
        stdio: ["ignore", "pipe", "pipe"],
        env: { ...process.env, ...extraEnv },
    });

    const url = new Promise<string>((resolve, reject) => {
        if (resolvedStaticUrl) {
            resolve(resolvedStaticUrl);
            return;
        }

        const timer = setTimeout(
            () => reject(new Error(`${name} did not report a URL in time`)),
            timeoutMs,
        );

        const onData = (buf: Buffer) => {
            for (const line of buf.toString().split("\n")) {
                const found = spec.parseUrl(line);
                if (found) {
                    clearTimeout(timer);
                    resolve(found.replace(/\/+$/, ""));
                    return;
                }
            }
        };
        child.stdout?.on("data", onData);
        child.stderr?.on("data", onData);

        child.once("error", (err: NodeJS.ErrnoException) => {
            clearTimeout(timer);
            reject(
                err.code === "ENOENT"
                    ? new Error(`${spec.command} not found. ${spec.installHint}`)
                    : err,
            );
        });
        child.once("exit", (code) => {
            clearTimeout(timer);
            reject(new Error(`${name} exited early (code ${code})`));
        });
    });

    return { process: child, url };
}
