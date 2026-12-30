import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Search,
  RefreshCw,
  Loader2,
  Download,
  RotateCcw,
  X,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ClipboardCheck,
  Kanban,
  FileSpreadsheet,
  PauseCircle,
  CalendarDays,
  Eye,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { fetchPortalDailyUpdates, fetchPortalInterns } from '../../services/collegeService';
import { getUpdateTypeMeta } from '../../services/dailyTaskUpdateService';
import { CollegeInternDTO } from '../../types/college';
import { Employee } from '../../types/employees';
import { SuperAdminDailyTrackerResponse } from '../../types/projects';
import { KANBAN_STAGE_OPTIONS } from '../../components/projects/DailyTaskUpdateModal';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { hasCollegeModuleAccess } from '../../utils/securityUtils';
import { PageHeader } from '../../components/layout/PageHeader';
import { EmployeeAvatar } from '../../components/common/EmployeeAvatar';
import { EmployeeSelect } from '../../components/common/EmployeeSelect';
import { ServerPaginationBar } from '../../components/common/ServerPaginationBar';
import { TruncatedTextCell } from '../../components/common/TruncatedTextCell';
import {
  CollegeRecordDetailModal,
  CollegeRecordDetailPayload,
} from '../../components/collegePortal/CollegeRecordDetailModal';

type DatePresetKey = 'TODAY' | 'YESTERDAY' | 'LAST_7_DAYS' | 'THIS_MONTH' | 'CUSTOM';

const DATE_PRESETS: { key: DatePresetKey; label: string }[] = [
  { key: 'TODAY', label: 'Today' },
  { key: 'YESTERDAY', label: 'Yesterday' },
  { key: 'LAST_7_DAYS', label: 'Last 7 Days' },
  { key: 'THIS_MONTH', label: 'This Month' },
  { key: 'CUSTOM', label: 'From – To Range' },
];

