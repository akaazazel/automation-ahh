import { z } from "zod";
import { getTunnelSettings, saveTunnelSettings } from "@/lib/tunnel/config";
import {
    getPublicBaseUrl,
    getTunnelState,
    restartTunnel,
    startTunnel,
    stopTunnel,
} from "@/lib/tunnel/manager";
import { createTRPCRouter, protectedProcedure } from "@/trpc/init";

const tunnelConfigSchema = z.object({
    provider: z.enum(["none", "cloudflared", "ngrok", "external"]),
    autoStart: z.boolean(),
    webhookBaseUrl: z.string().nullable(),
    cloudflared: z.object({
        mode: z.enum(["quick", "named"]),
        token: z.string().optional(),
    }),
    ngrok: z.object({
        authtoken: z.string().optional(),
        domain: z.string().optional(),
    }),
});

export const tunnelRouter = createTRPCRouter({
    status: protectedProcedure.query(() => {
        const state = getTunnelState();
        return {
            status: state.status,
            provider: "provider" in state ? state.provider : null,
            error: state.status === "error" ? state.error : null,
            publicBaseUrl: getPublicBaseUrl(),
        };
    }),

    getConfig: protectedProcedure.query(async () => {
        return getTunnelSettings();
    }),

    updateConfig: protectedProcedure
        .input(tunnelConfigSchema)
        .mutation(async ({ input }) => {
            const saved = await saveTunnelSettings(input);
            if (saved.provider === "none") {
                await stopTunnel();
            } else {
                await restartTunnel();
            }
            return saved;
        }),

    start: protectedProcedure.mutation(async () => {
        await startTunnel({ force: true });
        return getTunnelState();
    }),

    stop: protectedProcedure.mutation(async () => {
        await stopTunnel();
        return getTunnelState();
    }),

    restart: protectedProcedure.mutation(async () => {
        await restartTunnel();
        return getTunnelState();
    }),
});
