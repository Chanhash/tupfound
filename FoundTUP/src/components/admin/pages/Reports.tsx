import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { api } from "../../../lib/api";
import { shortDate, tintFor } from "../../home/utils";

type ReportType = "lost" | "found";

type AdminReport = {
    id: number;
    name: string;
    type: ReportType;
    location: string | null;
    description: string | null;
    occurred_on: string | null;
    category_id: number | null;
    held_at: "desk" | "reporter" | null;
    created_at: string;
    reported_by: string | null;
    category: string | null;
    reporter: string;
};

const LIMIT = 50;
const TYPE_STYLE: Record<ReportType, { label: string; color: string }> = {
    lost: { label: "Lost", color: "#F8D9C6" },
    found: { label: "Found", color: "#DCEFC6" },
};

function timeAgo(iso: string): string {
    const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
    if (!Number.isFinite(minutes) || minutes < 1) return "just now";
    if (minutes < 60) return `${minutes} min ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} hr${hours === 1 ? "" : "s"} ago`;
    const days = Math.floor(hours / 24);
    return `${days} day${days === 1 ? "" : "s"} ago`;
}

function reportedDate(iso: string): string {
    return new Date(iso).toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
    });
}

function ReportIcon({ path }: { path: "reject" | "accept" }) {
    return path === "accept" ? (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m5 12.5 4.5 4.5L19 7.5" />
        </svg>
    ) : (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
            <path d="m6 6 12 12M18 6 6 18" />
        </svg>
    );
}

