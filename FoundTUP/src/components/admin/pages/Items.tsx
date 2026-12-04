import { motion } from "motion/react";
import { useEffect, useId, useState, type ChangeEvent, type FormEvent } from "react";
import { useSearchParams } from "react-router";
import { api } from "../../../lib/api";
import type { AdminStats, Category } from "../../../types";
import { shortDate, tintFor } from "../../home/utils";

const PAGE_SIZE = 8;

type ItemType = "lost" | "found";
type ItemFilter = "all" | ItemType | "claimed";
type ItemStage = "reported" | "registered" | "matched" | "ready" | "retrieved";

type AdminItem = {
    id: number;
    name: string;
    category_id: number | null;
    type: ItemType;
    location: string | null;
    description: string | null;
    held_at: "desk" | "reporter" | null;
    created_at: string;
    occurred_on: string | null;
    stage: ItemStage;
    categories: { name: string } | null;
};

type ItemsResponse = {
    items: AdminItem[];
    total: number;
    page: number;
    pageSize: number;
};

const TYPE_STYLE: Record<ItemType, { label: string; color: string }> = {
    found: { label: "Found", color: "#DCEFC6" },
    lost: { label: "Lost", color: "#F8D9C6" },
};

const STAGE_LABEL: Record<ItemStage, string> = {
    reported: "Reported",
    registered: "Registered",
    matched: "Matched",
    ready: "Ready",
    retrieved: "Retrieved",
};

function ActionIcon({ kind }: { kind: "view" | "edit" | "delete" }) {
    if (kind === "view") {
        return (
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                <circle cx="12" cy="12" r="3" />
            </svg>
        );
    }
    if (kind === "edit") {
        return (
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" />
            </svg>
        );
    }
    return (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6" />
        </svg>
    );
}

type ItemAction = "view" | "edit" | "delete";

type ItemDialogProps = {
    mode: ItemAction;
    item: AdminItem;
    categories: Category[];
    onClose: () => void;
    onSaved: () => void;
    onDeleted: (id: number) => void;
};

const MODAL_FIELD = "h-11 w-full rounded-xl border-2 border-[#23261C] bg-[#FFFDF6] px-3 font-nunito text-sm";

