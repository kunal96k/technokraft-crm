import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AppLayout } from '../components/layout/AppLayout';
import { DashboardPage } from '../pages/Dashboard';
import { PlaceholderPage } from '../pages/PlaceholderPage';
import { LeadsListPage } from '../pages/leads/LeadsListPage';
import { LeadDetailsPage } from '../pages/leads/LeadDetailsPage';
import { AddLeadPage } from '../pages/leads/AddLeadPage';
import { BulkImportPage } from '../pages/leads/BulkImportPage';
import { EmailsPage } from '../pages/communication/EmailsPage';
import { EmailComposePage } from '../pages/communication/EmailComposePage';
import { WhatsAppPage } from '../pages/communication/WhatsAppPage';
import { CallsPage } from '../pages/communication/CallsPage';
import { CallDetailsPage } from '../pages/communication/CallDetailsPage';
import { FollowUpsPage } from '../pages/followups/FollowUpsPage';
import { TasksPage } from '../pages/followups/TasksPage';
import { MeetingsPage } from '../pages/followups/MeetingsPage';
import { PipelinePage } from '../pages/opportunities/PipelinePage';
import { ProposalsPage } from '../pages/opportunities/ProposalsPage';
import { OpportunityDetailsPage } from '../pages/opportunities/OpportunityDetailsPage';
import { ProjectsListPage } from '../pages/projects/ProjectsListPage';
import { ProjectDetailsPage } from '../pages/projects/ProjectDetailsPage';
import { ProjectKanbanPage } from '../pages/projects/ProjectKanbanPage';
import { SuperAdminDailyTasksPage } from '../pages/projects/SuperAdminDailyTasksPage';
import { MyWorkPage } from '../pages/work/MyWorkPage';
import { PerformanceReportPage } from '../pages/reports/PerformanceReportPage';
import { EmployeePerformanceDetailPage } from '../pages/reports/EmployeePerformanceDetailPage';
import { AnalyticsPage } from '../pages/reports/AnalyticsPage';
import { PaymentsListPage } from '../pages/payments/PaymentsListPage';
import { PaymentDetailsPage } from '../pages/payments/PaymentDetailsPage';
import { PaymentsReportPage } from '../pages/payments/PaymentsReportPage';
import { EmployeeListPage } from '../pages/employees/EmployeeListPage';
import { AttendancePage } from '../pages/attendance/AttendancePage';
import { CompanyCalendarPage } from '../pages/attendance/CompanyCalendarPage';
import { GeneralSettingsPage } from '../pages/settings/GeneralSettingsPage';
import { AuditLogsPage } from '../pages/audit/AuditLogsPage';
import { NotificationsPage } from '../pages/notifications/NotificationsPage';
import { LoginPage } from '../pages/auth/LoginPage';
import { ForgotPasswordPage } from '../pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '../pages/auth/ResetPasswordPage';
import { ProtectedRoute } from '../components/auth/ProtectedRoute';
import { CollegesManagementPage } from '../pages/colleges/CollegesManagementPage';
import { CertificatesManagementPage } from '../pages/certificates/CertificatesManagementPage';
import { CertificateVerifyPage } from '../pages/public/CertificateVerifyPage';
import { CollegeDashboardPage } from '../pages/collegePortal/CollegeDashboardPage';
import { CollegeInternsPage } from '../pages/collegePortal/CollegeInternsPage';
import { CollegeKanbanPage } from '../pages/collegePortal/CollegeKanbanPage';
import { CollegeDailyUpdatesPage } from '../pages/collegePortal/CollegeDailyUpdatesPage';
import { CollegeAttendancePage } from '../pages/collegePortal/CollegeAttendancePage';
import { CollegeReportsPage } from '../pages/collegePortal/CollegeReportsPage';

