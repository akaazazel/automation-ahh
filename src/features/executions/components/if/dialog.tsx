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
import {
    NativeSelect,
    NativeSelectOption,
} from "@/components/ui/native-select";
import {
    CONDITION_OPERATOR_VALUES,
    CONDITION_OPERATORS,
    isUnaryOperator,
} from "@/features/executions/lib/conditions";

const formSchema = z.object({
    left: z.string().min(1, { message: "Value to check is required!" }),
    operator: z.enum(CONDITION_OPERATOR_VALUES),
    right: z.string(),
});

export type IfFormValues = z.infer<typeof formSchema>;

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSubmit: (values: IfFormValues) => void;
    defaultValues?: Partial<IfFormValues>;
}

export const IfDialog = ({
    open,
    onOpenChange,
    onSubmit,
    defaultValues = {},
}: Props) => {
    const form = useForm<IfFormValues>({
        resolver: zodResolver(formSchema),
        defaultValues: {
            left: defaultValues.left || "",
            operator: defaultValues.operator || "equals",
            right: defaultValues.right || "",
        },
    });

    useEffect(() => {
        if (open) {
            form.reset({
                left: defaultValues.left || "",
                operator: defaultValues.operator || "equals",
                right: defaultValues.right || "",
            });
        }
    }, [open, defaultValues, form]);

    const watchOperator = form.watch("operator");
    const needsRight = !isUnaryOperator(watchOperator);

    const handleSubmit = (values: IfFormValues) => {
        onSubmit({ ...values, right: needsRight ? values.right : "" });
        onOpenChange(false);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>If / Else</DialogTitle>
                    <DialogDescription>
                        Send the flow down the <b>true</b> or <b>false</b>{" "}
                        output depending on a condition.
                    </DialogDescription>
                </DialogHeader>
                <Form {...form}>
                    <form
                        onSubmit={form.handleSubmit(handleSubmit)}
                        className="space-y-6 mt-4"
                    >
                        <FormField
                            control={form.control}
                            name="left"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Value</FormLabel>
                                    <FormControl>
                                        <Input
                                            placeholder="{{response.status}}"
                                            className="font-mono text-sm"
                                            {...field}
                                        />
                                    </FormControl>
                                    <FormDescription>
                                        Static text or {"{{variables}}"} from
                                        earlier nodes.
                                    </FormDescription>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="operator"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Condition</FormLabel>
                                    <FormControl>
                                        <NativeSelect
                                            className="w-full"
                                            {...field}
                                        >
                                            {CONDITION_OPERATORS.map((op) => (
                                                <NativeSelectOption
                                                    key={op.value}
                                                    value={op.value}
                                                >
                                                    {op.label}
                                                </NativeSelectOption>
                                            ))}
                                        </NativeSelect>
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        {needsRight && (
                            <FormField
                                control={form.control}
                                name="right"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Compare to</FormLabel>
                                        <FormControl>
                                            <Input
                                                placeholder="200"
                                                className="font-mono text-sm"
                                                {...field}
                                            />
                                        </FormControl>
                                        <FormDescription>
                                            Number comparisons need both sides
                                            to be numbers.
                                        </FormDescription>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                        )}
                        <DialogFooter className="mt-4">
                            <Button type="submit">Save</Button>
                        </DialogFooter>
                    </form>
                </Form>
            </DialogContent>
        </Dialog>
    );
};
