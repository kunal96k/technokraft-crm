import React from 'react';
import { Navigate, useLocation, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { canAccessDailyTaskReports, canManageCertificates, canManageColleges, canManagePayments, isSuperAdminOrSystemAdmin, isSystemAdministrator, isCollegePortalUser, getDefaultCollegeRoute } from '../../utils/securityUtils';
import { Loader2, ShieldAlert, ArrowLeft } from 'lucide-react';

interface ProtectedRouteProps {
  allowedRoles?: string[];
  moduleKey?: string;
  requireSuperAdmin?: boolean;
  requireSystemAdministrator?: boolean;
  requireDailyReportsAccess?: boolean;
  requirePaymentsAccess?: boolean;
  requireCollegesAccess?: boolean;
  requireCertificatesAccess?: boolean;
  requireCollegePortal?: boolean;
  allowCollegePortalRoutes?: boolean;
  children?: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  allowedRoles,
  moduleKey,
  requireSuperAdmin = false,
  requireSystemAdministrator = false,
  requireDailyReportsAccess = false,
  requirePaymentsAccess = false,
  requireCollegesAccess = false,
  requireCertificatesAccess = false,
  requireCollegePortal = false,
  allowCollegePortalRoutes = false,
  children,
}) => {
  const { isAuthenticated, isLoading, user, hasRole, logout } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4">
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="w-12 h-12 rounded-2xl bg-purple-600/20 border border-purple-500/30 flex items-center justify-center">
            <Loader2 className="w-6 h-6 text-purple-400 animate-spin" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">TechnoKraft CRM Security</h3>
            <p className="text-xs text-slate-400 mt-1">Verifying authenticated session...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    // Redirect to /login and preserve intended destination
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  const isCollegeAccount = isCollegePortalUser(user);
  const isCollegePath = location.pathname === '/college' || location.pathname.startsWith('/college/');

  // Strict cross-boundary routing isolation
  if (isCollegeAccount) {
    if (!requireCollegePortal) {
      // Allow outer layout wrapper (<Route element={<ProtectedRoute allowCollegePortalRoutes />}>)
      // to render <Outlet /> for /college/* paths so nested college routes enforce module permissions.
      if ((allowCollegePortalRoutes || !children) && isCollegePath) {
        return children ? <>{children}</> : <Outlet />;
      }
      const target = getDefaultCollegeRoute(user);
      if (target && target !== location.pathname) {
        return <Navigate to={target} replace />;
      }
    }
  } else if (requireCollegePortal || isCollegePath) {
    return <Navigate to="/work/my-tasks" replace />;
  }

  // Check authorization
  const isSuperAdminUser = isSuperAdminOrSystemAdmin(user);

  let isAuthorized = true;
  if (requireCollegePortal) {
    isAuthorized = isCollegeAccount;
    if (isAuthorized && moduleKey && Array.isArray(user.allowedModules) && !user.allowedModules.includes(moduleKey)) {
      const nextAllowed = getDefaultCollegeRoute(user);
      if (nextAllowed && nextAllowed !== location.pathname && user.allowedModules.length > 0) {
        return <Navigate to={nextAllowed} replace />;
      }
      isAuthorized = false;
    }
  } else if (requireSystemAdministrator) {
    isAuthorized = isSystemAdministrator(user);
  } else if (requireSuperAdmin) {
    isAuthorized = isSuperAdminUser;
  } else if (requireDailyReportsAccess) {
    isAuthorized = canAccessDailyTaskReports(user);
  } else if (requirePaymentsAccess) {
    isAuthorized = canManagePayments(user);
  } else if (requireCollegesAccess) {
    isAuthorized = canManageColleges(user);
  } else if (requireCertificatesAccess) {
    isAuthorized = canManageCertificates(user);
  } else if (!isSuperAdminUser) {
    if (moduleKey && user.allowedModules !== undefined && user.allowedModules !== null && Array.isArray(user.allowedModules)) {
      isAuthorized = user.allowedModules.includes(moduleKey);
    } else if (allowedRoles && allowedRoles.length > 0) {
      isAuthorized = hasRole(allowedRoles);
    }
  }

  if (!isAuthorized) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/40 rounded-2xl p-8 text-center shadow-lg">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="w-7 h-7 text-rose-600 dark:text-rose-400" />
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Access Restricted</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
            {requireSystemAdministrator
              ? 'Employee List, Audit Logs, and System Settings are strictly restricted to the System Administrator role only (not available to Super Admin or other roles).'
              : requireSuperAdmin
                ? 'This module contains sensitive system audit logs and is strictly restricted to System Administrator roles only.'
                : requireDailyReportsAccess
                  ? 'Daily Task Updates & Team Reports is restricted exclusively to System Administrator, Super Admin, Manager, and Lead roles only.'
                  : requirePaymentsAccess
                    ? 'Payments & Receivables is restricted to Super Admin, System Administrator, Manager, Finance, or users granted Payments access.'
                    : requireCollegesAccess
                      ? 'Colleges & Authorities requires System Administrator role or explicit Colleges & Authorities module access.'
                      : requireCertificatesAccess
                        ? 'Certificates Management requires System Administrator role or explicit Certificates Management module access.'
                        : isCollegeAccount
                      ? 'This College Portal sidebar navigation link is not enabled for your account. Contact TechnoKraft Administrator if access is needed.'
                      : `Your role (${user.accessRole || user.role}) does not have authorization permissions to access this CRM module.`}
          </p>
          <div className="mt-6 flex justify-center">
            {isCollegeAccount && Array.isArray(user.allowedModules) && user.allowedModules.length === 0 ? (
              <button
                type="button"
                onClick={() => logout()}
                className="inline-flex items-center gap-2 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-xl transition-colors shadow-xs cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Sign Out &amp; Switch Account</span>
              </button>
            ) : (
              <a
                href={isCollegeAccount ? getDefaultCollegeRoute(user) : '/dashboard'}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#5B4DB7] hover:bg-[#4d3fa5] text-white text-xs font-semibold rounded-xl transition-colors shadow-xs"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{isCollegeAccount ? 'Go to Allowed Portal Page' : 'Back to Dashboard'}</span>
              </a>
            )}
          </div>
        </div>
      </div>
    );
  }

  return children ? <>{children}</> : <Outlet />;
};
