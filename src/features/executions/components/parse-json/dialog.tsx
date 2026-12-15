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
    source: z.string().min(1, { message: "Source is required!" }),
});

export type ParseJsonFormValues = z.infer<typeof formSchema>;

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSubmit: (values: ParseJsonFormValues) => void;
    defaultValues?: Partial<ParseJsonFormValues>;
}

export const ParseJsonDialog = ({
    open,
    onOpenChange,
    onSubmit,
    defaultValues = {},
}: Props) => {
    const form = useForm<ParseJsonFormValues>({
        resolver: zodResolver(formSchema),
        defaultValues: {
            variableName: defaultValues.variableName || "",
            source: defaultValues.source || "",
        },
    });

    useEffect(() => {
        if (open) {
            form.reset({
                variableName: defaultValues.variableName || "",
                source: defaultValues.source || "",
            });
        }
    }, [open, defaultValues, form]);

    const watchName = form.watch("variableName") || "parsed";

    const handleSubmit = (values: ParseJsonFormValues) => {
        onSubmit(values);
        onOpenChange(false);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Parse JSON</DialogTitle>
                    <DialogDescription>
                        Turn a JSON string into an object you can use in later
                        nodes.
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
                                        <Input placeholder="parsed" {...field} />
                                    </FormControl>
                                    <FormDescription>
                                        Access fields with{" "}
                                        {`{{${watchName}.someField}}`}
                                    </FormDescription>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="source"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>JSON Source</FormLabel>
                                    <FormControl>
                                        <Textarea
                                            placeholder="{{webhook.body.payload}}"
                                            className="min-h-[100px] font-mono text-sm"
                                            {...field}
                                        />
                                    </FormControl>
                                    <FormDescription>
                                        A {"{{variable}}"} holding a JSON string,
                                        or inline JSON text.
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
