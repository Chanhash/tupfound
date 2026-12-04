import { Router } from "express";
import { z } from "zod";
import { supabaseAdmin } from "../lib/supabase.js";
import { HttpError, parse } from "../lib/http.js";

const router = Router();

async function countItems(column: string, value: string): Promise<number> {
  const { count, error } = await supabaseAdmin
    .from("items")
    .select("*", { count: "exact", head: true })
    .eq(column, value);
  if (error) throw error;
  return count ?? 0;
};

async function countClaimedItems(): Promise<number> {
  const { count, error } = await supabaseAdmin
    .from("items")
    .select("*", { count: "exact", head: true })
    .in("stage", ["matched", "ready", "retrieved"]);
  if (error) throw error;
  return count ?? 0;
}

router.get("/stats", async (_req, res) => {
  const [reported, registered, lost, found, matched, ready, retrieved, claimed] = await Promise.all([
    countItems("stage", "reported"),
    countItems("stage", "registered"),
    countItems("type", "lost"),
    countItems("type", "found"),
    countItems("stage", "matched"),
    countItems("stage", "ready"),
    countItems("stage", "retrieved"),
    countClaimedItems()
  ]);

  res.json({ reported, registered, lost, found, matched, ready, retrieved, claimed });
});

const weeklyQuery = z.object({
  from: z.iso.datetime({ offset: true }),
});

router.get("/weekly", async (req, res) => {
  const { from } = parse(weeklyQuery, req.query);
  const to = new Date(new Date(from).getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();

  const { data, error } = await supabaseAdmin
    .from("items")
    .select("created_at, type")
    .in("type", ["lost", "found"])
    .gte("created_at", from)
    .lt("created_at", to)
    .limit(10000);
  if (error) throw error;

  res.json({ items: data ?? [] });
});

const reportsQuery = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(5),
});

router.get("/reports", async (req, res) => {
  const { limit } = parse(reportsQuery, req.query);

  const { data, count, error } = await supabaseAdmin
    .from("items")
    .select("id, name, type, location, description, occurred_on, category_id, held_at, created_at, reported_by, categories(name)", { count: "exact" })
    .eq("stage", "reported")
    .order("created_at", { ascending: false })
    .limit(limit)
    .returns<{
      id: number;
      name: string;
      type: "lost" | "found";
      location: string | null;
      description: string | null;
      occurred_on: string | null;
      category_id: number | null;
      held_at: "desk" | "reporter" | null;
      created_at: string;
      reported_by: string | null;
      categories: { name: string } | null;
    }[]>();
  if (error) throw error;

  const reporterIds = [...new Set((data ?? []).flatMap((report) => report.reported_by ? [report.reported_by] : []))];
  const { data: profiles, error: profilesError } = reporterIds.length
    ? await supabaseAdmin
        .from("profiles")
        .select("id, display_name, username")
        .in("id", reporterIds)
        .returns<{ id: string; display_name: string | null; username: string | null }[]>()
    : { data: [], error: null };
  if (profilesError) throw profilesError;

  const profilesById = new Map((profiles ?? []).map((profile) => [profile.id, profile]));
  const items = (data ?? []).map((report) => {
    const profile = report.reported_by ? profilesById.get(report.reported_by) : null;
    return {
      ...report,
      category: report.categories?.name ?? null,
      reporter: profile?.display_name || profile?.username || "Unknown reporter",
    };
  });

  res.json({ items, total: count ?? 0 });
});

const retrievalsQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(5),
});

