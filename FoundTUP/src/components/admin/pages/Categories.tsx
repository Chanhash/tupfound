import { motion } from "motion/react";
import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { api } from "../../../lib/api";
import { ElectronicsIcon, BagsWalletsIcon } from "../../FindlyArt";

type AdminCategory = {
    id: number;
    name: string;
    total: number;
    lost: number;
    found: number;
};

type CategoryAction = "create" | "edit" | "delete";

const CategoryIcons: Record<string, React.JSX.Element> =  {
    "Electronics": <ElectronicsIcon />,
    "Bags & Wallets": <BagsWalletsIcon />
}

function EditIcon() {
    return (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" />
        </svg>
    );
}

function DeleteIcon() {
    return (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6" />
        </svg>
    );
}

function CategoryDialog({
    action,
    category,
    onClose,
    onComplete,
}: {
    action: CategoryAction;
    category: AdminCategory | null;
    onClose: () => void;
    onComplete: () => void;
}) {
    const [name, setName] = useState(category?.name ?? "");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setBusy(true);
        setError(null);
        try {
            if (action === "delete" && category) {
                await api<void>(`/admin/categories/${category.id}`, { method: "DELETE" });
            } else {
                await api<{ category: AdminCategory }>(
                    action === "create" ? "/admin/categories" : `/admin/categories/${category?.id}`,
                    {
                        method: action === "create" ? "POST" : "PATCH",
                        body: { name: name.trim() },
                    },
                );
            }
            onComplete();
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setBusy(false);
        }
    }

    const title = action === "create" ? "Lay a new egg" : action === "edit" ? "Rename category" : "Delete category?";

    return (
        <div
            className="fixed inset-0 z-40 flex items-center justify-center bg-[#23261C]/45 p-4"
            onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}
        >
            <motion.form
                role="dialog"
                aria-modal="true"
                aria-labelledby="category-dialog-title"
                onSubmit={submit}
                initial={{ opacity: 0, y: 12, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                className="w-full max-w-md rounded-2xl border-2 border-[#23261C] bg-[#FFFDF6] p-5 shadow-[6px_6px_0_#23261C]"
            >
                <h2 id="category-dialog-title" className="font-bricolage text-2xl font-extrabold">{title}</h2>
                {action === "delete" ? (
                    <p className="mt-3 font-nunito text-sm leading-relaxed">
                        Delete <strong>{category?.name}</strong>? Its {category?.total ?? 0} items will stay in the system and become uncategorized.
                    </p>
                ) : (
                    <label className="mt-4 block font-nunito text-sm font-extrabold">
                        Category name
                        <input
                            autoFocus
                            required
                            maxLength={60}
                            value={name}
                            onChange={(event) => setName(event.target.value)}
                            className="mt-1 h-11 w-full rounded-xl border-2 border-[#23261C] bg-white px-3 font-normal outline-none focus:ring-2 focus:ring-[#5E9440]"
                        />
                    </label>
                )}
                {error && <p role="alert" className="mt-3 font-nunito text-sm font-bold text-[#B64331]">{error}</p>}
                <div className="mt-5 flex justify-end gap-2">
                    <button type="button" onClick={onClose} disabled={busy} className="rounded-xl border-2 border-[#23261C] px-4 py-2 font-nunito text-sm font-extrabold disabled:opacity-50">
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={busy || (action === "delete" && !category)}
                        className={`rounded-xl border-2 border-[#23261C] px-4 py-2 font-nunito text-sm font-extrabold text-white shadow-[2px_2px_0_#23261C] disabled:opacity-50 ${action === "delete" ? "bg-[#D9774A]" : "bg-[#5E9440]"}`}
                    >
                        {busy ? "Saving…" : action === "delete" ? "Delete category" : action === "create" ? "Create category" : "Save changes"}
                    </button>
                </div>
            </motion.form>
        </div>
    );
}