export const AppRoutes: React.FC = () => {
  return (
    <Routes>
      {/* 1. Public Authentication Routes */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/verify" element={<CertificateVerifyPage />} />

      {/* 2. Protected CRM Application Routes */}
      <Route element={<ProtectedRoute allowCollegePortalRoutes />}>
        <Route element={<AppLayout />}>
          <Route index element={<Navigate to="/work/my-tasks" replace />} />
          <Route path="/dashboard" element={<DashboardPage />} />

          {/* 2. Leads Module — all authenticated users */}
          <Route path="/leads" element={<LeadsListPage />} />
          <Route path="/leads/add" element={<AddLeadPage />} />
          <Route path="/leads/import" element={<BulkImportPage />} />
          <Route path="/leads/:leadId" element={<LeadDetailsPage />} />

          {/* 3. Communication Module — all authenticated users */}
          <Route path="/communication/emails" element={<EmailsPage />} />
          <Route path="/communication/emails/compose" element={<EmailComposePage />} />
          <Route path="/communication/whatsapp" element={<WhatsAppPage />} />
          <Route path="/communication/calls" element={<CallsPage />} />
          <Route path="/communication/calls/:id" element={<CallDetailsPage />} />

          {/* 4. Follow-ups Module — all authenticated users */}
          <Route path="/follow-ups" element={<FollowUpsPage />} />
          <Route path="/follow-ups/tasks" element={<TasksPage />} />
          <Route path="/follow-ups/meetings" element={<MeetingsPage />} />

          {/* 5. Opportunities Module — all authenticated users */}
          <Route path="/opportunities" element={<Navigate to="/opportunities/pipeline" replace />} />
          <Route path="/opportunities/pipeline" element={<PipelinePage />} />
          <Route path="/opportunities/proposals" element={<ProposalsPage />} />
          <Route path="/opportunities/:id" element={<OpportunityDetailsPage />} />

          {/* 5b. Payments & Installments Module */}
          <Route
            path="/payments"
            element={
              <ProtectedRoute requirePaymentsAccess>
                <PaymentsListPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/payments/:id"
            element={
              <ProtectedRoute requirePaymentsAccess>
                <PaymentDetailsPage />
              </ProtectedRoute>
            }
          />

          {/* 6. Delivery & Projects Module */}
          <Route path="/projects" element={<ProjectsListPage />} />
          <Route path="/projects/:id" element={<ProjectDetailsPage />} />
          <Route path="/projects/board" element={<ProjectKanbanPage />} />
          <Route path="/projects/:id/board" element={<ProjectKanbanPage />} />
          <Route
            path="/projects/daily-updates"
            element={
              <ProtectedRoute requireDailyReportsAccess>
                <SuperAdminDailyTasksPage />
              </ProtectedRoute>
            }
          />
          <Route path="/work" element={<Navigate to="/work/my-tasks" replace />} />
          <Route path="/work/my-tasks" element={<MyWorkPage />} />

          {/* 7. Reports Module */}
          <Route
            path="/reports"
            element={
              <ProtectedRoute allowedRoles={['Super Admin', 'Admin', 'Sales Manager', 'Manager']} moduleKey="reports">
                <Navigate to="/reports/performance" replace />
              </ProtectedRoute>
            }
          />
          <Route
            path="/reports/performance"
            element={<ProtectedRoute allowedRoles={['Super Admin', 'Admin', 'Sales Manager', 'Manager']} moduleKey="reports"><PerformanceReportPage /></ProtectedRoute>}
          />
          <Route
            path="/reports/performance/:employeeId"
            element={<ProtectedRoute allowedRoles={['Super Admin', 'Admin', 'Sales Manager', 'Manager']} moduleKey="reports"><EmployeePerformanceDetailPage /></ProtectedRoute>}
          />
          <Route
            path="/reports/analytics"
            element={<ProtectedRoute allowedRoles={['Super Admin', 'Admin', 'Sales Manager', 'Manager']} moduleKey="reports"><AnalyticsPage /></ProtectedRoute>}
          />
          <Route
            path="/reports/payments"
            element={
              <ProtectedRoute requirePaymentsAccess>
                <PaymentsReportPage />
              </ProtectedRoute>
            }
          />

          {/* 7. Employees Module */}
          <Route
            path="/employees"
            element={
              <ProtectedRoute requireSystemAdministrator>
                <EmployeeListPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/employees/attendance"
            element={<ProtectedRoute allowedRoles={['Super Admin', 'Admin', 'Sales Manager', 'Manager']} moduleKey="employees"><AttendancePage /></ProtectedRoute>}
          />
          <Route
            path="/attendance"
            element={<ProtectedRoute allowedRoles={['Super Admin', 'Admin', 'Sales Manager', 'Manager']} moduleKey="employees"><AttendancePage /></ProtectedRoute>}
          />
          <Route
            path="/employees/calendar"
            element={<CompanyCalendarPage />}
          />

          {/* 8. Settings Module — Strictly restricted to System Administrator ONLY */}
          <Route
            path="/settings"
            element={
              <ProtectedRoute requireSystemAdministrator>
                <Navigate to="/settings/general" replace />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings/general"
            element={
              <ProtectedRoute requireSystemAdministrator>
                <GeneralSettingsPage />
              </ProtectedRoute>
            }
          />

          {/* 9. Audit Logs (System Admin Only) & Colleges Administration (System Admin or 'colleges' module access) */}
          <Route
            path="/audit-logs"
            element={
              <ProtectedRoute requireSystemAdministrator>
                <AuditLogsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/colleges"
            element={
              <ProtectedRoute requireCollegesAccess>
                <CollegesManagementPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/certificates"
            element={
              <ProtectedRoute requireCertificatesAccess>
                <CertificatesManagementPage />
              </ProtectedRoute>
            }
          />

          {/* 9b. College Authority Portal (Read-Only Strictly Scoped) */}
          <Route
            path="/college"
            element={
              <ProtectedRoute requireCollegePortal moduleKey="college-dashboard">
                <Navigate to="/college/dashboard" replace />
              </ProtectedRoute>
            }
          />
          <Route
            path="/college/dashboard"
            element={
              <ProtectedRoute requireCollegePortal moduleKey="college-dashboard">
                <CollegeDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/college/interns"
            element={
              <ProtectedRoute requireCollegePortal moduleKey="college-interns">
                <CollegeInternsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/college/kanban"
            element={
              <ProtectedRoute requireCollegePortal moduleKey="college-kanban">
                <CollegeKanbanPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/college/daily-updates"
            element={
              <ProtectedRoute requireCollegePortal moduleKey="college-daily-updates">
                <CollegeDailyUpdatesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/college/attendance"
            element={
              <ProtectedRoute requireCollegePortal moduleKey="college-attendance">
                <CollegeAttendancePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/college/reports"
            element={
              <ProtectedRoute requireCollegePortal moduleKey="college-reports">
                <CollegeReportsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/college/*"
            element={
              <ProtectedRoute requireCollegePortal moduleKey="college-dashboard">
                <Navigate to="/college/dashboard" replace />
              </ProtectedRoute>
            }
          />

          {/* 10. Notification Center — all authenticated users */}
          <Route path="/notifications" element={<NotificationsPage />} />

          {/* Fallback Catch-all */}
          <Route path="*" element={<Navigate to="/work/my-tasks" replace />} />
        </Route>
      </Route>
    </Routes>
  );
};
