import {
  LayoutDashboard,
  UsersRound,
  Send,
  CalendarClock,
  ChartNoAxesCombined,
  FolderKanban,
  CheckSquare,
  BarChart3,
  UserCheck,
  Settings,
  ShieldCheck,
  IndianRupee,
  GraduationCap,
  Award,
} from 'lucide-react';
import { NavigationSection, NavigationItem, UserRole } from '../types/navigation';
import {
  canAccessDailyTaskReports,
  canManageCertificates,
  canManageColleges,
  canManagePayments,
  isSystemAdministrator,
  isCollegePortalUser,
  SecurityUserLike,
} from '../utils/securityUtils';

export const NAVIGATION_CONFIG: NavigationSection[] = [
  {
    id: 'crm-main',
    sectionTitle: 'CRM',
    items: [
      {
        id: 'dashboard',
        title: 'Dashboard',
        path: '/dashboard',
        icon: LayoutDashboard,
      },
      {
        id: 'leads',
        title: 'Leads',
        icon: UsersRound,
        badgeColor: 'purple',
        children: [
          {
            id: 'leads-list',
            title: 'Leads List',
            path: '/leads',
          },
          {
            id: 'add-lead',
            title: 'Add Lead',
            path: '/leads/add',
          },
          {
            id: 'bulk-import',
            title: 'Bulk Import',
            path: '/leads/import',
          },
        ],
      },
    ],
  },
  {
    id: 'communication-section',
    sectionTitle: 'COMMUNICATION',
    items: [
      {
        id: 'communication',
        title: 'Communication',
        icon: Send,
        badgeColor: 'blue',
        children: [
          {
            id: 'emails',
            title: 'Emails',
            path: '/communication/emails',
          },
          {
            id: 'whatsapp',
            title: 'WhatsApp',
            path: '/communication/whatsapp',
          },
          {
            id: 'calls',
            title: 'Calls',
            path: '/communication/calls',
          },
        ],
      },
    ],
  },
  {
    id: 'activity-section',
    sectionTitle: 'ACTIVITY',
    items: [
      {
        id: 'follow-ups',
        title: 'Follow-ups',
        icon: CalendarClock,
        badgeColor: 'amber',
        children: [
          {
            id: 'follow-ups-list',
            title: 'Follow-ups',
            path: '/follow-ups',
          },
          {
            id: 'tasks',
            title: 'Tasks',
            path: '/follow-ups/tasks',
          },
          {
            id: 'meetings',
            title: 'Meetings',
            path: '/follow-ups/meetings',
          },
        ],
      },
    ],
  },
  {
    id: 'sales-section',
    sectionTitle: 'SALES',
    items: [
      {
        id: 'opportunities',
        title: 'Opportunities',
        icon: ChartNoAxesCombined,
        children: [
          {
            id: 'pipeline',
            title: 'Pipeline',
            path: '/opportunities/pipeline',
          },
          {
            id: 'proposals',
            title: 'Proposals',
            path: '/opportunities/proposals',
          },
          {
            id: 'payments',
            title: 'Payments & Installments',
            path: '/payments',
            roles: ['Super Admin', 'System Administrator', 'Manager', 'Sales Manager', 'Project Manager'],
          },
        ],
      },
    ],
  },
  {
    id: 'delivery-section',
    sectionTitle: 'DELIVERY & PROJECTS',
    items: [
      {
        id: 'projects',
        title: 'Projects',
        icon: FolderKanban,
        badgeColor: 'blue',
        children: [
          {
            id: 'projects-list',
            title: 'All Projects',
            path: '/projects',
          },
          {
            id: 'kanban-board',
            title: 'Kanban Board',
            path: '/projects/board',
          },
          {
            id: 'daily-task-updates',
            title: 'Daily Task Updates',
            path: '/projects/daily-updates',
            roles: [
              'Super Admin',
              'System Administrator',
              'Manager',
              'Sales Manager',
              'Project Manager',
              'Tech Lead',
              'Tech Lead / Solutions Architect',
              'Lead Software Engineer',
              'Team Lead',
              'Project Lead',
            ],
          },
        ],
      },
      {
        id: 'my-work',
        title: 'My Work',
        path: '/work/my-tasks',
        icon: CheckSquare,
        badgeColor: 'green',
      },
    ],
  },
  {
    id: 'reports-section',
    sectionTitle: 'REPORTS',
    items: [
      {
        id: 'reports',
        title: 'Reports',
        icon: BarChart3,
        children: [
          {
            id: 'performance-report',
            title: 'Performance Report',
            path: '/reports/performance',
          },
          {
            id: 'analytics',
            title: 'Analytics',
            path: '/reports/analytics',
          },
          {
            id: 'payments-report',
            title: 'Payments Report',
            path: '/reports/payments',
            roles: ['Super Admin', 'System Administrator', 'Manager', 'Sales Manager', 'Project Manager'],
          },
        ],
      },
    ],
  },
  {
    id: 'admin-section',
    sectionTitle: 'ADMINISTRATION',
    items: [
      {
        id: 'employees',
        title: 'Employees',
        icon: UserCheck,
        roles: ['Super Admin', 'Admin', 'Sales Manager', 'Manager'],
        children: [
          {
            id: 'employee-list',
            title: 'Employee List',
            path: '/employees',
            roles: ['System Administrator'],
          },
          {
            id: 'attendance',
            title: 'Attendance',
            path: '/employees/attendance',
          },
          {
            id: 'company-calendar',
            title: 'Company Calendar',
            path: '/employees/calendar',
          },
        ],
      },
      {
        id: 'audit-logs',
        title: 'Audit Logs',
        path: '/audit-logs',
        icon: ShieldCheck,
        roles: ['System Administrator'],
      },
      {
        id: 'colleges',
        title: 'Colleges & Authorities',
        path: '/colleges',
        icon: GraduationCap,
      },
      {
        id: 'certificates',
        title: 'Certificates',
        path: '/certificates',
        icon: Award,
      },
      {
        id: 'settings',
        title: 'Settings',
        path: '/settings/general',
        icon: Settings,
        roles: ['System Administrator'],
      },
    ],
  },
];

