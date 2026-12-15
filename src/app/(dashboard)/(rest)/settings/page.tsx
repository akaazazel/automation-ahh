import { TunnelSettings } from "@/features/tunnel/components/tunnel-settings";
import { requireAuth } from "@/lib/auth-utils";

const SettingsPage = async () => {
    await requireAuth();

    return (
        <div className="container max-w-3xl py-8 space-y-6">
            <div>
                <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
                <p className="text-sm text-muted-foreground">
                    Configure application-wide integrations and webhook tunneling.
                </p>
            </div>
            <TunnelSettings />
        </div>
    );
};

export default SettingsPage;
