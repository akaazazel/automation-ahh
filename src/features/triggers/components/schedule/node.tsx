"use client";

import { type NodeProps, useReactFlow } from "@xyflow/react";
import { ClockIcon } from "lucide-react";
import { memo, useState } from "react";
import { ConfigDialog } from "@/components/config-dialog";
import { BaseTriggerNode } from "../base-trigger-node";

// The scheduler only understands `cron` or `intervalMinutes`.
const toSchedule = (v: Record<string, string>) => {
    if (v.mode === "interval") return { cron: "", intervalMinutes: String(Number(v.every) * Number(v.unit)) };
    if (v.mode === "custom") return { cron: v.customCron, intervalMinutes: "" };
    const [hour, minute] = v.time.split(":").map(Number);
    return { cron: `${minute} ${hour} * * ${v.mode === "weekly" ? v.day : "*"}`, intervalMinutes: "" };
};

const describe = (d: Record<string, string | undefined>) => {
    if (d.mode === "interval") return `Every ${d.every} ${d.unit === "60" ? "hour(s)" : "minute(s)"}`;
    if (d.mode === "daily") return `Daily at ${d.time}`;
    if (d.mode === "weekly") return `Weekly at ${d.time}`;
    return d.cron || "Not configured";
};

export const ScheduleNode = memo((props: NodeProps) => {
    const [open, setOpen] = useState(false);
    const { setNodes } = useReactFlow();
    const data = props.data as Record<string, string | undefined>;

    return (
        <>
            <ConfigDialog
                open={open}
                onOpenChange={setOpen}
                title="Schedule Trigger"
                description='Set an interval in minutes OR a cron expression (cron wins). Save the workflow to activate.'
                values={data}
                fields={[
                    {
                        name: "mode", label: "Run", type: "select", defaultValue: "interval",
                        options: [
                            { value: "interval", label: "Every few minutes / hours" },
                            { value: "daily", label: "Every day" },
                            { value: "weekly", label: "Every week" },
                            { value: "custom", label: "Custom (cron)" },
                        ],
                    },
                    { name: "every", label: "Every", type: "number", defaultValue: "1", required: true, showIf: (v) => v.mode === "interval" },
                    {
                        name: "unit", label: "Unit", type: "select", defaultValue: "60", showIf: (v) => v.mode === "interval",
                        options: [{ value: "1", label: "Minutes" }, { value: "60", label: "Hours" }],
                    },
                    {
                        name: "day", label: "Day", type: "select", defaultValue: "1", showIf: (v) => v.mode === "weekly",
                        options: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map((label, i) => ({ value: String(i), label })),
                    },
                    { name: "time", label: "Time", type: "time", defaultValue: "09:00", required: true, showIf: (v) => v.mode === "daily" || v.mode === "weekly" },
                    { name: "customCron", label: "Cron expression", placeholder: "0 9 * * 1-5", required: true, help: "minute hour day month weekday", showIf: (v) => v.mode === "custom" },
                    { name: "timezone", label: "Timezone", defaultValue: Intl.DateTimeFormat().resolvedOptions().timeZone, showIf: (v) => v.mode !== "interval" },
                ]}
                onSubmit={(values) => {
                    setNodes((nodes) =>
                        nodes.map((n) => (n.id === props.id ? { ...n, data: { ...n.data, ...values, ...toSchedule(values) } } : n)),
                    );
                }}
            />
            <BaseTriggerNode
                {...props}
                icon={ClockIcon}
                name="Schedule"
                description={describe(data)}
                onSettings={() => setOpen(true)}
                onDoubleClick={() => setOpen(true)}
            />
        </>
    );
});

ScheduleNode.displayName = "ScheduleNode";