router.get("/retrievals", async (req, res) => {
  const { limit } = parse(retrievalsQuery, req.query);
  const rejectedSince = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const [requestResult, rejectedResult] = await Promise.all([
    supabaseAdmin
      .from("retrieval_requests")
      .select("id, user_id, item_id, status, created_at, items!inner(name, stage)")
      .eq("items.stage", "matched")
      .in("status", ["pending", "verifying", "ready", "retrieved"])
      .order("created_at", { ascending: false })
      .limit(limit)
      .returns<{
        id: number;
        user_id: string;
        item_id: number;
        status: string;
        created_at: string;
        items: { name: string; stage: string } | null;
      }[]>(),
    supabaseAdmin
      .from("retrieval_requests")
      .select("id", { count: "exact", head: true })
      .eq("status", "rejected")
      .gte("rejected_at", rejectedSince),
  ]);
  if (requestResult.error) throw requestResult.error;
  if (rejectedResult.error) throw rejectedResult.error;
  const requestRows = requestResult.data ?? [];

  const userIds = [...new Set(requestRows.map((request) => request.user_id))];
  const { data: profiles, error: profilesError } = userIds.length
    ? await supabaseAdmin
        .from("profiles")
        .select("id, display_name, username, email")
        .in("id", userIds)
        .returns<{ id: string; display_name: string | null; username: string | null; email: string }[]>()
    : { data: [], error: null };
  if (profilesError) throw profilesError;

  const profilesById = new Map((profiles ?? []).map((profile) => [profile.id, profile]));
  const requests = requestRows.map((request) => {
    const profile = profilesById.get(request.user_id);
    return {
      id: request.id,
      item: request.items?.name ?? "Removed item",
      claimant: profile?.display_name || profile?.username || profile?.email || "Former user",
      created_at: request.created_at,
      status: request.status,
    };
  });

  res.json({ requests, rejectedThisWeek: rejectedResult.count ?? 0 });
});

const retrievalParams = z.object({ id: z.coerce.number().int().positive() });
const retrievalStatusBody = z.object({
  status: z.enum(["verifying", "ready", "retrieved", "rejected"]),
});
const NEXT_RETRIEVAL_STATUSES: Record<string, string[]> = {
  pending: ["verifying", "rejected"],
  verifying: ["ready", "rejected"],
  ready: ["retrieved", "rejected"],
  retrieved: [],
  rejected: [],
};

router.patch("/retrievals/:id/status", async (req, res) => {
  const { id } = parse(retrievalParams, req.params);
  const { status } = parse(retrievalStatusBody, req.body);
  const { data: request, error: requestError } = await supabaseAdmin
    .from("retrieval_requests")
    .select("id, status, item_id")
    .eq("id", id)
    .maybeSingle();
  if (requestError) throw requestError;
  if (!request) throw new HttpError(404, "Retrieval request not found.");
  if (!NEXT_RETRIEVAL_STATUSES[request.status]?.includes(status)) {
    throw new HttpError(409, "That retrieval request can’t move to this status.");
  }

  let releasedItem = false;
  if (status === "rejected") {
    const { data: item, error: itemError } = await supabaseAdmin
      .from("items")
      .update({ stage: "registered", updated_at: new Date().toISOString() })
      .eq("id", request.item_id)
      .eq("stage", "matched")
      .select("id")
      .maybeSingle();
    if (itemError) throw itemError;
    if (!item) throw new HttpError(409, "The item is no longer available to release.");
    releasedItem = true;
  }

  const { data, error } = await supabaseAdmin
    .from("retrieval_requests")
    .update({
      status,
      ...(status === "rejected" ? { rejected_at: new Date().toISOString() } : {}),
    })
    .eq("id", id)
    .eq("status", request.status)
    .select("id")
    .maybeSingle();
  if (error || !data) {
    if (releasedItem) {
      const { error: restoreError } = await supabaseAdmin
        .from("items")
        .update({ stage: "matched", updated_at: new Date().toISOString() })
        .eq("id", request.item_id)
        .eq("stage", "registered");
      if (restoreError) throw restoreError;
    }
    if (error) throw error;
    throw new HttpError(409, "The retrieval request changed. Refresh and try again.");
  }

  res.status(204).end();
});

const trackingQuery = z.object({
  q: z.string().trim().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(100),
});