/**
 * Sidebar Navigation for Partner College Authorities
 * (Principal, HOD, T&P Coordinator, CR, Monitor).
 */
export const COLLEGE_NAVIGATION_CONFIG: NavigationSection[] = [
  {
    id: 'college-portal-overview',
    sectionTitle: 'College Portal',
    items: [
      {
        id: 'college-dashboard',
        title: 'College Dashboard',
        path: '/college/dashboard',
        icon: LayoutDashboard,
      },
      {
        id: 'college-interns',
        title: 'Interns',
        path: '/college/interns',
        icon: UserCheck,
      },
      {
        id: 'college-kanban',
        title: 'Kanban Board',
        path: '/college/kanban',
        icon: FolderKanban,
      },
      {
        id: 'college-daily-updates',
        title: 'Daily Task Updates',
        path: '/college/daily-updates',
        icon: CheckSquare,
      },
      {
        id: 'college-attendance',
        title: 'Attendance & Calendar',
        path: '/college/attendance',
        icon: CalendarClock,
      },
      {
        id: 'college-reports',
        title: 'Intern Reports',
        path: '/college/reports',
        icon: BarChart3,
      },
    ],
  },
];

/**
 * Helper to check whether the current user role can view a module or navigation item.
 * Defaults to true if no specific role restriction is configured.
 */
export function canViewModule(
  item: NavigationItem,
  currentRole: UserRole | string,
  allowedModules?: string[],
  userEntity?: SecurityUserLike | null
): boolean {
  const effectiveUser: SecurityUserLike = userEntity ?? { accessRole: String(currentRole || '') };

  // College Portal users only view college portal modules granted to them in allowedModules
  if (isCollegePortalUser(effectiveUser)) {
    if (!item.id.startsWith('college-')) return false;
    if (allowedModules !== undefined && allowedModules !== null && Array.isArray(allowedModules)) {
      return allowedModules.includes(item.id);
    }
    return true;
  }
  if (item.id.startsWith('college-')) {
    return false;
  }

  const isSysAdmin = isSystemAdministrator(effectiveUser);
  const normRole = (currentRole || '').trim().toLowerCase();
  const isSuperOrSystemAdmin =
    isSysAdmin ||
    normRole === 'super admin' ||
    normRole === 'superadmin';

  // Audit Logs and Settings are strictly System Administrator ONLY
  if (item.id === 'audit-logs' || item.id === 'settings') {
    return isSysAdmin;
  }

  // Colleges & Authorities: System Administrator always has access; any CRM user with 'colleges' granted has access
  if (item.id === 'colleges') {
    return canManageColleges({ ...effectiveUser, allowedModules });
  }

  // Certificates Management: System Administrator always has access; any CRM user with 'certificates' granted has access
  if (item.id === 'certificates') {
    return canManageCertificates({ ...effectiveUser, allowedModules });
  }

  // When allowedModules is explicitly configured for this user, it dictates link access (even for Super Admin who customizes their sidebar links)
  if (allowedModules !== undefined && allowedModules !== null && Array.isArray(allowedModules)) {
    if (item.id === 'projects' || item.id === 'my-work') {
      return allowedModules.includes('projects');
    }
    return allowedModules.includes(item.id);
  }

  if (isSuperOrSystemAdmin) {
    return true;
  }
  // Fallback to role-based restrictions
  if (!item.roles || item.roles.length === 0) {
    return true;
  }
  return item.roles.some((r) => {
    const nr = r.toLowerCase();
    if (nr === normRole) return true;
    if ((nr === 'sales manager' || nr === 'manager') && (normRole === 'sales manager' || normRole === 'manager')) return true;
    if (normRole === 'admin' && nr === 'admin') return true;
    return false;
  });
}

