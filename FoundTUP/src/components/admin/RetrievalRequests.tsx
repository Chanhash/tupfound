import { motion } from "motion/react";
import { Link } from "react-router";
import type { RetrievalRequest, RetrievalStatus } from "../../types";

const STATUS: Record<RetrievalStatus, { label: string; bg: string }> = {
    pending:   { label: "Pending",          bg: "#FBE7A6" },
    verifying: { label: "Verifying",        bg: "#CFE6F2" },
    ready:     { label: "Ready for pickup", bg: "#E4DAF5" },
    retrieved: { label: "Retrieved",        bg: "#DCEFC6" },
    rejected:  { label: "Rejected",         bg: "#F8D9C6" },
};

// TODO: replace with api<{ requests: RetrievalRequest[] }>("/admin/retrievals") once the backend exists.
const SAMPLE: RetrievalRequest[] = [
    { id: 1042, item: "Blue Hydro Flask",           claimant: "M. Santos",    created_at: "2026-11-13T09:00:00+08:00", status: "pending" },
    { id: 1041, item: "Black leather wallet",       claimant: "J. Reyes",     created_at: "2026-11-12T14:00:00+08:00", status: "verifying" },
    { id: 1039, item: "TI-84 calculator",           claimant: "A. Cruz",      created_at: "2026-11-12T10:00:00+08:00", status: "ready" },
    { id: 1036, item: "House keys (cat keychain)",  claimant: "K. Lim",       created_at: "2026-11-11T11:00:00+08:00", status: "retrieved" },
    { id: 1033, item: "Grey hoodie",                claimant: "P. Dela Cruz", created_at: "2026-11-10T16:00:00+08:00", status: "rejected" },
];

const fmtDate = (iso: string) =>
    new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });

type Props = { requests?: RetrievalRequest[] };

export default function RetrievalRequests({ requests = SAMPLE }: Props) {
    return (
        <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col h-full p-6 px-8">
            <div className="flex items-baseline justify-between mb-4">
                <p className="font-bricolage text-3xl font-extrabold">Retrieval requests</p>
                <Link to="/admin/retrievals" className="font-nunito font-extrabold text-[#23261C] underline underline-offset-4 decoration-2">
                    Manage
                </Link>
            </div>

            <table className="w-full font-nunito text-left">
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
                    {requests.map((r, i) => {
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
        </motion.div>
    );
}