function CategoryCard({
    category,
    index,
    onBrowse,
    onEdit,
    onDelete,
}: {
    category: AdminCategory;
    index: number;
    onBrowse: () => void;
    onEdit: () => void;
    onDelete: () => void;
}) {
    const colors = ["#CFE6F2", "#F8D9C6", "#E4DAF5", "#DCEFC6", "#FBE7A6"];
    const lostPercent = category.total ? (category.lost / category.total) * 100 : 0;

    return (
        <motion.article
            layout
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex min-h-[190px] flex-col rounded-2xl border-2 border-[#5B5A4A] bg-[#FFFDF6] p-3.5 shadow-[4px_4px_0_#23261C] sm:p-4"
        >
            <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-[#23261C] font-bricolage text-lg font-extrabold" style={{ backgroundColor: colors[index % colors.length] }}>
                    {/*category.name.slice(0, 1).toUpperCase()*/}
                    {CategoryIcons[category.name] ?? category.name.slice(0, 1).toUpperCase()}
                </span>
                <h2 className="min-w-0 truncate font-bricolage text-lg font-extrabold leading-tight">{category.name}</h2>
            </div>

            <div className="mt-2 flex items-baseline gap-2">
                <span className="font-bricolage text-3xl font-extrabold">{category.total}</span>
                <span className="font-nunito text-xs text-[#5B5A4A]">
                    items · {category.lost} lost, {category.found} found
                </span>
            </div>

            <div className="mt-2 flex h-3 overflow-hidden rounded-full border-2 border-[#23261C] bg-[#5E9440]" aria-label={`${category.lost} lost and ${category.found} found items`}>
                <span className="h-full bg-[#D9774A]" style={{ width: `${lostPercent}%` }} />
            </div>

            <div className="mt-auto flex items-center gap-1.5 pt-3">
                <button
                    type="button"
                    onClick={onBrowse}
                    className="h-10 flex-1 rounded-xl border-2 border-[#23261C] bg-[#F3EEDF] px-2 font-nunito text-xs font-extrabold transition hover:-translate-y-0.5"
                >
                    Browse items
                </button>
                <button
                    type="button"
                    onClick={onEdit}
                    aria-label={`Edit ${category.name}`}
                    title="Edit category name"
                    className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#23261C] bg-[#FBE7A6] transition hover:-translate-y-0.5"
                >
                    <EditIcon />
                </button>
                <button
                    type="button"
                    onClick={onDelete}
                    aria-label={`Delete ${category.name}`}
                    title="Delete category"
                    className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#23261C] bg-[#F8D9C6] transition hover:-translate-y-0.5"
                >
                    <DeleteIcon />
                </button>
            </div>
        </motion.article>
    );
}

export default function AdminCategories() {
    const navigate = useNavigate();
    const [categories, setCategories] = useState<AdminCategory[] | null>(null);
    const [dialog, setDialog] = useState<{ action: CategoryAction; category: AdminCategory | null } | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [reloadKey, setReloadKey] = useState(0);

    useEffect(() => {
        let cancelled = false;
        api<{ categories: AdminCategory[] }>("/admin/categories")
            .then((result) => {
                if (!cancelled) {
                    setCategories(result.categories);
                    setError(null);
                }
            })
            .catch((e: Error) => {
                if (!cancelled) {
                    setCategories([]);
                    setError(e.message);
                }
            });
        return () => { cancelled = true; };
    }, [reloadKey]);

    function completeAction() {
        setDialog(null);
        setReloadKey((key) => key + 1);
    }

    return (
        <div className="min-h-screen p-5 font-bricolage text-[#23261C] sm:p-7 lg:p-8">
            <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
                <div>
                    <p className="pb-1 font-gaegu text-xl font-bold text-[#5E9440]">sorting the fossils into drawers</p>
                    <h1 className="text-4xl font-extrabold sm:text-5xl">Categories</h1>
                </div>
                <div className="flex items-center gap-4 font-nunito text-xs font-bold">
                    <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-sm border border-[#23261C] bg-[#D9774A]" />Lost</span>
                    <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-sm border border-[#23261C] bg-[#5E9440]" />Found</span>
                </div>
            </header>

            {error && <p role="alert" className="mb-4 rounded-xl border-2 border-[#B64331] bg-[#F8D9C6] px-4 py-3 font-nunito text-sm font-bold">{error}</p>}

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {categories === null ? (
                    Array.from({ length: 8 }, (_, index) => (
                        <div key={index} className="min-h-[190px] animate-pulse rounded-2xl border-2 border-[#5B5A4A] bg-[#FFFDF6] p-4" />
                    ))
                ) : categories.map((category, index) => (
                    <CategoryCard
                        key={category.id}
                        category={category}
                        index={index}
                        onBrowse={() => navigate(`/admin/items?category=${category.id}`)}
                        onEdit={() => setDialog({ action: "edit", category })}
                        onDelete={() => setDialog({ action: "delete", category })}
                    />
                ))}

                {categories !== null && (
                    <button
                        type="button"
                        onClick={() => setDialog({ action: "create", category: null })}
                        className="flex min-h-[190px] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#BDB393] text-center transition hover:border-[#5E9440] hover:bg-[#FFFDF6]/50"
                    >
                        <span className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#23261C] font-nunito text-3xl leading-none">+</span>
                        <span className="mt-2 font-nunito text-sm font-extrabold">New category</span>
                        <span className="mt-1 font-gaegu text-base font-bold text-[#5B5A4A]">lay a new egg</span>
                    </button>
                )}
            </div>

            {dialog && (
                <CategoryDialog
                    key={`${dialog.action}-${dialog.category?.id ?? "new"}`}
                    action={dialog.action}
                    category={dialog.category}
                    onClose={() => setDialog(null)}
                    onComplete={completeAction}
                />
            )}
        </div>
    );
}
