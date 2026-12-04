import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { api } from "../../lib/api";
import type { RetrievalRequest, RetrievalStatus } from "../../types";

const STATUS: Record<RetrievalStatus, { label: string; bg: string }> = {
    pending:   { label: "Pending",          bg: "#FBE7A6" },
    verifying: { label: "Verifying",        bg: "#CFE6F2" },
    ready:     { label: "Ready for pickup", bg: "#E4DAF5" },
    retrieved: { label: "Retrieved",        bg: "#DCEFC6" },
    rejected:  { label: "Rejected",         bg: "#F8D9C6" },
};

const fmtDate = (iso: string) =>
    new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });

type Props = { requests?: RetrievalRequest[] };

export default function RetrievalRequests({ requests: providedRequests }: Props) {
    const [loadedRequests, setLoadedRequests] = useState<RetrievalRequest[] | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (providedRequests !== undefined) return;
        let cancelled = false;
        api<{ requests: RetrievalRequest[] }>("/admin/retrievals?limit=5")
            .then(({ requests: result }) => {
                if (cancelled) return;
                setLoadedRequests(result);
                setError(null);
            })
            .catch((e: Error) => {
                if (!cancelled) setError(e.message);
            });
        return () => { cancelled = true; };
    }, [providedRequests]);

    const requests = providedRequests ?? loadedRequests;

    return (
        <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="flex h-full min-w-0 flex-col p-4 sm:p-6">
            <div className="flex items-baseline justify-between mb-4">
                <p className="font-bricolage text-2xl font-extrabold sm:text-3xl">Retrieval requests</p>
                <Link to="/admin/retrievals" className="font-nunito font-extrabold text-[#23261C] underline underline-offset-4 decoration-2">
                    Manage
                </Link>
            </div>

            <div className="min-w-0 overflow-x-auto">
            <table className="w-full min-w-[560px] font-nunito text-left">
                <thead>
                    <tr className="border-b-2 border-[#23261C] text-sm tracking-widest text-[#5B5A4A]">
                        <th className="py-3 font-extrabold">REQUEST</th>
                        <th className="py-3 font-extrabold">ITEM</th>
                        <th className="py-3 font-extrabold">CLAIMANT</th>
                        <th className="py-3 font-extrabold">DATE</th>
                        <th className="py-3 font-extrabold">STATUS</th>
                    </tr>
                </thead>
                <tbody>
                    {error && (
                        <tr>
                            <td colSpan={5} role="alert" className="py-5 text-center text-sm text-red-800">
                                Couldn't load retrieval requests: {error}
                            </td>
                        </tr>
                    )}
                    {requests === null && !error && Array.from({ length: 3 }, (_, i) => (
                        <tr key={i} className="border-b-2 border-dashed border-[#E2DBC4]">
                            <td colSpan={5} className="py-4">
                                <div className="h-4 animate-pulse rounded bg-[#F3EEDF]" />
                            </td>
                        </tr>
                    ))}
                    {requests?.length === 0 && !error && (
                        <tr>
                            <td colSpan={5} className="py-8 text-center text-sm text-[#5B5A4A]">
                                No retrieval requests yet.
                            </td>
                        </tr>
                    )}
                    {requests?.map((r, i) => {
                        const s = STATUS[r.status];
                        return (
                            <motion.tr
                                key={r.id}
                                initial={{ opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0, transition: { delay: i * 0.04 } }}
                                className="border-b-2 border-dashed border-[#E2DBC4]"
                            >
                                <td className="py-4 font-extrabold text-[#3A3B30]">#RQ-{r.id}</td>
                                <td className="py-4 font-extrabold">{r.item}</td>
                                <td className="py-4 text-[#3A3B30]">{r.claimant}</td>
                                <td className="py-4 text-[#5B5A4A]">{fmtDate(r.created_at)}</td>
                                <td className="py-4">
                                    <span
                                        className="inline-block font-extrabold text-sm px-3 py-0.5 rounded-full border-2 border-[#23261C]"
                                        style={{ backgroundColor: s.bg }}
                                    >
                                        {s.label}
                                    </span>
                                </td>
                            </motion.tr>
                        );
                    })}
                </tbody>
            </table>
            </div>
        </motion.div>
    );
}
