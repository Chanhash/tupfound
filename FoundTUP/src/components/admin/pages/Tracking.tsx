import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { api } from "../../../lib/api";
import type { ItemStage, RetrievalStatus } from "../../../types";

type TrackingRequest = {
    id: number;
    status: RetrievalStatus;
    created_at: string;
    claimant: string;
};

type TrackedItem = {
    id: number;
    name: string;
    type: "lost" | "found";
    location: string | null;
    stage: ItemStage;
    created_at: string;
    category: string | null;
    retrieval: TrackingRequest | null;
};

const STAGES: { id: ItemStage; label: string; description: (item: TrackedItem) => string }[] = [
    { id: "reported", label: "Reported", description: () => "The item report was submitted." },
    { id: "registered", label: "Registered", description: () => "Accepted by an admin and added to the records." },
    {
        id: "matched",
        label: "Matched",
        description: (item) => item.retrieval
            ? `Retrieval request #RQ-${String(item.retrieval.id).padStart(4, "0")} from ${item.retrieval.claimant}.`
            : "Matched with a potential owner.",
    },
    { id: "ready", label: "Ready for pickup", description: () => "Confirm the owner's ID at the front desk." },
    { id: "retrieved", label: "Retrieved", description: () => "The item has been released to its owner." },
];

const STAGE_INDEX: Record<ItemStage, number> = {
    reported: 0,
    registered: 1,
    matched: 2,
    ready: 3,
    retrieved: 4,
};

function currentStage(item: TrackedItem): ItemStage {
    if (item.retrieval?.status === "ready") return "ready";
    if (item.retrieval?.status === "retrieved") return "retrieved";
    if (item.retrieval && ["pending", "verifying"].includes(item.retrieval.status)) return "matched";
    return item.stage;
}

function formatDate(value: string): string {
    return new Date(value).toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
    });
}

function itemTimestamp(item: TrackedItem, stage: ItemStage): string | null {
    if (stage === "reported") return item.created_at;
    if (stage === "matched" && item.retrieval) return item.retrieval.created_at;
    return null;
}

function Footprints() {
    return (
        <svg width="112" height="34" viewBox="0 0 112 34" fill="none" aria-hidden="true">
            <g fill="#23261C">
                <ellipse cx="9" cy="21" rx="4" ry="7" transform="rotate(-28 9 21)" />
                <circle cx="3" cy="11" r="2" /><circle cx="7" cy="8" r="2" /><circle cx="12" cy="8" r="1.8" />
                <ellipse cx="34" cy="14" rx="4" ry="7" transform="rotate(28 34 14)" />
                <circle cx="28" cy="5" r="2" /><circle cx="33" cy="3" r="2" /><circle cx="38" cy="5" r="1.8" />
                <ellipse cx="60" cy="21" rx="4" ry="7" transform="rotate(-28 60 21)" />
                <circle cx="54" cy="11" r="2" /><circle cx="58" cy="8" r="2" /><circle cx="63" cy="8" r="1.8" />
            </g>
            <g stroke="#23261C" strokeWidth="2" strokeLinecap="round">
                <path d="M80 10c4-5 9 2 4 5l-8 7c-5 4-9-2-4-5" />
                <path d="M95 10c4-5 9 2 4 5l-8 7c-5 4-9-2-4-5" />
            </g>
        </svg>
    );
}

