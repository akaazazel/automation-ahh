import { getPublicBaseUrl, getTunnelState } from "@/lib/tunnel/manager";
import { createTRPCRouter, protectedProcedure } from "@/trpc/init";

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
});
