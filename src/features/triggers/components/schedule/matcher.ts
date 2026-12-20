type ScheduleData = { intervalMinutes?: string; cron?: string; timezone?: string };

// Supports *, lists, ranges and steps. Numbers only (no JAN/MON names).
const matchField = (field: string, value: number, min: number, max: number) =>
    field.split(",").some((part) => {
        const [range, stepText] = part.split("/");
        const step = Number(stepText ?? 1);
        const [from, to] = range === "*" ? [min, max] : range.split("-").map(Number);
        const end = to ?? (stepText ? max : from);
        return value >= from && value <= end && (value - from) % step === 0;
    });

export const isDue = (data: ScheduleData, date: Date): boolean => {
    if (!data.cron?.trim()) {
        const every = Number(data.intervalMinutes);
        return Number.isInteger(every) && every > 0 && Math.floor(date.getTime() / 60000) % every === 0;
    }

    const fields = data.cron.trim().split(/\s+/);
    if (fields.length !== 5) return false;

    const parts = Object.fromEntries(
        new Intl.DateTimeFormat("en-US", {
            timeZone: data.timezone || "UTC",
            hourCycle: "h23",
            minute: "numeric",
            hour: "numeric",
            day: "numeric",
            month: "numeric",
            weekday: "short",
        })
            .formatToParts(date)
            .map((p) => [p.type, p.value]),
    );
    const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(parts.weekday);

    const [minute, hour, day, month, dow] = fields;
    const dayOk = matchField(day, Number(parts.day), 1, 31);
    const dowOk = matchField(dow, weekday, 0, 7) || (weekday === 0 && matchField(dow, 7, 0, 7));

    return (
        matchField(minute, Number(parts.minute), 0, 59) &&
        matchField(hour, Number(parts.hour), 0, 23) &&
        matchField(month, Number(parts.month), 1, 12) &&
        // Standard cron: if both day fields are restricted, either may match.
        (day !== "*" && dow !== "*" ? dayOk || dowOk : dayOk && dowOk)
    );
};
