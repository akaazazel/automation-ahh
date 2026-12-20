"use client";

import { PlusIcon, XIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export type ConfigValues = Record<string, string>;

export type ConfigField = {
    name: string;
    label: string;
    type?: "text" | "number" | "time" | "textarea" | "select" | "list";
    options?: { value: string; label: string }[];
    placeholder?: string;
    help?: string;
    required?: boolean;
    defaultValue?: string;
    showIf?: (values: ConfigValues) => boolean;
};

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    description: string;
    fields: ConfigField[];
    values: Record<string, unknown>;
    onSubmit: (values: ConfigValues) => void;
}

// Editable rows, stored as one newline-separated string.
function ListInput({ value, placeholder, onChange }: { value: string; placeholder?: string; onChange: (v: string) => void }) {
    const rows = value.split("\n");
    const update = (next: string[]) => onChange(next.join("\n"));

    return (
        <div className="space-y-2">
            {rows.map((row, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: rows have no identity
                <div key={i} className="flex gap-2">
                    <Input
                        value={row}
                        placeholder={placeholder}
                        onChange={(e) => update(rows.map((r, j) => (j === i ? e.target.value : r)))}
                    />
                    <Button type="button" variant="ghost" size="icon" aria-label="Remove" onClick={() => update(rows.filter((_, j) => j !== i))}>
                        <XIcon />
                    </Button>
                </div>
            ))}
            <Button type="button" variant="outline" size="sm" onClick={() => update([...rows, ""])}>
                <PlusIcon /> Add
            </Button>
        </div>
    );
}

export function ConfigDialog({ open, onOpenChange, title, description, fields, values, onSubmit }: Props) {
    const [form, setForm] = useState<ConfigValues>({});

    // biome-ignore lint/correctness/useExhaustiveDependencies: reset only when opened
    useEffect(() => {
        if (!open) return;
        setForm(Object.fromEntries(fields.map((f) => [f.name, String(values[f.name] ?? f.defaultValue ?? "")])));
    }, [open]);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[85vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>{description}</DialogDescription>
                </DialogHeader>
                <form
                    className="space-y-4"
                    onSubmit={(e) => {
                        e.preventDefault();
                        onSubmit(form);
                        onOpenChange(false);
                    }}
                >
                    {fields
                        .filter((f) => f.showIf?.(form) ?? true)
                        .map((f) => {
                            const value = form[f.name] ?? "";
                            const set = (v: string) => setForm((prev) => ({ ...prev, [f.name]: v }));
                            const common = { id: f.name, value, placeholder: f.placeholder, required: f.required };

                            return (
                                <div key={f.name} className="space-y-1.5">
                                    <label htmlFor={f.name} className="text-sm font-medium">{f.label}</label>
                                    {f.type === "list" ? (
                                        <ListInput value={value} placeholder={f.placeholder} onChange={set} />
                                    ) : f.type === "select" ? (
                                        <select
                                            id={f.name}
                                            value={value}
                                            onChange={(e) => set(e.target.value)}
                                            className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                                        >
                                            {f.options?.map((o) => (
                                                <option key={o.value} value={o.value}>{o.label}</option>
                                            ))}
                                        </select>
                                    ) : f.type === "textarea" ? (
                                        <Textarea {...common} className="min-h-24 font-mono text-sm" onChange={(e) => set(e.target.value)} />
                                    ) : (
                                        <Input {...common} type={f.type ?? "text"} min={f.type === "number" ? 1 : undefined} onChange={(e) => set(e.target.value)} />
                                    )}
                                    {f.help && <p className="text-xs text-muted-foreground">{f.help}</p>}
                                </div>
                            );
                        })}
                    <DialogFooter>
                        <Button type="submit">Save</Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