router.get("/tracking", async (req, res) => {
  const { q, limit } = parse(trackingQuery, req.query);
  let itemsQuery = supabaseAdmin
    .from("items")
    .select("id, name, type, location, stage, created_at, category_id, categories(name)", { count: "exact" })
    .order("created_at", { ascending: false })
    .limit(limit);

  if (q) {
    const id = q.match(/^#?IT-(\d+)$/i)?.[1] ?? (/^#?\d+$/.test(q) ? q.replace(/^#/, "") : null);
    if (id) {
      itemsQuery = itemsQuery.eq("id", Number(id));
    } else {
      const pattern = `%${escapeSearchValue(q)}%`;
      itemsQuery = itemsQuery.or(`name.ilike.${pattern},location.ilike.${pattern}`);
    }
  }

  const { data: itemRows, count, error: itemsError } = await itemsQuery
    .returns<{
      id: number;
      name: string;
      type: "lost" | "found";
      location: string | null;
      stage: string;
      created_at: string;
      category_id: number | null;
      categories: { name: string } | null;
    }[]>();
  if (itemsError) throw itemsError;

  const itemIds = (itemRows ?? []).map((item) => item.id);
  const { data: requestRows, error: requestsError } = itemIds.length
    ? await supabaseAdmin
        .from("retrieval_requests")
        .select("id, item_id, user_id, status, created_at")
        .in("item_id", itemIds)
        .in("status", ["pending", "verifying", "ready", "retrieved"])
        .order("created_at", { ascending: false })
        .returns<{ id: number; item_id: number; user_id: string; status: string; created_at: string }[]>()
    : { data: [], error: null };
  if (requestsError) throw requestsError;

  const requestByItem = new Map<number, NonNullable<typeof requestRows>[number]>();
  for (const request of requestRows ?? []) {
    if (!requestByItem.has(request.item_id)) requestByItem.set(request.item_id, request);
  }

  const userIds = [...new Set((requestRows ?? []).map((request) => request.user_id))];
  const { data: profiles, error: profilesError } = userIds.length
    ? await supabaseAdmin
        .from("profiles")
        .select("id, display_name, username, email")
        .in("id", userIds)
        .returns<{ id: string; display_name: string | null; username: string | null; email: string }[]>()
    : { data: [], error: null };
  if (profilesError) throw profilesError;

  const profilesById = new Map((profiles ?? []).map((profile) => [profile.id, profile]));
  const items = (itemRows ?? []).map((item) => {
    const request = requestByItem.get(item.id);
    const profile = request ? profilesById.get(request.user_id) : null;
    return {
      id: item.id,
      name: item.name,
      type: item.type,
      location: item.location,
      stage: item.stage,
      created_at: item.created_at,
      category: item.categories?.name ?? null,
      retrieval: request
        ? {
            id: request.id,
            status: request.status,
            created_at: request.created_at,
            claimant: profile?.display_name || profile?.username || profile?.email || "Former user",
          }
        : null,
    };
  });

  res.json({ items, total: count ?? 0 });
});

router.get("/clients", async (_req, res) => {
  const [profilesResult, usersResult] = await Promise.all([
    supabaseAdmin
      .from("profiles")
      .select("id, display_name, username, email, role")
      .eq("role", "user")
      .limit(1000),
    supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
  ]);
  if (profilesResult.error) throw profilesResult.error;
  if (usersResult.error) throw usersResult.error;

  const authUsers = usersResult.data.users;
  const authUsersById = new Map(authUsers.map((user) => [user.id, user]));
  const profiles = profilesResult.data ?? [];
  const userIds = profiles.map((profile) => profile.id);
  const reportCounts = new Map<string, number>();
  const requestCounts = new Map<string, number>();

  if (userIds.length) {
    const [reportsResult, requestsResult] = await Promise.all([
      supabaseAdmin
        .from("items")
        .select("reported_by")
        .in("reported_by", userIds)
        .limit(10000),
      supabaseAdmin
        .from("retrieval_requests")
        .select("user_id")
        .in("user_id", userIds)
        .limit(10000),
    ]);
    if (reportsResult.error) throw reportsResult.error;
    if (requestsResult.error) throw requestsResult.error;

    for (const report of reportsResult.data ?? []) {
      if (report.reported_by) reportCounts.set(report.reported_by, (reportCounts.get(report.reported_by) ?? 0) + 1);
    }
    for (const request of requestsResult.data ?? []) {
      if (request.user_id) requestCounts.set(request.user_id, (requestCounts.get(request.user_id) ?? 0) + 1);
    }
  }

  const now = Date.now();
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);
  const clients = profiles
    .flatMap((profile) => {
      const user = authUsersById.get(profile.id);
      if (!user) return [];
      const suspended = Boolean(user.banned_until && new Date(user.banned_until).getTime() > now);
      return [{
        id: profile.id,
        displayName: profile.display_name || profile.username || profile.email || "Unnamed client",
        username: profile.username,
        email: profile.email || user.email || "",
        createdAt: user.created_at,
        reports: reportCounts.get(profile.id) ?? 0,
        requests: requestCounts.get(profile.id) ?? 0,
        suspended,
      }];
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  res.json({
    clients,
    stats: {
      total: clients.length,
      newThisMonth: clients.filter((client) => new Date(client.createdAt) >= monthStart).length,
      suspended: clients.filter((client) => client.suspended).length,
    },
  });
});

const clientParams = z.object({ id: z.string().uuid() });
const clientUpdateBody = z.object({
  displayName: z.string().trim().min(1).max(50),
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,20}$/),
});

