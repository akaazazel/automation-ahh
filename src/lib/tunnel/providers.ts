import { type ChildProcess, spawn } from "node:child_process";

export type TunnelProviderName = "cloudflared" | "ngrok";

export interface RunningTunnel {
    process: ChildProcess;
    /** Resolves with the public https URL once the tunnel is up. */
    url: Promise<string>;
}

interface ProviderSpec {
    command: string;
    args: (port: number, env: NodeJS.ProcessEnv) => string[];
    /** Extracts the public URL from a line of process output. */
    parseUrl: (line: string) => string | null;
    installHint: string;
}

const TRYCLOUDFLARE = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/i;
const NGROK_URL = /"url":"(https:\/\/[^"]+)"|url=(https:\/\/\S+)/;

const PROVIDERS: Record<TunnelProviderName, ProviderSpec> = {
    cloudflared: {
        command: "cloudflared",
        args: (port, env) => {
            // Named tunnel (stable URL): needs TUNNEL_CLOUDFLARED_TOKEN and WEBHOOK_BASE_URL.
            if (env.TUNNEL_CLOUDFLARED_TOKEN) {
                return [
                    "tunnel",
                    "--no-autoupdate",
                    "run",
                    "--token",
                    env.TUNNEL_CLOUDFLARED_TOKEN,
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
        installHint:
            "Install cloudflared: https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/",
    },
    ngrok: {
        command: "ngrok",
        args: (port, env) => {
            const args = [
                "http",
                `127.0.0.1:${port}`,
                "--log=stdout",
                "--log-format=json",
            ];
            if (env.TUNNEL_NGROK_DOMAIN) {
                args.push(`--url=https://${env.TUNNEL_NGROK_DOMAIN}`);
            }
            return args;
        },
        parseUrl: (line) => {
            if (!line.includes("started tunnel")) return null;
            const m = line.match(NGROK_URL);
            return m?.[1] ?? m?.[2] ?? null;
        },
        installHint:
            "Install ngrok and run `ngrok config add-authtoken <token>`: https://ngrok.com/download",
    },
};

export function isProviderName(value: string): value is TunnelProviderName {
    return value in PROVIDERS;
}

export function startProvider(
    name: TunnelProviderName,
    port: number,
    env: NodeJS.ProcessEnv = process.env,
    timeoutMs = 30_000,
): RunningTunnel {
    const spec = PROVIDERS[name];
    const child = spawn(spec.command, spec.args(port, env), {
        stdio: ["ignore", "pipe", "pipe"],
    });

    const url = new Promise<string>((resolve, reject) => {
        // Named Cloudflare tunnels never print their URL: use the configured one.
        if (name === "cloudflared" && env.TUNNEL_CLOUDFLARED_TOKEN) {
            if (env.WEBHOOK_BASE_URL) {
                resolve(env.WEBHOOK_BASE_URL.replace(/\/+$/, ""));
            } else {
                reject(
                    new Error(
                        "WEBHOOK_BASE_URL must be set when using TUNNEL_CLOUDFLARED_TOKEN",
                    ),
                );
            }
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