function ItemDialog({ mode, item, categories, onClose, onSaved, onDeleted }: ItemDialogProps) {
    const titleId = useId();
    const [type, setType] = useState<ItemType>(item.type);
    const [name, setName] = useState(item.name);
    const [categoryId, setCategoryId] = useState(item.category_id?.toString() ?? "");
    const [occurredOn, setOccurredOn] = useState(item.occurred_on ?? "");
    const [location, setLocation] = useState(item.location ?? "");
    const [description, setDescription] = useState(item.description ?? "");
    const [heldAt, setHeldAt] = useState<"desk" | "reporter">(item.held_at ?? "desk");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape" && !busy) onClose();
        };
        window.addEventListener("keydown", onKeyDown);
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            window.removeEventListener("keydown", onKeyDown);
            document.body.style.overflow = previousOverflow;
        };
    }, [busy, onClose]);

    async function save(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setBusy(true);
        setError(null);
        try {
            await api<void>(`/admin/items/${item.id}`, {
                method: "PATCH",
                body: {
                    type,
                    name: name.trim(),
                    categoryId: categoryId ? Number(categoryId) : null,
                    occurredOn: occurredOn || null,
                    location: location.trim() || null,
                    description: description.trim() || null,
                    heldAt: type === "found" ? heldAt : null,
                },
            });
            onSaved();
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setBusy(false);
        }
    }

    async function remove() {
        setBusy(true);
        setError(null);
        try {
            await api<void>(`/admin/items/${item.id}`, { method: "DELETE" });
            onDeleted(item.id);
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setBusy(false);
        }
    }

    const title = mode === "view" ? "Item details" : mode === "edit" ? "Give this item a tune-up" : "Send this item out of the nest?";
    const subtitle = mode === "view"
        ? `A closer look at #IT-${String(item.id).padStart(4, "0")}`
        : mode === "edit"
            ? "Keep the item record tidy and up to date."
            : "This permanently removes the item from the records.";

    return (
        <motion.div
            className="fixed inset-0 z-30 flex items-start justify-center overflow-y-auto bg-[#23261C]/45 px-4 py-8"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}
        >
            <motion.div
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                className="w-full max-w-xl overflow-hidden rounded-3xl border-2 border-[#23261C] bg-[#FFFDF6] font-nunito text-[#23261C] shadow-[8px_8px_0_#23261C]"
                initial={{ y: 16, scale: 0.98 }}
                animate={{ y: 0, scale: 1 }}
                exit={{ y: 16, scale: 0.98 }}
            >
                <header className="flex items-center gap-3 border-b-2 border-[#23261C] px-5 py-4" style={{ backgroundColor: mode === "delete" ? "#F8D9C6" : TYPE_STYLE[item.type].color }}>
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-[#23261C] bg-[#FFFDF6] font-bricolage text-lg font-extrabold">
                        {item.name.charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                        <h2 id={titleId} className="font-bricolage text-xl font-extrabold">{title}</h2>
                        <p className="font-gaegu text-lg font-bold">{subtitle}</p>
                    </div>
                    <button type="button" onClick={onClose} disabled={busy} aria-label="Close dialog" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#23261C] bg-[#FFFDF6] disabled:opacity-50">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
                            <path d="M6 6l12 12M18 6 6 18" />
                        </svg>
                    </button>
                </header>

                {mode === "view" && (
                    <div className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2">
                        {[
                            ["Item", item.name],
                            ["Category", item.categories?.name ?? "Uncategorized"],
                            ["Type", TYPE_STYLE[item.type].label],
                            ["Stage", STAGE_LABEL[item.stage]],
                            ["Location", item.location ?? "Not specified"],
                            ["Occurred on", item.occurred_on ? shortDate(item.occurred_on) : "Not specified"],
                            ["Held at", item.held_at === "desk" ? "Front desk" : item.held_at === "reporter" ? "With reporter" : "Not specified"],
                        ].map(([label, value]) => (
                            <div key={label} className="rounded-xl border-2 border-[#E2DBC4] bg-[#FFFDF6] p-3">
                                <p className="text-xs font-extrabold uppercase tracking-wider text-[#5B5A4A]">{label}</p>
                                <p className="mt-1 break-words text-sm font-bold">{value}</p>
                            </div>
                        ))}
                        <div className="rounded-xl border-2 border-[#E2DBC4] bg-[#FFFDF6] p-3 sm:col-span-2">
                            <p className="text-xs font-extrabold uppercase tracking-wider text-[#5B5A4A]">Description</p>
                            <p className="mt-1 whitespace-pre-wrap break-words text-sm">{item.description || "No description provided."}</p>
                        </div>
                        <div className="flex justify-end sm:col-span-2">
                            <button type="button" onClick={onClose} className="h-11 rounded-xl border-2 border-[#23261C] bg-[#DCEFC6] px-5 font-extrabold shadow-[2px_2px_0_#23261C]">Done</button>
                        </div>
                    </div>
                )}

                {mode === "edit" && (
                    <form onSubmit={save} className="flex flex-col gap-3.5 p-5">
                        <label className="flex flex-col gap-1.5 text-sm font-extrabold">
                            Item name
                            <input autoFocus required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} className={MODAL_FIELD} />
                        </label>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <label className="flex flex-col gap-1.5 text-sm font-extrabold">
                                Type
                                <select value={type} onChange={(event) => setType(event.target.value === "lost" ? "lost" : "found")} className={`${MODAL_FIELD} font-bold`}>
                                    <option value="found">Found</option>
                                    <option value="lost">Lost</option>
                                </select>
                            </label>
                            <label className="flex flex-col gap-1.5 text-sm font-extrabold">
                                Category
                                <select value={categoryId} onChange={(event) => setCategoryId(event.target.value)} className={`${MODAL_FIELD} font-bold`}>
                                    <option value="">Uncategorized</option>
                                    {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                                </select>
                            </label>
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <label className="flex flex-col gap-1.5 text-sm font-extrabold">
                                Date
                                <input type="date" max={new Date().toLocaleDateString("en-CA")} value={occurredOn} onChange={(event) => setOccurredOn(event.target.value)} className={MODAL_FIELD} />
                            </label>
                            <label className="flex flex-col gap-1.5 text-sm font-extrabold">
                                Location
                                <input maxLength={150} value={location} onChange={(event) => setLocation(event.target.value)} className={MODAL_FIELD} />
                            </label>
                        </div>
                        {type === "found" && (
                            <label className="flex flex-col gap-1.5 text-sm font-extrabold">
                                Where is it now?
                                <select value={heldAt} onChange={(event) => setHeldAt(event.target.value === "reporter" ? "reporter" : "desk")} className={`${MODAL_FIELD} font-bold`}>
                                    <option value="desk">At the front desk</option>
                                    <option value="reporter">With the reporter</option>
                                </select>
                            </label>
                        )}
                        <label className="flex flex-col gap-1.5 text-sm font-extrabold">
                            Description
                            <textarea rows={4} maxLength={1000} value={description} onChange={(event) => setDescription(event.target.value)} className="rounded-xl border-2 border-[#23261C] bg-[#FFFDF6] px-3 py-2 font-nunito text-sm font-medium" />
                        </label>
                        {error && <p role="alert" className="text-sm font-bold text-red-800">{error}</p>}
                        <div className="mt-1 flex justify-end gap-2">
                            <button type="button" onClick={onClose} disabled={busy} className="h-11 rounded-xl border-2 border-[#23261C] bg-[#FFFDF6] px-4 font-extrabold disabled:opacity-50">Cancel</button>
                            <button type="submit" disabled={busy} className="h-11 rounded-xl border-2 border-[#23261C] bg-[#6FA34B] px-5 font-extrabold text-white shadow-[3px_3px_0_#23261C] disabled:opacity-50">{busy ? "Saving..." : "Save changes"}</button>
                        </div>
                    </form>
                )}

                {mode === "delete" && (
                    <div className="flex flex-col gap-4 p-5">
                        <p className="text-sm leading-relaxed">
                            Remove <strong>{item.name}</strong> from the item records? This can’t be undone.
                        </p>
                        {error && <p role="alert" className="text-sm font-bold text-red-800">{error}</p>}
                        <div className="flex justify-end gap-2">
                            <button type="button" onClick={onClose} disabled={busy} className="h-11 rounded-xl border-2 border-[#23261C] bg-[#FFFDF6] px-4 font-extrabold disabled:opacity-50">Keep item</button>
                            <button type="button" onClick={remove} disabled={busy} className="h-11 rounded-xl border-2 border-[#23261C] bg-[#D9774A] px-5 font-extrabold text-white shadow-[3px_3px_0_#23261C] disabled:opacity-50">{busy ? "Removing..." : "Remove item"}</button>
                        </div>
                    </div>
                )}
            </motion.div>
        </motion.div>
    );
}

