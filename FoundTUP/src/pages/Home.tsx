import { useAuth } from "../contexts/AuthContext";
import { DinoMascot } from "../components/FindlyArt";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "../lib/api";
import { Skeleton, LoadingRegion } from "../components/Skeleton";
import ReportModal, { type ReportKind } from "../components/home/ReportModal";
import { ClaimButton } from "../components/home/ClaimButton";
import { shortDate, tintFor, type ClaimState } from "../components/home/utils";
import type { Category, FoundItem, MyEntry } from "../types";

const KIND_LABEL: Record<MyEntry["kind"], string> = {
    lost_report: "Lost report",
    found_report: "Found report",
    retrieval_request: "Retrieval request",
};

// Report stages and retrieval statuses share some keys ("ready", "retrieved") with the same meaning.
const STATUS: Record<MyEntry["status"], { label: string; bg: string }> = {
    reported:   { label: "Under review",     bg: "#FBE7A6" },
    registered: { label: "Registered",       bg: "#CFE6F2" },
    matched:    { label: "Matched",          bg: "#E4DAF5" },
    pending:    { label: "Pending",          bg: "#FBE7A6" },
    verifying:  { label: "Verifying",        bg: "#CFE6F2" },
    ready:      { label: "Ready for pickup", bg: "#E4DAF5" },
    retrieved:  { label: "Retrieved",        bg: "#DCEFC6" },
    rejected:   { label: "Rejected",         bg: "#F8D9C6" },
};

const SEARCH_DEBOUNCE_MS = 300;

function initials(name: string | null | undefined): string {
    const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
    return (parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : parts[0]?.slice(0, 2) ?? "?").toUpperCase();
}