router.patch("/clients/:id", async (req, res) => {
  const { id } = parse(clientParams, req.params);
  const { displayName, username } = parse(clientUpdateBody, req.body);
  const { data, error } = await supabaseAdmin
    .from("profiles")
    .update({ display_name: displayName, username })
    .eq("id", id)
    .eq("role", "user")
    .select("id")
    .maybeSingle();
  if (error?.code === "23505") throw new HttpError(409, "That username is already taken.");
  if (error) throw error;
  if (!data) throw new HttpError(404, "Client not found.");

  res.status(204).end();
});

const clientStatusBody = z.object({ suspended: z.boolean() });

router.patch("/clients/:id/status", async (req, res) => {
  const { id } = parse(clientParams, req.params);
  const { suspended } = parse(clientStatusBody, req.body);
  const { data: profile, error: profileError } = await supabaseAdmin
    .from("profiles")
    .select("id")
    .eq("id", id)
    .eq("role", "user")
    .maybeSingle();
  if (profileError) throw profileError;
  if (!profile) throw new HttpError(404, "Client not found.");

  const { error } = await supabaseAdmin.auth.admin.updateUserById(id, {
    ban_duration: suspended ? "876000h" : "none",
  });
  if (error) throw error;

  res.status(204).end();
});

const reviewParams = z.object({ id: z.coerce.number().int().positive() });
const reviewBody = z.object({
  action: z.enum(["approve", "reject"]),
  type: z.enum(["lost", "found"]).optional(),
  note: z.string().trim().max(500).optional(),
});

router.post("/reports/:id/review", async (req, res) => {
  const { id } = parse(reviewParams, req.params);
  const { action, type, note } = parse(reviewBody, req.body);

  const query = action === "approve"
    ? supabaseAdmin.from("items").update({
        stage: "registered",
        updated_at: new Date().toISOString(),
        ...(type ? { type } : {}),
        ...(note !== undefined ? { review_note: note || null } : {}),
      })
    : supabaseAdmin.from("items").delete();

  const { data, error } = await query.eq("id", id).eq("stage", "reported").select("id");
  if (error) throw error;
  if (!data?.length) throw new HttpError(404, "Report not found or already reviewed.");

  res.status(204).end();
});