export const CollegeDailyUpdatesPage: React.FC = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [searchParams] = useSearchParams();

  const [tracker, setTracker] = useState<SuperAdminDailyTrackerResponse | null>(null);
  const [interns, setInterns] = useState<CollegeInternDTO[]>([]);
  const [knownDepartments, setKnownDepartments] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<'UPDATES' | 'COMPLIANCE' | 'PROJECTS'>('UPDATES');

  const [datePreset, setDatePreset] = useState<DatePresetKey>('TODAY');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [internId, setInternId] = useState(() => searchParams.get('internId') || '');
  const [accountStatus, setAccountStatus] = useState<string>('Active');
  const [department, setDepartment] = useState('');
  const [updateType, setUpdateType] = useState('');
  const [taskStatus, setTaskStatus] = useState('');
  const [complianceFilter, setComplianceFilter] = useState<'ALL' | 'UPDATED' | 'MISSING'>('ALL');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [detailModal, setDetailModal] = useState<CollegeRecordDetailPayload | null>(null);

  const openUpdateDetail = (u: any) => {
    const meta = getUpdateTypeMeta(u.updateType);
    const sections: CollegeRecordDetailPayload['sections'] = [
      {
        title: 'Work Summary',
        content: u.workSummary || u.reason || 'No work summary recorded.',
      },
    ];
    if (u.reason && u.reason !== u.workSummary) {
      sections.push({
        title: 'Reason / Attendance Note',
        content: u.reason,
        tone: 'amber',
      });
    }
    if (u.nextPlan) {
      sections.push({
        title: 'Next Plan',
        content: u.nextPlan,
        tone: 'purple',
      });
    }
    if (u.blockers) {
      sections.push({
        title: 'Blockers',
        content: u.blockers,
        tone: 'rose',
      });
    }

    setDetailModal({
      subtitle: `${u.updateDate || '—'} • ${u.taskKey || 'TASK'}`,
      title: u.taskTitle || 'Daily Task Update',
      badges: (
        <>
          <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold border ${meta.badgeClass}`}>
            {meta.label}
          </span>
          {u.taskStatus && (
            <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              {String(u.taskStatus).replace(/_/g, ' ')}
            </span>
          )}
        </>
      ),
      metadata: [
        { label: 'Intern', value: u.employeeName || '—' },
        { label: 'Intern ID', value: u.employeeCode || '—', mono: true },
        { label: 'Department', value: u.department || '—' },
        { label: 'Project', value: u.projectName || u.projectCode || 'General / Intern Work' },
        { label: 'Hours Logged', value: `${u.hoursSpent ?? 0}h`, mono: true },
        { label: 'Progress', value: `${u.progressPercent ?? 0}%`, mono: true },
      ],
      sections,
    });
  };

  const openComplianceDetail = (c: any) => {
    const sections: CollegeRecordDetailPayload['sections'] = [];
    if (c.latestUpdateSummary) {
      sections.push({
        title: 'Latest Update Summary',
        content: c.latestUpdateSummary,
        tone: 'purple',
      });
    }
    setDetailModal({
      subtitle: `${c.employeeCode || '—'} • ${c.department || 'Intern'}`,
      title: c.employeeName || 'Intern Update Status',
      badges: (
        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
          {String(c.complianceStatus || '').replace(/_/g, ' ')}
        </span>
      ),
      metadata: [
        { label: 'Department', value: c.department || '—' },
        { label: 'Attendance', value: c.attendanceStatus || '—' },
        { label: 'Work Status', value: c.workStatus || '—' },
        {
          label: 'Updated / Assigned',
          value: `${c.updatedCount ?? 0} / ${c.activeAssignedCount ?? 0}`,
          mono: true,
        },
        { label: 'Missing Updates', value: String(c.missingUpdateCount ?? 0), mono: true },
        { label: 'Hours Logged', value: `${c.hoursLogged ?? 0}h`, mono: true },
      ],
      sections,
      taskItems:
        Array.isArray(c.missingTasks) && c.missingTasks.length > 0
          ? {
              title: 'Pending / Missing Tasks',
              items: c.missingTasks.map((t: any) => ({
                key: t.taskKey || `#${t.id}`,
                title: t.title || 'Untitled Task',
                status: t.status,
                dueDate: t.dueDate,
              })),
            }
          : undefined,
    });
  };

  const openProjectSummaryDetail = (pb: {
    code: string;
    name: string;
    updates: number;
    completed: number;
    blockedOrNoWork: number;
    hours: number;
  }) => {
    setDetailModal({
      subtitle: pb.code,
      title: pb.name,
      metadata: [
        { label: 'Project Code', value: pb.code, mono: true },
        { label: 'Updates Logged', value: String(pb.updates), mono: true },
        { label: 'Completed Logs', value: String(pb.completed), mono: true },
        { label: 'Blocked / No Work', value: String(pb.blockedOrNoWork), mono: true },
        { label: 'Total Hours Logged', value: `${pb.hours}h`, mono: true },
      ],
    });
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (hasCollegeModuleAccess(user, 'college-interns')) {
      fetchPortalInterns({ status: accountStatus }).then(setInterns).catch(() => {});
    }
  }, [user, accountStatus]);

  const loadUpdates = useCallback(async () => {
    if (datePreset === 'CUSTOM' && (!dateFrom || !dateTo)) return;
    setIsLoading(true);
    try {
      const res: SuperAdminDailyTrackerResponse = await fetchPortalDailyUpdates({
        datePreset,
        dateFrom: datePreset === 'CUSTOM' ? dateFrom : undefined,
        dateTo: datePreset === 'CUSTOM' ? dateTo : undefined,
        internId: internId || undefined,
        department: department || undefined,
        updateType: updateType || undefined,
        taskStatus: taskStatus || undefined,
        complianceFilter,
        accountStatus,
        search: debouncedSearch || undefined,
      });
      setTracker(res);

      if (Array.isArray(res?.availableDepartments) && res.availableDepartments.length > 0) {
        setKnownDepartments((prev) =>
          Array.from(new Set([...prev, ...res.availableDepartments])).sort()
        );
      }

      if (interns.length === 0 && Array.isArray(res?.employeeCompliance) && res.employeeCompliance.length > 0) {
        setInterns((prev) =>
          prev.length > 0
            ? prev
            : res.employeeCompliance.map((c) => ({
                id: c.employeeId,
                employeeCode: c.employeeCode || '',
                name: c.employeeName,
                department: c.department,
                role: c.employeeRole || 'Intern',
                status: 'Active',
                workStatus: c.workStatus || 'Offline',
                totalTasks: c.activeAssignedCount,
                completedTasks: c.completedTodayCount,
                progressPercentage: 0,
              }))
        );
      }
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load daily task updates', 'Error');
    } finally {
      setIsLoading(false);
    }
  }, [
    datePreset,
    dateFrom,
    dateTo,
    internId,
    department,
    updateType,
    taskStatus,
    complianceFilter,
    accountStatus,
    debouncedSearch,
    interns.length,
    toast,
  ]);

  useEffect(() => {
    loadUpdates();
  }, [loadUpdates]);

  useEffect(() => {
    setPage(0);
  }, [activeTab, datePreset, dateFrom, dateTo, internId, accountStatus, department, updateType, taskStatus, complianceFilter, debouncedSearch]);

  const departments = useMemo(() => {
    const merged = new Set(knownDepartments);
    interns.forEach((i) => {
      if (i.department) merged.add(i.department);
    });
    return Array.from(merged).sort();
  }, [knownDepartments, interns]);

  const internEmployeeOptions: Employee[] = useMemo(() => {
    return interns.map(
      (i) =>
        ({
          id: i.id,
          employeeCode: i.employeeCode,
          name: i.name,
          role: i.role || 'Intern',
          department: i.department || '',
          status: i.status || 'Active',
          avatar: i.avatar || i.name.slice(0, 2).toUpperCase(),
        } as unknown as Employee)
    );
  }, [interns]);

  const updates = tracker?.updates || [];
  const complianceRows = tracker?.employeeCompliance || [];
  const summary = tracker?.summary;

  const projectBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { name: string; code: string; updates: number; completed: number; blockedOrNoWork: number; hours: number }
    >();
    for (const u of updates) {
      const key = u.projectId ? String(u.projectId) : 'GENERAL';
      const existing = map.get(key) || {
        name: u.projectName || 'General / Intern Work',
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

  const activeRowsCount =
    activeTab === 'UPDATES'
      ? updates.length
      : activeTab === 'COMPLIANCE'
      ? complianceRows.length
      : projectBreakdown.length;
  const totalPages = Math.max(1, Math.ceil(activeRowsCount / pageSize));
  const pagedUpdates = updates.slice(page * pageSize, (page + 1) * pageSize);
  const pagedCompliance = complianceRows.slice(page * pageSize, (page + 1) * pageSize);

  const safeCode = (user?.collegeCode || 'COLLEGE').replace(/[^A-Za-z0-9_-]/g, '');

  const hasActiveFilters =
    datePreset !== 'TODAY' ||
    internId !== '' ||
    accountStatus !== 'Active' ||
    department !== '' ||
    updateType !== '' ||
    taskStatus !== '' ||
    complianceFilter !== 'ALL' ||
    search.trim() !== '';

  const resetFilters = () => {
    setDatePreset('TODAY');
    setDateFrom('');
    setDateTo('');
    setInternId('');
    setAccountStatus('Active');
    setDepartment('');
    setUpdateType('');
    setTaskStatus('');
    setComplianceFilter('ALL');
    setSearch('');
    setDebouncedSearch('');
  };

  const handleExportCsv = () => {
    if (!tracker) return;
    const escape = (v: unknown) => `"${String(v ?? '').replace(/\r?\n/g, ' ').replace(/"/g, '""')}"`;
    const headers = [
      'Date',
      'Intern ID',
      'Intern Name',
      'Department',
      'Project',
      'Task Key',
      'Task Title',
      'Kanban Stage',
      'Update Type',
      'Progress %',
      'Hours Spent',
      'Work Summary',
      'Blockers / Reason',
      'Next Plan',
    ];
    const rows = updates.map((u) => [
      u.updateDate,
      u.employeeCode || '',
      u.employeeName,
      u.department || '',
      u.projectName || 'General',
      u.taskKey,
      u.taskTitle,
      u.taskStatus,
      u.updateType,
      u.progressPercent ?? 0,
      u.hoursSpent ?? 0,
      u.workSummary || '',
      [u.reason, u.blockers].filter(Boolean).join(' | '),
      u.nextPlan || '',
    ]);
    const csv = '\uFEFF' + [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeCode}_Daily_Updates_${tracker.dateFrom}_to_${tracker.dateTo}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    toast.success('Daily task updates CSV exported.', 'Exported');
  };

  const handleExportPdf = () => {
    if (!tracker) return;
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    doc.setFontSize(14);
    doc.setTextColor(26, 16, 69);
    doc.text(`${user?.collegeName || 'Partner College'} — Intern Daily Task Updates`, 14, 14);
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Period: ${tracker.dateFrom} to ${tracker.dateTo} | Intern Status: ${accountStatus} | Dept: ${department || 'All'} | Type: ${updateType || 'All'} | Compliance: ${complianceFilter} | Hours: ${(summary?.totalHoursLogged ?? 0).toFixed(1)}h`,
      14,
      20
    );

    let cursorY = 25;
    if (updates.length > 0 && (activeTab !== 'COMPLIANCE' || complianceFilter !== 'MISSING')) {
      autoTable(doc, {
        startY: cursorY,
        head: [['Date', 'Intern', 'ID', 'Project / Task', 'Type', 'Stage', 'Hours', 'Work Summary & Next Plan']],
        body: updates.map((u) => [
          u.updateDate || '',
          u.employeeName || '',
          u.employeeCode || '',
          `${u.taskKey || ''} ${u.taskTitle || ''}`,
          u.updateType || '',
          u.taskStatus || '',
          `${u.hoursSpent ?? 0}h`,
          [u.workSummary || u.reason || '—', u.nextPlan ? `Next: ${u.nextPlan}` : ''].filter(Boolean).join('\n'),
        ]),
        styles: { fontSize: 7.5, cellPadding: 2, overflow: 'linebreak' },
        headStyles: { fillColor: [91, 77, 183] },
      });
      cursorY = ((doc as any).lastAutoTable?.finalY || cursorY) + 8;
    }

    if (complianceRows.length > 0) {
      if (cursorY > 170) {
        doc.addPage();
        cursorY = 15;
      }
      doc.setFontSize(10);
      doc.setTextColor(30, 41, 59);
      doc.text(`Intern Daily Compliance Status (${complianceRows.length})`, 14, cursorY);
      autoTable(doc, {
        startY: cursorY + 3,
        head: [['Intern', 'Department', 'Attendance', 'Compliance', 'Assigned', 'Updated', 'Missing', 'Hours', 'Pending Tasks']],
        body: complianceRows.map((c) => [
          `${c.employeeName} (${c.employeeCode || '-'})`,
          c.department || '—',
          c.attendanceStatus || '—',
          c.complianceStatus,
          String(c.activeAssignedCount),
          String(c.updatedCount),
          String(c.missingUpdateCount),
          `${c.hoursLogged}h`,
          (c.missingTasks || []).map((t) => t.taskKey).join(', ') || 'All clear',
        ]),
        styles: { fontSize: 7.5, cellPadding: 2 },
        headStyles: { fillColor: [30, 64, 175] },
      });
    }

    doc.save(`${safeCode}_Daily_Updates_${tracker.dateFrom}_${tracker.dateTo}.pdf`);
    toast.success('Filtered daily task updates PDF downloaded.', 'PDF Exported');
  };

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="Daily Task Updates & Intern Reports"
        description={`View daily work updates, missing updates, Half Day / Leave notes, and task progress for ${user?.collegeName || 'your college'}.`}
        breadcrumbs={[{ label: 'College Portal' }, { label: 'Daily Task Updates' }]}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={loadUpdates}
              className="p-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer"
              title="Refresh Tracker"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-[#5B4DB7]' : ''}`} />
            </button>
            {hasCollegeModuleAccess(user, 'college-kanban') && (
              <Link
                to="/college/kanban"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl hover:bg-slate-50"
              >
                <Kanban className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>Kanban Board</span>
              </Link>
            )}
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={!tracker || updates.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-xl hover:bg-emerald-100 cursor-pointer disabled:opacity-50"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={!tracker || (updates.length === 0 && complianceRows.length === 0)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#5B4DB7] hover:bg-[#4E41A2] rounded-xl shadow-xs cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>PDF Report</span>
            </button>
          </div>
        }
      />

      {/* 6 KPI Summary Cards (SuperAdminDailyTasksPage Pattern) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <div
          onClick={() => {
            setUpdateType('');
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
            {summary?.totalUpdates ?? updates.length}
          </div>
          <p className="mt-1 text-[10px] text-slate-400">{summary?.progressCount ?? 0} progress entries</p>
        </div>

        <div
          onClick={() => {
            setComplianceFilter('UPDATED');
            setActiveTab('COMPLIANCE');
          }}
          className={`bg-white dark:bg-slate-900 border p-4 rounded-2xl shadow-2xs cursor-pointer transition-all ${
            complianceFilter === 'UPDATED'
              ? 'border-emerald-500 ring-2 ring-emerald-500/20'
              : 'border-slate-200/80 dark:border-slate-800 hover:border-emerald-400'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Interns Updated</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-600 dark:text-emerald-400 font-mono">
            {summary?.employeesUpdatedCount ?? 0}
            <span className="text-xs font-normal text-slate-400">/{summary?.employeesWithTasksCount ?? 0}</span>
          </div>
          <p className="mt-1 text-[10px] text-slate-400">Updated today</p>
        </div>

        <div
          onClick={() => {
            setComplianceFilter(complianceFilter === 'MISSING' ? 'ALL' : 'MISSING');
            setActiveTab('COMPLIANCE');
          }}
          className={`bg-white dark:bg-slate-900 border p-4 rounded-2xl shadow-2xs cursor-pointer transition-all ${
            complianceFilter === 'MISSING'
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
            setUpdateType(updateType === 'COMPLETED' ? '' : 'COMPLETED');
            setActiveTab('UPDATES');
          }}
          className={`bg-white dark:bg-slate-900 border p-4 rounded-2xl shadow-2xs cursor-pointer transition-all ${
            updateType === 'COMPLETED'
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
            setUpdateType(updateType === 'BLOCKED' ? '' : 'BLOCKED');
            setActiveTab('UPDATES');
          }}
          className={`bg-white dark:bg-slate-900 border p-4 rounded-2xl shadow-2xs cursor-pointer transition-all ${
            updateType === 'BLOCKED' || updateType === 'NO_WORK_TODAY'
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

      {/* Filters & Search Card */}
      <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4 shadow-2xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 dark:text-slate-300 mr-1">
              <CalendarDays className="w-3.5 h-3.5 text-[#5B4DB7]" />
              Date:
            </span>
            {DATE_PRESETS.map((preset) => (
              <button
                key={preset.key}
                type="button"
                onClick={() => {
                  setDatePreset(preset.key);
                  if (preset.key === 'CUSTOM' && !dateFrom && tracker) {
                    setDateFrom(tracker.dateFrom);
                    setDateTo(tracker.dateTo);
                  }
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  datePreset === preset.key
                    ? 'bg-[#5B4DB7] text-white border-[#5B4DB7] shadow-xs'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 flex-wrap text-xs">
            <span className="font-semibold text-slate-500">From:</span>
            <input
              type="date"
              value={datePreset === 'CUSTOM' ? dateFrom : tracker?.dateFrom || ''}
              onChange={(e) => {
                setDatePreset('CUSTOM');
                setDateFrom(e.target.value);
                if (!dateTo && tracker?.dateTo) setDateTo(tracker.dateTo);
              }}
              className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-slate-900 dark:text-white"
            />
            <span className="font-semibold text-slate-500">To:</span>
            <input
              type="date"
              value={datePreset === 'CUSTOM' ? dateTo : tracker?.dateTo || ''}
              onChange={(e) => {
                setDatePreset('CUSTOM');
                setDateTo(e.target.value);
                if (!dateFrom && tracker?.dateFrom) setDateFrom(tracker.dateFrom);
              }}
              className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-slate-900 dark:text-white"
            />
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search summary, task, intern..."
              className="w-full pl-8 pr-7 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-900 dark:text-white outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <EmployeeSelect
            value={internId}
            onChange={(e) => setInternId(typeof e === 'string' ? e : e.target.value)}
            valueField="id"
            showAllOption="All Interns"
            placeholder="All Interns"
            employeesList={internEmployeeOptions}
            includeInactive={true}
            showRoleInLabel={false}
            showCodeInLabel={true}
          />

          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-700 dark:text-slate-200 outline-none"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            value={updateType}
            onChange={(e) => setUpdateType(e.target.value)}
            className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-700 dark:text-slate-200 outline-none"
          >
            <option value="">All Update Types</option>
            <option value="PROGRESS">Worked Today</option>
            <option value="COMPLETED">Completed Today</option>
            <option value="BLOCKED">Blocked</option>
            <option value="HALF_DAY">Half Day</option>
            <option value="ON_LEAVE">On Leave</option>
            <option value="NO_WORK_TODAY">No Work Today</option>
          </select>

          <select
            value={taskStatus}
            onChange={(e) => setTaskStatus(e.target.value)}
            className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-700 dark:text-slate-200 outline-none"
          >
            <option value="">All Kanban Stages</option>
            {KANBAN_STAGE_OPTIONS.map((stg) => (
              <option key={stg.value} value={stg.value}>
                {stg.label}
              </option>
            ))}
          </select>

          <select
            value={complianceFilter}
            onChange={(e) => setComplianceFilter(e.target.value as any)}
            className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-700 dark:text-slate-200 outline-none"
          >
            <option value="ALL">Compliance: All</option>
            <option value="UPDATED">Updated Only</option>
            <option value="MISSING">Missing Update Only</option>
          </select>

          <select
            value={accountStatus}
            onChange={(e) => {
              setAccountStatus(e.target.value);
              setInternId('');
            }}
            aria-label="Filter by Intern Account Status"
            className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-700 dark:text-slate-200 outline-none cursor-pointer"
          >
            <option value="Active">Active Interns (Default)</option>
            <option value="active_pool">Active &amp; On Leave</option>
            <option value="On Leave">On Leave</option>
            <option value="Completed">Completed</option>
            <option value="Inactive">Inactive</option>
            <option value="Suspended">Suspended</option>
            <option value="ALL">All Statuses</option>
          </select>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('UPDATES')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
            activeTab === 'UPDATES'
              ? 'bg-[#5B4DB7] text-white'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          Daily Updates Feed ({updates.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('COMPLIANCE')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
            activeTab === 'COMPLIANCE'
              ? 'bg-[#5B4DB7] text-white'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          Intern Update Status ({complianceRows.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('PROJECTS')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
            activeTab === 'PROJECTS'
              ? 'bg-[#5B4DB7] text-white'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          Project Summary ({projectBreakdown.length})
        </button>
      </div>

      {/* SUB-TAB 1: UPDATES FEED */}
      {activeTab === 'UPDATES' && (
        <div className="space-y-3">
          <div className="hidden lg:block overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs">
            <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
              <thead className="bg-slate-50/80 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-3">Intern</th>
                  <th className="py-3 px-3">Project &amp; Task</th>
                  <th className="py-3 px-3">Update Type / Stage</th>
                  <th className="py-3 px-3">Hours</th>
                  <th className="py-3 px-4">Work Summary &amp; Next Plan</th>
                  <th className="py-3 px-4 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {isLoading ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      <Loader2 className="w-5 h-5 animate-spin inline mr-2 text-[#5B4DB7]" />
                      Loading daily updates...
                    </td>
                  </tr>
                ) : pagedUpdates.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      No daily task updates found matching selected filters.
                    </td>
                  </tr>
                ) : (
                  pagedUpdates.map((u) => {
                    const meta = getUpdateTypeMeta(u.updateType);
                    return (
                      <tr
                        key={u.id}
                        onClick={() => openUpdateDetail(u)}
                        className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                      >
                        <td className="py-3.5 px-4 whitespace-nowrap font-mono text-[11px]">{u.updateDate}</td>
                        <td className="py-3.5 px-3 max-w-[190px]">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <EmployeeAvatar name={u.employeeName} avatar={u.employeeAvatar} size="sm" />
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 dark:text-white truncate">{u.employeeName}</div>
                              <div className="text-[10px] font-mono text-slate-500 truncate">
                                {u.employeeCode} • {u.department}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-3 max-w-[230px]">
                          <div className="font-mono font-bold text-[#5B4DB7] dark:text-purple-400 text-[11px]">
                            {u.taskKey}
                          </div>
                          <div className="text-slate-800 dark:text-slate-200 font-medium">
                            <TruncatedTextCell
                              text={u.taskTitle}
                              maxWords={15}
                              onViewDetails={() => openUpdateDetail(u)}
                            />
                          </div>
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold border ${meta.badgeClass}`}>
                            {meta.label}
                          </span>
                          <div className="text-[10px] text-slate-500 mt-0.5">{u.taskStatus}</div>
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap font-mono font-bold">
                          {u.hoursSpent ?? 0}h
                        </td>
                        <td className="py-3.5 px-4 max-w-[300px]">
                          <div className="text-slate-800 dark:text-slate-200">
                            <TruncatedTextCell
                              text={u.workSummary || u.reason}
                              maxWords={15}
                              onViewDetails={() => openUpdateDetail(u)}
                            />
                          </div>
                          {u.nextPlan && (
                            <div className="text-[11px] text-slate-500 mt-1 flex items-baseline gap-1 min-w-0">
                              <strong className="shrink-0">Next:</strong>
                              <TruncatedTextCell
                                text={u.nextPlan}
                                maxWords={12}
                                showInlineViewButton={false}
                              />
                            </div>
                          )}
                          {u.blockers && (
                            <div className="text-[11px] text-rose-600 mt-0.5 flex items-baseline gap-1 min-w-0">
                              <strong className="shrink-0">Blocker:</strong>
                              <TruncatedTextCell
                                text={u.blockers}
                                maxWords={12}
                                showInlineViewButton={false}
                              />
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openUpdateDetail(u);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-purple-50 dark:bg-purple-950/60 hover:bg-purple-100 text-[#5B4DB7] dark:text-purple-300 text-xs font-semibold cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="lg:hidden">
            {isLoading ? (
              <div className="p-10 text-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-400">
                <Loader2 className="w-5 h-5 animate-spin inline mr-2 text-[#5B4DB7]" />
                Loading daily updates...
              </div>
            ) : pagedUpdates.length === 0 ? (
              <div className="p-10 text-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-400">
                No daily task updates found matching selected filters.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {pagedUpdates.map((u) => {
                  const meta = getUpdateTypeMeta(u.updateType);
                  return (
                    <div
                      key={u.id}
                      onClick={() => openUpdateDetail(u)}
                      className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs space-y-2.5 cursor-pointer hover:border-[#5B4DB7]/50 transition-all"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <EmployeeAvatar name={u.employeeName} avatar={u.employeeAvatar} size="sm" />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              {u.employeeName}
                            </div>
                            <div className="text-[10px] font-mono text-slate-500 truncate">
                              {u.employeeCode} • {u.department || '—'}
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono text-[10px] text-slate-500">{u.updateDate}</div>
                          <div className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">
                            {u.hoursSpent ?? 0}h
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold border ${meta.badgeClass}`}>
                          {meta.label}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium">
                          {u.taskStatus}
                        </span>
                      </div>

                      <div className="text-xs">
                        <span className="font-mono font-bold text-[#5B4DB7] dark:text-purple-400 mr-1.5">
                          {u.taskKey}
                        </span>
                        <TruncatedTextCell
                          text={u.taskTitle}
                          maxWords={15}
                          className="font-semibold text-slate-800 dark:text-slate-200"
                          onViewDetails={() => openUpdateDetail(u)}
                        />
                      </div>

                      <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-800/50 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-800">
                        <TruncatedTextCell
                          text={u.workSummary || u.reason}
                          maxWords={15}
                          onViewDetails={() => openUpdateDetail(u)}
                        />
                      </div>

                      {u.nextPlan && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-baseline gap-1 min-w-0">
                          <strong className="shrink-0">Next:</strong>
                          <TruncatedTextCell
                            text={u.nextPlan}
                            maxWords={12}
                            onViewDetails={() => openUpdateDetail(u)}
                          />
                        </div>
                      )}
                      {u.blockers && (
                        <div className="text-[11px] text-rose-600 dark:text-rose-400 flex items-baseline gap-1 min-w-0">
                          <strong className="shrink-0">Blocker:</strong>
                          <TruncatedTextCell
                            text={u.blockers}
                            maxWords={12}
                            onViewDetails={() => openUpdateDetail(u)}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          {updates.length > 0 && (
            <ServerPaginationBar
              page={page}
              pageSize={pageSize}
              totalElements={updates.length}
              totalPages={totalPages}
              itemLabel="updates"
              isLoading={isLoading}
              onPageChange={setPage}
              onPageSizeChange={(sz) => {
                setPageSize(sz);
                setPage(0);
              }}
            />
          )}
        </div>
      )}

      {/* SUB-TAB 2: COMPLIANCE MATRIX */}
      {activeTab === 'COMPLIANCE' && (
        <div className="space-y-3">
          <div className="hidden lg:block overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs">
            <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
              <thead className="bg-slate-50/80 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider font-semibold text-slate-500">
                <tr>
                  <th className="py-3 px-4">Intern</th>
                  <th className="py-3 px-3">Department</th>
                  <th className="py-3 px-3">Attendance</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Assigned / Updated</th>
                  <th className="py-3 px-3">Hours</th>
                  <th className="py-3 px-4">Pending Tasks / Latest Update</th>
                  <th className="py-3 px-4 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {isLoading ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-400">
                      <Loader2 className="w-5 h-5 animate-spin inline mr-2 text-[#5B4DB7]" />
                      Loading intern update status...
                    </td>
                  </tr>
                ) : pagedCompliance.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-400">
                      No intern update status records match the selected filters.
                    </td>
                  </tr>
                ) : (
                  pagedCompliance.map((c) => {
                    const isMissing = c.complianceStatus === 'MISSING' || c.complianceStatus === 'PARTIAL';
                    const missingSummaryText =
                      c.missingTasks && c.missingTasks.length > 0
                        ? c.missingTasks.map((t) => `${t.taskKey} (${t.title})`).join(', ')
                        : '';
                    return (
                      <tr
                        key={c.employeeId}
                        onClick={() => openComplianceDetail(c)}
                        className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                      >
                        <td className="py-3 px-4 max-w-[190px]">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <EmployeeAvatar name={c.employeeName} avatar={c.employeeAvatar} size="sm" />
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 dark:text-white truncate">{c.employeeName}</div>
                              <div className="text-[10px] font-mono text-slate-500 truncate">{c.employeeCode}</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 max-w-[140px] truncate">{c.department || '—'}</td>
                        <td className="py-3 px-3 whitespace-nowrap">{c.attendanceStatus || '—'}</td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              c.complianceStatus === 'COMPLETE'
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : isMissing
                                ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            {c.complianceStatus === 'COMPLETE' ? (
                              <CheckCircle2 className="w-3 h-3" />
                            ) : isMissing ? (
                              <AlertTriangle className="w-3 h-3" />
                            ) : (
                              <Clock className="w-3 h-3" />
                            )}
                            {c.complianceStatus.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap font-mono">
                          {c.updatedCount}/{c.activeAssignedCount}
                          {c.missingUpdateCount > 0 && (
                            <span className="text-rose-600 font-bold ml-1">(-{c.missingUpdateCount})</span>
                          )}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap font-mono font-bold">{c.hoursLogged}h</td>
                        <td className="py-3 px-4 max-w-[290px]">
                          {missingSummaryText && (
                            <div className="text-[11px] text-rose-600 dark:text-rose-400 font-medium flex items-baseline gap-1 min-w-0">
                              <strong className="shrink-0">Missing:</strong>
                              <TruncatedTextCell
                                text={missingSummaryText}
                                maxWords={15}
                                onViewDetails={() => openComplianceDetail(c)}
                              />
                            </div>
                          )}
                          {c.latestUpdateSummary && (
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              <TruncatedTextCell
                                text={c.latestUpdateSummary}
                                maxWords={15}
                                onViewDetails={() => openComplianceDetail(c)}
                              />
                            </div>
                          )}
                          {!missingSummaryText && !c.latestUpdateSummary && '—'}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openComplianceDetail(c);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-purple-50 dark:bg-purple-950/60 hover:bg-purple-100 text-[#5B4DB7] dark:text-purple-300 text-xs font-semibold cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="lg:hidden">
            {isLoading ? (
              <div className="p-10 text-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-400">
                <Loader2 className="w-5 h-5 animate-spin inline mr-2 text-[#5B4DB7]" />
                Loading intern update status...
              </div>
            ) : pagedCompliance.length === 0 ? (
              <div className="p-10 text-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-400">
                No intern update status records match the selected filters.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {pagedCompliance.map((c) => {
                  const isMissing = c.complianceStatus === 'MISSING' || c.complianceStatus === 'PARTIAL';
                  return (
                    <div
                      key={c.employeeId}
                      onClick={() => openComplianceDetail(c)}
                      className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs space-y-2.5 cursor-pointer hover:border-[#5B4DB7]/50 transition-all"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <EmployeeAvatar name={c.employeeName} avatar={c.employeeAvatar} size="sm" />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              {c.employeeName}
                            </div>
                            <div className="text-[10px] font-mono text-slate-500 truncate">
                              {c.employeeCode} • {c.department || '—'}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                            c.complianceStatus === 'COMPLETE'
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : isMissing
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                              : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {c.complianceStatus === 'COMPLETE' ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : isMissing ? (
                            <AlertTriangle className="w-3 h-3" />
                          ) : (
                            <Clock className="w-3 h-3" />
                          )}
                          {c.complianceStatus.replace('_', ' ')}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-[11px]">
                        <div>
                          <span className="text-[10px] text-slate-400 block">Attendance</span>
                          <strong className="text-slate-800 dark:text-slate-200">{c.attendanceStatus || '—'}</strong>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 block">Updated Tasks</span>
                          <strong className="font-mono text-slate-800 dark:text-slate-200">
                            {c.updatedCount}/{c.activeAssignedCount}
                            {c.missingUpdateCount > 0 && (
                              <span className="text-rose-600 ml-1">(-{c.missingUpdateCount})</span>
                            )}
                          </strong>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 block">Hours</span>
                          <strong className="font-mono text-slate-800 dark:text-slate-200">{c.hoursLogged}h</strong>
                        </div>
                      </div>

                      {c.missingTasks && c.missingTasks.length > 0 && (
                        <div className="text-[11px] text-rose-600 dark:text-rose-400 font-medium bg-rose-50/70 dark:bg-rose-950/30 p-2 rounded-lg flex items-baseline gap-1 min-w-0">
                          <strong className="shrink-0">Missing:</strong>
                          <TruncatedTextCell
                            text={c.missingTasks.map((t) => `${t.taskKey} (${t.title})`).join(', ')}
                            maxWords={15}
                            onViewDetails={() => openComplianceDetail(c)}
                          />
                        </div>
                      )}
                      {c.latestUpdateSummary && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          <TruncatedTextCell
                            text={c.latestUpdateSummary}
                            maxWords={15}
                            onViewDetails={() => openComplianceDetail(c)}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          {complianceRows.length > 0 && (
            <ServerPaginationBar
              page={page}
              pageSize={pageSize}
              totalElements={complianceRows.length}
              totalPages={totalPages}
              itemLabel="interns"
              isLoading={isLoading}
              onPageChange={setPage}
              onPageSizeChange={(sz) => {
                setPageSize(sz);
                setPage(0);
              }}
            />
          )}
        </div>
      )}

      {/* SUB-TAB 3: PROJECT SUMMARY */}
      {activeTab === 'PROJECTS' && (
        <>
          <div className="hidden lg:block overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs">
            <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
              <thead className="bg-slate-50/80 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider font-semibold text-slate-500">
                <tr>
                  <th className="py-3 px-4">Project Code</th>
                  <th className="py-3 px-3">Project Name</th>
                  <th className="py-3 px-3">Updates Logged</th>
                  <th className="py-3 px-3">Completed Logs</th>
                  <th className="py-3 px-3">Blocked / No Work</th>
                  <th className="py-3 px-4">Total Hours</th>
                  <th className="py-3 px-4 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {projectBreakdown.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      No project update logs found for the selected filter window.
                    </td>
                  </tr>
                ) : (
                  projectBreakdown.map((pb) => (
                    <tr
                      key={pb.code}
                      onClick={() => openProjectSummaryDetail(pb)}
                      className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4 whitespace-nowrap font-mono font-bold text-[#5B4DB7] dark:text-purple-400">
                        {pb.code}
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white max-w-[260px]">
                        <TruncatedTextCell
                          text={pb.name}
                          maxWords={15}
                          onViewDetails={() => openProjectSummaryDetail(pb)}
                        />
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap font-mono font-bold">{pb.updates}</td>
                      <td className="py-3 px-3 whitespace-nowrap font-mono text-emerald-600">{pb.completed}</td>
                      <td className="py-3 px-3 whitespace-nowrap font-mono text-amber-600">{pb.blockedOrNoWork}</td>
                      <td className="py-3 px-4 whitespace-nowrap font-mono font-bold">{pb.hours}h</td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openProjectSummaryDetail(pb);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-purple-50 dark:bg-purple-950/60 hover:bg-purple-100 text-[#5B4DB7] dark:text-purple-300 text-xs font-semibold cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="lg:hidden">
            {projectBreakdown.length === 0 ? (
              <div className="p-10 text-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-400">
                No project update logs found for the selected filter window.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {projectBreakdown.map((pb) => (
                  <div
                    key={pb.code}
                    className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-mono text-[11px] font-bold text-[#5B4DB7] dark:text-purple-300 bg-purple-50 dark:bg-purple-950/60 px-1.5 py-0.5 rounded">
                          {pb.code}
                        </span>
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white mt-1.5 truncate">
                          {pb.name}
                        </h4>
                      </div>
                      <span className="font-mono text-xs font-bold text-slate-900 dark:text-white shrink-0">
                        {pb.hours}h
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-[11px]">
                      <div>
                        <span className="text-[10px] text-slate-400 block">Updates</span>
                        <strong className="font-mono text-slate-800 dark:text-slate-200">{pb.updates}</strong>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">Completed</span>
                        <strong className="font-mono text-emerald-600 dark:text-emerald-400">{pb.completed}</strong>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">Blocked/Skip</span>
                        <strong className="font-mono text-amber-600 dark:text-amber-400">{pb.blockedOrNoWork}</strong>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      <CollegeRecordDetailModal
        detail={detailModal}
        onClose={() => setDetailModal(null)}
      />
    </div>
  );
};
