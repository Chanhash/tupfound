import { config } from "./config.js";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import authRouter from "./routes/auth.js";
import adminRouter from "./routes/admin.js";
import itemsRouter from "./routes/items.js";
import { requireAuth, requireRole } from "./lib/middleware.js";
import { errorHandler, notFound } from "./lib/http.js";
import { supabaseAdmin } from "./lib/supabase.js";

const app = express();

app.disable("x-powered-by");
app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

app.use(cors({ origin: config.clientOrigin, credentials: true }));

app.use("/api/auth", authRouter);
app.use("/api/admin", requireAuth, requireRole("admin"), adminRouter);
app.use("/api/items", requireAuth, itemsRouter);

app.get("/api/health", async (_req, res) => {
  const { error } = await supabaseAdmin.from("categories").select("id").limit(1);
  if (error) {
    console.error("Health check failed:", error);
    res.status(503).json({ ok: false, database: "unavailable" });
    return;
  }
  res.json({ ok: true, database: "connected" });
});

app.use(notFound);
app.use(errorHandler);

app.listen(config.port, () => {
  console.log(`Server running on port ${config.port}`);
});