function downloadCsv(items: AdminItem[], page: number) {
    const rows = [
        ["ID", "Item", "Category", "Type", "Location", "Date", "Stage"],
        ...items.map((item) => [
            item.id,
            item.name,
            item.categories?.name ?? "Uncategorized",
            TYPE_STYLE[item.type].label,
            item.location ?? "",
            item.occurred_on ?? item.created_at,
            STAGE_LABEL[item.stage],
        ]),
    ];
    const csv = rows
        .map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(","))
        .join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `items-page-${page}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

export default function AdminItems() {
    const [searchParams] = useSearchParams();
    const urlCategory = searchParams.get("category") ?? "";
    const [filter, setFilter] = useState<ItemFilter>("all");
    const [query, setQuery] = useState("");
    const [categoryId, setCategoryId] = useState(urlCategory);
    const [page, setPage] = useState(1);
    const [items, setItems] = useState<AdminItem[] | null>(null);
    const [total, setTotal] = useState(0);
    const [stats, setStats] = useState<AdminStats | null>(null);
    const [categories, setCategories] = useState<Category[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [summaryError, setSummaryError] = useState<string | null>(null);
    const [activeAction, setActiveAction] = useState<{ mode: ItemAction; item: AdminItem } | null>(null);
    const [reloadKey, setReloadKey] = useState(0);
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

    useEffect(() => {
        setCategoryId(urlCategory);
        setPage(1);
    }, [urlCategory]);

    useEffect(() => {
        let cancelled = false;
        Promise.all([
            api<AdminStats>("/admin/stats"),
            api<{ categories: Category[] }>("/items/categories"),
        ])
            .then(([nextStats, categoryResult]) => {
                if (cancelled) return;
                setStats(nextStats);
                setCategories(categoryResult.categories);
                setSummaryError(null);
            })
            .catch((e: Error) => {
                if (!cancelled) setSummaryError(e.message);
            });
        return () => { cancelled = true; };
    }, [reloadKey]);

    useEffect(() => {
        let cancelled = false;
        const params = new URLSearchParams({
            page: String(page),
            pageSize: String(PAGE_SIZE),
        });
        if (filter === "lost" || filter === "found") params.set("type", filter);
        if (filter === "claimed") params.set("stage", "claimed");
        if (categoryId) params.set("category", categoryId);
        if (query.trim()) params.set("q", query.trim());

        setItems(null);
        api<ItemsResponse>(`/admin/items?${params}`)
            .then((result) => {
                if (cancelled) return;
                setItems(result.items);
                setTotal(result.total);
                setError(null);
            })
            .catch((e: Error) => {
                if (cancelled) return;
                setItems([]);
                setTotal(0);
                setError(e.message);
            });
        return () => { cancelled = true; };
    }, [categoryId, filter, page, query, reloadKey]);

    function updateFilter(nextFilter: ItemFilter) {
        setFilter(nextFilter);
        setPage(1);
    }

    function updateCategory(event: ChangeEvent<HTMLSelectElement>) {
        setCategoryId(event.target.value);
        setPage(1);
    }

    function handleSaved() {
        setActiveAction(null);
        setReloadKey((current) => current + 1);
    }

    function handleDeleted(itemId: number) {
        setItems((current) => current?.filter((item) => item.id !== itemId) ?? null);
        setTotal((current) => Math.max(0, current - 1));
        setActiveAction(null);
        if (items?.length === 1 && page > 1) setPage((current) => current - 1);
        setReloadKey((current) => current + 1);
    }

    const tabCounts: Record<ItemFilter, number | null> = {
        all: stats ? stats.lost + stats.found : null,
        lost: stats?.lost ?? null,
        found: stats?.found ?? null,
        claimed: stats?.claimed ?? null,
    };
    const firstPage = Math.min(Math.max(1, page - 1), Math.max(1, totalPages - 2));
    const visiblePages = Array.from({ length: Math.min(3, totalPages) }, (_, index) => firstPage + index);

    return (
        <div className="flex min-h-screen flex-col gap-6 p-8 font-bricolage md:p-10">
            <header className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <p className="-rotate-1 pb-1 font-gaegu text-2xl font-bold text-[#5E9440]">the whole herd, in one place</p>
                    <h1 className="text-5xl font-extrabold">Items</h1>
                </div>
                <div className="flex items-center gap-3">
                    <button
                        type="button"
                        onClick={() => downloadCsv(items ?? [], page)}
                        disabled={!items?.length}
                        title="Export the items on this page as a CSV"
                        className="inline-flex h-12 items-center gap-2 rounded-xl border-2 border-[#23261C] bg-[#FFFDF6] px-5 font-nunito font-extrabold shadow-[2px_2px_0px_#23261C] transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
                    >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M12 3v12m0 0 4-4m-4 4-4-4M5 17v4h14v-4" />
                        </svg>
                        Export
                    </button>
                    <button
                        type="button"
                        disabled
                        title="Creating items is not available yet"
                        className="inline-flex h-12 items-center gap-2 rounded-xl border-2 border-[#23261C] bg-[#5E9440] px-5 font-nunito font-extrabold text-white shadow-[3px_3px_0px_#23261C] disabled:cursor-not-allowed"
                    >
                        <span aria-hidden="true">+</span>
                        New item
                    </button>
                </div>
            </header>

            {summaryError && <p role="alert" className="font-nunito text-sm text-red-800">Couldn't load item counts or categories: {summaryError}</p>}

            <section className="rounded-3xl border-2 border-[#23261C] bg-[#FFFDF6] p-5 shadow-[4px_4px_0px_#23261C] sm:p-6" aria-label="Items">
                <div className="mb-5 flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
                    <div className="inline-flex w-fit flex-wrap rounded-xl border-2 border-[#5B5A4A] bg-[#F3EEDF] p-1" role="tablist" aria-label="Filter items">
                        {(["all", "lost", "found", "claimed"] as const).map((value) => (
                            <button
                                key={value}
                                type="button"
                                role="tab"
                                aria-selected={filter === value}
                                onClick={() => updateFilter(value)}
                                className={`rounded-lg px-4 py-2.5 font-nunito text-sm font-extrabold transition sm:px-5 ${filter === value ? "border-2 border-[#5B5A4A] bg-[#FFFDF6] shadow-sm" : "border-2 border-transparent text-[#5B5A4A] hover:text-[#23261C]"}`}
                            >
                                {value[0].toUpperCase() + value.slice(1)}
                                <span className="ml-1.5 text-[#5B5A4A]">{tabCounts[value] ?? "–"}</span>
                            </button>
                        ))}
                    </div>

                    <div className="flex flex-col gap-2 sm:flex-row">
                        <label className="flex h-12 min-w-0 items-center gap-2 rounded-xl border-2 border-[#5B5A4A] bg-[#FFFDF6] px-3.5 sm:w-70 xl:w-72">
                            <span className="sr-only">Search by name, ID, or location</span>
                            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#5B5A4A" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                                <circle cx="11" cy="11" r="7" />
                                <path d="m20 20-4-4" />
                            </svg>
                            <input
                                type="search"
                                value={query}
                                onChange={(event) => { setQuery(event.target.value); setPage(1); }}
                                placeholder="Search by name, ID or location..."
                                className="min-w-0 flex-1 bg-transparent font-nunito outline-none placeholder:text-[#777568]"
                            />
                        </label>
                        <label className="flex h-12 items-center gap-2 rounded-xl border-2 border-[#5B5A4A] bg-[#FFFDF6] px-3.5 font-nunito">
                            <span className="font-bold">Category</span>
                            <span className="sr-only">Filter by category</span>
                            <select value={categoryId} onChange={updateCategory} className="min-w-22 flex-1 bg-transparent font-extrabold outline-none">
                                <option value="">All</option>
                                {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                            </select>
                        </label>
                    </div>
                </div>

                {error && <p role="alert" className="mb-3 font-nunito text-sm text-red-800">Couldn't load items: {error}</p>}

                <div className="overflow-x-auto">
                    <table className="w-full min-w-[840px] font-nunito text-left">
                        <thead>
                            <tr className="border-b-2 border-[#23261C] text-xs tracking-[0.12em] text-[#5B5A4A]">
                                <th className="px-2.5 py-3.5 font-extrabold">ID</th>
                                <th className="px-2.5 py-3.5 font-extrabold">ITEM</th>
                                <th className="px-2.5 py-3.5 font-extrabold">CATEGORY</th>
                                <th className="px-2.5 py-3.5 font-extrabold">TYPE</th>
                                <th className="px-2.5 py-3.5 font-extrabold">LOCATION</th>
                                <th className="px-2.5 py-3.5 font-extrabold">DATE</th>
                                <th className="px-2.5 py-3.5 font-extrabold">STAGE</th>
                                <th className="px-2.5 py-3.5 text-center font-extrabold">ACTIONS</th>
                            </tr>
                        </thead>
                        <tbody>
                            {items === null && Array.from({ length: PAGE_SIZE }, (_, index) => (
                                <tr key={index} className="border-b-2 border-dashed border-[#E2DBC4]">
                                    <td colSpan={8} className="h-12 px-2">
                                        <div className="h-3 animate-pulse rounded bg-[#F3EEDF]" />
                                    </td>
                                </tr>
                            ))}
                            {items?.map((item) => (
                                <tr key={item.id} className="border-b-2 border-dashed border-[#E2DBC4] last:border-b-0">
                                    <td className="whitespace-nowrap px-2.5 py-3 text-sm font-extrabold text-[#3A3B30]">#IT-{String(item.id).padStart(4, "0")}</td>
                                    <td className="px-2.5 py-2.5">
                                        <div className="flex min-w-40 items-center gap-2.5">
                                            <span
                                                aria-hidden="true"
                                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-2 border-[#23261C] font-bricolage font-extrabold"
                                                style={{ backgroundColor: tintFor(item.category_id) }}
                                            >
                                                {item.name.charAt(0).toUpperCase()}
                                            </span>
                                            <span className="max-w-48 truncate font-extrabold">{item.name}</span>
                                        </div>
                                    </td>
                                    <td className="px-2.5 py-2.5 text-sm text-[#5B5A4A]">{item.categories?.name ?? "Uncategorized"}</td>
                                    <td className="px-2.5 py-2.5">
                                        <span className="inline-block rounded-full border-2 border-[#23261C] px-3 py-0.5 text-xs font-extrabold" style={{ backgroundColor: TYPE_STYLE[item.type].color }}>
                                            {TYPE_STYLE[item.type].label}
                                        </span>
                                    </td>
                                    <td className="max-w-36 truncate px-2.5 py-2.5 text-sm text-[#5B5A4A]" title={item.location ?? "Not specified"}>{item.location ?? "—"}</td>
                                    <td className="whitespace-nowrap px-2.5 py-2.5 text-sm text-[#5B5A4A]">{shortDate(item.occurred_on ?? item.created_at)}</td>
                                    <td className="whitespace-nowrap px-2.5 py-2.5 text-sm font-bold">{STAGE_LABEL[item.stage]}</td>
                                    <td className="px-2.5 py-2.5">
                                        <div className="flex justify-center gap-1.5">
                                            {(["view", "edit", "delete"] as const).map((action) => (
                                                <button
                                                    key={action}
                                                    type="button"
                                                    onClick={() => setActiveAction({ mode: action, item })}
                                                    aria-label={`${action} item ${item.id}`}
                                                    title={action === "view" ? "View item details" : action === "edit" ? "Edit item" : "Delete item"}
                                                    className={`flex h-9 w-9 items-center justify-center rounded-lg border-2 border-[#23261C] transition hover:-translate-y-0.5 ${action === "edit" ? "bg-[#FBE7A6]" : action === "delete" ? "bg-[#F8D9C6]" : "bg-[#FFFDF6]"}`}
                                                >
                                                    <ActionIcon kind={action} />
                                                </button>
                                            ))}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {items?.length === 0 && !error && (
                                <tr>
                                    <td colSpan={8} className="py-12 text-center font-nunito text-sm text-[#5B5A4A]">No items match these filters.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 font-nunito">
                    <p className="text-sm text-[#5B5A4A]">
                        {items === null ? "Loading items..." : `Showing ${items.length} of ${total} items`}
                    </p>
                    <nav className="flex items-center gap-1" aria-label="Items pagination">
                        <button
                            type="button"
                            onClick={() => setPage((current) => Math.max(1, current - 1))}
                            disabled={page <= 1 || items === null}
                            aria-label="Previous page"
                            className="h-10 w-10 rounded-xl border-2 border-[#5B5A4A] bg-[#FFFDF6] text-lg font-extrabold disabled:opacity-40"
                        >
                            ‹
                        </button>
                        {visiblePages.map((pageNumber) => (
                            <button
                                key={pageNumber}
                                type="button"
                                onClick={() => setPage(pageNumber)}
                                aria-current={pageNumber === page ? "page" : undefined}
                                className={`h-10 w-10 rounded-xl border-2 border-[#5B5A4A] font-extrabold ${pageNumber === page ? "bg-[#DCEFC6]" : "bg-[#FFFDF6]"}`}
                            >
                                {pageNumber}
                            </button>
                        ))}
                        <button
                            type="button"
                            onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                            disabled={page >= totalPages || items === null}
                            aria-label="Next page"
                            className="h-10 w-10 rounded-xl border-2 border-[#5B5A4A] bg-[#FFFDF6] text-lg font-extrabold disabled:opacity-40"
                        >
                            ›
                        </button>
                    </nav>
                </div>
            </section>
            {activeAction && (
                <ItemDialog
                    key={`${activeAction.mode}-${activeAction.item.id}`}
                    mode={activeAction.mode}
                    item={activeAction.item}
                    categories={categories}
                    onClose={() => setActiveAction(null)}
                    onSaved={handleSaved}
                    onDeleted={handleDeleted}
                />
            )}
        </div>
    );
}
