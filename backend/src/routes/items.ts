import { Router } from "express";
import { z } from "zod";
import { supabaseAdmin } from "../lib/supabase.js";
import { HttpError, parse } from "../lib/http.js";

// Client-facing item routes. Mounted behind requireAuth, so req.user is always set.
const router = Router();

// Found items that an admin has approved and nobody has been matched to yet.
const BROWSABLE_STAGE = "registered";

const FOUND_COLUMNS = "id, name, location, occurred_on, created_at, category_id, reported_by, categories(name)";

type FoundRow = {
  id: number;
  name: string;
  location: string | null;
  occurred_on: string | null;
  created_at: string;
  category_id: number | null;
  reported_by: string | null;
  categories: { name: string } | null;
};

/** Shape found rows for the client, flagging ones this user already asked for or reported. */
async function toFoundItems(rows: FoundRow[], userId: string) {
  const ids = rows.map((r) => r.id);
  let requested = new Set<number>();
  if (ids.length) {
    const { data, error } = await supabaseAdmin
      .from("retrieval_requests")
      .select("item_id")
      .eq("user_id", userId)
      .in("item_id", ids);
    if (error) throw error;
    requested = new Set(data.map((r) => r.item_id as number));
  }

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    location: r.location,
    date: r.occurred_on ?? r.created_at,
    categoryId: r.category_id,
    category: r.categories?.name ?? null,
    requested: requested.has(r.id),
    mine: r.reported_by === userId,
  }));
}

/** Escape LIKE wildcards so a search for "100%" means the literal text. */
function likePattern(q: string): string {
  return `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

router.get("/categories", async (_req, res) => {
  const { data, error } = await supabaseAdmin.from("categories").select("id, name").order("id");
  if (error) throw error;
  res.json({ categories: data ?? [] });
});

const foundQuery = z.object({
  category: z.coerce.number().int().positive().optional(),
  q: z.string().trim().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(60).default(24),
});

router.get("/found", async (req, res) => {
  const { category, q, limit } = parse(foundQuery, req.query);

  let query = supabaseAdmin
    .from("items")
    .select(FOUND_COLUMNS)
    .eq("type", "found")
    .eq("stage", BROWSABLE_STAGE)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (category) query = query.eq("category_id", category);
  if (q) query = query.ilike("name", likePattern(q));

  const { data, error } = await query.returns<FoundRow[]>();
  if (error) throw error;

  res.json({ items: await toFoundItems(data ?? [], req.user!.id) });
});

const claimParams = z.object({ id: z.coerce.number().int().positive() });

router.post("/found/:id/claim", async (req, res) => {
  const { id } = parse(claimParams, req.params);
  const userId = req.user!.id;

  const { data: item, error: itemError } = await supabaseAdmin
    .from("items")
    .select("id, reported_by")
    .eq("id", id)
    .eq("type", "found")
    .eq("stage", BROWSABLE_STAGE)
    .maybeSingle();
  if (itemError) throw itemError;
  if (!item) throw new HttpError(404, "That item isn't available to claim.");
  if (item.reported_by === userId) throw new HttpError(400, "You reported this item yourself.");

  const { data, error } = await supabaseAdmin
    .from("retrieval_requests")
    .insert({ item_id: id, user_id: userId })
    .select("id, status, created_at")
    .single();
  if (error?.code === "23505") throw new HttpError(409, "You already requested this item.");
  if (error) throw error;

  const { data: matchedItem, error: matchError } = await supabaseAdmin
    .from("items")
    .update({ stage: "matched", updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("stage", BROWSABLE_STAGE)
    .select("id")
    .maybeSingle();
  if (matchError || !matchedItem) {
    const { error: cleanupError } = await supabaseAdmin
      .from("retrieval_requests")
      .delete()
      .eq("id", data.id);
    if (cleanupError) throw cleanupError;
    if (matchError) throw matchError;
    throw new HttpError(409, "That item has already been requested.");
  }

  res.status(201).json({ request: data });
});

router.get("/mine", async (req, res) => {
  const userId = req.user!.id;

  const [reports, requests] = await Promise.all([
    supabaseAdmin
      .from("items")
      .select("id, name, type, stage, created_at")
      .eq("reported_by", userId)
      .order("created_at", { ascending: false })
      .limit(50),
    supabaseAdmin
      .from("retrieval_requests")
      .select("id, status, created_at, items(name)")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(50)
      .returns<{ id: number; status: string; created_at: string; items: { name: string } | null }[]>(),
  ]);
  if (reports.error) throw reports.error;
  if (requests.error) throw requests.error;

  const entries = [
    ...(reports.data ?? []).map((r) => ({
      key: `report-${r.id}`,
      kind: r.type === "lost" ? "lost_report" : "found_report",
      name: r.name,
      status: r.stage,
      created_at: r.created_at,
    })),
    ...(requests.data ?? []).map((r) => ({
      key: `request-${r.id}`,
      kind: "retrieval_request",
      name: r.items?.name ?? "Removed item",
      status: r.status,
      created_at: r.created_at,
    })),
  ].sort((a, b) => b.created_at.localeCompare(a.created_at));

  res.json({ entries });
});

const reportBody = z
  .object({
    type: z.enum(["lost", "found"]),
    name: z.string().trim().min(1, "Tell us what the item is.").max(100, "Item name must be at most 100 characters."),
    categoryId: z.number().int().positive().nullable(),
    occurredOn: z.iso.date("Please pick a valid date.").nullable(),
    location: z.string().trim().max(150, "Location must be at most 150 characters.").nullable(),
    description: z.string().trim().max(1000, "Description must be at most 1000 characters.").nullable(),
    heldAt: z.enum(["desk", "reporter"]).nullable(),
  })
  .refine((b) => !b.occurredOn || b.occurredOn <= new Date().toISOString().slice(0, 10), {
    message: "The date can't be in the future.",
  });

const MATCH_LIMIT = 3;

router.post("/reports", async (req, res) => {
  const body = parse(reportBody, req.body);
  const userId = req.user!.id;

  const { data: item, error } = await supabaseAdmin
    .from("items")
    .insert({
      type: body.type,
      name: body.name,
      category_id: body.categoryId,
      occurred_on: body.occurredOn,
      location: body.location || null,
      description: body.description || null,
      held_at: body.type === "found" ? body.heldAt ?? "desk" : null,
      stage: "reported",
      reported_by: userId,
    })
    .select("id")
    .single();
  if (error?.code === "23503") throw new HttpError(400, "Unknown category.");
  if (error) throw error;

  // For a lost item, suggest found items in the same category.
  let matches: Awaited<ReturnType<typeof toFoundItems>> = [];
  if (body.type === "lost" && body.categoryId) {
    const { data, error: matchError } = await supabaseAdmin
      .from("items")
      .select(FOUND_COLUMNS)
      .eq("type", "found")
      .eq("stage", BROWSABLE_STAGE)
      .eq("category_id", body.categoryId)
      .order("created_at", { ascending: false })
      .limit(MATCH_LIMIT)
      .returns<FoundRow[]>();
    if (matchError) throw matchError;
    matches = await toFoundItems(data ?? [], userId);
  }

  res.status(201).json({ id: item.id, matches });
});

export default router;
