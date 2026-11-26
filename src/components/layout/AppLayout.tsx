import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { MobileSidebar } from './MobileSidebar';
import { TopHeader } from './TopHeader';
import { Footer } from './Footer';
import { ErrorBoundary } from '../common/ErrorBoundary';
import { useAuth } from '../../context/AuthContext';
import { UserRole, UserProfile } from '../../types/navigation';

export const AppLayout: React.FC = () => {
  const { user } = useAuth();
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [sidebarTheme, setSidebarTheme] = useState<'dark' | 'light'>('dark');

  // Separation of Designation / Role (Employee.role) and Assigned CRM Access Role (Employee.accessRole)
  const designationRole = user?.role || user?.accessRole || 'System Administrator';
  const crmAccessRole = (user?.accessRole as UserRole) || 'Sales Manager';

  const currentUser: UserProfile = {
    name: user?.name || 'Administrator',
    initials: user?.name ? user.name.slice(0, 2).toUpperCase() : 'AD',
    email: user?.email || 'admin@technokraftservices.com',
    role: designationRole, // Designation / Role (e.g. System Administrator)
    accessRole: crmAccessRole, // Assigned CRM Access Role (e.g. Super Admin)
    designation: designationRole,
    department: user?.department || 'Management',
    avatarUrl: user?.profilePhoto || user?.avatar,
    profilePhoto: user?.profilePhoto,
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 flex flex-col font-sans antialiased transition-colors duration-200">
      {/* Mobile Drawer Navigation (<1024px) */}
      <MobileSidebar
        isOpen={isMobileSidebarOpen}
        onClose={() => setIsMobileSidebarOpen(false)}
        currentRole={currentUser.accessRole as UserRole}
      />

      <div className="flex flex-1 w-full min-h-screen">
        {/* Desktop Sticky Sidebar (>=1024px) */}
        <Sidebar
          collapsed={isSidebarCollapsed}
          onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
          currentRole={currentUser.accessRole as UserRole}
        />

        {/* Right Main Content Column */}
        <div className="flex-1 flex flex-col min-w-0 min-h-screen bg-slate-50 dark:bg-[#0B1120]">
          {/* Top Global Header Bar */}
          <TopHeader
            onToggleMobileSidebar={() => setIsMobileSidebarOpen(true)}
            onToggleDesktopSidebar={() => setIsSidebarCollapsed((prev) => !prev)}
            isSidebarCollapsed={isSidebarCollapsed}
            user={currentUser}
          />

          {/* Main Content Area - naturally scrollable on Y-axis without trap */}
          <main className="flex-1 px-3 sm:px-4 md:px-6 py-4 md:py-6">
            <ErrorBoundary>
              <Outlet context={{ currentUser, sidebarTheme, setSidebarTheme }} />
            </ErrorBoundary>
          </main>

          {/* Footer */}
          <Footer />
        </div>
      </div>
    </div>
  );
};
