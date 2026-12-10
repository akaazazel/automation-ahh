"use client";

import { requireAuth } from "@/lib/auth-utils";
import { caller } from "@/trpc/server";
import { LogoutButton } from "./logout";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@/trpc/client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const Page = () => {
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const { data } = useQuery(trpc.getWorkflows.queryOptions());

    const testAI = useMutation(
        trpc.testAI.mutationOptions({
            onSuccess: () => {
                toast.success("Job queued");
            },
        }),
    );

    const create = useMutation(
        trpc.createWorkflow.mutationOptions({
            onSuccess: () => {
                toast.success("Job queued");
            },
        }),
    );

    return (
        <div className="min-h-screen min-w-screen flex items-center justify-center flex-col gap-y-6">
            {JSON.stringify(data)}
            <Button disabled={create.isPending} onClick={() => create.mutate()}>
                Create Workflow
            </Button>
            <Button disabled={create.isPending} onClick={() => testAI.mutate()}>
                Test AI
            </Button>
            <LogoutButton />
        </div>
    );
};

export default Page;
