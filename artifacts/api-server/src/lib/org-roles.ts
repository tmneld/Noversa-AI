export const ROLE_LEVEL: Record<string, number> = {
  owner: 4,
  admin: 3,
  editor: 2,
  member: 2,
  viewer: 1,
};

export const ORG_ROLES = ["owner", "admin", "editor", "viewer"] as const;
export type OrgRole = (typeof ORG_ROLES)[number];

export const ASSIGNABLE_ROLES: OrgRole[] = ["admin", "editor", "viewer"];

export function hasOrgRole(membershipRole: string, minRole: string): boolean {
  return (ROLE_LEVEL[membershipRole] ?? 0) >= (ROLE_LEVEL[minRole] ?? 999);
}

export function normalizeRole(role: string): string {
  if (role === "member") return "editor";
  return role;
}
