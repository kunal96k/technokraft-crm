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
  userType?: string | null;
  collegeId?: number | null;
  allowedModules?: string[] | null;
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

export const isCollegePortalUser = (entity?: SecurityUserLike | null): boolean => {
  if (!entity) return false;
  if (entity.userType === 'COLLEGE_USER') return true;
  const ar = (entity.accessRole || '').trim().toLowerCase();
  return ar === 'college authority' && !!entity.collegeId;
};

const COLLEGE_ROUTE_PRIORITY: { id: string; path: string }[] = [
  { id: 'college-dashboard', path: '/college/dashboard' },
  { id: 'college-interns', path: '/college/interns' },
  { id: 'college-kanban', path: '/college/kanban' },
  { id: 'college-daily-updates', path: '/college/daily-updates' },
  { id: 'college-attendance', path: '/college/attendance' },
  { id: 'college-reports', path: '/college/reports' },
];

export const hasCollegeModuleAccess = (
  entity?: SecurityUserLike | null,
  moduleId?: string
): boolean => {
  if (!isCollegePortalUser(entity) || !moduleId) return false;
  if (entity?.allowedModules === undefined || entity?.allowedModules === null) {
    return true;
  }
  return Array.isArray(entity.allowedModules) && entity.allowedModules.includes(moduleId);
};

export const getDefaultCollegeRoute = (entity?: SecurityUserLike | null): string => {
  if (!isCollegePortalUser(entity)) return '/work/my-tasks';
  if (entity?.allowedModules === undefined || entity?.allowedModules === null) {
    return '/college/dashboard';
  }
  const match = COLLEGE_ROUTE_PRIORITY.find((r) => entity.allowedModules!.includes(r.id));
  return match ? match.path : '/college/dashboard';
};

/**
 * Returns true if the user is the ONE AND ONLY Superior Root Super Admin.
 * Has unrestricted full authority over all users, including other Super Admins.
 */
export const isSuperiorSuperAdmin = (entity?: SecurityUserLike | null): boolean => {
  if (!entity || isCollegePortalUser(entity)) return false;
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
  if (!entity || isCollegePortalUser(entity)) return false;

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

const SYSTEM_ADMINISTRATOR_ROLES = new Set([
  'system administrator',
  'system admin',
  'systemadministrator',
  'system_admin',
  'system_administrator',
]);

/**
 * Strictly checks if a user holds the System Administrator role ONLY.
 * Regular 'Super Admin', 'Admin', or 'Manager' accounts return false here unless they
 * also explicitly hold the System Administrator role (or are the root Superior Super Admin).
 */
export const isSystemAdministrator = (entity?: SecurityUserLike | null): boolean => {
  if (!entity || isCollegePortalUser(entity)) return false;
  if (isSuperiorSuperAdmin(entity)) return true;
  const ar = (entity.accessRole || '').trim().toLowerCase();
  const r = (entity.role || '').trim().toLowerCase();
  return SYSTEM_ADMINISTRATOR_ROLES.has(ar) || SYSTEM_ADMINISTRATOR_ROLES.has(r);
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
 * (used where administrative accounts are exempt from employee task/logout workflows
 * or hold override access across all Kanban tasks).
 */
export const isSuperAdminOrSystemAdmin = (entity?: SecurityUserLike | null): boolean => {
  if (!entity || isCollegePortalUser(entity)) return false;
  if (isSuperAdminRecord(entity) || isSuperiorSuperAdmin(entity) || isSystemAdministrator(entity)) {
    return true;
  }
  const ar = (entity.accessRole || '').trim().toLowerCase();
  const r = (entity.role || '').trim().toLowerCase();
  return (
    ar === 'system administrator' ||
    ar === 'system admin' ||
    ar === 'super administrator' ||
    r === 'super admin' ||
    r === 'superadmin' ||
    r === 'super_admin' ||
    r === 'super administrator' ||
    r === 'system administrator' ||
    r === 'system admin'
  );
};

/**
 * Checks whether the current user is allowed to update, edit, move stages,
 * log daily updates, reassign, or delete a project/Kanban task.
 * - Regular users can ONLY modify tasks assigned to themselves.
 * - Super Admin (including Superior Super Admin) and System Administrator have full access.
 */
export const canModifyTask = (
  currentUser?: SecurityUserLike | null,
  task?: { assigneeId?: string | number | null } | null
): boolean => {
  if (!currentUser || !task || isCollegePortalUser(currentUser)) return false;
  if (isSuperAdminOrSystemAdmin(currentUser)) return true;
  if (currentUser.id == null || task.assigneeId == null) return false;
  return String(currentUser.id) === String(task.assigneeId);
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

const PAYMENT_FULL_ROLES = new Set([
  'super admin',
  'superadmin',
  'super_admin',
  'system administrator',
  'system admin',
  'systemadministrator',
  'manager',
  'sales manager',
  'project manager',
  'finance',
  'finance manager',
]);

/**
 * Checks if user can access company-wide Payments, Installments, Receipts, and Financial Reports.
 */
export const canManagePayments = (
  entity?: (SecurityUserLike & { department?: string | null; allowedModules?: string[] | null }) | null
): boolean => {
  if (!entity) return false;
  if (isSuperAdminOrSystemAdmin(entity)) return true;
  const ar = (entity.accessRole || '').trim().toLowerCase();
  const r = (entity.role || '').trim().toLowerCase();
  const dept = (entity.department || '').trim().toLowerCase();
  if (PAYMENT_FULL_ROLES.has(ar) || PAYMENT_FULL_ROLES.has(r) || dept === 'finance') {
    return true;
  }
  if (ar.includes('manager') || r.includes('manager')) return true;
  if (Array.isArray(entity.allowedModules) && entity.allowedModules.includes('payments')) {
    return true;
  }
  return false;
};

/**
 * Checks if user can view confidential Project Budget / Amount badges inside All Projects
 * and project/CR task budgets.
 * Default: NONE (unchecked) for all non-System-Administrator employees (including regular Super Admin).
 * System Administrator / Superior Super Admin always has full access.
 */
export const canViewProjectBudget = (
  entity?: (SecurityUserLike & { allowedModules?: string[] | null }) | null
): boolean => {
  if (!entity || isCollegePortalUser(entity)) return false;
  if (isSystemAdministrator(entity)) return true;
  return Array.isArray(entity.allowedModules) && entity.allowedModules.includes('project-budget');
};

/**
 * Checks if user can access Colleges & Authorities administration module.
 * System Administrator always has access; any CRM user (Manager, HR, Admin, Super Admin, etc.)
 * with the 'colleges' module checkbox enabled can view and manage colleges & authority users.
 */
export const canManageColleges = (
  entity?: (SecurityUserLike & { allowedModules?: string[] | null }) | null
): boolean => {
  if (!entity || isCollegePortalUser(entity)) return false;
  if (isSystemAdministrator(entity)) return true;
  return Array.isArray(entity.allowedModules) && entity.allowedModules.includes('colleges');
};

/**
 * Checks if user can access Certificates Management module.
 * System Administrator always has access; any CRM user (HR, Manager, Admin, Super Admin, etc.)
 * with the 'certificates' module checkbox enabled can issue, print, email & revoke certificates.
 */
export const canManageCertificates = (
  entity?: (SecurityUserLike & { allowedModules?: string[] | null }) | null
): boolean => {
  if (!entity || isCollegePortalUser(entity)) return false;
  if (isSystemAdministrator(entity)) return true;
  return Array.isArray(entity.allowedModules) && entity.allowedModules.includes('certificates');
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
