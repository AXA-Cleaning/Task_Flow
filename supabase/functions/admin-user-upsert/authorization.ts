export function canManageSuperAdminAccount(
  canManageSuperAdmins: boolean,
  targetRole: string | null = null,
  requestedRole: string | null = null,
): boolean {
  return canManageSuperAdmins || (targetRole !== 'super_admin' && requestedRole !== 'super_admin');
}
