/**
 * TechnoKraft CRM Security & Confidentiality Utility
 * 
 * Provides centralized helper functions to safeguard the System Administrator
 * and Super Admin accounts across all modules (Employees, Attendance, Settings).
 * 
 * Note:
 * - Siddhant Dadel (siddhantdadel10@gmail.com) is the ONE AND ONLY Superior Root Super Admin.
 *   The Superior Super Admin has full, unrestricted access to manage, edit, activate, deactivate,
 *   or delete any user in the system (including other Super Admins).
 * - Regular 'Admin' is NOT Super Admin and must never be treated as Super Admin.
 */

export interface SecurityUserLike {
  id?: string | number | null;
  isSuperAdmin?: boolean | null;
  accessRole?: string | null;
  role?: string | null;
  username?: string | null;
  email?: string | null;
  employeeCode?: string | null;
  employeeName?: string | null;
  employeeRole?: string | null;
}

const SUPER_ADMIN_ROLES = new Set([
  'super admin',
  'superadmin',
  'super_admin',
]);

/**
 * Returns true if the user is the ONE AND ONLY Superior Root Super Admin.
 * Has unrestricted full authority over all users, including other Super Admins.
 */
export const isSuperiorSuperAdmin = (entity?: SecurityUserLike | null): boolean => {
  if (!entity) return false;
  const email = (entity.email || '').trim().toLowerCase();
  const username = (entity.username || '').trim().toLowerCase();
  return (
    email === 'siddhantdadel10@gmail.com' ||
    username === 'siddhantdadel' ||
    username === 'siddhantdadel10'
  );
};

/**
 * Checks if a given record, employee, or attendance entry belongs to any Super Admin account.
 */
export const isSuperAdminRecord = (entity?: SecurityUserLike | null): boolean => {
  if (!entity) return false;

  // 1. Explicit boolean flag if supplied by backend DTO
  if (entity.isSuperAdmin === true || (entity as any).is_super_admin === true) {
    return true;
  }

  // 2. Exact accessRole matching against Super Admin.
  const accessRole = (entity.accessRole || '').trim().toLowerCase();
  if (SUPER_ADMIN_ROLES.has(accessRole)) {
    return true;
  }

  // 3. Superior Root Super Admin accounts: Siddhant Dadel
  const email = (entity.email || '').trim().toLowerCase();
  const username = (entity.username || '').trim().toLowerCase();
  if (
    email === 'siddhantdadel10@gmail.com' ||
    username === 'siddhantdadel' ||
    username === 'siddhantdadel10'
  ) {
    return true;
  }

  return false;
};

/**
 * Checks if a caller has permission to edit, update or reset password for a target employee.
 * - Superior Super Admin (Siddhant Dadel) has FULL unrestricted authority over ANY employee.
 * - Any user can manage their own profile.
 * - Standard users cannot manage a Super Admin profile.
 */
export const canManageEmployee = (
  caller?: SecurityUserLike | null,
  target?: SecurityUserLike | null
): boolean => {
  if (!caller || !target) return false;
  // Superior Root Super Admin has absolute unrestricted control
  if (isSuperiorSuperAdmin(caller)) return true;
  // Account owner can always manage their own profile
  const isSelf =
    (caller.id !== undefined && target.id !== undefined && String(caller.id) === String(target.id)) ||
    (caller.employeeCode && target.employeeCode && caller.employeeCode === target.employeeCode);
  if (isSelf) return true;
  // Non-superior caller cannot modify any Super Admin account
  if (isSuperAdminRecord(target)) return false;
  return true;
};

/**
 * Checks if the currently logged-in user is a Super Admin or System Administrator.
 */
export const isCurrentUserSuperAdmin = (currentUser?: SecurityUserLike | null): boolean => {
  if (!currentUser) return false;
  return isSuperAdminRecord(currentUser);
};

/**
 * Checks if user belongs to Super Admin or System Administrator roles
 * (used where administrative accounts are exempt from employee task/logout workflows).
 */
export const isSuperAdminOrSystemAdmin = (entity?: SecurityUserLike | null): boolean => {
  if (!entity) return false;
  if (isSuperAdminRecord(entity) || isSuperiorSuperAdmin(entity)) return true;
  const ar = (entity.accessRole || '').trim().toLowerCase();
  const r = (entity.role || '').trim().toLowerCase();
  return (
    ar === 'system administrator' ||
    ar === 'system admin' ||
    r === 'super admin' ||
    r === 'superadmin' ||
    r === 'super_admin' ||
    r === 'system administrator' ||
    r === 'system admin'
  );
};

const DAILY_REPORTS_EXACT_ROLES = new Set([
  'super admin',
  'superadmin',
  'super_admin',
  'system administrator',
  'system admin',
  'systemadministrator',
  'manager',
  'sales manager',
  'project manager',
  'delivery manager',
  'engineering manager',
  'tech lead',
  'tech lead / solutions architect',
  'lead software engineer',
  'team lead',
  'project lead',
  'technical lead',
  'qa lead',
]);

const matchesDailyReportRole = (rawRole?: string | null): boolean => {
  if (!rawRole) return false;
  const norm = rawRole.trim().toLowerCase();
  if (!norm) return false;
  return (
    DAILY_REPORTS_EXACT_ROLES.has(norm) ||
    /\bmanager\b/i.test(norm) ||
    /\blead\b/i.test(norm)
  );
};

/**
 * Checks if user is allowed to access the Daily Task Updates & Team Reports module.
 * Restricted exclusively to: System Administrator, Super Admin, Manager, and Lead roles.
 */
export const canAccessDailyTaskReports = (entity?: SecurityUserLike | null): boolean => {
  if (!entity) return false;
  if (isSuperAdminOrSystemAdmin(entity)) return true;
  return matchesDailyReportRole(entity.accessRole) || matchesDailyReportRole(entity.role);
};

/**
 * Returns true if the target record should be blurred/masked for the current user
 * for security & confidentiality reasons.
 */
export const shouldMaskForSecurity = (
  target?: SecurityUserLike | null,
  currentUser?: SecurityUserLike | null
): boolean => {
  if (!target) return false;
  // Superior Super Admin sees EVERYTHING unmasked
  if (isSuperiorSuperAdmin(currentUser)) return false;
  // If target is Super Admin / System Admin, and current user is NOT Super Admin / System Admin -> MASK
  return isSuperAdminRecord(target) && !isCurrentUserSuperAdmin(currentUser);
};