const itemsQuery = z.object({
  type: z.enum(["lost", "found"]).optional(),
  category: z.coerce.number().int().positive().optional(),
  q: z.string().trim().max(100).optional(),
  stage: z.enum(["claimed"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

function escapeSearchValue(value: string): string {
  return value.replace(/[\\%_(),]/g, (character) => `\\${character}`);
}

router.get("/items", async (req, res) => {
  const { type, category, q, stage, page, pageSize } = parse(itemsQuery, req.query);
  const from = (page - 1) * pageSize;

  let query = supabaseAdmin
    .from("items")
    .select("id, name, category_id, type, location, description, held_at, created_at, occurred_on, stage, categories(name)", { count: "exact" })
    .range(from, from + pageSize - 1);
  if (type) query = query.eq("type", type);
  if (category) query = query.eq("category_id", category);
  if (stage === "claimed") query = query.in("stage", ["matched", "ready", "retrieved"]);
  if (q) {
    const pattern = `%${escapeSearchValue(q)}%`;
    const filters = [`name.ilike.${pattern}`, `location.ilike.${pattern}`];
    if (/^\d+$/.test(q)) filters.push(`id.eq.${q}`);
    query = query.or(filters.join(","));
  }

  const { data, count, error } = await query;
  if (error) throw error;

  res.json({ items: data, total: count ?? 0, page, pageSize });
});

const itemParams = z.object({ id: z.coerce.number().int().positive() });

const itemUpdateBody = z.object({
  type: z.enum(["lost", "found"]),
  name: z.string().trim().min(1, "Item name is required.").max(100),
  categoryId: z.number().int().positive().nullable(),
  occurredOn: z.iso.date().nullable(),
  location: z.string().trim().max(150).nullable(),
  description: z.string().trim().max(1000).nullable(),
  heldAt: z.enum(["desk", "reporter"]).nullable(),
}).refine((body) => body.type !== "found" || body.heldAt !== null, {
  path: ["heldAt"],
  message: "Choose where the found item is being held.",
}).refine((body) => !body.occurredOn || body.occurredOn <= new Date().toISOString().slice(0, 10), {
  path: ["occurredOn"],
  message: "The date can't be in the future.",
});

router.patch("/items/:id", async (req, res) => {
  const { id } = parse(itemParams, req.params);
  const body = parse(itemUpdateBody, req.body);
  const { data, error } = await supabaseAdmin
    .from("items")
    .update({
      type: body.type,
      name: body.name,
      category_id: body.categoryId,
      occurred_on: body.occurredOn,
      location: body.location || null,
      description: body.description || null,
      held_at: body.type === "found" ? body.heldAt : null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error?.code === "23503") throw new HttpError(400, "Unknown category.");
  if (error) throw error;
  if (!data) throw new HttpError(404, "Item not found.");

  res.status(204).end();
});

router.delete("/items/:id", async (req, res) => {
  const { id } = parse(itemParams, req.params);
  const { data, error } = await supabaseAdmin
    .from("items")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new HttpError(404, "Item not found.");

  res.status(204).end();
});

router.get("/categories", async (_req, res) => {
  const [categoriesResult, itemsResult] = await Promise.all([
    supabaseAdmin.from("categories").select("id, name").order("name"),
    supabaseAdmin.from("items").select("category_id, type"),
  ]);
  if (categoriesResult.error) throw categoriesResult.error;
  if (itemsResult.error) throw itemsResult.error;

  const counts = new Map<number, { total: number; lost: number; found: number }>();
  for (const item of itemsResult.data ?? []) {
    if (item.category_id === null) continue;
    const categoryCount = counts.get(item.category_id) ?? { total: 0, lost: 0, found: 0 };
    categoryCount.total += 1;
    if (item.type === "lost") categoryCount.lost += 1;
    if (item.type === "found") categoryCount.found += 1;
    counts.set(item.category_id, categoryCount);
  }

  res.json({
    categories: (categoriesResult.data ?? []).map((category) => ({
      ...category,
      ...(counts.get(category.id) ?? { total: 0, lost: 0, found: 0 }),
      count: counts.get(category.id)?.total ?? 0,
    })),
  });
});

const categoryParams = z.object({ id: z.coerce.number().int().positive() });
const categoryBody = z.object({
  name: z.string().trim().min(1, "Category name is required.").max(60, "Category name must be at most 60 characters."),
});

async function ensureCategoryNameAvailable(name: string, exceptId?: number): Promise<void> {
  let query = supabaseAdmin.from("categories").select("id").eq("name", name).limit(1);
  if (exceptId !== undefined) query = query.neq("id", exceptId);
  const { data, error } = await query.maybeSingle();
  if (error) throw error;
  if (data) throw new HttpError(409, "A category with that name already exists.");
}

router.post("/categories", async (req, res) => {
  const { name } = parse(categoryBody, req.body);
  await ensureCategoryNameAvailable(name);
  const { data, error } = await supabaseAdmin
    .from("categories")
    .insert({ name })
    .select("id, name")
    .single();
  if (error?.code === "23505") throw new HttpError(409, "A category with that name already exists.");
  if (error) throw error;

  res.status(201).json({ category: { ...data, total: 0, lost: 0, found: 0 } });
});

router.patch("/categories/:id", async (req, res) => {
  const { id } = parse(categoryParams, req.params);
  const { name } = parse(categoryBody, req.body);
  await ensureCategoryNameAvailable(name, id);
  const { data, error } = await supabaseAdmin
    .from("categories")
    .update({ name })
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error?.code === "23505") throw new HttpError(409, "A category with that name already exists.");
  if (error) throw error;
  if (!data) throw new HttpError(404, "Category not found.");

  res.status(204).end();
});

router.delete("/categories/:id", async (req, res) => {
  const { id } = parse(categoryParams, req.params);
  const { data: category, error: categoryError } = await supabaseAdmin
    .from("categories")
    .select("id")
    .eq("id", id)
    .maybeSingle();
  if (categoryError) throw categoryError;
  if (!category) throw new HttpError(404, "Category not found.");

  const { error: itemsError } = await supabaseAdmin
    .from("items")
    .update({ category_id: null })
    .eq("category_id", id);
  if (itemsError) throw itemsError;

  const { data, error } = await supabaseAdmin
    .from("categories")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new HttpError(404, "Category not found.");

  res.status(204).end();
});

export default router;
