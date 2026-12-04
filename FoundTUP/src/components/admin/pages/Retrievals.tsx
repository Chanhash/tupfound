import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { api } from "../../../lib/api";
import type { RetrievalRequest, RetrievalStatus } from "../../../types";

type ActiveStatus = Exclude<RetrievalStatus, "rejected">;

const COLUMNS: {
    status: ActiveStatus;
    title: string;
    color: string;
    next?: ActiveStatus;
    action?: string;
}[] = [
    { status: "pending", title: "Pending", color: "#FBE7A6", next: "verifying", action: "Start verifying" },
    { status: "verifying", title: "Verifying", color: "#CFE6F2", next: "ready", action: "Mark ready" },
    { status: "ready", title: "Ready for pickup", color: "#E4DAF5", next: "retrieved", action: "Mark retrieved" },
    { status: "retrieved", title: "Retrieved", color: "#DCEFC6" },
];

function requestDate(iso: string): string {
    return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function initials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    return parts.slice(0, 2).map((part) => part[0].toUpperCase()).join("") || "?";
}

function RejectIcon() {
    return (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
            <path d="m6 6 12 12M18 6 6 18" />
        </svg>
    );
}

export default function AdminRetrievals() {
    const [requests, setRequests] = useState<RetrievalRequest[] | null>(null);
    const [rejectedThisWeek, setRejectedThisWeek] = useState(0);
    const [busy, setBusy] = useState<Set<number>>(new Set());
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        api<{ requests: RetrievalRequest[]; rejectedThisWeek: number }>("/admin/retrievals?limit=100")
            .then((result) => {
                if (cancelled) return;
                setRequests(result.requests);
                setRejectedThisWeek(result.rejectedThisWeek);
                setError(null);
            })
            .catch((e: Error) => {
                if (!cancelled) {
                    setRequests([]);
                    setError(e.message);
                }
            });
        return () => { cancelled = true; };
    }, []);

    async function moveRequest(request: RetrievalRequest, status: RetrievalStatus) {
        setBusy((current) => new Set(current).add(request.id));
        setError(null);
        try {
            await api<void>(`/admin/retrievals/${request.id}/status`, {
                method: "PATCH",
                body: { status },
            });
            if (status === "rejected") {
                setRequests((current) => current?.filter((item) => item.id !== request.id) ?? []);
                setRejectedThisWeek((count) => count + 1);
            } else {
                setRequests((current) => current?.map((item) => item.id === request.id ? { ...item, status } : item) ?? []);
            }
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setBusy((current) => {
                const next = new Set(current);
                next.delete(request.id);
                return next;
            });
        }
    }

    return (
        <div className="flex min-h-screen flex-col gap-6 p-7 font-bricolage md:p-8">
            <header className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <p className="-rotate-1 pb-1 font-gaegu text-2xl font-bold text-[#5E9440]">someone wants their thing back!</p>
                    <h1 className="text-5xl font-extrabold">Retrieval requests</h1>
                </div>
                <span className="rounded-xl border-2 border-dashed border-[#C9C0A2] px-4 py-2 font-nunito text-sm font-bold text-[#5B5A4A]">
                    {rejectedThisWeek} rejected this week
                </span>
            </header>

            {error && <p role="alert" className="font-nunito text-sm font-bold text-red-800">{error}</p>}

            {requests === null ? (
                <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4" aria-label="Loading retrieval requests">
                    {COLUMNS.map((column) => (
                        <div key={column.status} className="min-h-64 animate-pulse rounded-2xl border-2 border-[#23261C]/50 p-3" style={{ backgroundColor: column.color }} />
                    ))}
                </div>
            ) : (
                <div className="grid items-start gap-4 sm:grid-cols-2 2xl:grid-cols-4">
                    {COLUMNS.map((column) => {
                        const columnRequests = requests.filter((request) => request.status === column.status);
                        const nextStatus = column.next;
                        return (
                            <motion.section
                                key={column.status}
                                layout
                                className="flex min-h-64 flex-col rounded-2xl border-2 border-[#5B5A4A] p-2.5 sm:p-3"
                                style={{ backgroundColor: column.color }}
                                aria-label={`${column.title} requests`}
                            >
                                <header className="mb-2 flex items-center justify-between px-1 py-0.5">
                                    <h2 className="font-bricolage text-base font-extrabold">{column.title}</h2>
                                    <span className="flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-[#5B5A4A] bg-[#FFFDF6] px-1.5 font-nunito text-xs font-extrabold">
                                        {columnRequests.length}
                                    </span>
                                </header>

                                <div className="flex flex-col gap-2">
                                    {columnRequests.map((request) => {
                                        const isBusy = busy.has(request.id);
                                        return (
                                            <motion.article
                                                key={request.id}
                                                layout
                                                initial={{ opacity: 0, y: 8 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                exit={{ opacity: 0, scale: 0.96 }}
                                                className="rounded-xl border-2 border-[#23261C] bg-[#FFFDF6] p-2.5 shadow-[3px_3px_0_#23261C]"
                                            >
                                                <div className="flex items-center justify-between gap-2 font-nunito text-[11px] font-extrabold text-[#5B5A4A]">
                                                    <span>#RQ-{String(request.id).padStart(4, "0")}</span>
                                                    <span>{requestDate(request.created_at)}</span>
                                                </div>
                                                <h3 className="mt-1 truncate font-bricolage text-base font-extrabold">{request.item}</h3>
                                                <div className="mt-1.5 flex items-center gap-2">
                                                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-[#23261C] bg-[#CFE6F2] font-nunito text-[10px] font-extrabold">
                                                        {initials(request.claimant)}
                                                    </span>
                                                    <span className="truncate font-nunito text-xs font-bold">{request.claimant}</span>
                                                </div>
                                                <p className="mt-2 min-h-10 rounded-lg bg-[#F3EEDF] p-2 font-nunito text-[11px] leading-relaxed text-[#5B5A4A]">
                                                    Proof: No proof note was submitted with this request.
                                                </p>
                                                {column.status === "retrieved" ? (
                                                    <p className="mt-2 font-gaegu text-base font-bold text-[#5E9440]">hatched &amp; home!</p>
                                                ) : (
                                                    <div className="mt-2 flex gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => moveRequest(request, "rejected")}
                                                            disabled={isBusy}
                                                            aria-label={`Reject request ${request.id}`}
                                                            title="Reject request"
                                                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-2 border-[#23261C] bg-[#F8D9C6] transition hover:-translate-y-0.5 disabled:opacity-50"
                                                        >
                                                            <RejectIcon />
                                                        </button>
                                                        {nextStatus && (
                                                            <button
                                                                type="button"
                                                                onClick={() => moveRequest(request, nextStatus)}
                                                                disabled={isBusy}
                                                                className="flex h-9 flex-1 items-center justify-center rounded-lg border-2 border-[#23261C] bg-[#5E9440] px-2 font-nunito text-xs font-extrabold text-white shadow-[2px_2px_0_#23261C] transition hover:-translate-y-0.5 disabled:opacity-50"
                                                            >
                                                                {isBusy ? "Moving..." : column.action}
                                                            </button>
                                                        )}
                                                    </div>
                                                )}
                                            </motion.article>
                                        );
                                    })}
                                    {columnRequests.length === 0 && (
                                        <p className="rounded-xl border-2 border-dashed border-[#5B5A4A]/35 px-3 py-6 text-center font-nunito text-xs font-bold text-[#5B5A4A]">
                                            Nothing in this pen yet.
                                        </p>
                                    )}
                                </div>
                            </motion.section>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
