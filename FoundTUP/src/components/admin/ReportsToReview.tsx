import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { api } from "../../lib/api";
import type { PendingReport } from "../../types";

const LIMIT = 5;
const TINT = { lost: "#F8D9C6", found: "#DCEFC6" } as const;
const LABEL = { lost: "Lost", found: "Found" } as const;

function timeAgo(iso: string): string {
    const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
    if (mins < 1) return "just now";
    if (mins < 60) return `${mins} min ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs} hr${hrs === 1 ? "" : "s"} ago`;
    const days = Math.floor(hrs / 24);
    return `${days} day${days === 1 ? "" : "s"} ago`;
}

type Props = {
    onReviewed?: () => void;
};

export default function ReportsToReview({ onReviewed }: Props) {
    const [reports, setReports] = useState<PendingReport[] | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState<Set<number>>(new Set());

    const load = useCallback(() => {
        return api<{ items: PendingReport[] }>(`/admin/reports?limit=${LIMIT}`)
            .then(({ items }) => { setReports(items); setError(null); })
            .catch((e: Error) => setError(e.message));
    }, []);

    useEffect(() => { load(); }, [load]);

    async function review(report: PendingReport, action: "approve" | "reject") {
        setBusy((b) => new Set(b).add(report.id));
        try {
            await api(`/admin/reports/${report.id}/review`, { method: "POST", body: { action } });
            setReports((rs) => rs?.filter((r) => r.id !== report.id) ?? rs);
            onReviewed?.();
            load();
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setBusy((b) => { const n = new Set(b); n.delete(report.id); return n; });
        }
    }

    return (
        <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="flex h-full min-w-0 flex-col p-4 sm:p-6">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-bricolage text-2xl font-extrabold sm:text-3xl">
                    Reports to review
                    <span className="ml-2 font-gaegu text-xl font-bold text-[#5B5A4A] sm:ml-4 sm:text-2xl">fresh in the nest</span>
                </p>
                <Link to="/admin/reports" className="font-nunito font-extrabold text-[#23261C] underline underline-offset-4 decoration-2">
                    See all
                </Link>
            </div>

            {error && <p className="font-nunito text-sm text-red-800 mb-2">Couldn't load reports: {error}</p>}

            {reports && reports.length === 0 && !error && (
                <div className="flex flex-1 flex-col items-center justify-center gap-1 text-[#5B5A4A]">
                    <p className="font-nunito font-extrabold">All caught up</p>
                    <p className="font-gaegu text-xl font-bold">the nest is empty for now</p>
                </div>
            )}

            <ul className="flex flex-col">
                <AnimatePresence initial={false}>
                    {reports?.map((r, i) => {
                        const pending = busy.has(r.id);
                        return (
                            <motion.li
                                key={r.id}
                                layout
                                initial={{ opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0, transition: { delay: i * 0.04 } }}
                                exit={{ opacity: 0, x: 24, transition: { duration: 0.2 } }}
                                className="flex flex-wrap items-center gap-2 border-b-2 border-dashed border-[#E2DBC4] py-4 last:border-b-0 sm:flex-nowrap sm:gap-4"
                            >
                                <div
                                    className="w-12 h-12 shrink-0 rounded-xl border-2 border-[#23261C] flex items-center justify-center font-bricolage font-extrabold text-lg"
                                    style={{ backgroundColor: TINT[r.type] }}
                                    aria-hidden="true"
                                >
                                    {r.name.charAt(0).toUpperCase()}
                                </div>

                                <div className="flex flex-col flex-1 min-w-0 font-nunito">
                                    <p className="font-extrabold truncate">{r.name}</p>
                                    <p className="text-sm text-[#5B5A4A] truncate">
                                        {r.location ? `${r.location} · ` : ""}{timeAgo(r.created_at)}
                                    </p>
                                </div>

                                <span
                                    className="ml-14 rounded-full border-2 border-[#23261C] px-3 py-0.5 font-nunito text-sm font-extrabold sm:ml-0"
                                    style={{ backgroundColor: TINT[r.type] }}
                                >
                                    {LABEL[r.type]}
                                </span>

                                <button
                                    type="button"
                                    onClick={() => review(r, "approve")}
                                    disabled={pending}
                                    aria-label={`Approve ${r.name}`}
                                    title="Approve"
                                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#23261C] bg-[#DCEFC6] transition hover:-translate-y-0.5 disabled:opacity-50 disabled:hover:translate-y-0 sm:h-12 sm:w-12"
                                >
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                        <path d="M5 12.5l4.5 4.5L19 7.5" />
                                    </svg>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => review(r, "reject")}
                                    disabled={pending}
                                    aria-label={`Reject ${r.name}`}
                                    title="Reject"
                                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#23261C] bg-[#F8D9C6] transition hover:-translate-y-0.5 disabled:opacity-50 disabled:hover:translate-y-0 sm:h-12 sm:w-12"
                                >
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
                                        <path d="M6 6l12 12M18 6L6 18" />
                                    </svg>
                                </button>
                            </motion.li>
                        );
                    })}
                </AnimatePresence>
            </ul>
        </motion.div>
    );
}
