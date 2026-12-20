"use client";

import { createId } from "@paralleldrive/cuid2";
import { useReactFlow } from "@xyflow/react";
import {
    BracesIcon,
    TerminalIcon,
    ClockIcon,
    RepeatIcon,
    ReplyIcon,
    SplitIcon,
    GitBranchIcon,
    GlobeIcon,
    MousePointerIcon,
    VariableIcon,
    WebhookIcon,
} from "lucide-react";
import React, { useCallback } from "react";
import { toast } from "sonner";
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
} from "@/components/ui/sheet";
import { NodeType } from "@/generated/prisma/enums";
import { Separator } from "./ui/separator";
import { positive } from "zod";

export type NodeTypeOption = {
    type: NodeType;
    label: string;
    description: string;
    icon: React.ComponentType<{ className?: string }> | string;
};

const triggerNodes: NodeTypeOption[] = [
    {
        type: NodeType.MANUAL_TRIGGER,
        label: "Trigger Manually",
        description: "Runs the flow on clicking a button.",
        icon: MousePointerIcon,
    },
    {
        type: NodeType.WEBHOOK,
        label: "Webhook",
        description: "Runs the flow when a URL is called.",
        icon: WebhookIcon,
    },
    {
        type: NodeType.SCHEDULE,
        label: "Schedule",
        description: "Runs the flow at a time or interval.",
        icon: ClockIcon,
    },
];

const executionNodes: NodeTypeOption[] = [
    {
        type: NodeType.HTTP_REQUEST,
        label: "HTTP Request",
        description: "Makes a HTTP request.",
        icon: GlobeIcon,
    },
    {
        type: NodeType.VARIABLE,
        label: "Variable",
        description: "Stores a value for later nodes.",
        icon: VariableIcon,
    },
    {
        type: NodeType.PARSE_JSON,
        label: "Parse JSON",
        description: "Turns a JSON string into an object.",
        icon: BracesIcon,
    },
    {
        type: NodeType.IF,
        label: "If / Else",
        description: "Branches the flow on a condition.",
        icon: GitBranchIcon,
    },
    {
        type: NodeType.SWITCH,
        label: "Switch",
        description: "Routes to one of many paths by value.",
        icon: SplitIcon,
    },
    {
        type: NodeType.LOOP,
        label: "Loop",
        description: "Processes every item in an array.",
        icon: RepeatIcon,
    },
    {
        type: NodeType.RESPOND_TO_WEBHOOK,
        label: "Respond to Webhook",
        description: "Returns a response to the webhook caller.",
        icon: ReplyIcon,
    },
    {
        type: NodeType.OUTPUT,
        label: "Output",
        description: "Prints data to the server log.",
        icon: TerminalIcon,
    },
];

const singleInstanceTriggers: Partial<Record<NodeType, string>> = {
    [NodeType.MANUAL_TRIGGER]: "manual trigger",
    [NodeType.WEBHOOK]: "webhook trigger",
    [NodeType.SCHEDULE]: "schedule trigger",
};

interface NodeSelectorProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    children: React.ReactNode;
}

export function NodeSelector({
    open,
    onOpenChange,
    children,
}: NodeSelectorProps) {
    const { setNodes, getNodes, screenToFlowPosition } = useReactFlow();
    const handleNodeSelect = useCallback(
        (selection: NodeTypeOption) => {
            const singleLabel = singleInstanceTriggers[selection.type];
            if (singleLabel) {
                const alreadyExists = getNodes().some(
                    (node) => node.type === selection.type,
                );

                if (alreadyExists) {
                    toast.error(
                        `Only one ${singleLabel} per workflow is allowed!`,
                    );
                    return;
                }
            }

            setNodes((nodes) => {
                const hasInitialTrigger = nodes.some(
                    (node) => node.type === NodeType.INITIAL,
                );

                const centerX = window.innerWidth / 2;
                const centerY = window.innerHeight / 2;

                const flowPosition = screenToFlowPosition({
                    x: centerX + (Math.random() - 0.5) * 200,
                    y: centerY + (Math.random() - 0.5) * 200,
                });

                const newNode = {
                    id: createId(),
                    data: {},
                    position: flowPosition,
                    type: selection.type,
                };

                if (hasInitialTrigger) {
                    return [newNode];
                }

                return [...nodes, newNode];
            });

            onOpenChange(false);
        },
        [setNodes, getNodes, onOpenChange, screenToFlowPosition],
    );

    return (
        <Sheet open={open} onOpenChange={onOpenChange}>
            <SheetTrigger asChild>{children}</SheetTrigger>
            <SheetContent
                side="right"
                className="w-full sm:max-w-md overflow-y-auto"
            >
                <SheetHeader>
                    <SheetTitle>Triggers</SheetTitle>
                    <SheetDescription>
                        Nodes that start the workflow .
                    </SheetDescription>
                </SheetHeader>
                <Separator />
                <div>
                    {triggerNodes.map((nodeType) => {
                        const Icon = nodeType.icon;

                        return (
                            <div
                                key={nodeType.type}
                                className="w-full justify-start h-auto py-5 px=4 rounded-none cursor-pointer border-l-2 border-transparent hover:border-l-primary"
                                onClick={() => handleNodeSelect(nodeType)}
                            >
                                <div className="flex items-center gap-6 w-full overflow-hidden pl-4">
                                    {typeof Icon === "string" ? (
                                        <img
                                            src={Icon}
                                            alt={nodeType.label}
                                            className="size-5 object-contain rounded-sm"
                                        />
                                    ) : (
                                        <Icon className="size-5" />
                                    )}
                                    <div className="flex flex-col items-start text-left">
                                        <span className="font-medium text-sm">
                                            {" "}
                                            {nodeType.label}
                                        </span>
                                        <span className="text-xs text-muted-foreground">
                                            {nodeType.description}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
                <Separator />
                <SheetHeader>
                    <SheetTitle>Execution</SheetTitle>
                    <SheetDescription>
                        Nodes that perform execution.
                    </SheetDescription>
                </SheetHeader>
                <Separator />
                <div>
                    {executionNodes.map((nodeType) => {
                        const Icon = nodeType.icon;

                        return (
                            <div
                                key={nodeType.type}
                                className="w-full justify-start h-auto py-5 px=4 rounded-none cursor-pointer border-l-2 border-transparent hover:border-l-primary"
                                onClick={() => handleNodeSelect(nodeType)}
                            >
                                <div className="flex items-center gap-6 w-full overflow-hidden pl-4">
                                    {typeof Icon === "string" ? (
                                        <img
                                            src={Icon}
                                            alt={nodeType.label}
                                            className="size-5 object-contain rounded-sm"
                                        />
                                    ) : (
                                        <Icon className="size-5" />
                                    )}
                                    <div className="flex flex-col items-start text-left">
                                        <span className="font-medium text-sm">
                                            {" "}
                                            {nodeType.label}
                                        </span>
                                        <span className="text-xs text-muted-foreground">
                                            {nodeType.description}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </SheetContent>
        </Sheet>
    );
}