export default function AdminReports() {
    const [reports, setReports] = useState<AdminReport[] | null>(null);
    const [total, setTotal] = useState(0);
    const [selectedId, setSelectedId] = useState<number | null>(null);
    const [classification, setClassification] = useState<ReportType | null>(null);
    const [note, setNote] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        api<{ items: AdminReport[]; total: number }>(`/admin/reports?limit=${LIMIT}`)
            .then(({ items, total: waiting }) => {
                if (cancelled) return;
                setReports(items);
                setTotal(waiting);
                setSelectedId(items[0]?.id ?? null);
                setClassification(items[0]?.type ?? null);
                setError(null);
            })
            .catch((e: Error) => {
                if (!cancelled) setError(e.message);
            });
        return () => { cancelled = true; };
    }, []);

    const selected = reports?.find((report) => report.id === selectedId) ?? null;

    function selectReport(report: AdminReport) {
        setSelectedId(report.id);
        setClassification(report.type);
        setNote("");
        setError(null);
    }

    async function review(action: "approve" | "reject") {
        if (!selected) return;
        setBusy(true);
        setError(null);
        try {
            const body = action === "approve"
                ? {
                    action,
                    type: classification ?? selected.type,
                    ...(note.trim() ? { note: note.trim() } : {}),
                }
                : { action };
            await api<void>(`/admin/reports/${selected.id}/review`, { method: "POST", body });
            const remaining = (reports ?? []).filter((report) => report.id !== selected.id);
            setReports(remaining);
            setTotal((count) => Math.max(0, count - 1));
            setSelectedId(remaining[0]?.id ?? null);
            setClassification(remaining[0]?.type ?? null);
            setNote("");
            window.dispatchEvent(new Event("findly:reports-updated"));
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="grid min-h-screen grid-cols-1 content-start gap-5 p-7 font-bricolage md:p-8 xl:grid-cols-[320px_minmax(0,1fr)] xl:p-10">
            <header className="flex flex-wrap items-end justify-between gap-4 xl:col-span-2">
                <div>
                    <p className="-rotate-1 pb-1 font-gaegu text-2xl font-bold text-[#5E9440]">fresh eggs in the nest, check each one</p>
                    <h1 className="text-5xl font-extrabold">Report reviews</h1>
                </div>
                <p className="rounded-full border-2 border-[#23261C] bg-[#FBE7A6] px-4 py-2 font-nunito font-extrabold">
                    {total} waiting
                </p>
            </header>

            <section className="flex min-h-[420px] flex-col rounded-3xl border-2 border-[#23261C] bg-[#FFFDF6] p-4 shadow-[4px_4px_0_#23261C] sm:p-5" aria-label="Report queue">
                <div className="mb-3 flex items-baseline justify-between">
                    <h2 className="font-bricolage text-2xl font-extrabold underline decoration-2 underline-offset-4">Queue</h2>
                    <span className="font-nunito text-sm font-bold text-[#5B5A4A]">{total} waiting</span>
                </div>

                {error && reports === null && <p role="alert" className="font-nunito text-sm text-red-800">Couldn't load reports: {error}</p>}

                <div className="flex flex-col gap-2 overflow-y-auto">
                    {reports === null && !error && Array.from({ length: 5 }, (_, index) => (
                        <div key={index} className="h-16 animate-pulse rounded-xl border-2 border-[#E2DBC4] bg-[#F3EEDF]" />
                    ))}
                    <AnimatePresence initial={false}>
                        {reports?.map((report, index) => {
                            const active = selectedId === report.id;
                            return (
                                <motion.button
                                    key={report.id}
                                    type="button"
                                    layout
                                    initial={{ opacity: 0, y: 6 }}
                                    animate={{ opacity: 1, y: 0, transition: { delay: index * 0.025 } }}
                                    exit={{ opacity: 0, x: -18 }}
                                    onClick={() => selectReport(report)}
                                    aria-current={active ? "true" : undefined}
                                    className={`flex w-full items-center gap-2.5 rounded-xl border-2 px-2.5 py-2 text-left transition hover:-translate-y-0.5 sm:gap-3 ${active ? "border-[#23261C] bg-[#FBE7A6] shadow-[2px_2px_0_#23261C]" : "border-[#E2DBC4] bg-[#FFFDF6] hover:border-[#9B957E]"}`}
                                >
                                    <span
                                        aria-hidden="true"
                                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border-2 border-[#23261C] font-bricolage text-base font-extrabold"
                                        style={{ backgroundColor: tintFor(report.category_id) }}
                                    >
                                        {report.name.charAt(0).toUpperCase()}
                                    </span>
                                    <div className="min-w-0 flex-col">
                                        <p className="block truncate font-nunito text-sm font-extrabold">{report.name}</p>
                                        <div className="block truncate font-nunito text-xs text-[#5B5A4A]">
                                            <p>{report.reporter}</p>
                                            <p>{timeAgo(report.created_at)}</p>
                                        </div>
                                    </div>
                                    <span className="shrink-0 rounded-full border-2 border-[#23261C] bg-[#FBE7A6] px-2 py-0.5 font-nunito text-[11px] font-extrabold">Pending</span>
                                </motion.button>
                            );
                        })}
                    </AnimatePresence>
                    {reports?.length === 0 && !error && (
                        <div className="flex flex-1 flex-col items-center justify-center py-16 text-center text-[#5B5A4A]">
                            <p className="font-nunito font-extrabold">All caught up</p>
                            <p className="font-gaegu text-xl font-bold">the nest is empty for now</p>
                        </div>
                    )}
                    {error && reports !== null && <p role="alert" className="font-nunito text-sm text-red-800">{error}</p>}
                </div>
            </section>

            <section className="min-h-[420px] rounded-3xl border-2 border-[#23261C] bg-[#FFFDF6] p-4 shadow-[4px_4px_0_#23261C] sm:p-5 md:p-6" aria-label="Selected report">
                {selected ? (
                    <>
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[145px_minmax(0,1fr)]">
                            <div className="flex aspect-square max-h-40 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#C9C0A2] bg-[#F3EEDF] text-[#777568]">
                                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <rect x="3" y="3" width="18" height="18" rx="3" />
                                    <circle cx="8.5" cy="8.5" r="1.5" />
                                    <path d="m21 15-5-5L5 21" />
                                </svg>
                                <span className="font-nunito text-xs font-bold">No item photo attached</span>
                            </div>
                            <div className="min-w-0">
                                <p className="mb-1 font-nunito text-xs font-extrabold text-[#5B5A4A]">#RP-{String(selected.id).padStart(4, "0")}</p>
                                <h2 className="font-bricolage text-3xl font-extrabold">{selected.name}</h2>
                                <p className="mt-2 whitespace-pre-wrap font-nunito text-sm leading-relaxed text-[#3A3B30]">
                                    {selected.description || "No description provided."}
                                </p>
                            </div>
                        </div>

                        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                            {[
                                ["Reported by", selected.reporter],
                                ["Category", selected.category ?? "Uncategorized"],
                                ["Where", selected.location ?? "Not specified"],
                                ["When", selected.occurred_on ? shortDate(selected.occurred_on) : reportedDate(selected.created_at)],
                            ].map(([label, value]) => (
                                <div key={label} className="rounded-xl bg-[#F3EEDF] px-3 py-2">
                                    <p className="font-nunito text-xs font-extrabold text-[#5B5A4A]">{label}</p>
                                    <p className="font-nunito text-sm font-extrabold">{value}</p>
                                </div>
                            ))}
                        </div>

                        <div className="mt-4">
                            <p className="mb-2 font-nunito text-sm font-extrabold">Classify as</p>
                            <div className="flex flex-wrap gap-2">
                                {(["lost", "found"] as const).map((type) => {
                                    const active = classification === type;
                                    return (
                                        <button
                                            key={type}
                                            type="button"
                                            aria-pressed={active}
                                            onClick={() => setClassification(type)}
                                            className={`rounded-xl border-2 border-[#23261C] px-4 py-2 font-nunito text-sm font-extrabold transition hover:-translate-y-0.5 ${active ? "bg-[#DCEFC6] shadow-[2px_2px_0_#23261C]" : "bg-[#FFFDF6]"}`}
                                        >
                                            Registered {type}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <label className="mt-4 flex flex-col gap-1.5 font-nunito text-sm font-extrabold">
                            Note to reporter (optional)
                            <textarea
                                rows={3}
                                maxLength={500}
                                value={note}
                                onChange={(event) => setNote(event.target.value)}
                                placeholder="e.g. Please bring a valid ID when claiming."
                                className="resize-y rounded-xl border-2 border-[#23261C] bg-[#FFFDF6] px-3 py-2 text-sm font-medium"
                            />
                            <span className="text-xs font-medium text-[#5B5A4A]">Saved with the report; no message is sent automatically.</span>
                        </label>

                        {selected.held_at && (
                            <p className="mt-2 font-nunito text-xs text-[#5B5A4A]">
                                Found item held {selected.held_at === "desk" ? "at the front desk" : "by the reporter"}.
                            </p>
                        )}
                        {error && <p role="alert" className="mt-3 font-nunito text-sm font-bold text-red-800">{error}</p>}

                        <footer className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t-2 border-dashed border-[#E2DBC4] pt-3">
                            <p className="font-gaegu text-lg font-bold text-[#5B5A4A]">reported by {selected.reporter} · awaiting your call</p>
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    onClick={() => review("reject")}
                                    disabled={busy}
                                    className="inline-flex h-11 items-center gap-2 rounded-xl border-2 border-[#23261C] bg-[#F8D9C6] px-4 font-nunito text-sm font-extrabold shadow-[2px_2px_0_#23261C] disabled:opacity-50"
                                >
                                    <ReportIcon path="reject" />
                                    Reject
                                </button>
                                <button
                                    type="button"
                                    onClick={() => review("approve")}
                                    disabled={busy || !classification}
                                    className="inline-flex h-11 items-center gap-2 rounded-xl border-2 border-[#23261C] bg-[#5E9440] px-4 font-nunito text-sm font-extrabold text-white shadow-[3px_3px_0_#23261C] disabled:opacity-50"
                                >
                                    <ReportIcon path="accept" />
                                    {busy ? "Saving..." : "Accept & register"}
                                </button>
                            </div>
                        </footer>
                    </>
                ) : (
                    <div className="flex min-h-[380px] flex-col items-center justify-center text-center text-[#5B5A4A]">
                        <p className="font-nunito font-extrabold">{error && reports === null ? "Couldn't open the nest" : reports === null ? "Loading the nest..." : "No report selected"}</p>
                        <p className="font-gaegu text-xl font-bold">
                            {error && reports === null ? "Refresh the page and try again." : reports?.length ? "Choose an egg from the queue to review it." : "Every report has been reviewed."}
                        </p>
                    </div>
                )}
            </section>
        </div>
    );
}
