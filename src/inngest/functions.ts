// src/inngest/functions.ts
import prisma from "@/lib/db";
import { inngest } from "./client";

export const helloWorld = inngest.createFunction(
    { id: "hello-world", triggers: { event: "test/hello.world" } },
    async ({ event, step }) => {
        await step.sleep("fetching", "3s");
        await step.sleep("transcribing", "2s");
        await step.sleep("feeding-ai", "3s");

        return prisma.workflow.create({
            data: {
                name: "inngest-workflow",
            },
        });
    },
);
