import React, { useState, useEffect } from 'react';
import { PanelLeftClose, PanelLeftOpen, LogOut } from 'lucide-react';
import { BrandLogo } from '../common/BrandLogo';
import { SidebarSection } from './SidebarSection';
import { SidebarItem } from './SidebarItem';
import { NAVIGATION_CONFIG, COLLEGE_NAVIGATION_CONFIG, filterVisibleNavigationItem } from '../../config/navigation';
import { UserRole } from '../../types/navigation';
import { useTheme } from '../../context/ThemeContext';
import { LogoutConfirmModal } from './LogoutConfirmModal';
import { useLiveWorkingTime } from '../../utils/workingHoursUtils';
import { fetchLeadSummary } from '../../services/leadService';
import { useAuth } from '../../context/AuthContext';
import { getStoredToken, getStoredUser } from '../../services/authService';
import { useNavigate } from 'react-router-dom';
import { isCollegePortalUser } from '../../utils/securityUtils';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  currentRole?: UserRole;
  className?: string;
  theme?: 'dark' | 'light';
}

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  onToggleCollapse,
  currentRole = 'Sales Manager' as UserRole,
  className = '',
  theme,
}) => {
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [totalLeadsCount, setTotalLeadsCount] = useState<number | null>(null);
  const { resolvedTheme } = useTheme();
  const { logout, user: authUser } = useAuth();
  const navigate = useNavigate();
  const liveWorking = useLiveWorkingTime(authUser, 5000);

  // If theme prop is explicitly passed, use it; otherwise synchronize with global theme
  const activeTheme = theme || (resolvedTheme === 'Dark' ? 'dark' : 'light');
  const isDark = activeTheme === 'dark';

  const handleLogout = async () => {
    setShowLogoutConfirm(false);
    await logout();
    navigate('/login', { replace: true });
  };

  useEffect(() => {
    const effectiveUser = authUser ?? getStoredUser();
    const token = getStoredToken();
    if (!token || !effectiveUser || isCollegePortalUser(effectiveUser) || token.startsWith('tk_clg_')) {
      return;
    }
    const loadCount = () => {
      fetchLeadSummary()
        .then((res) => {
          if (res.isBackendConnected && typeof res.summary.totalLeads === 'number') {
            setTotalLeadsCount(res.summary.totalLeads);
          }
        })
        .catch(() => { });
    };

    loadCount();
    window.addEventListener('crm-leads-updated', loadCount);
    return () => window.removeEventListener('crm-leads-updated', loadCount);
  }, [authUser]);

  return (
    <aside
      id="crm-desktop-sidebar"
      aria-label="Sidebar Navigation"
      className={`hidden lg:flex flex-col flex-shrink-0 select-none z-30 transition-all duration-200 ease-in-out ${collapsed ? 'w-[72px]' : 'w-[252px]'
        } ${isDark
          ? 'bg-[#0B1120] text-slate-200 border-r border-slate-800/80'
          : 'bg-white text-slate-800 border-r border-slate-200/80'
        } ${className}`}
      style={{ height: '100vh', position: 'sticky', top: 0 }}
    >
      {/* Top Header inside Sidebar: Logo & Collapse Trigger */}
      <div
        className={`flex items-center h-16 px-3.5 border-b transition-colors ${isDark ? 'border-slate-800/60' : 'border-slate-100'
          } ${collapsed ? 'justify-center' : 'justify-between'}`}
      >
        <BrandLogo collapsed={collapsed} theme={activeTheme} />
        {!collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${isDark
              ? 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/70'
              : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
              }`}
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* When collapsed: a sleek expand trigger below header */}
      {collapsed && (
        <div
          className={`py-2 px-2 flex justify-center border-b ${isDark ? 'border-slate-800/40' : 'border-slate-100'
            }`}
        >
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
            title="Expand sidebar"
            className={`p-2 rounded-lg transition-colors cursor-pointer ${isDark
              ? 'text-slate-400 hover:text-slate-100 hover:bg-slate-800'
              : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
              }`}
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Scrollable Navigation Area */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden px-2.5 py-2.5 space-y-0.5">
        {(isCollegePortalUser(authUser) ? COLLEGE_NAVIGATION_CONFIG : NAVIGATION_CONFIG).map((section) => {
          // Filter items based on current role permissions
          const visibleItems = section.items
            .map((item) =>
              filterVisibleNavigationItem(item, currentRole, (authUser as any)?.allowedModules, authUser)
            )
            .filter((item): item is NonNullable<typeof item> => item !== null);

          if (visibleItems.length === 0) return null;

          return (
            <SidebarSection
              key={section.id}
              title={section.sectionTitle}
              collapsed={collapsed}
              theme={activeTheme}
            >
              {visibleItems.map((item) => {
                const itemWithBadge =
                  item.id === 'leads' && totalLeadsCount !== null
                    ? { ...item, badge: totalLeadsCount.toLocaleString() }
                    : item;

                return (
                  <SidebarItem
                    key={item.id}
                    item={itemWithBadge}
                    collapsed={collapsed}
                    theme={activeTheme}
                  />
                );
              })}
            </SidebarSection>
          );
        })}
      </div>

      {/* Sidebar Footer Indicator */}
      <div
        className={`p-2.5 border-t transition-colors ${isDark ? 'border-slate-800/70 bg-slate-900/30' : 'border-slate-150 bg-slate-50/70'
          }`}
      >
        {!collapsed ? (
          <div
            className={`rounded-xl p-2.5 border transition-colors ${isDark
              ? 'bg-slate-900/60 border-slate-800/80 text-slate-300'
              : 'bg-white border-slate-200/80 text-slate-700 shadow-2xs'
              }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                </span>
                <div className="truncate">
                  <p className="text-xs font-semibold truncate leading-tight">
                    {authUser?.name || 'TechnoKraft'}
                  </p>
                  <p className="text-[10px] text-slate-400 dark:text-slate-500 truncate leading-tight flex items-center gap-1 mt-0.5">
                    <span className="truncate">{authUser?.role || authUser?.accessRole || currentRole}</span>
                    {isCollegePortalUser(authUser) ? (
                      <span className="text-[#5B4DB7] dark:text-purple-400 font-semibold shrink-0 truncate">
                        • {authUser?.collegeCode || 'Portal'}
                      </span>
                    ) : (
                      <span className="text-emerald-600 dark:text-emerald-400 font-mono font-bold shrink-0">• {liveWorking.formatted}</span>
                    )}
                  </p>
                </div>
              </div>

              {/* Logout button */}
              <button
                type="button"
                onClick={() => setShowLogoutConfirm(true)}
                title="Log Out"
                aria-label="Log Out"
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${isDark
                  ? 'hover:bg-rose-950/50 text-slate-400 hover:text-rose-400'
                  : 'hover:bg-rose-50 text-slate-400 hover:text-rose-600'
                  }`}
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2 py-1">
            <button
              type="button"
              onClick={() => setShowLogoutConfirm(true)}
              title="Log Out"
              aria-label="Log Out"
              className={`p-2 rounded-lg transition-colors cursor-pointer ${isDark
                ? 'hover:bg-rose-950/50 text-slate-400 hover:text-rose-400'
                : 'hover:bg-rose-50 text-slate-400 hover:text-rose-600'
                }`}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      <LogoutConfirmModal
        isOpen={showLogoutConfirm}
        onClose={() => setShowLogoutConfirm(false)}
        onConfirm={handleLogout}
        user={authUser}
      />
    </aside>
  );
};
