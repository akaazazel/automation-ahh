export const parseCases = (cases?: string): string[] => [
    ...new Set((cases ?? "").split("\n").map((c) => c.trim()).filter(Boolean)),
];
