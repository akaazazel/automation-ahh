import { Button } from "@/components/ui/button";
import { useExecuteWorkflow } from "@/features/workflows/hooks/use-workflows";
import { FlaskConicalIcon, Loader2Icon } from "lucide-react";
import { useSetAtom } from "jotai";
import { nodeStatusesAtom } from "../store/atoms";

export const ExecuteWorkflowButton = ({
    workflowId,
}: {
    workflowId: string;
}) => {
    const executeWorkflow = useExecuteWorkflow();
    const setStatuses = useSetAtom(nodeStatusesAtom);

    const handleExecute = () => {
        setStatuses({});
        executeWorkflow.mutate({
            id: workflowId,
        });
    };

    return (
        <Button
            size="lg"
            onClick={handleExecute}
            disabled={executeWorkflow.isPending}
        >
            {executeWorkflow.isPending ? (
                <Loader2Icon className="size-4 animate-spin" />
            ) : (
                <FlaskConicalIcon className="size-4" />
            )}
            Execute Workflow
        </Button>
    );
};
