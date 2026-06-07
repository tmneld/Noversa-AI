import { Router, type IRouter } from "express";
import { db, usersTable, invoicesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";

const router: IRouter = Router();

const PROMO_CODES: Record<string, { days: number; label: string }> = {
  noversa: { days: 30, label: "30-day Pro trial" },
};

const PLAN_PRICES = {
  monthly: { amount: 999, description: "Noversa Pro – Monthly" },
  yearly:  { amount: 9588, description: "Noversa Pro – Yearly (save 20%)" },
};

router.get("/billing/plan", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, session.userId));
  if (!user) { res.status(404).json({ error: "User not found" }); return; }

  const now = new Date();
  const isActive = user.plan === "pro" && (!user.planExpiresAt || user.planExpiresAt > now);

  res.json({
    plan: isActive ? "pro" : "free",
    billingCycle: user.billingCycle ?? null,
    planExpiresAt: user.planExpiresAt ?? null,
    promoApplied: user.promoApplied ?? null,
  });
});

router.post("/billing/promo", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const { code } = req.body as { code?: string };

  if (!code) { res.status(400).json({ error: "Promo code is required" }); return; }

  const promo = PROMO_CODES[code.trim().toLowerCase()];
  if (!promo) { res.status(400).json({ error: "Invalid promo code" }); return; }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, session.userId));
  if (!user) { res.status(404).json({ error: "User not found" }); return; }

  if (user.promoApplied) {
    res.status(409).json({ error: "A promo code has already been applied to your account" });
    return;
  }

  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + promo.days);

  await db.update(usersTable).set({
    plan: "pro",
    planExpiresAt: expiresAt,
    promoApplied: code.trim().toLowerCase(),
    billingCycle: null,
  }).where(eq(usersTable.id, session.userId));

  await db.insert(invoicesTable).values({
    userId: session.userId,
    amount: 0,
    currency: "usd",
    description: `Promo code "${code.trim().toLowerCase()}" – ${promo.label}`,
    status: "paid",
    planType: "promo",
  });

  res.json({
    message: `Promo applied! Enjoy ${promo.days} days of Pro.`,
    plan: "pro",
    planExpiresAt: expiresAt,
  });
});

router.post("/billing/subscribe", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const { cycle } = req.body as { cycle?: "monthly" | "yearly" };

  if (!cycle || !["monthly", "yearly"].includes(cycle)) {
    res.status(400).json({ error: "cycle must be 'monthly' or 'yearly'" });
    return;
  }

  const price = PLAN_PRICES[cycle];
  const expiresAt = new Date();
  if (cycle === "monthly") {
    expiresAt.setMonth(expiresAt.getMonth() + 1);
  } else {
    expiresAt.setFullYear(expiresAt.getFullYear() + 1);
  }

  await db.update(usersTable).set({
    plan: "pro",
    planExpiresAt: expiresAt,
    billingCycle: cycle,
  }).where(eq(usersTable.id, session.userId));

  const [invoice] = await db.insert(invoicesTable).values({
    userId: session.userId,
    amount: price.amount,
    currency: "usd",
    description: price.description,
    status: "paid",
    planType: cycle,
  }).returning();

  res.status(201).json({
    message: "Subscription activated",
    plan: "pro",
    billingCycle: cycle,
    planExpiresAt: expiresAt,
    invoice,
  });
});

router.get("/billing/invoices", requireAuth, async (req, res): Promise<void> => {
  const session = req.session as any;
  const invoices = await db
    .select()
    .from(invoicesTable)
    .where(eq(invoicesTable.userId, session.userId))
    .orderBy(invoicesTable.createdAt);

  res.json(invoices.reverse());
});

export default router;
