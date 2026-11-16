import { motion } from "motion/react";
import { useEffect, useId, useState, type FormEvent, type ReactNode } from "react";
import { api } from "../../lib/api";
import type { Category, FoundItem, ReportInput } from "../../types";
import { shortDate, tintFor } from "./utils";

export type ReportKind = "lost" | "found";

const COPY = {
    lost: {
        title: "I lost something",
        sub: "tell us about it and we'll sniff around",
        headBg: "#F8D9C6",
        spot: "#D9774A",
        whenLabel: "When did you lose it?",
        whereLabel: "Where did you last have it?",
        descHint: "Color, brand, stickers, scratches… anything that makes it yours",
        descNote: "Be specific, this also helps prove it's yours later.",
    },
    found: {
        title: "I found something",
        sub: "thanks for helping, hero!",
        headBg: "#DCEFC6",
        spot: "#6FA34B",
        whenLabel: "When did you find it?",
        whereLabel: "Where did you find it?",
        descHint: "What it looks like on the outside, e.g. blue bottle with a dent",
        descNote: "Don't list what's inside bags or wallets, so only the real owner knows.",
    },
    sent: {
        title: "All done",
        sub: "your egg is in the nest",
        headBg: "#FBE7A6",
        spot: "#F2B544",
    },
} as const;

const FIELD = "h-12 box-border px-3.5 border-2 border-[#23261C] rounded-2xl bg-[#FFFDF6] font-nunito text-[15px] text-[#23261C] font-medium";
const LABEL = "flex flex-col gap-1.5 font-extrabold text-sm";

function today(): string {
    return new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD in local time
}

type Props = {
    kind: ReportKind;
    categories: Category[];
    email: string;
    onClose: () => void;
    /** Called after a report is saved, so the page can refresh "My reports". */
    onSubmitted: () => void;
    renderClaim: (item: FoundItem) => ReactNode;
};