export function filterVisibleNavigationItem(
  item: NavigationItem,
  currentRole: UserRole | string,
  allowedModules?: string[],
  userEntity?: SecurityUserLike | null
): NavigationItem | null {
  if (!canViewModule(item, currentRole, allowedModules, userEntity)) {
    return null;
  }
  if (!item.children || item.children.length === 0) {
    return item;
  }
  const effectiveUser: SecurityUserLike = userEntity ?? { accessRole: String(currentRole || '') };
  const normRole = (effectiveUser.accessRole || String(currentRole || '')).trim().toLowerCase();
  const normDesignation = (effectiveUser.role || '').trim().toLowerCase();
  const isSysAdmin = isSystemAdministrator(effectiveUser);
  const isSuperOrSystemAdmin =
    isSysAdmin ||
    normRole === 'super admin' ||
    normRole === 'superadmin' ||
    Boolean(effectiveUser.isSuperAdmin);

  const visibleChildren = item.children.filter((child) => {
    if (child.id === 'employee-list') {
      return isSysAdmin;
    }
    if (child.id === 'daily-task-updates') {
      return canAccessDailyTaskReports(effectiveUser);
    }
    if (child.id === 'payments' || child.id === 'payments-report') {
      return canManagePayments({ ...effectiveUser, allowedModules });
    }
    if (!child.roles || child.roles.length === 0) return true;
    if (isSuperOrSystemAdmin) return true;
    return child.roles.some((r) => {
      const nr = r.toLowerCase();
      return nr === normRole || (normDesignation !== '' && nr === normDesignation);
    });
  });

  if (visibleChildren.length === 0) return null;
  return { ...item, children: visibleChildren };
}

/**
 * Helper to check route accessibility for the given role and allowed modules.
 */
export function canAccessRoute(
  path: string,
  currentRole: UserRole | string,
  allowedModules?: string[],
  userEntity?: SecurityUserLike | null
): boolean {
  const effectiveUser: SecurityUserLike = userEntity ?? { accessRole: String(currentRole || '') };
  if (isCollegePortalUser(effectiveUser)) {
    for (const section of COLLEGE_NAVIGATION_CONFIG) {
      for (const item of section.items) {
        if (item.path === path) {
          return canViewModule(item, currentRole, allowedModules, effectiveUser);
        }
      }
    }
    return false;
  }
  if (path.startsWith('/college/') || path === '/college') {
    return false;
  }
  for (const section of NAVIGATION_CONFIG) {
    for (const item of section.items) {
      if (item.path === path) {
        return canViewModule(item, currentRole, allowedModules, effectiveUser);
      }
      if (item.children) {
        for (const child of item.children) {
          if (child.path === path) {
            if (!canViewModule(item, currentRole, allowedModules, effectiveUser)) return false;
            if (child.id === 'employee-list') {
              return isSystemAdministrator(effectiveUser);
            }
            if (child.id === 'daily-task-updates') {
              return canAccessDailyTaskReports(effectiveUser);
            }
            if (child.id === 'payments' || child.id === 'payments-report') {
              return canManagePayments({ ...effectiveUser, allowedModules });
            }
            return true;
          }
        }
      }
    }
  }
  return true;
}

export const INITIAL_USER_PROFILE = {
  name: 'Manager',
  initials: 'MP',
  email: 'manager@technokraft.com',
  role: 'Sales Manager' as UserRole,
  department: 'Sales & Business Development',
};

