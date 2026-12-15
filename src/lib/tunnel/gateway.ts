import http from "node:http";

// Only these paths are ever reachable through the public tunnel.
const WEBHOOK_PATH = /^\/api\/webhooks\/[A-Za-z0-9_-]+\/?$/;
const ALLOWED_METHODS = new Set(["GET", "POST"]);
const MAX_BODY_BYTES = 5 * 1024 * 1024;

export interface Gateway {
    port: number;
    close: () => Promise<void>;
}

/**
 * Tiny reverse proxy that sits between the tunnel and the Next.js server.
 * Tunnelling the app directly would expose the dashboard, auth and tRPC to the
 * internet, so the tunnel points here and only webhook URLs are forwarded.
 */
export async function startGateway(targetPort: number): Promise<Gateway> {
    const server = http.createServer((req, res) => {
        const url = new URL(req.url ?? "/", "http://gateway.local");

        if (!WEBHOOK_PATH.test(url.pathname)) {
            res.writeHead(404, { "content-type": "application/json" });
            res.end(JSON.stringify({ error: "Not found" }));
            return;
        }

        if (!ALLOWED_METHODS.has(req.method ?? "")) {
            res.writeHead(405, { allow: "GET, POST" });
            res.end();
            return;
        }

        const declared = Number(req.headers["content-length"] ?? 0);
        if (declared > MAX_BODY_BYTES) {
            res.writeHead(413);
            res.end();
            return;
        }

        const upstream = http.request(
            {
                host: "127.0.0.1",
                port: targetPort,
                method: req.method,
                path: `${url.pathname}${url.search}`,
                headers: { ...req.headers, host: `localhost:${targetPort}` },
            },
            (upstreamRes) => {
                res.writeHead(upstreamRes.statusCode ?? 502, upstreamRes.headers);
                upstreamRes.pipe(res);
            },
        );

        let received = 0;
        req.on("data", (chunk: Buffer) => {
            received += chunk.length;
            if (received > MAX_BODY_BYTES) {
                upstream.destroy();
                if (!res.headersSent) res.writeHead(413);
                res.end();
                req.destroy();
            }
        });

        upstream.on("error", () => {
            if (!res.headersSent) {
                res.writeHead(502, { "content-type": "application/json" });
            }
            res.end(JSON.stringify({ error: "App is not reachable" }));
        });

        req.pipe(upstream);
    });

    await new Promise<void>((resolve, reject) => {
        server.once("error", reject);
        // Port 0 = pick any free port; bind to loopback only.
        server.listen(0, "127.0.0.1", () => resolve());
    });

    const address = server.address();
    if (!address || typeof address === "string") {
        throw new Error("Tunnel gateway failed to bind");
    }

    return {
        port: address.port,
        close: () =>
            new Promise<void>((resolve) => {
                server.close(() => resolve());
                server.closeAllConnections?.();
            }),
    };
}
