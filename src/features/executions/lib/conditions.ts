export const CONDITION_OPERATORS = [
    { value: "equals", label: "equals", unary: false },
    { value: "not_equals", label: "does not equal", unary: false },
    { value: "contains", label: "contains", unary: false },
    { value: "not_contains", label: "does not contain", unary: false },
    { value: "starts_with", label: "starts with", unary: false },
    { value: "ends_with", label: "ends with", unary: false },
    { value: "gt", label: "is greater than", unary: false },
    { value: "gte", label: "is greater than or equal to", unary: false },
    { value: "lt", label: "is less than", unary: false },
    { value: "lte", label: "is less than or equal to", unary: false },
    { value: "is_empty", label: "is empty", unary: true },
    { value: "is_not_empty", label: "is not empty", unary: true },
    { value: "is_true", label: "is true", unary: true },
    { value: "is_false", label: "is false", unary: true },
] as const;

export type ConditionOperator = (typeof CONDITION_OPERATORS)[number]["value"];

export const CONDITION_OPERATOR_VALUES = CONDITION_OPERATORS.map(
    (op) => op.value,
) as [ConditionOperator, ...ConditionOperator[]];

export const isUnaryOperator = (operator: string): boolean =>
    CONDITION_OPERATORS.some((op) => op.value === operator && op.unary);

const toNumber = (value: string): number => {
    if (value.trim() === "") return Number.NaN;
    return Number(value);
};

/**
 * Evaluates `left <operator> right`. Both sides are already-resolved
 * strings (templates are rendered before this is called). Pure and
 * `eval`-free. Throws on numeric operators with non-numeric input so a
 * misconfigured workflow fails loudly instead of silently taking "else".
 */
export const evaluateCondition = (
    left: string,
    operator: ConditionOperator,
    right: string,
): boolean => {
    switch (operator) {
        case "equals":
            return left === right;
        case "not_equals":
            return left !== right;
        case "contains":
            return left.includes(right);
        case "not_contains":
            return !left.includes(right);
        case "starts_with":
            return left.startsWith(right);
        case "ends_with":
            return left.endsWith(right);
        case "gt":
        case "gte":
        case "lt":
        case "lte": {
            const a = toNumber(left);
            const b = toNumber(right);
            if (Number.isNaN(a) || Number.isNaN(b)) {
                throw new Error(
                    `"${operator}" needs numbers but got "${left}" and "${right}"`,
                );
            }
            if (operator === "gt") return a > b;
            if (operator === "gte") return a >= b;
            if (operator === "lt") return a < b;
            return a <= b;
        }
        case "is_empty":
            return left.trim() === "";
        case "is_not_empty":
            return left.trim() !== "";
        case "is_true":
            return left.trim().toLowerCase() === "true";
        case "is_false":
            return left.trim().toLowerCase() === "false";
        default:
            throw new Error(`Unknown operator: ${operator satisfies never}`);
    }
};
