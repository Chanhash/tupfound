import { motion } from "motion/react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { api } from "../../../lib/api";

type Client = {
    id: string;
    displayName: string;
    username: string | null;
    email: string;
    createdAt: string;
    reports: number;
    requests: number;
    suspended: boolean;
};

type ClientStats = {
    total: number;
    newThisMonth: number;
    suspended: number;
};

type ClientsResponse = {
    clients: Client[];
    stats: ClientStats;
};

const PAGE_SIZE = 7;
const AVATAR_COLORS = ["#DCEFC6", "#CFE6F2", "#FBE7A6", "#E4DAF5", "#F8D9C6"];

function initials(name: string): string {
    return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "?";
}

function joinedDate(value: string): string {
    return new Date(value).toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

function EditIcon() {
    return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" />
        </svg>
    );
}

function EditClientDialog({
    client,
    onClose,
    onSaved,
}: {
    client: Client;
    onClose: () => void;
    onSaved: (displayName: string, username: string) => void;
}) {
    const [displayName, setDisplayName] = useState(client.displayName);
    const [username, setUsername] = useState(client.username ?? "");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    async function save(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setBusy(true);
        setError(null);
        try {
            await api<void>(`/admin/clients/${client.id}`, {
                method: "PATCH",
                body: { displayName: displayName.trim(), username: username.trim() },
            });
            onSaved(displayName.trim(), username.trim());
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setBusy(false);
        }
    }

    return (
        <div
            className="fixed inset-0 z-40 flex items-center justify-center bg-[#23261C]/45 p-4"
            onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}
        >
            <motion.form
                role="dialog"
                aria-modal="true"
                aria-labelledby="edit-client-title"
                onSubmit={save}
                initial={{ opacity: 0, y: 12, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                className="w-full max-w-md rounded-2xl border-2 border-[#23261C] bg-[#FFFDF6] p-5 shadow-[6px_6px_0_#23261C]"
            >
                <h2 id="edit-client-title" className="font-bricolage text-2xl font-extrabold">Edit client</h2>
                <p className="mt-1 break-all font-nunito text-sm text-[#5B5A4A]">{client.email}</p>
                <label className="mt-4 block font-nunito text-sm font-extrabold">
                    Display name
                    <input
                        required
                        maxLength={50}
                        value={displayName}
                        onChange={(event) => setDisplayName(event.target.value)}
                        className="mt-1 h-11 w-full rounded-xl border-2 border-[#23261C] bg-white px-3 font-normal outline-none focus:ring-2 focus:ring-[#5E9440]"
                    />
                </label>
                <label className="mt-3 block font-nunito text-sm font-extrabold">
                    Username
                    <input
                        required
                        minLength={3}
                        maxLength={20}
                        pattern="[A-Za-z0-9_]+"
                        value={username}
                        onChange={(event) => setUsername(event.target.value)}
                        className="mt-1 h-11 w-full rounded-xl border-2 border-[#23261C] bg-white px-3 font-normal outline-none focus:ring-2 focus:ring-[#5E9440]"
                    />
                </label>
                {error && <p role="alert" className="mt-3 font-nunito text-sm font-bold text-[#B64331]">{error}</p>}
                <div className="mt-5 flex justify-end gap-2">
                    <button type="button" onClick={onClose} disabled={busy} className="rounded-xl border-2 border-[#23261C] px-4 py-2 font-nunito text-sm font-extrabold disabled:opacity-50">
                        Cancel
                    </button>
                    <button type="submit" disabled={busy} className="rounded-xl border-2 border-[#23261C] bg-[#5E9440] px-4 py-2 font-nunito text-sm font-extrabold text-white shadow-[2px_2px_0_#23261C] disabled:opacity-50">
                        {busy ? "Saving…" : "Save changes"}
                    </button>
                </div>
            </motion.form>
        </div>
    );
}

function MetricCard({ label, value, color }: { label: string; value: number | null; color: string }) {
    return (
        <section className="rounded-2xl border-2 border-[#23261C] p-5 shadow-[4px_4px_0_#23261C]" style={{ backgroundColor: color }}>
            <p className="font-nunito text-sm font-extrabold">{label}</p>
            <p className="mt-1 font-bricolage text-4xl font-extrabold">{value ?? "—"}</p>
        </section>
    );
}

export default function AdminClients() {
    const [data, setData] = useState<ClientsResponse | null>(null);
    const [search, setSearch] = useState("");
    const [page, setPage] = useState(1);
    const [editing, setEditing] = useState<Client | null>(null);
    const [busyId, setBusyId] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [reloadKey, setReloadKey] = useState(0);

    useEffect(() => {
        let cancelled = false;
        api<ClientsResponse>("/admin/clients")
            .then((result) => {
                if (!cancelled) {
                    setData(result);
                    setError(null);
                }
            })
            .catch((e: Error) => {
                if (!cancelled) {
                    setData({ clients: [], stats: { total: 0, newThisMonth: 0, suspended: 0 } });
                    setError(e.message);
                }
            });
        return () => { cancelled = true; };
    }, [reloadKey]);

    const visibleClients = useMemo(() => {
        const clients = data?.clients ?? [];
        const term = search.trim().toLowerCase();
        if (!term) return clients;
        return clients.filter((client) =>
            client.displayName.toLowerCase().includes(term) ||
            client.email.toLowerCase().includes(term) ||
            (client.username ?? "").toLowerCase().includes(term),
        );
    }, [data, search]);
    const pageCount = Math.max(1, Math.ceil(visibleClients.length / PAGE_SIZE));
    const pageClients = visibleClients.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

    async function toggleSuspended(client: Client) {
        setBusyId(client.id);
        setError(null);
        try {
            await api<void>(`/admin/clients/${client.id}/status`, {
                method: "PATCH",
                body: { suspended: !client.suspended },
            });
            setReloadKey((key) => key + 1);
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setBusyId(null);
        }
    }

    function updateClient(displayName: string, username: string) {
        if (!editing) return;
        setData((current) => current ? {
            ...current,
            clients: current.clients.map((client) =>
                client.id === editing.id ? { ...client, displayName, username } : client,
            ),
        } : current);
        setEditing(null);
    }

    return (
        <div className="min-h-screen p-6 font-bricolage text-[#23261C] sm:p-8">
            <header className="mb-5">
                <p className="pb-1 font-gaegu text-2xl font-bold text-[#5E9440]">everyone in the herd</p>
                <h1 className="text-5xl font-extrabold">Clients</h1>
            </header>

            {error && <p role="alert" className="mb-4 rounded-xl border-2 border-[#B64331] bg-[#F8D9C6] px-4 py-3 font-nunito text-sm font-bold">{error}</p>}

            <div className="mb-6 grid gap-4 md:grid-cols-3">
                <MetricCard label="Total clients" value={data?.stats.total ?? null} color="#CFE6F2" />
                <MetricCard label="New this month" value={data?.stats.newThisMonth ?? null} color="#DCEFC6" />
                <MetricCard label="Suspended" value={data?.stats.suspended ?? null} color="#F8D9C6" />
            </div>

            <section className="overflow-hidden rounded-2xl border-2 border-[#5B5A4A] bg-[#FFFDF6] p-4 shadow-[4px_4px_0_#23261C] sm:p-5">
                <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-bricolage text-2xl font-extrabold">All accounts</h2>
                    <label className="flex h-11 w-full items-center gap-2 rounded-xl border-2 border-[#5B5A4A] bg-[#FFFDF6] px-3 sm:w-72">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
                            <circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 5 5" />
                        </svg>
                        <input
                            value={search}
                            onChange={(event) => {
                                setSearch(event.target.value);
                                setPage(1);
                            }}
                            placeholder="Search name or email…"
                            aria-label="Search clients by name, username, or email"
                            className="min-w-0 flex-1 bg-transparent font-nunito text-sm outline-none placeholder:text-[#777466]"
                        />
                    </label>
                </header>

                <div className="overflow-x-auto">
                    <table className="w-full min-w-[720px] border-collapse text-left font-nunito">
                        <thead>
                            <tr className="border-b-2 border-[#5B5A4A] text-xs font-extrabold uppercase tracking-wider text-[#5B5A4A]">
                                <th className="px-3 py-3">Client</th>
                                <th className="px-3 py-3 text-center">Reports</th>
                                <th className="px-3 py-3 text-center">Requests</th>
                                <th className="px-3 py-3">Joined</th>
                                <th className="px-3 py-3">Status</th>
                                <th className="px-3 py-3 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {data === null ? (
                                Array.from({ length: 5 }, (_, index) => (
                                    <tr key={index} className="border-b-2 border-dashed border-[#E2DBC4]">
                                        <td colSpan={6} className="px-3 py-6"><div className="h-5 animate-pulse rounded bg-[#F3EEDF]" /></td>
                                    </tr>
                                ))
                            ) : pageClients.length ? (
                                pageClients.map((client, index) => (
                                    <tr key={client.id} className="border-b-2 border-dashed border-[#E2DBC4] last:border-b-0">
                                        <td className="px-3 py-3">
                                            <div className="flex items-center gap-3">
                                                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-[#23261C] font-nunito text-xs font-extrabold" style={{ backgroundColor: AVATAR_COLORS[index % AVATAR_COLORS.length] }}>
                                                    {initials(client.displayName)}
                                                </span>
                                                <span className="min-w-0">
                                                    <span className="block truncate text-sm font-extrabold">{client.displayName}</span>
                                                    <span className="block truncate text-xs text-[#5B5A4A]">{client.email}</span>
                                                </span>
                                            </div>
                                        </td>
                                        <td className="px-3 py-3 text-center text-sm font-extrabold">{client.reports}</td>
                                        <td className="px-3 py-3 text-center text-sm font-extrabold">{client.requests}</td>
                                        <td className="px-3 py-3 text-sm text-[#5B5A4A]">{joinedDate(client.createdAt)}</td>
                                        <td className="px-3 py-3">
                                            <span className={`rounded-full border px-3 py-1.5 text-xs font-extrabold ${client.suspended ? "border-[#5B5A4A] bg-[#F8D9C6]" : "border-[#5E9440] bg-[#DCEFC6]"}`}>
                                                {client.suspended ? "Suspended" : "Active"}
                                            </span>
                                        </td>
                                        <td className="px-3 py-3">
                                            <div className="flex items-center justify-end gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => setEditing(client)}
                                                    aria-label={`Edit ${client.displayName}`}
                                                    title="Edit client"
                                                    className="flex h-11 w-11 items-center justify-center rounded-lg border-2 border-[#23261C] bg-[#FBE7A6] transition hover:-translate-y-0.5"
                                                >
                                                    <EditIcon />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => toggleSuspended(client)}
                                                    disabled={busyId === client.id}
                                                    className="min-w-[92px] rounded-lg border-2 border-[#23261C] bg-[#FFFDF6] px-3 py-2.5 text-xs font-extrabold transition hover:bg-[#F3EEDF] disabled:opacity-50"
                                                >
                                                    {busyId === client.id ? "Saving…" : client.suspended ? "Reactivate" : "Suspend"}
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={6} className="px-3 py-12 text-center text-base font-bold text-[#5B5A4A]">
                                        {search ? "No clients match that search." : "No client accounts yet."}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
                {pageCount > 1 && (
                    <footer className="mt-3 flex items-center justify-between border-t-2 border-dashed border-[#E2DBC4] pt-3 font-nunito text-xs font-bold">
                        <span>{visibleClients.length} accounts</span>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                disabled={page === 1}
                                onClick={() => setPage((current) => Math.max(1, current - 1))}
                                className="rounded-lg border-2 border-[#23261C] px-3 py-1.5 disabled:opacity-40"
                            >
                                Previous
                            </button>
                            <span>{page} / {pageCount}</span>
                            <button
                                type="button"
                                disabled={page === pageCount}
                                onClick={() => setPage((current) => Math.min(pageCount, current + 1))}
                                className="rounded-lg border-2 border-[#23261C] px-3 py-1.5 disabled:opacity-40"
                            >
                                Next
                            </button>
                        </div>
                    </footer>
                )}
            </section>

            {editing && (
                <EditClientDialog
                    key={editing.id}
                    client={editing}
                    onClose={() => setEditing(null)}
                    onSaved={updateClient}
                />
            )}
        </div>
    );
}
