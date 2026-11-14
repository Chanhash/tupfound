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
}

router.get("/stats", async (_req, res) => {
  const [reported, registered, lost, found, matched, ready, retrieved] = await Promise.all([
    countItems("stage", "reported"),
    countItems("stage", "registered"),
    countItems("type", "lost"),
    countItems("type", "found"),
    countItems("stage", "matched"),
    countItems("stage", "ready"),
    countItems("stage", "retrieved")
  ]);

  res.json({ reported, registered, lost, found, matched, ready, retrieved });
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

  const { data, error } = await supabaseAdmin
    .from("items")
    .select("id, name, type, location, created_at")
    .eq("stage", "reported")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;

  res.json({ items: data ?? [] });
});

const reviewParams = z.object({ id: z.coerce.number().int().positive() });
const reviewBody = z.object({ action: z.enum(["approve", "reject"]) });

router.post("/reports/:id/review", async (req, res) => {
  const { id } = parse(reviewParams, req.params);
  const { action } = parse(reviewBody, req.body);

  const query = action === "approve"
    ? supabaseAdmin.from("items").update({ stage: "registered", updated_at: new Date().toISOString() })
    : supabaseAdmin.from("items").delete();

  const { data, error } = await query.eq("id", id).eq("stage", "reported").select("id");
  if (error) throw error;
  if (!data?.length) throw new HttpError(404, "Report not found or already reviewed.");

  res.status(204).end();
});

const itemsQuery = z.object({
  type: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

router.get("/items", async (req, res) => {
  const { type, page, pageSize } = parse(itemsQuery, req.query);
  const from = (page - 1) * pageSize;

  let query = supabaseAdmin.from("items").select("*", { count: "exact" }).range(from, from + pageSize - 1);
  if (type) query = query.eq("type", type);

  const { data, count, error } = await query;
  if (error) throw error;

  res.json({ items: data, total: count ?? 0, page, pageSize });
});

router.get("/categories", async (_req, res) => {
  const { data, error } = await supabaseAdmin
    .from("items")
    .select("category_id, categories(id, name)");

  if (error) throw error;

  const counts: Record<string, number> = {};

  data.forEach((value: any) => {
    const categories = value.categories as {
      id: number;
      name: string;
    } | null;

    if (!categories) return;

    counts[categories.name] = (counts[categories.name] ?? 0) + 1;
  });

  const categories = Object.entries(counts)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

  res.json({ categories });
});

export default router;
