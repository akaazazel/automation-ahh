import prisma from "@/lib/db";

export type TunnelProviderType = "none" | "cloudflared" | "ngrok" | "external";

export interface CloudflaredConfig {
    mode: "quick" | "named";
    token?: string;
}

export interface NgrokConfig {
    authtoken?: string;
    domain?: string;
}

export interface TunnelSettings {
    provider: TunnelProviderType;
    autoStart: boolean;
    webhookBaseUrl: string | null;
    cloudflared: CloudflaredConfig;
    ngrok: NgrokConfig;
}

interface StoredConfigJson {
    cloudflared?: Partial<CloudflaredConfig>;
    ngrok?: Partial<NgrokConfig>;
}

const VALID_PROVIDERS = new Set<TunnelProviderType>([
    "none",
    "cloudflared",
    "ngrok",
    "external",
]);

function normalizeProvider(raw?: string | null): TunnelProviderType {
    const val = raw?.trim().toLowerCase() as TunnelProviderType | undefined;
    return val && VALID_PROVIDERS.has(val) ? val : "none";
}

function getEnvFallbackSettings(): TunnelSettings {
    const envProvider = normalizeProvider(process.env.TUNNEL_PROVIDER);
    const webhookBaseUrl = process.env.WEBHOOK_BASE_URL?.trim() || null;
    const cloudflaredToken = process.env.TUNNEL_CLOUDFLARED_TOKEN?.trim() || undefined;
    const ngrokAuthtoken = process.env.NGROK_AUTHTOKEN?.trim() || undefined;
    const ngrokDomain = process.env.TUNNEL_NGROK_DOMAIN?.trim() || undefined;

    const provider: TunnelProviderType =
        envProvider !== "none"
            ? envProvider
            : webhookBaseUrl
              ? "external"
              : "none";

    return {
        provider,
        autoStart: true,
        webhookBaseUrl,
        cloudflared: {
            mode: cloudflaredToken ? "named" : "quick",
            token: cloudflaredToken,
        },
        ngrok: {
            authtoken: ngrokAuthtoken,
            domain: ngrokDomain,
        },
    };
}

export async function getTunnelSettings(): Promise<TunnelSettings> {
    try {
        const record = await prisma.tunnelConfig.findUnique({
            where: { id: "default" },
        });

        if (!record) {
            return getEnvFallbackSettings();
        }

        const json = (record.config ?? {}) as StoredConfigJson;
        return {
            provider: normalizeProvider(record.provider),
            autoStart: record.autoStart,
            webhookBaseUrl: record.webhookBaseUrl?.trim() || null,
            cloudflared: {
                mode: json.cloudflared?.mode === "named" ? "named" : "quick",
                token: json.cloudflared?.token?.trim() || undefined,
            },
            ngrok: {
                authtoken: json.ngrok?.authtoken?.trim() || undefined,
                domain: json.ngrok?.domain?.trim() || undefined,
            },
        };
    } catch {
        // Fallback to env if DB is not yet migrated or unreachable during early boot.
        return getEnvFallbackSettings();
    }
}

export async function saveTunnelSettings(
    settings: TunnelSettings,
): Promise<TunnelSettings> {
    const normalizedUrl = settings.webhookBaseUrl?.trim().replace(/\/+$/, "") || null;
    const configPayload: StoredConfigJson = {
        cloudflared: {
            mode: settings.cloudflared.mode,
            token: settings.cloudflared.token?.trim() || undefined,
        },
        ngrok: {
            authtoken: settings.ngrok.authtoken?.trim() || undefined,
            domain: settings.ngrok.domain?.trim() || undefined,
        },
    };

    await prisma.tunnelConfig.upsert({
        where: { id: "default" },
        create: {
            id: "default",
            provider: settings.provider,
            autoStart: settings.autoStart,
            webhookBaseUrl: normalizedUrl,
            config: configPayload as object,
        },
        update: {
            provider: settings.provider,
            autoStart: settings.autoStart,
            webhookBaseUrl: normalizedUrl,
            config: configPayload as object,
        },
    });

    return {
        ...settings,
        webhookBaseUrl: normalizedUrl,
    };
}