export default function ReportModal({ kind, categories, email, onClose, onSubmitted, renderClaim }: Props) {
    const titleId = useId();
    const [name, setName] = useState("");
    const [pickedCategory, setCategoryId] = useState<number | "">("");
    // Categories may arrive after the modal opens; default to the first one.
    const categoryId: number | null = pickedCategory === "" ? categories.at(0)?.id ?? null : pickedCategory;
    const [occurredOn, setOccurredOn] = useState(today());
    const [location, setLocation] = useState("");
    const [description, setDescription] = useState("");
    const [heldAt, setHeldAt] = useState<"desk" | "reporter">("desk");
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [matches, setMatches] = useState<FoundItem[] | null>(null);

    const sent = matches !== null;
    const copy = sent ? COPY.sent : COPY[kind];

    // Escape closes; lock page scroll while open.
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
        window.addEventListener("keydown", onKey);
        const prev = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            window.removeEventListener("keydown", onKey);
            document.body.style.overflow = prev;
        };
    }, [onClose]);

    async function submit(e: FormEvent) {
        e.preventDefault();
        if (!name.trim()) {
            setError("Tell us what the item is.");
            return;
        }
        setSubmitting(true);
        setError(null);
        const body: ReportInput = {
            type: kind,
            name: name.trim(),
            categoryId,
            occurredOn: occurredOn || null,
            location: location.trim() || null,
            description: description.trim() || null,
            heldAt: kind === "found" ? heldAt : null,
        };
        try {
            const res = await api<{ id: number; matches: FoundItem[] }>("/items/reports", { method: "POST", body });
            setMatches(res.matches);
            onSubmitted();
        } catch (err) {
            setError((err as Error).message);
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <motion.div
            className="fixed inset-0 z-10 overflow-y-auto bg-[#23261C]/45 px-4 py-8 flex justify-center items-start"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
        >
            <motion.div
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                className="w-full max-w-140 bg-[#FFFDF6] border-2 border-[#23261C] shadow-[8px_8px_0_#23261C] rounded-3xl overflow-hidden font-nunito text-[#23261C]"
                initial={{ y: 16, scale: 0.98 }}
                animate={{ y: 0, scale: 1 }}
                exit={{ y: 16, scale: 0.98 }}
            >
                {/* Coloured header */}
                <div className="border-b-2 border-[#23261C] px-5.5 py-5 flex items-center gap-3.5" style={{ background: copy.headBg }}>
                    <svg width="44" height="52" viewBox="0 0 40 48" aria-hidden="true" className="shrink-0">
                        <path d="M20 3 C30 3 36 18 36 29 C36 39 29 45 20 45 C11 45 4 39 4 29 C4 18 10 3 20 3Z" fill="#FFF6DC" stroke="#23261C" strokeWidth="2.6" />
                        <circle cx="14" cy="22" r="3" fill={copy.spot} />
                        <circle cx="25" cy="31" r="4" fill={copy.spot} />
                        <circle cx="13" cy="36" r="2.2" fill={copy.spot} />
                    </svg>
                    <div className="flex flex-col flex-1">
                        <h2 id={titleId} className="m-0 font-bricolage font-extrabold text-2xl tracking-tight">{copy.title}</h2>
                        <span className="font-gaegu font-bold text-xl">{copy.sub}</span>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close"
                        className="w-11 h-11 shrink-0 rounded-xl border-2 border-[#23261C] bg-[#FFFDF6] flex items-center justify-center"
                    >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
                            <path d="M6 6l12 12M18 6L6 18" />
                        </svg>
                    </button>
                </div>

                {!sent && (
                    <form onSubmit={submit} className="p-5.5 flex flex-col gap-3.5" noValidate>
                        <label className={LABEL}>
                            What is it?
                            <input
                                autoFocus
                                type="text"
                                value={name}
                                maxLength={100}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="e.g. Black leather wallet"
                                className={FIELD}
                            />
                        </label>

                        <div className="flex flex-wrap gap-3">
                            <label className={`${LABEL} flex-[1_1_200px]`}>
                                Category
                                <select
                                    value={categoryId ?? ""}
                                    onChange={(e) => setCategoryId(e.target.value === "" ? "" : Number(e.target.value))}
                                    className={`${FIELD} font-bold`}
                                >
                                    {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                                </select>
                            </label>
                            <label className={`${LABEL} flex-[1_1_200px]`}>
                                {COPY[kind].whenLabel}
                                <input type="date" value={occurredOn} max={today()} onChange={(e) => setOccurredOn(e.target.value)} className={FIELD} />
                            </label>
                        </div>

                        <label className={LABEL}>
                            {COPY[kind].whereLabel}
                            <input
                                type="text"
                                value={location}
                                maxLength={150}
                                onChange={(e) => setLocation(e.target.value)}
                                placeholder="e.g. Library, 2nd floor"
                                className={FIELD}
                            />
                        </label>

                        <label className={LABEL}>
                            Description
                            <textarea
                                rows={3}
                                value={description}
                                maxLength={1000}
                                onChange={(e) => setDescription(e.target.value)}
                                placeholder={COPY[kind].descHint}
                                className="px-3.5 py-3 border-2 border-[#23261C] rounded-2xl bg-[#FFFDF6] font-nunito text-[15px] font-medium resize-y"
                            />
                            <span className="text-xs font-bold text-[#5B5A4A]">{COPY[kind].descNote}</span>
                        </label>

                        {kind === "found" && (
                            <fieldset className="m-0 p-0 border-0 flex flex-col gap-2">
                                <legend className="p-0 mb-2 font-extrabold text-sm">Where is it now?</legend>
                                <div className="flex flex-wrap gap-2.5">
                                    {([["desk", "I turned it in at the front desk"], ["reporter", "I still have it"]] as const).map(([value, label]) => {
                                        const on = heldAt === value;
                                        return (
                                            <button
                                                key={value}
                                                type="button"
                                                aria-pressed={on}
                                                onClick={() => setHeldAt(value)}
                                                className={`flex-[1_1_180px] min-h-12 px-3.5 py-2 rounded-2xl border-2 border-[#23261C] font-extrabold text-sm ${on ? "bg-[#FBE7A6] shadow-[3px_3px_0_#23261C]" : "bg-[#FFFDF6]"}`}
                                            >
                                                {label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </fieldset>
                        )}

                        <div className="flex flex-wrap items-center gap-2.5 px-3.5 py-3 rounded-2xl bg-[#F3EEDF] text-[13px]">
                            <span className="font-extrabold">Contact:</span>
                            <span>{email}</span>
                            <span className="ml-auto text-xs text-[#5B5A4A] font-bold">from your account</span>
                        </div>

                        {error && <p role="alert" className="text-sm font-bold text-[#8A2B0F]">{error}</p>}

                        <div className="flex gap-2.5 justify-end pt-1.5">
                            <button type="button" onClick={onClose} className="h-12 px-4.5 rounded-2xl border-2 border-[#23261C] bg-[#FFFDF6] font-extrabold text-sm">
                                Cancel
                            </button>
                            <motion.button
                                type="submit"
                                disabled={submitting}
                                whileHover={{ scale: 1.01 }}
                                whileTap={{ scale: 0.98 }}
                                className="h-12 px-5.5 rounded-2xl border-2 border-[#23261C] shadow-[4px_4px_0_#23261C] bg-[#5E9440] text-white font-extrabold text-sm disabled:opacity-70"
                            >
                                {submitting ? "Sending…" : "Send report"}
                            </motion.button>
                        </div>
                    </form>
                )}

                {sent && (
                    <div className="px-5.5 pt-6.5 pb-5.5 flex flex-col gap-4.5 items-center text-center">
                        <svg width="96" height="96" viewBox="0 0 48 48" aria-hidden="true">
                            <g stroke="#23261C" strokeWidth="2.2" strokeLinejoin="round">
                                <path d="M17 26 C14 18 16 8 25 7 C34 6 37 14 34 20 C32 24 32 26 32 28" fill="#5E9440" />
                                <path d="M6 28 L12 22 L17 28 L24 21 L31 28 L36 22 L42 28 C42 39 35 45 24 45 C13 45 6 39 6 28Z" fill="#FFF6DC" />
                            </g>
                            <circle cx="28" cy="13" r="1.8" fill="#23261C" />
                            <ellipse cx="23" cy="17" rx="2.4" ry="1.5" fill="#F29A8E" />
                        </svg>
                        <div className="flex flex-col gap-1">
                            <span className="font-bricolage font-extrabold text-2xl">Report sent!</span>
                            <span className="text-sm text-[#4A4B3E] max-w-95">
                                An admin will review it soon. You can follow it under "My reports &amp; requests."
                            </span>
                        </div>

                        {kind === "lost" && (
                            <div className="w-full text-left flex flex-col gap-2.5 pt-3.5 border-t-2 border-dashed border-[#E2DBC4]">
                                <span className="font-gaegu font-bold text-[22px]">psst… is it one of these?</span>
                                {matches.length === 0 && (
                                    <span className="text-sm text-[#4A4B3E]">No matches yet. We'll let you know if something turns up.</span>
                                )}
                                {matches.map((x) => (
                                    <div key={x.id} className="flex items-center gap-3 p-2.5 border-2 border-[#23261C] rounded-2xl">
                                        <div
                                            className="w-11 h-11 shrink-0 rounded-xl flex items-center justify-center font-bricolage font-extrabold text-lg"
                                            style={{ background: tintFor(x.categoryId) }}
                                            aria-hidden="true"
                                        >
                                            {x.name[0]?.toUpperCase()}
                                        </div>
                                        <div className="flex flex-col flex-1 min-w-0">
                                            <span className="font-extrabold text-sm truncate">{x.name}</span>
                                            <span className="text-xs text-[#5B5A4A]">{[x.location, shortDate(x.date)].filter(Boolean).join(" · ")}</span>
                                        </div>
                                        {renderClaim(x)}
                                    </div>
                                ))}
                            </div>
                        )}

                        <motion.button
                            type="button"
                            onClick={onClose}
                            whileHover={{ scale: 1.01 }}
                            whileTap={{ scale: 0.98 }}
                            className="h-12 px-6.5 rounded-2xl border-2 border-[#23261C] shadow-[4px_4px_0_#23261C] bg-[#5E9440] text-white font-extrabold text-sm"
                        >
                            Done
                        </motion.button>
                    </div>
                )}
            </motion.div>
        </motion.div>
    );
}
