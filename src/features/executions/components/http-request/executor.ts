import type { NodeExecutor } from "@/features/executions/types";
import { NonRetriableError } from "inngest";
import ky, { type Options as KyOptions } from "ky";
import Handlebars from "handlebars";
import { resolveTemplate } from "@/features/executions/lib/template";

Handlebars.registerHelper("json", (context) => {
    const jsonString = JSON.stringify(context, null, 2);
    const safeString = new Handlebars.SafeString(jsonString);

    return safeString;
});

type HttpRequestData = {
    variableName: string;
    endpoint: string;
    method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
    body?: string;
};

export const httpRequestExecutor: NodeExecutor<HttpRequestData> = async ({
    data,
    nodeId,
    context,
    step,
}) => {
    // TODO: publish loading

    if (!data.endpoint) {
        throw new NonRetriableError(
            "HTTP Request node: No endpoint configured!",
        );
    }

    if (!data.variableName) {
        throw new NonRetriableError(
            "HTTP Request node: No variable name configured!",
        );
    }

    if (!data.method) {
        throw new NonRetriableError(
            "HTTP Request node: No method is configured!",
        );
    }

    const result = await step.run("http-request", async () => {
        const endpoint = resolveTemplate(data.endpoint, context);
        const method = data.method;

        const options: KyOptions = { method };

        if (["POST", "PUT", "PATCH"].includes(method)) {
            const resolved = resolveTemplate(data.body || "{}", context);
            console.log("BODY: ", resolved);
            JSON.parse(resolved);

            options.body = resolved;
            options.headers = {
                "Content-Type": "application/json",
            };
        }

        const response = await ky(endpoint, options);
        const contentType = response.headers.get("content-type");
        const responseData = contentType?.includes("application/json")
            ? await response.json()
            : await response.text();

        const responsePayload = {
            httpResponse: {
                status: response.status,
                statusText: response.statusText,
                data: responseData,
            },
        };

        return {
            ...context,
            [data.variableName]: responsePayload,
        };
    });

    // TODO: publish success

    return result;
};
