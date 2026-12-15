import { createTRPCRouter, protectedProcedure, baseProcedure } from "../init";
import { workflowsRouter } from "@/features/workflows/server/routers";
import { tunnelRouter } from "@/features/tunnel/server/routers";

export const appRouter = createTRPCRouter({
    workflows: workflowsRouter,
    tunnel: tunnelRouter,
});

// export type definition of API
export type AppRouter = typeof appRouter;
