import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/trpc/client";

/** Polls while the tunnel is still starting so the URL appears on its own. */
export const useTunnelStatus = () => {
    const trpc = useTRPC();
    return useQuery({
        ...trpc.tunnel.status.queryOptions(),
        refetchInterval: (query) =>
            query.state.data?.status === "starting" ? 1500 : false,
    });
};
