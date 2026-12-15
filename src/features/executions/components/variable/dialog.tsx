"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import z from "zod";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    Form,
    FormControl,
    FormDescription,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { VARIABLE_NAME_REGEX } from "@/features/executions/lib/template";

const formSchema = z.object({
    variableName: z
        .string()
        .min(1, { message: "Variable name is required!" })
        .regex(VARIABLE_NAME_REGEX, {
            message:
                "Variable name must start with a letter or underscore and contain only letters, numbers and underscores",
        }),
    value: z.string(),
});

export type VariableFormValues = z.infer<typeof formSchema>;

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSubmit: (values: VariableFormValues) => void;
    defaultValues?: Partial<VariableFormValues>;
}

export const VariableDialog = ({
    open,
    onOpenChange,
    onSubmit,
    defaultValues = {},
}: Props) => {
    const form = useForm<VariableFormValues>({
        resolver: zodResolver(formSchema),
        defaultValues: {
            variableName: defaultValues.variableName || "",
            value: defaultValues.value || "",
        },
    });

    useEffect(() => {
        if (open) {
            form.reset({
                variableName: defaultValues.variableName || "",
                value: defaultValues.value || "",
            });
        }
    }, [open, defaultValues, form]);

    const watchName = form.watch("variableName") || "myVariable";

    const handleSubmit = (values: VariableFormValues) => {
        onSubmit(values);
        onOpenChange(false);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Variable</DialogTitle>
                    <DialogDescription>
                        Store a value that later nodes can reference.
                    </DialogDescription>
                </DialogHeader>
                <Form {...form}>
                    <form
                        onSubmit={form.handleSubmit(handleSubmit)}
                        className="space-y-8 mt-4"
                    >
                        <FormField
                            control={form.control}
                            name="variableName"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Variable Name</FormLabel>
                                    <FormControl>
                                        <Input placeholder="myVariable" {...field} />
                                    </FormControl>
                                    <FormDescription>
                                        Reference it in other nodes with{" "}
                                        {`{{${watchName}}}`}
                                    </FormDescription>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="value"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Value</FormLabel>
                                    <FormControl>
                                        <Textarea
                                            placeholder="Hello {{user.name}}"
                                            className="min-h-[100px] font-mono text-sm"
                                            {...field}
                                        />
                                    </FormControl>
                                    <FormDescription>
                                        Static text or {"{{variables}}"} from
                                        earlier nodes. Use {"{{json variable}}"}{" "}
                                        to stringify objects.
                                    </FormDescription>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <DialogFooter className="mt-4">
                            <Button type="submit">Save</Button>
                        </DialogFooter>
                    </form>
                </Form>
            </DialogContent>
        </Dialog>
    );
};
