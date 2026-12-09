import { Button } from "@/components/ui/button";
import { requireAuth } from "@/lib/auth-utils";
import { caller } from "@/trpc/server";
import { LogoutButton } from "./logout";

const Page = async () => {
    await requireAuth();

    const data = await caller.getUsers();

    return (
        <div>
            {JSON.stringify(data)}
            <LogoutButton />
        </div>
    );
};

export default Page;
