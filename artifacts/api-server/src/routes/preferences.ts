import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { sql } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";

const router: IRouter = Router();

const ALLOWED_PEBBLE_COLORS = new Set(["sage", "sky", "lilac", "amber"]);
const ALLOWED_FONTS = new Set(["default", "lexend", "atkinson", "opendyslexic"]);
const ALLOWED_READING_LEVELS = new Set(["simple", "standard", "detailed"]);
const ALLOWED_GRANULARITIES = new Set(["micro", "normal", "broad"]);
const ALLOWED_THEMES = new Set(["calm", "morning", "afternoon", "evening", "night"]);
const ALLOWED_COMMS = new Set(["warm", "direct", "balanced"]);

function sanitizePatch(raw: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (typeof raw.pebble_color === "string" && ALLOWED_PEBBLE_COLORS.has(raw.pebble_color)) out.pebble_color = raw.pebble_color;
  if (typeof raw.font_choice === "string" && ALLOWED_FONTS.has(raw.font_choice)) out.font_choice = raw.font_choice;
  if (typeof raw.reading_level === "string" && ALLOWED_READING_LEVELS.has(raw.reading_level)) out.reading_level = raw.reading_level;
  if (typeof raw.granularity === "string" && ALLOWED_GRANULARITIES.has(raw.granularity)) out.granularity = raw.granularity;
  if (typeof raw.color_theme === "string" && ALLOWED_THEMES.has(raw.color_theme)) out.color_theme = raw.color_theme;
  if (typeof raw.communication_style === "string" && ALLOWED_COMMS.has(raw.communication_style)) out.communication_style = raw.communication_style;
  if (typeof raw.bionic_reading === "boolean") out.bionic_reading = raw.bionic_reading;
  if (typeof raw.focus_mode === "boolean") out.focus_mode = raw.focus_mode;
  if (typeof raw.line_height === "number" && raw.line_height >= 1 && raw.line_height <= 3) out.line_height = raw.line_height;
  if (typeof raw.letter_spacing === "number" && raw.letter_spacing >= 0 && raw.letter_spacing <= 10) out.letter_spacing = raw.letter_spacing;
  if (typeof raw.timer_length_minutes === "number" && Number.isInteger(raw.timer_length_minutes) && raw.timer_length_minutes >= 5 && raw.timer_length_minutes <= 60) out.timer_length_minutes = raw.timer_length_minutes;
  if (typeof raw.name === "string" && raw.name.length <= 100) out.name = raw.name;
  if (typeof raw.language === "string" && raw.language.length <= 10) out.language = raw.language;
  return out;
}

router.get("/preferences/clarity", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const clarityUserId = String(session.userId);

  const result = await db.execute(sql`
    SELECT data FROM clarity_preferences WHERE user_id = ${clarityUserId}
  `) as any;
  const rows: any[] = Array.isArray(result) ? result : (result?.rows ?? []);
  const data = rows[0]?.data ?? {};

  res.json(data);
});

router.put("/preferences/clarity", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const clarityUserId = String(session.userId);

  if (!req.body || typeof req.body !== "object") {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const patch = sanitizePatch(req.body as Record<string, unknown>);
  if (Object.keys(patch).length === 0) {
    res.status(400).json({ error: "No valid preferences fields provided" });
    return;
  }

  const result = await db.execute(sql`
    INSERT INTO clarity_preferences(user_id, data, updated_at)
    VALUES (${clarityUserId}, ${JSON.stringify(patch)}::jsonb, NOW())
    ON CONFLICT (user_id) DO UPDATE
      SET data = clarity_preferences.data || ${JSON.stringify(patch)}::jsonb,
          updated_at = NOW()
    RETURNING data
  `) as any;
  const rows: any[] = Array.isArray(result) ? result : (result?.rows ?? []);
  const data = rows[0]?.data ?? patch;

  res.json(data);
});

export default router;
