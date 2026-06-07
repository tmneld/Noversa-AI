import { Request, Response, NextFunction } from "express";
import { db, orgMembershipsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { hasOrgRole } from "../lib/org-roles";

function parseId(raw: string | string[] | undefined): number {
  const s = Array.isArray(raw) ? raw[0] : raw ?? "";
  return parseInt(s, 10);
}

export function requireOrgRole(minRole: string) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const session = req.session as any;
    if (!session?.userId) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const orgId = parseId(req.params.id ?? req.params.orgId);
    if (isNaN(orgId)) {
      res.status(400).json({ error: "Invalid organization ID" });
      return;
    }

    const [membership] = await db
      .select()
      .from(orgMembershipsTable)
      .where(and(eq(orgMembershipsTable.orgId, orgId), eq(orgMembershipsTable.userId, session.userId)));

    if (!membership) {
      res.status(404).json({ error: "Organization not found" });
      return;
    }

    if (!hasOrgRole(membership.role, minRole)) {
      res.status(403).json({ error: "Insufficient permissions" });
      return;
    }

    res.locals.orgMembership = membership;
    next();
  };
}
