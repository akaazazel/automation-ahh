"use client";

import {
    EmptyView,
    EntityHeader,
    EntityPagination,
    EntitySearch,
    ErrorView,
    LoadingView,
} from "@/components/entity-component";
import {
    useCreateWorkflow,
    useSuspenseWorkflows,
} from "../hooks/use-workflows";
import { EntityContainer } from "@/components/entity-component";
import { useWorkflowsParams } from "../hooks/use-workflows-params";
import { useEntitySearch } from "../hooks/use-entity-search";

export const WorkflowsSearch = () => {
    const [params, setParams] = useWorkflowsParams();
    const { searchValue, onSearchChange } = useEntitySearch({
        params,
        setParams,
    });

    return (
        <EntitySearch
            value={searchValue}
            onChange={onSearchChange}
            placeholder="Search Workflows"
        />
    );
};

export const WorkflowsList = () => {
    const workflows = useSuspenseWorkflows();

    if (workflows.data.items.length === 0) {
        return <WorkflowsEmpty />;
    }

    return (
        <div className="flex-1 flex justify-center items-center">
            <p>{JSON.stringify(workflows.data, null, 2)}</p>
        </div>
    );
};

export const WorkflowsHeader = ({ disabled }: { disabled?: boolean }) => {
    const createWorkflow = useCreateWorkflow();

    const handleCreate = () => {
        createWorkflow.mutate(undefined, {
            onError: (error) => {
                console.error(error);
            },
        });
    };

    return (
        <>
            <EntityHeader
                title="Workflows"
                description="Create and manage workflows"
                onNew={handleCreate}
                newButtonLabel="New workflow"
                disabled={disabled}
                isCreating={createWorkflow.isPending}
            />
        </>
    );
};

export const WorkflowsPagination = () => {
    const workflows = useSuspenseWorkflows();
    const [params, setParams] = useWorkflowsParams();

    return (
        <EntityPagination
            disabled={workflows.isFetching}
            totalPages={workflows.data.totalPages}
            page={workflows.data.page}
            onPageChange={(page) => {
                setParams({ ...params, page });
            }}
        />
    );
};

export const WorkflowsContainer = ({
    children,
}: {
    children: React.ReactNode;
}) => {
    return (
        <EntityContainer
            header={<WorkflowsHeader />}
            search={<WorkflowsSearch />}
            pagination={<WorkflowsPagination />}
        >
            {children}
        </EntityContainer>
    );
};

export const WorkflowsLoading = () => {
    return <LoadingView message="Loading workflows..." />;
};

export const WorkflowsError = () => {
    return <ErrorView message="Error loading workflows!" />;
};

export const WorkflowsEmpty = () => {
    const createWorkflow = useCreateWorkflow();

    const handleCreate = () => {
        createWorkflow.mutate(undefined, {
            onError: (error) => {
                console.error(error);
            },
        });
    };

    return (
        <>
            <EmptyView
                onNew={handleCreate}
                message="You haven't created any workflows yet!"
            />
        </>
    );
};
