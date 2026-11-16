const TINTS = ["#FBE7A6", "#CFE6F2", "#E6DBF5", "#F8D9C6", "#DCEFC6"];

/** Stable pastel per category, so the same category always gets the same tile colour. */
export function tintFor(categoryId: number | null): string {
    return TINTS[(categoryId ?? 0) % TINTS.length];
}

export function shortDate(iso: string): string {
    // Date-only strings ("2026-11-13") parse as UTC midnight; pin them to local noon so the day doesn't shift.
    const d = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T12:00:00`) : new Date(iso);
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export type ClaimState = "idle" | "sending" | "error";