export default function AdminTracking() {
    const [items, setItems] = useState<TrackedItem[] | null>(null);
    const [selectedId, setSelectedId] = useState<number | null>(null);
    const [search, setSearch] = useState("");
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        const timer = window.setTimeout(() => {
            const query = search.trim() ? `?q=${encodeURIComponent(search.trim())}&limit=100` : "?limit=100";
            setItems(null);
            setError(null);
            api<{ items: TrackedItem[] }>(`/admin/tracking${query}`)
                .then((result) => {
                    if (cancelled) return;
                    setItems(result.items);
                    setSelectedId((current) =>
                        current !== null && result.items.some((item) => item.id === current)
                            ? current
                            : result.items[0]?.id ?? null,
                    );
                })
                .catch((e: Error) => {
                    if (!cancelled) {
                        setItems([]);
                        setError(e.message);
                    }
                });
        }, search ? 250 : 0);

        return () => {
            cancelled = true;
            window.clearTimeout(timer);
        };
    }, [search]);

    const selected = items?.find((item) => item.id === selectedId) ?? null;
    const selectedProgress = selected ? STAGE_INDEX[currentStage(selected)] : -1;

    return (
        <div className="min-h-screen p-4 font-bricolage text-[#23261C] sm:p-6 lg:flex lg:h-dvh lg:min-h-0 lg:flex-col lg:overflow-hidden lg:p-6">
            <header className="mb-4 flex shrink-0 flex-wrap items-end justify-between gap-4">
                <div>
                    <p className="pb-1 font-gaegu text-xl font-bold text-[#5E9440]">follow the footprints</p>
                    <h1 className="text-4xl font-extrabold sm:text-5xl">Item tracking</h1>
                </div>
                <label className="flex h-11 w-full items-center gap-2 rounded-xl border-2 border-[#5B5A4A] bg-[#FFFDF6] px-3 shadow-[2px_2px_0_#C9C0A2] sm:w-72">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
                        <circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 5 5" />
                    </svg>
                    <input
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Track by item ID, e.g. #IT-0229"
                        aria-label="Search items by ID or name"
                        className="min-w-0 flex-1 bg-transparent font-nunito text-xs outline-none placeholder:text-[#777466]"
                    />
                </label>
            </header>

            {error && <p role="alert" className="mb-4 rounded-xl border-2 border-[#B64331] bg-[#F8D9C6] px-4 py-3 font-nunito text-sm font-bold">{error}</p>}

            <div className="grid items-stretch gap-4 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(270px,0.9fr)_minmax(0,1.3fr)]">
                <section className="rounded-2xl border-2 border-[#5B5A4A] bg-[#FFFDF6] p-3 shadow-[4px_4px_0_#23261C] lg:flex lg:min-h-0 lg:flex-col">
                    <header className="mb-2 flex shrink-0 items-center justify-between px-1">
                        <h2 className="font-bricolage text-lg font-extrabold">Active items</h2>
                        <span className="rounded-full border-2 border-[#C9C0A2] px-2 py-0.5 font-nunito text-xs font-extrabold">
                            {items?.length ?? "…"}
                        </span>
                    </header>

                    <div className="flex max-h-[60vh] flex-col gap-2 overflow-y-auto overscroll-contain pr-1 lg:max-h-none lg:min-h-0 lg:flex-1">
                        {items === null ? (
                            Array.from({ length: 5 }, (_, index) => (
                                <div key={index} className="h-[66px] animate-pulse rounded-xl border-2 border-[#E2DBC4] bg-[#F3EEDF]" />
                            ))
                        ) : items.length ? (
                            items.map((item) => {
                                const progress = STAGE_INDEX[currentStage(item)];
                                const isSelected = item.id === selectedId;
                                return (
                                    <motion.button
                                        key={item.id}
                                        type="button"
                                        layout
                                        onClick={() => setSelectedId(item.id)}
                                        aria-pressed={isSelected}
                                        className={`w-full rounded-xl border-2 p-2 text-left transition ${isSelected ? "border-[#23261C] bg-[#FBE7A6] shadow-[2px_2px_0_#23261C]" : "border-[#E2DBC4] bg-[#FFFDF6] hover:border-[#9C967F]"}`}
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="truncate font-nunito text-xs font-extrabold">{item.name}</span>
                                            <span className="shrink-0 font-nunito text-[10px] font-bold text-[#5B5A4A]">#IT-{String(item.id).padStart(4, "0")}</span>
                                        </div>
                                        <div className="mt-1.5 flex items-center gap-2">
                                            <div className="flex min-w-0 flex-1 gap-1" aria-hidden="true">
                                                {STAGES.map((stage, index) => (
                                                    <span
                                                        key={stage.id}
                                                        className={`h-2 flex-1 rounded-full border border-[#5B5A4A] ${index <= progress ? "bg-[#5E9440]" : "bg-[#F3EEDF]"}`}
                                                    />
                                                ))}
                                            </div>
                                            <span className="shrink-0 font-nunito text-[10px] font-extrabold">
                                                {STAGES[progress]?.label ?? "Unknown"}
                                            </span>
                                        </div>
                                    </motion.button>
                                );
                            })
                        ) : (
                            <p className="rounded-xl border-2 border-dashed border-[#C9C0A2] px-3 py-8 text-center font-nunito text-sm font-bold text-[#5B5A4A]">
                                {search ? "No items match that search." : "No items have been reported yet."}
                            </p>
                        )}
                    </div>
                </section>

                {selected ? (
                    <div className="flex flex-col gap-4 lg:min-h-0">
                        <motion.section
                            key={selected.id}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="shrink-0 rounded-2xl border-2 border-[#5B5A4A] bg-[#E4DAF5] p-4 shadow-[4px_4px_0_#23261C] sm:p-5"
                        >
                            <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                    <p className="font-nunito text-[11px] font-extrabold">
                                        #IT-{String(selected.id).padStart(4, "0")} · {selected.type === "found" ? "Found" : "Lost"} · {selected.category ?? "Uncategorized"}
                                    </p>
                                    <h2 className="mt-1 truncate font-bricolage text-2xl font-extrabold sm:text-3xl">{selected.name}</h2>
                                    <p className="mt-1 font-gaegu text-lg font-bold text-[#5B5A4A]">
                                        {selected.location ? `last spotted ${selected.location}` : "on an owner game looking!"}
                                    </p>
                                </div>
                                <div className="hidden shrink-0 pt-1 sm:block"><Footprints /></div>
                            </div>
                            <div className="mt-3 flex items-center justify-between gap-3">
                                <span className="rounded-full border-2 border-[#23261C] bg-[#FFFDF6] px-3 py-1 font-nunito text-xs font-extrabold">
                                    {STAGES[selectedProgress]?.label ?? "Unknown stage"}
                                </span>
                                {selected.retrieval && (
                                    <span className="truncate font-nunito text-xs font-bold">
                                        Request #{String(selected.retrieval.id).padStart(4, "0")} · {selected.retrieval.claimant}
                                    </span>
                                )}
                            </div>
                        </motion.section>

                        <section className="rounded-2xl border-2 border-[#5B5A4A] bg-[#FFFDF6] p-4 shadow-[4px_4px_0_#23261C] sm:p-5 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
                            <h2 className="mb-4 font-bricolage text-2xl font-extrabold">Timeline</h2>
                            <ol className="space-y-0">
                                {STAGES.map((stage, index) => {
                                    const complete = index < selectedProgress;
                                    const current = index === selectedProgress;
                                    const timestamp = itemTimestamp(selected, stage.id);
                                    return (
                                        <li key={stage.id} className="relative flex min-h-[72px] gap-3">
                                            {index < STAGES.length - 1 && (
                                                <span className={`absolute left-[10px] top-6 h-[calc(100%-5px)] border-l-2 border-dashed ${complete ? "border-[#5E9440]" : "border-[#C9C0A2]"}`} aria-hidden="true" />
                                            )}
                                            <span className={`relative z-10 mt-0.5 flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border-2 ${complete ? "border-[#23261C] bg-[#DCEFC6]" : current ? "border-[#23261C] bg-[#FBE7A6]" : "border-dashed border-[#C9C0A2] bg-[#FFFDF6]"}`}>
                                                {complete ? (
                                                    <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="#23261C" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m3 8 3 3 7-7" /></svg>
                                                ) : current ? <span className="h-2 w-2 rounded-full bg-[#B98014]" /> : null}
                                            </span>
                                            <div className={`pb-4 ${index > selectedProgress ? "text-[#9C998D]" : ""}`}>
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <h3 className="font-nunito text-base font-extrabold">{stage.label}</h3>
                                                    {current && <span className="rounded-full border border-[#B98014] bg-[#FBE7A6] px-2 py-0.5 font-nunito text-[10px] font-extrabold">Now</span>}
                                                </div>
                                                <p className="mt-0.5 font-nunito text-sm">{stage.description(selected)}</p>
                                                <p className="mt-0.5 font-nunito text-xs font-semibold">
                                                    {index > selectedProgress ? "Upcoming" : timestamp ? formatDate(timestamp) : "Timestamp not recorded"}
                                                </p>
                                            </div>
                                        </li>
                                    );
                                })}
                            </ol>
                        </section>
                    </div>
                ) : (
                    <section className="flex min-h-72 items-center justify-center rounded-2xl border-2 border-dashed border-[#C9C0A2] bg-[#FFFDF6] p-6 text-center font-nunito font-bold text-[#5B5A4A]">
                        {items === null ? "Loading item details…" : "Choose an item to see its tracking timeline."}
                    </section>
                )}
            </div>
        </div>
    );
}