export default function Home() {
    const { user, logout } = useAuth();

    const [categories, setCategories] = useState<Category[]>([]);
    const [category, setCategory] = useState<number | null>(null);
    const [search, setSearch] = useState("");
    const [query, setQuery] = useState("");

    const itemsKey = `${category ?? "all"}|${query}`;
    const [itemsResult, setItemsResult] = useState<{ key: string; items: FoundItem[]; error: string | null } | null>(null);
    const items = itemsResult?.key === itemsKey ? itemsResult.items : null;
    const itemsError = itemsResult?.key === itemsKey ? itemsResult.error : null;

    const [mine, setMine] = useState<MyEntry[] | null>(null);
    const [mineError, setMineError] = useState<string | null>(null);

    const [requested, setRequested] = useState<Set<number>>(new Set());
    const [claimStates, setClaimStates] = useState<Record<number, ClaimState>>({});
    const [claimError, setClaimError] = useState<string | null>(null);

    const [modal, setModal] = useState<ReportKind | null>(null);

    useEffect(() => {
        const t = setTimeout(() => setQuery(search.trim()), SEARCH_DEBOUNCE_MS);
        return () => clearTimeout(t);
    }, [search]);

    useEffect(() => {
        api<{ categories: Category[] }>("/items/categories")
            .then(({ categories }) => setCategories(categories))
            .catch(() => setCategories([]));
    }, []);

    useEffect(() => {
        let stale = false;
        const key = `${category ?? "all"}|${query}`;
        const params = new URLSearchParams();
        if (category) params.set("category", String(category));
        if (query) params.set("q", query);
        api<{ items: FoundItem[] }>(`/items/found?${params}`)
            .then(({ items }) => { if (!stale) setItemsResult({ key, items, error: null }); })
            .catch((e: Error) => { if (!stale) setItemsResult({ key, items: [], error: e.message }); });
        return () => { stale = true; };
    }, [category, query]);

    const loadMine = useCallback(() => {
        api<{ entries: MyEntry[] }>("/items/mine")
            .then(({ entries }) => { setMine(entries); setMineError(null); })
            .catch((e: Error) => setMineError(e.message));
    }, []);

    useEffect(() => { loadMine(); }, [loadMine]);

    async function claim(item: FoundItem) {
        setClaimStates((s) => ({ ...s, [item.id]: "sending" }));
        setClaimError(null);
        try {
            await api(`/items/found/${item.id}/claim`, { method: "POST" });
            setRequested((r) => new Set(r).add(item.id));
            setClaimStates((s) => ({ ...s, [item.id]: "idle" }));
            loadMine();
        } catch (e) {
            if (e instanceof ApiError && e.status === 409) {
                setRequested((r) => new Set(r).add(item.id));
                setClaimStates((s) => ({ ...s, [item.id]: "idle" }));
                return;
            }
            setClaimStates((s) => ({ ...s, [item.id]: "error" }));
            setClaimError((e as Error).message);
        }
    }

    const renderClaim = (item: FoundItem, className?: string) => (
        <ClaimButton
            item={{ ...item, requested: item.requested || requested.has(item.id) }}
            state={claimStates[item.id] ?? "idle"}
            onClaim={claim}
            className={className}
        />
    );

    const closeModal = useCallback(() => setModal(null), []);

    const chips: { id: number | null; label: string }[] = [
        { id: null, label: "All" },
        ...categories.map((c) => ({ id: c.id, label: c.name })),
    ];

    return (
        <div className="font-nunito text-[#23261C] bg-[#F3EEDF] min-h-screen">
            <header className="bg-[#FFFDF6] border-b-2 border-[#23261C]">
                <div className="max-w-240 mx-auto px-5 py-3.5 flex items-center gap-3">
                    <DinoMascot className="h-10" />
                    <p className="font-bricolage text-2xl font-extrabold tracking-tight">findly</p>
                    <span
                        className="ml-auto w-10 h-10 rounded-full border-2 border-[#23261C] bg-[#CFE6F2] font-extrabold text-sm flex items-center justify-center"
                        aria-label={`Signed in as ${user?.displayName ?? user?.email ?? "you"}`}
                        title={user?.displayName ?? undefined}
                    >
                        {initials(user?.displayName ?? user?.username)}
                    </span>
                    <button type="button" className="font-extrabold text-sm underline text-[#2F5A1E] hover:text-[#1E3D12]" onClick={logout}>
                        Log out
                    </button>
                </div>
            </header>

            <main className="max-w-240 mx-auto px-5 pt-9 pb-16 flex flex-col gap-8">
                {/* Greeting + actions */}
                <section className="flex flex-col gap-4.5">
                    <div className="flex flex-col gap-0.5">
                        <p className="font-gaegu text-[22px] font-bold text-[#2F5A1E]">hi {user?.displayName?.toLowerCase() ?? "there"}!</p>
                        <h1 className="font-bricolage text-[34px] font-extrabold tracking-tight">What are we looking for?</h1>
                    </div>
                    <div className="flex flex-wrap gap-3">
                        <label className="flex items-center gap-2.5 bg-[#FFFDF6] border-2 border-[#23261C] rounded-2xl px-4 h-13 flex-[1_1_320px] focus-within:shadow-[3px_3px_0_#23261C]">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#23261C" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                                <circle cx="11" cy="11" r="6.5" />
                                <path d="M20 20l-4.2-4.2" />
                            </svg>
                            <span className="sr-only">Search found items</span>
                            <input
                                type="search"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search found items…"
                                maxLength={100}
                                className="border-0 outline-none bg-transparent text-[15px] w-full placeholder:text-[#6F6A58]"
                            />
                        </label>
                        <motion.button
                            type="button"
                            onClick={() => setModal("lost")}
                            className="h-13 px-5.5 border-2 border-[#23261C] rounded-2xl font-extrabold text-[15px] bg-[#D9774A] shadow-[4px_4px_0_#23261C]"
                            whileHover={{ scale: 1.01 }}
                            whileTap={{ scale: 0.99 }}
                        >
                            I lost something
                        </motion.button>
                        <motion.button
                            type="button"
                            onClick={() => setModal("found")}
                            className="h-13 px-5.5 border-2 border-[#23261C] rounded-2xl font-extrabold text-[15px] bg-[#9CCB6E] shadow-[4px_4px_0_#23261C]"
                            whileHover={{ scale: 1.01 }}
                            whileTap={{ scale: 0.99 }}
                        >
                            I found something
                        </motion.button>
                    </div>
                </section>

                {/* Browse found items */}
                <section className="flex flex-col gap-4">
                    <h2 className="font-bricolage text-[22px] font-extrabold">{query ? `Found items matching "${query}"` : "Recently found"}</h2>
                    <div role="group" aria-label="Filter by category" className="flex flex-wrap gap-2">
                        {chips.map((c) => {
                            const on = c.id === category;
                            return (
                                <button
                                    key={c.id ?? "all"}
                                    type="button"
                                    aria-pressed={on}
                                    onClick={() => setCategory(c.id)}
                                    className={`h-10 px-4 rounded-full border-2 border-[#23261C] font-extrabold text-[13px] ${on ? "bg-[#FBE7A6]" : "bg-[#FFFDF6]"}`}
                                >
                                    {c.label}
                                </button>
                            );
                        })}
                    </div>

                    {claimError && <p role="alert" className="text-sm font-bold text-[#8A2B0F]">Couldn't send that request: {claimError}</p>}
                    {itemsError && <p role="alert" className="text-sm font-bold text-[#8A2B0F]">Couldn't load found items: {itemsError}</p>}

                    {items === null ? (
                        <LoadingRegion label="Loading found items…" className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-4">
                            {Array.from({ length: 6 }, (_, i) => (
                                <div key={i} className="bg-[#FFFDF6] border-2 border-[#23261C] rounded-[18px] p-3.5 flex flex-col gap-2.5">
                                    <Skeleton className="h-27.5 rounded-xl" delay={i * 0.08} />
                                    <Skeleton className="h-4 w-3/4" delay={i * 0.08} />
                                    <Skeleton className="h-3 w-1/2" delay={i * 0.08} />
                                    <Skeleton className="h-11 rounded-xl" delay={i * 0.08} />
                                </div>
                            ))}
                        </LoadingRegion>
                    ) : items.length === 0 && !itemsError ? (
                        <p className="text-[#4A4B3E]">
                            {query || category ? "Nothing found matches that yet. Try another category, or report it as lost." : "No found items right now."}
                        </p>
                    ) : (
                        <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-4">
                            {items.map((it, i) => (
                                <motion.article
                                    key={it.id}
                                    initial={{ opacity: 0, y: 6 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: Math.min(i, 8) * 0.03 }}
                                    className="bg-[#FFFDF6] border-2 border-[#23261C] rounded-[18px] p-3.5 flex flex-col gap-2.5"
                                >
                                    <div
                                        className="h-27.5 rounded-xl flex items-center justify-center font-bricolage font-extrabold text-[34px]"
                                        style={{ background: tintFor(it.categoryId) }}
                                        aria-hidden="true"
                                    >
                                        {it.name[0]?.toUpperCase()}
                                    </div>
                                    <div className="flex flex-col gap-0.5 flex-1">
                                        <span className="font-extrabold text-[15px]">{it.name}</span>
                                        <span className="text-xs text-[#5B5A4A]">{[it.location, shortDate(it.date)].filter(Boolean).join(" · ")}</span>
                                    </div>
                                    {renderClaim(it, "w-full")}
                                </motion.article>
                            ))}
                        </div>
                    )}
                </section>

                {/* My reports */}
                <section className="bg-[#FFFDF6] border-2 border-[#23261C] shadow-[5px_5px_0_#23261C] rounded-[20px] p-5.5 flex flex-col gap-1.5">
                    <h2 className="mb-1.5 font-bricolage text-[22px] font-extrabold">My reports &amp; requests</h2>
                    {mineError && <p role="alert" className="text-sm font-bold text-[#8A2B0F]">Couldn't load your reports: {mineError}</p>}
                    {mine === null && !mineError && (
                        <LoadingRegion label="Loading your reports…" className="flex flex-col gap-3 py-3">
                            {[0, 1].map((i) => <Skeleton key={i} className="h-10" delay={i * 0.1} />)}
                        </LoadingRegion>
                    )}
                    {mine?.length === 0 && (
                        <p className="py-3 border-t-2 border-dashed border-[#E2DBC4] text-[#4A4B3E]">
                            Nothing yet. Reports you send and items you claim will show up here.
                        </p>
                    )}
                    {mine?.map((m) => {
                        const status = STATUS[m.status] ?? { label: m.status, bg: "#F3EEDF" };
                        return (
                            <div key={m.key} className="flex flex-wrap items-center gap-3 py-3 border-t-2 border-dashed border-[#E2DBC4]">
                                <div className="flex flex-col flex-[1_1_200px]">
                                    <span className="font-extrabold text-[15px]">{m.name}</span>
                                    <span className="text-xs text-[#5B5A4A]">{KIND_LABEL[m.kind]} · {shortDate(m.created_at)}</span>
                                </div>
                                <span className="text-xs font-extrabold px-3 py-1 rounded-full border-2 border-[#23261C]" style={{ background: status.bg }}>
                                    {status.label}
                                </span>
                            </div>
                        );
                    })}
                </section>
            </main>

            <AnimatePresence>
                {modal && (
                    <ReportModal
                        key={modal}
                        kind={modal}
                        categories={categories}
                        email={user?.email ?? ""}
                        onClose={closeModal}
                        onSubmitted={loadMine}
                        renderClaim={(item) => renderClaim(item, "px-3.5 whitespace-nowrap")}
                    />
                )}
            </AnimatePresence>
        </div>
    );
}
