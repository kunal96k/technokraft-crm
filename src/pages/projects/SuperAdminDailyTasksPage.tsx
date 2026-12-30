import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { PageHeader } from '../../components/layout/PageHeader';
import {
  ClipboardCheck,
  Search,
  RefreshCw,
  FolderKanban,
  Kanban,
  Users,
  AlertTriangle,
  CheckCircle2,
  Clock,
  CalendarDays,
  Download,
  FileSpreadsheet,
  Filter,
  RotateCcw,
  Loader2,
  Briefcase,
  PauseCircle,
  CalendarOff,
  BarChart3,
  ExternalLink,
  X,
  ShieldAlert,
} from 'lucide-react';
import {
  DeliveryProjectRecord,
  EmployeeDailyComplianceRecord,
  SuperAdminDailyTrackerResponse,
} from '../../types/projects';
import { Employee } from '../../types/employees';
import {
  fetchSuperAdminDailyTracker,
  getUpdateTypeMeta,
  SuperAdminTrackerQueryParams,
} from '../../services/dailyTaskUpdateService';
import { fetchProjects } from '../../services/projectService';
import { fetchEmployees } from '../../services/employeeService';
import { EmployeeAvatar } from '../../components/common/EmployeeAvatar';
import { EmployeeSelect } from '../../components/common/EmployeeSelect';
import { TaskDetailsModal } from '../../components/projects/TaskDetailsModal';
import { KANBAN_STAGE_OPTIONS } from '../../components/projects/DailyTaskUpdateModal';
import { useAuth } from '../../context/AuthContext';
import { canAccessDailyTaskReports } from '../../utils/securityUtils';

const DATE_PRESETS: { id: NonNullable<SuperAdminTrackerQueryParams['datePreset']>; label: string }[] = [
  { id: 'TODAY', label: 'Today' },
  { id: 'YESTERDAY', label: 'Yesterday' },
  { id: 'LAST_7_DAYS', label: 'Last 7 Days' },
  { id: 'THIS_MONTH', label: 'This Month' },
  { id: 'CUSTOM', label: 'From – To Range' },
];

