import { EntityContainer, EntityHeader } from "@/components/entity-component";
import { TunnelSettings } from "@/features/tunnel/components/tunnel-settings";
import { requireAuth } from "@/lib/auth-utils";

const SettingsPage = async () => {
    await requireAuth();

    return (
        <EntityContainer
            header={
                <EntityHeader
                    title="Settings"
                    description="Configure application-wide integrations and webhook tunneling."
                    newButtonLabel=""
                />
            }
        >
            <TunnelSettings />
        </EntityContainer>
    );
};

export default SettingsPage;
