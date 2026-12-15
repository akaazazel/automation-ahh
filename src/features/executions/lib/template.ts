import Handlebars from "handlebars";
import type { WorkflowContext } from "../types";

Handlebars.registerHelper("json", (context) => {
    return new Handlebars.SafeString(JSON.stringify(context, null, 2));
});

/**
 * Resolves a Handlebars template against the workflow context.
 * HTML escaping is disabled: these values are data, not markup, so
 * quotes and ampersands must stay intact (important for JSON).
 */
export const resolveTemplate = (
    template: string,
    context: WorkflowContext,
): string => Handlebars.compile(template, { noEscape: true })(context);

export const VARIABLE_NAME_REGEX = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