export const SuperAdminDailyTasksPage: React.FC = () => {
  const { user: authUser } = useAuth();
  const hasTrackerAccess = canAccessDailyTaskReports(authUser);
  const [data, setData] = useState<SuperAdminDailyTrackerResponse | null>(null);
  const [projects, setProjects] = useState<DeliveryProjectRecord[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Active sub-tab in this module
  const [activeTab, setActiveTab] = useState<'UPDATES' | 'COMPLIANCE' | 'REPORTS'>('UPDATES');

  // Filter & Search State
  const [datePreset, setDatePreset] = useState<NonNullable<SuperAdminTrackerQueryParams['datePreset']>>('TODAY');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [employeeId, setEmployeeId] = useState<string>('ALL');
  const [projectId, setProjectId] = useState<string>('ALL');
  const [department, setDepartment] = useState<string>('ALL');
  const [updateType, setUpdateType] = useState<string>('ALL');
  const [taskStatus, setTaskStatus] = useState<string>('ALL');
  const [complianceFilter, setComplianceFilter] = useState<'ALL' | 'UPDATED' | 'MISSING'>('ALL');
  const [accountStatus, setAccountStatus] = useState<string>('Active');
  const [search, setSearch] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');

  // Linked Kanban Task Details Modal
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 250);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    if (!hasTrackerAccess) return;
    Promise.all([
      fetchProjects().catch(() => []),
      fetchEmployees({
        status: accountStatus === 'ALL' ? 'all' : accountStatus,
        size: 300,
      }).catch(() => ({ content: [] })),
    ]).then(([projList, empRes]) => {
      setProjects(projList || []);
      setEmployees(empRes?.content || []);
    });
  }, [hasTrackerAccess, accountStatus]);

  const loadTracker = useCallback(async () => {
    if (!hasTrackerAccess) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError(null);
      const res = await fetchSuperAdminDailyTracker({
        datePreset,
        dateFrom: datePreset === 'CUSTOM' && dateFrom ? dateFrom : undefined,
        dateTo: datePreset === 'CUSTOM' && dateTo ? dateTo : undefined,
        employeeId: employeeId !== 'ALL' ? employeeId : undefined,
        projectId: projectId !== 'ALL' ? projectId : undefined,
        department: department !== 'ALL' ? department : undefined,
        updateType: updateType !== 'ALL' ? updateType : undefined,
        taskStatus: taskStatus !== 'ALL' ? taskStatus : undefined,
        complianceFilter,
        accountStatus,
        search: debouncedSearch.trim() || undefined,
      });
      setData(res);
    } catch (err: any) {
      setError(err?.message || 'Failed to load daily task tracker');
    } finally {
      setLoading(false);
    }
  }, [
    datePreset,
    dateFrom,
    dateTo,
    employeeId,
    projectId,
    department,
    updateType,
    taskStatus,
    complianceFilter,
    accountStatus,
    debouncedSearch,
    hasTrackerAccess,
  ]);

  useEffect(() => {
    loadTracker();
  }, [loadTracker]);

  useEffect(() => {
    const handleSync = () => loadTracker();
    window.addEventListener('crm-tasks-updated', handleSync);
    window.addEventListener('crm-daily-updates-updated', handleSync);
    return () => {
      window.removeEventListener('crm-tasks-updated', handleSync);
      window.removeEventListener('crm-daily-updates-updated', handleSync);
    };
  }, [loadTracker]);

  const handleResetFilters = () => {
    setDatePreset('TODAY');
    setDateFrom('');
    setDateTo('');
    setEmployeeId('ALL');
    setProjectId('ALL');
    setDepartment('ALL');
    setUpdateType('ALL');
    setTaskStatus('ALL');
    setComplianceFilter('ALL');
    setAccountStatus('Active');
    setSearch('');
  };

  const updates = data?.updates || [];
  const complianceRows = data?.employeeCompliance || [];
  const summary = data?.summary;

  // Per-project breakdown for Reports tab
  const projectBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { name: string; code: string; updates: number; completed: number; blockedOrNoWork: number; hours: number }
    >();
    for (const u of updates) {
      const key = u.projectId ? String(u.projectId) : 'GENERAL';
      const existing = map.get(key) || {
        name: u.projectName || 'General / Intern Tasks',
        code: u.projectCode || 'GENERAL',
        updates: 0,
        completed: 0,
        blockedOrNoWork: 0,
        hours: 0,
      };
      existing.updates += 1;
      if (u.updateType === 'COMPLETED') existing.completed += 1;
      if (u.updateType === 'BLOCKED' || u.updateType === 'NO_WORK_TODAY') existing.blockedOrNoWork += 1;
      existing.hours = Math.round((existing.hours + (u.hoursSpent || 0)) * 100) / 100;
      map.set(key, existing);
    }
    return Array.from(map.values()).sort((a, b) => b.updates - a.updates);
  }, [updates]);

  const csvEscape = (val: unknown): string => {
    const str = String(val ?? '').replace(/\r?\n/g, ' ');
    if (str.includes(',') || str.includes('"')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const handleExportUpdatesCsv = () => {
    if (!data) return;
    const headers = [
      'Date',
      'Employee Code',
      'Employee Name',
      'Department',
      'Role',
      'Attendance',
      'Project',
      'Task Key',
      'Task Title',
      'Kanban Stage',
      'Update Type',
      'Progress %',
      'Hours Spent',
      'Work Summary',
      'Reason / Blocker',
      'Next Plan',
      'Half Day',
      'On Leave',
    ];
    const rows = updates.map((u) => [
      u.updateDate,
      u.employeeCode || '',
      u.employeeName,
      u.department || '',
      u.employeeRole || '',
      u.attendanceStatus || '',
      u.projectName || 'General / Intern',
      u.taskKey,
      u.taskTitle,
      u.taskStatus,
      u.updateType,
      u.progressPercent ?? 0,
      u.hoursSpent ?? 0,
      u.workSummary || '',
      [u.reason, u.blockers].filter(Boolean).join(' | '),
      u.nextPlan || '',
      u.isHalfDay ? 'Yes' : 'No',
      u.isOnLeave ? 'Yes' : 'No',
    ]);
    const csvContent =
      '\uFEFF' + [headers.map(csvEscape).join(','), ...rows.map((r) => r.map(csvEscape).join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Daily_Task_Updates_${data.dateFrom}_to_${data.dateTo}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const handleExportComplianceCsv = () => {
    if (!data) return;
    const headers = [
      'Employee Code',
      'Employee Name',
      'Department',
      'Designation',
      'Attendance Status',
      'Work Status',
      'Compliance Status',
      'Active Assigned Tasks',
      'Updates Logged',
      'Missing Updates',
      'Completed Tasks',
      'Blocked / No Work',
      'Hours Logged',
      'Missing Task Keys',
      'Latest Summary',
    ];
    const rows = complianceRows.map((c) => [
      c.employeeCode || '',
      c.employeeName,
      c.department || '',
      c.employeeRole || '',
      c.attendanceStatus || '',
      c.workStatus || '',
      c.complianceStatus,
      c.activeAssignedCount,
      c.updatedCount,
      c.missingUpdateCount,
      c.completedTodayCount,
      c.blockedOrNoWorkCount,
      c.hoursLogged,
      (c.missingTasks || []).map((t) => `${t.taskKey} (${t.title})`).join('; '),
      c.latestUpdateSummary || '',
    ]);
    const csvContent =
      '\uFEFF' + [headers.map(csvEscape).join(','), ...rows.map((r) => r.map(csvEscape).join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Team_Task_Compliance_${data.dateFrom}_to_${data.dateTo}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const handleExportPdfReport = () => {
    if (!data) return;
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();

    const selectedEmpObj =
      employeeId !== 'ALL' ? employees.find((e) => String(e.id) === employeeId) : null;
    const empLabel =
      employeeId === 'ALL'
        ? 'All Employees'
        : selectedEmpObj
          ? `${selectedEmpObj.name} (${selectedEmpObj.employeeCode})`
          : `Employee #${employeeId}`;

    const selectedProjObj =
      projectId !== 'ALL' && projectId !== 'NONE'
        ? projects.find((p) => String(p.id) === projectId)
        : null;
    const projLabel =
      projectId === 'ALL'
        ? 'All Projects'
        : projectId === 'NONE'
          ? 'General / Intern Work'
          : selectedProjObj
            ? `[${selectedProjObj.projectCode}] ${selectedProjObj.name}`
            : `Project #${projectId}`;

    const presetLabel = DATE_PRESETS.find((p) => p.id === datePreset)?.label || datePreset;
    const stageLabel =
      taskStatus === 'ALL'
        ? 'All Stages'
        : KANBAN_STAGE_OPTIONS.find((s) => s.value === taskStatus)?.label || taskStatus;
    const typeLabel =
      updateType === 'ALL' ? 'All Update Types' : getUpdateTypeMeta(updateType).label;
    const compLabel =
      complianceFilter === 'MISSING'
        ? 'Missing Update Only'
        : complianceFilter === 'UPDATED'
          ? 'Updated Only'
          : 'All Employees';

    // Header
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(30, 41, 59);
    doc.text('TechnoKraft Services LLP — Daily Task Updates & Team Report', 14, 14);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    const genTime = new Date().toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    doc.text(
      `Generated: ${genTime} IST${authUser?.name ? ` • By: ${authUser.name}` : ''}`,
      pageWidth - 14,
      14,
      { align: 'right' }
    );

    // Applied Filters Summary Box
    const filterLines = [
      `Date: ${data.dateFrom} to ${data.dateTo} (${presetLabel})   |   Staff Status: ${accountStatus}   |   Employee: ${empLabel}   |   Project: ${projLabel}`,
      `Department: ${department === 'ALL' ? 'All Departments' : department}   |   Update Type: ${typeLabel}   |   Kanban Stage: ${stageLabel}   |   Compliance: ${compLabel}${debouncedSearch.trim() ? `   |   Search: "${debouncedSearch.trim()}"` : ''
      }`,
    ];
    doc.setFillColor(245, 243, 255);
    doc.setDrawColor(221, 214, 254);
    doc.roundedRect(14, 18, pageWidth - 28, 13, 2, 2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(91, 77, 183);
    doc.text('APPLIED FILTERS:', 17, 23);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    doc.text(filterLines[0], 48, 23);
    doc.text(filterLines[1], 17, 28.5);

    // Filtered Metrics Summary
    const filteredHours =
      Math.round(updates.reduce((acc, u) => acc + (u.hoursSpent || 0), 0) * 100) / 100;
    const filteredCompleted = updates.filter((u) => u.updateType === 'COMPLETED').length;
    const filteredBlockedOrSkip = updates.filter(
      (u) => u.updateType === 'BLOCKED' || u.updateType === 'NO_WORK_TODAY'
    ).length;
    const filteredHalfOrLeave = updates.filter(
      (u) => u.updateType === 'HALF_DAY' || u.updateType === 'ON_LEAVE'
    ).length;
    const missingRows = complianceRows.filter((c) => c.missingUpdateCount > 0);
    const totalPendingTasksInFilter = missingRows.reduce(
      (sum, c) => sum + c.missingUpdateCount,
      0
    );

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(30, 41, 59);
    doc.text(
      `Summary (Filtered):  Updates: ${updates.length}   |   Hours Logged: ${filteredHours}h   |   Completed: ${filteredCompleted}   |   Blocked / Skip: ${filteredBlockedOrSkip}   |   Half-Day / Leave: ${filteredHalfOrLeave}   |   Compliance Rows: ${complianceRows.length} (${missingRows.length} missing, ${totalPendingTasksInFilter} pending task(s))`,
      14,
      36.5
    );

    let cursorY = 42;

    const renderUpdatesSection = () => {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(30, 41, 59);
      doc.text(`Filtered Daily Task Updates (${updates.length})`, 14, cursorY);
      cursorY += 3;

      if (updates.length === 0) {
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(8.5);
        doc.setTextColor(100, 116, 139);
        doc.text('No daily task updates match the currently applied filters.', 14, cursorY + 4);
        cursorY += 11;
        return;
      }

      autoTable(doc, {
        startY: cursorY,
        head: [['Date', 'Employee / Dept', 'Project', 'Task Key & Title', 'Outcome', 'Stage', 'Progress / Hrs', 'Work Summary / Reason / Next Plan']],
        body: updates.map((u) => [
          u.updateDate,
          `${u.employeeName}${u.department ? `\n(${u.department})` : ''}${u.attendanceStatus ? `\n[${u.attendanceStatus}]` : ''}`,
          u.projectName || 'General / Intern',
          `${u.taskKey}\n${u.taskTitle}`,
          `${getUpdateTypeMeta(u.updateType).shortLabel}${u.isOnLeave ? ' (Leave)' : u.isHalfDay ? ' (Half Day)' : ''}`,
          (u.taskStatus || '').replace('_', ' '),
          `${u.progressPercent ?? 0}%\n${u.hoursSpent ?? 0}h`,
          [
            u.workSummary,
            u.reason && u.reason !== u.workSummary ? `Reason: ${u.reason}` : '',
            u.blockers ? `Blocker: ${u.blockers}` : '',
            u.nextPlan ? `Next: ${u.nextPlan}` : '',
          ]
            .filter(Boolean)
            .join('\n'),
        ]),
        styles: { fontSize: 7.5, cellPadding: 2, overflow: 'linebreak' },
        headStyles: { fillColor: [91, 77, 183], textColor: 255 },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        columnStyles: {
          0: { cellWidth: 22 },
          1: { cellWidth: 34 },
          2: { cellWidth: 32 },
          3: { cellWidth: 42 },
          4: { cellWidth: 24 },
          5: { cellWidth: 24 },
          6: { cellWidth: 20 },
        },
      });
      cursorY = ((doc as any).lastAutoTable?.finalY || cursorY) + 9;
    };

    const renderComplianceSection = () => {
      if (complianceRows.length === 0) return;
      if (cursorY > pageHeight - 40) {
        doc.addPage();
        cursorY = 16;
      }
      const isMissingOnly = complianceFilter === 'MISSING';
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(isMissingOnly ? 185 : 30, isMissingOnly ? 28 : 41, isMissingOnly ? 28 : 59);
      doc.text(
        isMissingOnly
          ? `Employees With Missing Task Updates (${complianceRows.length})`
          : `Filtered Team Compliance Summary (${complianceRows.length})`,
        14,
        cursorY
      );
      cursorY += 3;

      autoTable(doc, {
        startY: cursorY,
        head: [['Employee', 'Department', 'Attendance / Work', 'Status', 'Assigned', 'Updated', 'Missing', 'Hours', 'Pending Tasks / Latest Update']],
        body: complianceRows.map((c) => [
          `${c.employeeName}\n(${c.employeeCode || '-'})`,
          c.department || '-',
          `${c.attendanceStatus || '-'}\n${c.workStatus || '-'}`,
          c.complianceStatus.replace('_', ' '),
          String(c.activeAssignedCount),
          String(c.updatedCount),
          String(c.missingUpdateCount),
          `${c.hoursLogged}h`,
          [
            c.missingTasks && c.missingTasks.length > 0
              ? `Pending: ${c.missingTasks.map((t) => `${t.taskKey} (${t.title})`).join(', ')}`
              : '',
            c.latestUpdateSummary ? `Latest: ${c.latestUpdateSummary}` : '',
          ]
            .filter(Boolean)
            .join('\n'),
        ]),
        styles: { fontSize: 7.5, cellPadding: 2, overflow: 'linebreak' },
        headStyles: { fillColor: isMissingOnly ? [220, 38, 38] : [30, 64, 175], textColor: 255 },
        alternateRowStyles: { fillColor: [248, 250, 252] },
      });
      cursorY = ((doc as any).lastAutoTable?.finalY || cursorY) + 9;
    };

    const renderProjectBreakdownSection = () => {
      if (projectBreakdown.length === 0) return;
      if (cursorY > pageHeight - 40) {
        doc.addPage();
        cursorY = 16;
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(30, 41, 59);
      doc.text(`Project-Wise Filtered Breakdown (${projectBreakdown.length})`, 14, cursorY);
      cursorY += 3;

      autoTable(doc, {
        startY: cursorY,
        head: [['Project Code', 'Project Name', 'Updates Logged', 'Completed', 'Blocked / No Work', 'Total Hours']],
        body: projectBreakdown.map((pb) => [
          pb.code,
          pb.name,
          String(pb.updates),
          String(pb.completed),
          String(pb.blockedOrNoWork),
          `${pb.hours}h`,
        ]),
        styles: { fontSize: 7.5, cellPadding: 2 },
        headStyles: { fillColor: [15, 118, 110], textColor: 255 },
      });
    };

    // Order sections based on applied compliance filter / active tab
    if (complianceFilter === 'MISSING' || activeTab === 'COMPLIANCE') {
      renderComplianceSection();
      if (updates.length > 0) {
        renderUpdatesSection();
      }
      if (complianceFilter !== 'MISSING') {
        renderProjectBreakdownSection();
      }
    } else {
      renderUpdatesSection();
      renderComplianceSection();
      renderProjectBreakdownSection();
    }

    // Add Page Footer across all pages
    const totalPages = doc.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.2);
      doc.line(14, pageHeight - 10, pageWidth - 14, pageHeight - 10);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text('TechnoKraft CRM • Filtered Daily Task Report', 14, pageHeight - 6);
      doc.text(`Page ${i} of ${totalPages}`, pageWidth - 14, pageHeight - 6, { align: 'right' });
    }

    const filterTagParts = [
      data.dateFrom === data.dateTo ? data.dateFrom : `${data.dateFrom}_to_${data.dateTo}`,
      selectedEmpObj ? selectedEmpObj.employeeCode || selectedEmpObj.name.replace(/\s+/g, '_') : null,
      complianceFilter !== 'ALL' ? complianceFilter : null,
      updateType !== 'ALL' ? updateType : null,
    ].filter(Boolean);

    doc.save(`Daily_Task_Report_${filterTagParts.join('_')}.pdf`);
  };

  const getComplianceBadge = (row: EmployeeDailyComplianceRecord) => {
    switch (row.complianceStatus) {
      case 'COMPLETE':
        return 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
      case 'PARTIAL':
        return 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800';
      case 'HALF_DAY':
        return 'bg-orange-50 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800';
      case 'ON_LEAVE':
        return 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800';
      case 'MISSING':
        return 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800';
      default:
        return 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700';
    }
  };

  const hasActiveFilters =
    datePreset !== 'TODAY' ||
    employeeId !== 'ALL' ||
    projectId !== 'ALL' ||
    department !== 'ALL' ||
    updateType !== 'ALL' ||
    taskStatus !== 'ALL' ||
    complianceFilter !== 'ALL' ||
    accountStatus !== 'Active' ||
    search.trim() !== '';

  if (!hasTrackerAccess) {
    return (
      <div className="min-h-[65vh] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/40 rounded-2xl p-8 text-center shadow-lg">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="w-7 h-7 text-rose-600 dark:text-rose-400" />
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Access Restricted</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
            Daily Task Updates &amp; Team Reports is strictly restricted to System Administrator, Super Admin, Manager, and Lead roles only.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daily Task Updates & Team Reports"
        description="Team tracker for daily task logs, missing updates, Half Day / Leave notes, and Kanban-synced work reports (System Administrator, Super Admin, Manager & Lead access)."
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={loadTracker}
              className="p-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer"
              title="Refresh Tracker"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#5B4DB7]' : ''}`} />
            </button>
            <Link
              to="/projects"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl hover:bg-slate-50"
            >
              <FolderKanban className="w-3.5 h-3.5 text-[#5B4DB7]" />
              <span>All Projects</span>
            </Link>
            <Link
              to="/projects/board"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl hover:bg-slate-50"
            >
              <Kanban className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Kanban Board</span>
            </Link>
            <button
              type="button"
              onClick={handleExportUpdatesCsv}
              disabled={!data}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-xl hover:bg-emerald-100 cursor-pointer disabled:opacity-50"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={handleExportPdfReport}
              disabled={!data}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#5B4DB7] hover:bg-[#4E41A2] rounded-xl shadow-xs cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>PDF Report</span>
            </button>
          </div>
        }
      />

      {/* 6 KPI Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <div
          onClick={() => {
            setUpdateType('ALL');
            setComplianceFilter('ALL');
            setActiveTab('UPDATES');
          }}
          className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 rounded-2xl shadow-2xs cursor-pointer hover:border-[#5B4DB7] transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Total Updates</span>
            <ClipboardCheck className="w-4 h-4 text-[#5B4DB7]" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white font-mono">
            {summary?.totalUpdates ?? 0}
          </div>
          <p className="mt-1 text-[10px] text-slate-400">
            {summary?.progressCount ?? 0} progress entries
          </p>
        </div>

        <div
          onClick={() => {
            setComplianceFilter('UPDATED');
            setActiveTab('COMPLIANCE');
          }}
          className={`bg-white dark:bg-slate-900 border p-4 rounded-2xl shadow-2xs cursor-pointer transition-all ${complianceFilter === 'UPDATED'
            ? 'border-emerald-500 ring-2 ring-emerald-500/20'
            : 'border-slate-200/80 dark:border-slate-800 hover:border-emerald-400'
            }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Team Updated</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-600 dark:text-emerald-400 font-mono">
            {summary?.employeesUpdatedCount ?? 0}
            <span className="text-xs font-normal text-slate-400">/{summary?.employeesWithTasksCount ?? 0}</span>
          </div>
          <p className="mt-1 text-[10px] text-slate-400">Compliant staff</p>
        </div>

        <div
          onClick={() => {
            setComplianceFilter(complianceFilter === 'MISSING' ? 'ALL' : 'MISSING');
            setActiveTab('COMPLIANCE');
          }}
          className={`bg-white dark:bg-slate-900 border p-4 rounded-2xl shadow-2xs cursor-pointer transition-all ${complianceFilter === 'MISSING'
            ? 'border-rose-500 ring-2 ring-rose-500/20'
            : 'border-slate-200/80 dark:border-slate-800 hover:border-rose-400'
            }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Missing Updates</span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-rose-600 dark:text-rose-400 font-mono">
            {summary?.employeesMissingUpdateCount ?? 0}
          </div>
          <p className="mt-1 text-[10px] text-rose-500">
            {summary?.pendingTasksWithoutUpdateToday ?? 0} pending task(s)
          </p>
        </div>

        <div
          onClick={() => {
            setUpdateType(updateType === 'COMPLETED' ? 'ALL' : 'COMPLETED');
            setActiveTab('UPDATES');
          }}
          className={`bg-white dark:bg-slate-900 border p-4 rounded-2xl shadow-2xs cursor-pointer transition-all ${updateType === 'COMPLETED'
            ? 'border-emerald-500 ring-2 ring-emerald-500/20'
            : 'border-slate-200/80 dark:border-slate-800 hover:border-emerald-400'
            }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Completed Tasks</span>
            <CheckCircle2 className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white font-mono">
            {summary?.completedCount ?? 0}
          </div>
          <p className="mt-1 text-[10px] text-slate-400">Synced as Completed</p>
        </div>

        <div
          onClick={() => {
            setUpdateType(updateType === 'BLOCKED' ? 'ALL' : 'BLOCKED');
            setActiveTab('UPDATES');
          }}
          className={`bg-white dark:bg-slate-900 border p-4 rounded-2xl shadow-2xs cursor-pointer transition-all ${updateType === 'BLOCKED' || updateType === 'NO_WORK_TODAY'
            ? 'border-amber-500 ring-2 ring-amber-500/20'
            : 'border-slate-200/80 dark:border-slate-800 hover:border-amber-400'
            }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Blocked / No Work</span>
            <PauseCircle className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-amber-600 dark:text-amber-400 font-mono">
            {(summary?.blockedCount ?? 0) + (summary?.noWorkCount ?? 0)}
          </div>
          <p className="mt-1 text-[10px] text-slate-400">
            {summary?.blockedCount ?? 0} blocked • {summary?.noWorkCount ?? 0} skipped
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 rounded-2xl shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Hours / Half-Day</span>
            <Clock className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white font-mono">
            {summary?.totalHoursLogged ?? 0}h
          </div>
          <p className="mt-1 text-[10px] text-slate-400">
            {summary?.halfDayCount ?? 0} half day • {summary?.leaveCount ?? 0} leave
          </p>
        </div>
      </div>

      {/* Filters & Search Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-2xs space-y-4">
        {/* Date Presets + From-To Date Row */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 dark:text-slate-300 mr-1">
              <CalendarDays className="w-3.5 h-3.5 text-[#5B4DB7]" />
              Date:
            </span>
            {DATE_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setDatePreset(p.id);
                  if (p.id === 'CUSTOM' && !dateFrom && data) {
                    setDateFrom(data.dateFrom);
                    setDateTo(data.dateTo);
                  }
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${datePreset === p.id
                  ? 'bg-[#5B4DB7] text-white border-[#5B4DB7] shadow-xs'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                  }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 flex-wrap text-xs">
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-slate-500 dark:text-slate-400">From:</span>
              <input
                type="date"
                value={datePreset === 'CUSTOM' ? dateFrom : data?.dateFrom || ''}
                onChange={(e) => {
                  setDatePreset('CUSTOM');
                  setDateFrom(e.target.value);
                  if (!dateTo && data?.dateTo) setDateTo(data.dateTo);
                }}
                className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-slate-500 dark:text-slate-400">To:</span>
              <input
                type="date"
                value={datePreset === 'CUSTOM' ? dateTo : data?.dateTo || ''}
                onChange={(e) => {
                  setDatePreset('CUSTOM');
                  setDateTo(e.target.value);
                  if (!dateFrom && data?.dateFrom) setDateFrom(data.dateFrom);
                }}
                className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white"
              />
            </div>
          </div>
        </div>

        {/* Search & Advanced Filters Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
          {/* Search */}
          <div className="relative lg:col-span-2">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search task key, employee, project, summary, reason..."
              className="w-full pl-8 pr-7 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#5B4DB7]"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Employee Typeahead Search Selector */}
          <div className="min-w-0">
            <EmployeeSelect
              value={employeeId === 'ALL' ? '' : employeeId}
              valueField="id"
              employeesList={employees}
              includeInactive={true}
              showAllOption="All Employees"
              placeholder="Search Employee..."
              allowEmpty={true}
              showCodeInLabel={true}
              showRoleInLabel={false}
              align="left"
              onChange={(e: any) => {
                const val = typeof e === 'string' ? e : e?.target?.value;
                setEmployeeId(val ? String(val) : 'ALL');
              }}
              className="bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl"
            />
          </div>

          {/* Project Filter */}
          <select
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className="px-2.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-200"
          >
            <option value="ALL">All Projects</option>
            <option value="NONE">General / Intern Work</option>
            {projects.map((p) => (
              <option key={p.id} value={String(p.id)}>
                [{p.projectCode}] {p.name}
              </option>
            ))}
          </select>

          {/* Update Type Filter */}
          <select
            value={updateType}
            onChange={(e) => setUpdateType(e.target.value)}
            className="px-2.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-200"
          >
            <option value="ALL">All Update Types</option>
            <option value="PROGRESS">Worked Today (Progress)</option>
            <option value="COMPLETED">Completed Today</option>
            <option value="BLOCKED">Blocked / Stuck</option>
            <option value="NO_WORK_TODAY">No Work Today</option>
            <option value="HALF_DAY">Half Day</option>
            <option value="ON_LEAVE">On Leave</option>
          </select>

          {/* Department Filter */}
          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="px-2.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-200"
          >
            <option value="ALL">All Departments</option>
            {(data?.availableDepartments || []).map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>
        </div>

        {/* Secondary Filter Bar: Kanban Stage, Compliance, Reset */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <span className="font-semibold text-slate-500 dark:text-slate-400">Kanban Stage:</span>
              <select
                value={taskStatus}
                onChange={(e) => setTaskStatus(e.target.value)}
                className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-200"
              >
                <option value="ALL">All Kanban Stages</option>
                {KANBAN_STAGE_OPTIONS.map((stg) => (
                  <option key={stg.value} value={stg.value}>
                    {stg.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-slate-500 dark:text-slate-400">Compliance:</span>
              <select
                value={complianceFilter}
                onChange={(e) => setComplianceFilter(e.target.value as 'ALL' | 'UPDATED' | 'MISSING')}
                className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-200"
              >
                <option value="ALL">All Compliance States</option>
                <option value="MISSING">Missing Update Only</option>
                <option value="UPDATED">Updated Only</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-slate-500 dark:text-slate-400">Staff Status:</span>
              <select
                value={accountStatus}
                onChange={(e) => {
                  setAccountStatus(e.target.value);
                  setEmployeeId('ALL');
                }}
                aria-label="Filter by Staff Account Status"
                className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                <option value="Active">Active Staff (Default)</option>
                <option value="active_pool">Active &amp; On Leave</option>
                <option value="On Leave">On Leave</option>
                <option value="Completed">Completed</option>
                <option value="Inactive">Deactivated / Inactive</option>
                <option value="Suspended">Suspended</option>
                <option value="ALL">All Staff</option>
              </select>
            </div>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 text-xs font-semibold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Filters</span>
            </button>
          )}
        </div>
      </div>

      {/* Main View Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('UPDATES')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${activeTab === 'UPDATES'
            ? 'bg-[#5B4DB7] text-white shadow-xs'
            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
            }`}
        >
          <ClipboardCheck className="w-3.5 h-3.5" />
          <span>Daily Task Updates ({updates.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('COMPLIANCE')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${activeTab === 'COMPLIANCE'
            ? 'bg-[#5B4DB7] text-white shadow-xs'
            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
            }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>Team Compliance &amp; Missing ({complianceRows.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('REPORTS')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${activeTab === 'REPORTS'
            ? 'bg-[#5B4DB7] text-white shadow-xs'
            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
            }`}
        >
          <BarChart3 className="w-3.5 h-3.5" />
          <span>Summary Reports &amp; Exports</span>
        </button>
      </div>

      {/* Tab Content */}
      {loading ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-16 flex flex-col items-center justify-center space-y-3">
          <Loader2 className="w-8 h-8 text-[#5B4DB7] animate-spin" />
          <p className="text-xs font-semibold text-slate-500">Loading daily task updates &amp; reports...</p>
        </div>
      ) : error ? (
        <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 rounded-2xl p-8 text-center space-y-2">
          <AlertTriangle className="w-8 h-8 text-rose-500 mx-auto" />
          <h4 className="text-sm font-bold text-rose-800 dark:text-rose-200">Unable to load daily tracker</h4>
          <p className="text-xs text-rose-600 dark:text-rose-300">{error}</p>
        </div>
      ) : activeTab === 'UPDATES' ? (
        updates.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-12 text-center space-y-2">
            <ClipboardCheck className="w-8 h-8 text-slate-400 mx-auto" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              No daily task updates found for this filter
            </h3>
            <p className="text-xs text-slate-500">
              Try changing the date preset/range or check the Team Compliance tab to see pending assigned tasks.
            </p>
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase tracking-wider text-[10px] font-bold border-b border-slate-100 dark:border-slate-800">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Employee / Intern</th>
                    <th className="px-4 py-3">Task &amp; Project</th>
                    <th className="px-4 py-3">Outcome</th>
                    <th className="px-4 py-3">Today&apos;s Work Summary / Reason</th>
                    <th className="px-4 py-3">Progress / Hours</th>
                    <th className="px-4 py-3 text-right">Kanban</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {updates.map((u) => {
                    const meta = getUpdateTypeMeta(u.updateType);
                    return (
                      <tr
                        key={u.id}
                        onClick={() => setSelectedTaskId(u.taskId)}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 cursor-pointer transition-colors align-top"
                      >
                        <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px] font-bold text-slate-700 dark:text-slate-200">
                          <div>{u.updateDate}</div>
                          {u.updatedAt && (
                            <div className="text-[10px] font-normal text-slate-400">
                              {new Date(u.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5 min-w-[160px]">
                            <EmployeeAvatar name={u.employeeName} avatar={u.employeeAvatar} size="sm" />
                            <div className="min-w-0">
                              <div className="font-bold text-slate-900 dark:text-white truncate">{u.employeeName}</div>
                              <div className="text-[10px] text-slate-400 truncate">
                                {u.department || u.employeeRole || u.employeeCode}
                              </div>
                              {u.attendanceStatus && (
                                <span className="inline-block mt-0.5 text-[9px] font-semibold px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                  {u.attendanceStatus}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 min-w-[200px]">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-purple-50 dark:bg-purple-950/60 text-[#5B4DB7] dark:text-purple-300 border border-purple-200 dark:border-purple-900">
                              {u.taskKey}
                            </span>
                            <span className="text-[10px] font-mono text-slate-500">
                              {u.taskStatus?.replace('_', ' ')}
                            </span>
                          </div>
                          <div className="font-semibold text-slate-900 dark:text-white mt-1 line-clamp-2">
                            {u.taskTitle}
                          </div>
                          <div className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                            <Briefcase className="w-3 h-3 shrink-0" />
                            <span className="truncate max-w-[190px]">{u.projectName || 'General / Intern Work'}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded border ${meta.badgeClass}`}>
                            {meta.shortLabel}
                          </span>
                          {(u.isHalfDay || u.isOnLeave) && (
                            <div className="mt-1 text-[10px] font-semibold text-orange-600 dark:text-orange-400">
                              {u.isOnLeave ? 'On Leave' : 'Half Day'}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 max-w-md space-y-1">
                          {u.workSummary && (
                            <p className="text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-snug">
                              {u.workSummary}
                            </p>
                          )}
                          {u.reason && u.reason !== u.workSummary && (
                            <p className="text-[11px] text-amber-700 dark:text-amber-300">
                              <strong>Reason:</strong> {u.reason}
                            </p>
                          )}
                          {u.blockers && (
                            <p className="text-[11px] text-rose-600 dark:text-rose-400">
                              <strong>Blocker:</strong> {u.blockers}
                            </p>
                          )}
                          {u.nextPlan && (
                            <p className="text-[11px] text-slate-500">
                              <strong>Next:</strong> {u.nextPlan}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap font-mono">
                          <div className="font-bold text-slate-900 dark:text-white">{u.progressPercent ?? 0}%</div>
                          <div className="text-[11px] text-[#5B4DB7] dark:text-purple-300 font-semibold">
                            {u.hoursSpent ?? 0}h logged
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedTaskId(u.taskId);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-50 dark:bg-purple-950/50 text-[#5B4DB7] dark:text-purple-300 hover:bg-purple-100 text-[11px] font-bold cursor-pointer"
                          >
                            <span>View Modal</span>
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : activeTab === 'COMPLIANCE' ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase tracking-wider text-[10px] font-bold border-b border-slate-100 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-3">Employee / Intern</th>
                  <th className="px-4 py-3">Attendance &amp; Session</th>
                  <th className="px-4 py-3">Compliance</th>
                  <th className="px-4 py-3 text-center">Assigned</th>
                  <th className="px-4 py-3 text-center">Updated</th>
                  <th className="px-4 py-3 text-center">Missing</th>
                  <th className="px-4 py-3 text-right">Hours</th>
                  <th className="px-4 py-3">Missing Tasks / Latest Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {complianceRows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="text-center py-12 text-slate-400">
                      No matching employee compliance records found.
                    </td>
                  </tr>
                ) : (
                  complianceRows.map((c) => (
                    <tr
                      key={c.employeeId}
                      onClick={() => {
                        setEmployeeId(String(c.employeeId));
                        setActiveTab('UPDATES');
                      }}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 cursor-pointer transition-colors align-top"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <EmployeeAvatar name={c.employeeName} avatar={c.employeeAvatar} size="sm" />
                          <div>
                            <div className="font-bold text-slate-900 dark:text-white">{c.employeeName}</div>
                            <div className="text-[10px] text-slate-400">
                              {c.employeeCode} • {c.department || c.employeeRole || 'Team'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="font-semibold text-slate-800 dark:text-slate-200">{c.attendanceStatus}</div>
                        <div className="text-[10px] text-slate-400">{c.workStatus}</div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded border ${getComplianceBadge(c)}`}>
                          {c.complianceStatus.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center font-mono font-bold text-slate-800 dark:text-slate-200">
                        {c.activeAssignedCount}
                      </td>
                      <td className="px-4 py-3 text-center font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {c.updatedCount}
                      </td>
                      <td className="px-4 py-3 text-center font-mono font-bold">
                        {c.missingUpdateCount > 0 ? (
                          <span className="px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300">
                            {c.missingUpdateCount}
                          </span>
                        ) : (
                          <span className="text-slate-400">0</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-[#5B4DB7] dark:text-purple-300">
                        {c.hoursLogged}h
                      </td>
                      <td className="px-4 py-3 max-w-md space-y-1.5">
                        {c.missingTasks && c.missingTasks.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {c.missingTasks.map((mt) => (
                              <button
                                key={mt.id}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedTaskId(mt.id);
                                }}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900 text-[10px] font-semibold hover:bg-rose-100 cursor-pointer"
                                title={mt.title}
                              >
                                <span className="font-mono font-bold">{mt.taskKey}</span>
                                <span className="truncate max-w-[140px]">{mt.title}</span>
                              </button>
                            ))}
                          </div>
                        )}
                        {c.latestUpdateSummary && (
                          <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">
                            {c.latestUpdateSummary}
                          </p>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Summary Reports & Exports Tab */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Update Type Breakdown */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Outcome Breakdown ({data?.dateFrom} → {data?.dateTo})
              </h3>
              <CalendarOff className="w-4 h-4 text-slate-400" />
            </div>
            {[
              { label: 'Worked Today (Progress)', count: summary?.progressCount ?? 0, color: 'bg-blue-600' },
              { label: 'Completed Today', count: summary?.completedCount ?? 0, color: 'bg-emerald-600' },
              { label: 'Blocked / Stuck', count: summary?.blockedCount ?? 0, color: 'bg-rose-600' },
              { label: 'No Work Today', count: summary?.noWorkCount ?? 0, color: 'bg-amber-600' },
              { label: 'Half Day', count: summary?.halfDayCount ?? 0, color: 'bg-orange-500' },
              { label: 'On Leave', count: summary?.leaveCount ?? 0, color: 'bg-purple-600' },
            ].map((item) => {
              const total = Math.max(1, summary?.totalUpdates ?? 1);
              const pct = Math.round((item.count / total) * 100);
              return (
                <div key={item.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">{item.label}</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      {item.count} ({summary?.totalUpdates ? pct : 0}%)
                    </span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${item.color} rounded-full transition-all`}
                      style={{ width: `${summary?.totalUpdates ? pct : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleExportUpdatesCsv}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Download Task Updates CSV
              </button>
              <button
                type="button"
                onClick={handleExportComplianceCsv}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 cursor-pointer"
              >
                <Users className="w-3.5 h-3.5" />
                Download Compliance Matrix CSV
              </button>
              <button
                type="button"
                onClick={handleExportPdfReport}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-[#5B4DB7] text-white hover:bg-[#4E41A2] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download Full PDF Report
              </button>
            </div>
          </div>

          {/* Per-Project Effort & Updates Report */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-2xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Project-Wise Daily Updates &amp; Hours Breakdown
            </h3>
            {projectBreakdown.length === 0 ? (
              <p className="text-xs text-slate-400 italic py-8 text-center">
                No project updates recorded in this selected date range.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] font-bold uppercase text-slate-500">
                    <tr>
                      <th className="px-3 py-2">Project</th>
                      <th className="px-3 py-2 text-center">Updates</th>
                      <th className="px-3 py-2 text-center">Completed</th>
                      <th className="px-3 py-2 text-center">Blocked / Skip</th>
                      <th className="px-3 py-2 text-right">Hours</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {projectBreakdown.map((pb) => (
                      <tr key={pb.code + pb.name}>
                        <td className="px-3 py-2.5">
                          <div className="font-bold text-slate-900 dark:text-white">{pb.name}</div>
                          <div className="text-[10px] font-mono text-slate-400">{pb.code}</div>
                        </td>
                        <td className="px-3 py-2.5 text-center font-mono font-bold">{pb.updates}</td>
                        <td className="px-3 py-2.5 text-center font-mono font-bold text-emerald-600 dark:text-emerald-400">
                          {pb.completed}
                        </td>
                        <td className="px-3 py-2.5 text-center font-mono font-bold text-amber-600 dark:text-amber-400">
                          {pb.blockedOrNoWork}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold text-[#5B4DB7] dark:text-purple-300">
                          {pb.hours}h
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Synced Kanban Task Details Modal */}
      {selectedTaskId && (
        <TaskDetailsModal
          isOpen={!!selectedTaskId}
          taskId={selectedTaskId}
          onClose={() => setSelectedTaskId(null)}
          onTaskUpdated={() => loadTracker()}
        />
      )}
    </div>
  );
};

export default SuperAdminDailyTasksPage;
