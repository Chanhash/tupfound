import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { createAuthClient, supabaseAdmin } from "../lib/supabase.js";
import { ACCESS_COOKIE, clearSessionCookies, setSessionCookies } from "../lib/session.js";
import { getAuthUser, requireAuth } from "../lib/middleware.js";
import { HttpError, parse } from "../lib/http.js";

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many attempts. Please try again in a few minutes." },
});

const email = z.email("Please enter a valid email address.").trim().toLowerCase();

const loginSchema = z.object({
  email,
  password: z.string().min(1, "Password is required."),
});

const registerSchema = z.object({
  email,
  password: z.string().min(8, "Password must be at least 8 characters."),
  displayName: z.string().trim().min(1, "Display name is required.").max(50, "Display name must be at most 50 characters."),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]{3,20}$/, "Username must be 3-20 characters: letters, numbers, or underscores."),
});

const USERNAME_TAKEN = "That username is already taken.";

async function isUsernameTaken(username: string) {
  const { data, error } = await supabaseAdmin.from("profiles").select("id").eq("username", username).maybeSingle();
  if (error) throw error;
  return data !== null;
}

// Updates the profile if something already created it, otherwise inserts it.
async function saveProfile(id: string, email: string, displayName: string, username: string) {
  const fields = { display_name: displayName, username };
  const updated = await supabaseAdmin.from("profiles").update(fields).eq("id", id).select("id");
  if (updated.error) return updated.error;
  if (updated.data.length > 0) return null;
  const inserted = await supabaseAdmin.from("profiles").insert({ id, email, role: "user", ...fields });
  return inserted.error;
}

router.post("/register", authLimiter, async (req, res) => {
  const { email, password, displayName, username } = parse(registerSchema, req.body);

  // Checked up front so we don't create an auth user we'd have to roll back.
  if (await isUsernameTaken(username)) throw new HttpError(409, USERNAME_TAKEN);

  const { data, error } = await createAuthClient().auth.signUp({
    email,
    password,
    options: { data: { display_name: displayName, username } },
  });
  if (error) throw new HttpError(400, error.message);

  // With email confirmation on, an already-registered email gets a fake user with no
  // identities. Don't write a profile for it, and don't reveal that the email exists.
  const isRealNewUser = data.user && (data.user.identities?.length ?? 0) > 0;

  if (data.user && isRealNewUser) {
    const profileError = await saveProfile(data.user.id, email, displayName, username);
    if (profileError) {
      // Lost a race for the username (or the insert failed): undo the signup.
      await supabaseAdmin.auth.admin.deleteUser(data.user.id).catch(() => {});
      if (profileError.code === "23505") throw new HttpError(409, USERNAME_TAKEN);
      throw profileError;
    }
  }

  if (data.session && data.user) {
    setSessionCookies(res, data.session);
    const user = await getAuthUser(data.user.id, data.user.email);
    res.status(201).json({ user, confirmEmail: false });
    return;
  }

  res.status(201).json({ user: null, confirmEmail: true });
});

router.post("/login", authLimiter, async (req, res) => {
  const body = parse(loginSchema, req.body);

  const { data, error } = await createAuthClient().auth.signInWithPassword(body);
  if (error) {
    if (error.code === "email_not_confirmed") throw new HttpError(403, "Please confirm your email before logging in.");
    if (error.status === 400) throw new HttpError(401, "Invalid email or password.");
    throw new HttpError(502, "Unable to log in right now.");
  }

  setSessionCookies(res, data.session);
  const user = await getAuthUser(data.user.id, data.user.email);
  res.json({ user });
});

router.post("/logout", async (req, res) => {
  const accessToken: string | undefined = req.cookies[ACCESS_COOKIE];
  if (accessToken) {
    await supabaseAdmin.auth.admin.signOut(accessToken).catch(() => {});
  }
  clearSessionCookies(res);
  res.status(204).end();
});

router.get("/me", requireAuth, (req, res) => {
  res.json({ user: req.user });
});

export default router;
