import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Download,
  FileSpreadsheet,
  FileText,
  RefreshCw,
  Loader2,
  Search,
  RotateCcw,
  X,
  Users,
  Percent,
  CheckCircle2,
  Clock,
  ClipboardCheck,
  Eye,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { fetchPortalReports } from '../../services/collegeService';
import { CollegeReportRowDTO, ACADEMIC_YEAR_OPTIONS } from '../../types/college';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/layout/PageHeader';
import { EmployeeAvatar } from '../../components/common/EmployeeAvatar';
import { ServerPaginationBar } from '../../components/common/ServerPaginationBar';
import { TruncatedTextCell } from '../../components/common/TruncatedTextCell';
import {
  CollegeRecordDetailModal,
  CollegeRecordDetailPayload,
} from '../../components/collegePortal/CollegeRecordDetailModal';

export const CollegeReportsPage: React.FC = () => {
  const { user } = useAuth();
  const { toast } = useToast();

  const [rows, setRows] = useState<CollegeReportRowDTO[]>([]);
  const [knownDepartments, setKnownDepartments] = useState<string[]>([]);
  const [knownYears, setKnownYears] = useState<string[]>([...ACADEMIC_YEAR_OPTIONS]);
  const [isLoading, setIsLoading] = useState(true);

  const [joiningToDate, setJoiningToDate] = useState(true);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [department, setDepartment] = useState('');
  const [academicYear, setAcademicYear] = useState('');
  const [accountStatus, setAccountStatus] = useState<string>('Active');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [pctMode, setPctMode] = useState<'presentOnly' | 'presentPlusLeave' | 'presentPlusLeavePlusLate'>(
    'presentPlusLeavePlusLate'
  );

  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [detailModal, setDetailModal] = useState<CollegeRecordDetailPayload | null>(null);

  const openReportDetail = (r: CollegeReportRowDTO) => {
    const taskPct = r.totalTasks > 0 ? Math.min(100, Math.round((r.completedTasks / r.totalTasks) * 100)) : 0;
    setDetailModal({
      subtitle: `${r.employeeCode || '—'} • ${r.department || 'Intern'}`,
      title: r.name,
      badges: (
        <>
          {r.academicYear && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-50 dark:bg-purple-950/60 text-[#5B4DB7] dark:text-purple-300 border border-purple-200 dark:border-purple-800">
              {r.academicYear}
            </span>
          )}
          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            {r.workMode || 'Onsite'}
          </span>
        </>
      ),
      metadata: [
        { label: 'Intern ID', value: r.employeeCode || '—', mono: true },
        { label: 'Department', value: r.department || '—' },
        { label: 'Internship Role', value: r.role || 'Intern' },
        { label: 'Official Email', value: r.email || '—' },
        { label: 'Phone', value: r.phone || '—', mono: true },
        {
          label: 'Tenure Dates',
          value: `${r.joiningDate || '—'}${r.internshipEndDate ? ` → ${r.internshipEndDate}` : ''}`,
          mono: true,
        },
        { label: 'Working Days', value: String(r.workingDays), mono: true },
        { label: 'Present / Late / Leave', value: `${r.presentDays}P / ${r.lateDays}L / ${r.leaveDays}Lv`, mono: true },
        { label: 'Half / Absent Days', value: `${r.halfDayDays} Half • ${r.absentDays} Absent`, mono: true },
        { label: 'Present Only %', value: `${Number(r.presentOnlyPercentage ?? 0).toFixed(1)}%`, mono: true },
        { label: 'Present + Leave %', value: `${Number(r.presentPlusLeavePercentage ?? 0).toFixed(1)}%`, mono: true },
        {
          label: 'Present + Leave + Late %',
          value: `${Number(r.presentPlusLeavePlusLatePercentage ?? 0).toFixed(1)}%`,
          mono: true,
        },
        { label: 'Tasks Completed', value: `${r.completedTasks} / ${r.totalTasks} (${taskPct}%)`, mono: true },
        { label: 'Daily Updates Count', value: String(r.dailyUpdatesCount), mono: true },
        { label: 'Total Hours Logged', value: `${r.totalHoursLogged}h`, mono: true },
      ],
    });
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim().toLowerCase());
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  const loadReports = useCallback(async () => {
    if (!joiningToDate && (!startDate || !endDate)) return;
    setIsLoading(true);
    try {
      const res = await fetchPortalReports({
        joiningToDate,
        startDate: !joiningToDate ? startDate : undefined,
        endDate: !joiningToDate ? endDate : undefined,
        department: department || undefined,
        accountStatus,
      });
      const list = Array.isArray(res) ? res : [];
      setRows(list);
      setKnownDepartments((prev) => {
        const merged = new Set(prev);
        list.forEach((r) => {
          if (r.department && r.department.trim()) merged.add(r.department.trim());
        });
        return Array.from(merged).sort();
      });
      setKnownYears((prev) => {
        const merged = new Set([...ACADEMIC_YEAR_OPTIONS, ...prev]);
        list.forEach((r) => {
          if (r.academicYear && r.academicYear.trim()) merged.add(r.academicYear.trim());
        });
        return Array.from(merged);
      });
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load college reports', 'Report Error');
    } finally {
      setIsLoading(false);
    }
  }, [joiningToDate, startDate, endDate, department, accountStatus, toast]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  useEffect(() => {
    setPage(0);
  }, [joiningToDate, startDate, endDate, department, academicYear, accountStatus, debouncedSearch, pctMode]);

  const filteredRows = useMemo(() => {
    return rows.filter((r) => {
      if (academicYear && (r.academicYear || '').trim() !== academicYear) return false;
      if (debouncedSearch) {
        const match =
          (r.name || '').toLowerCase().includes(debouncedSearch) ||
          (r.employeeCode || '').toLowerCase().includes(debouncedSearch) ||
          (r.department || '').toLowerCase().includes(debouncedSearch) ||
          (r.academicYear || '').toLowerCase().includes(debouncedSearch);
        if (!match) return false;
      }
      return true;
    });
  }, [rows, academicYear, debouncedSearch]);

  const safeCode = (user?.collegeCode || 'COLLEGE').replace(/[^A-Za-z0-9_-]/g, '');

  const getSelectedPct = (r: CollegeReportRowDTO) => {
    if (pctMode === 'presentOnly') return Number(r.presentOnlyPercentage || 0);
    if (pctMode === 'presentPlusLeave') return Number(r.presentPlusLeavePercentage || 0);
    return Number(r.presentPlusLeavePlusLatePercentage || 0);
  };

  const stats = useMemo(() => {
    const count = filteredRows.length;
    const avgAtt = count > 0 ? filteredRows.reduce((s, r) => s + getSelectedPct(r), 0) / count : 0;
    const totalTasks = filteredRows.reduce((s, r) => s + (r.totalTasks || 0), 0);
    const doneTasks = filteredRows.reduce((s, r) => s + (r.completedTasks || 0), 0);
    const totalUpdates = filteredRows.reduce((s, r) => s + (r.dailyUpdatesCount || 0), 0);
    const totalHours = filteredRows.reduce((s, r) => s + Number(r.totalHoursLogged || 0), 0);
    return { count, avgAtt, totalTasks, doneTasks, totalUpdates, totalHours };
  }, [filteredRows, pctMode]);

  const pagedRows = filteredRows.slice(page * pageSize, (page + 1) * pageSize);
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));

  const hasFilters =
    !joiningToDate ||
    accountStatus !== 'Active' ||
    department !== '' ||
    academicYear !== '' ||
    search.trim() !== '';

  const resetFilters = () => {
    setJoiningToDate(true);
    setStartDate('');
    setEndDate('');
    setAccountStatus('Active');
    setDepartment('');
    setAcademicYear('');
    setSearch('');
    setDebouncedSearch('');
  };

  const handleExportCsv = () => {
    const headers = [
      'College Name', 'Intern ID', 'Name', 'Department', 'Academic Year', 'Work Mode',
      'Joining Date', 'End Date', 'Working Days', 'Present', 'Half Day', 'Late', 'Leave', 'Absent',
      'Present Only %', 'Present+Leave %', 'Present+Leave+Late %',
      'Total Tasks', 'Completed Tasks', 'Daily Updates', 'Hours Logged',
    ];
    const escape = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const csvRows = [
      headers.join(','),
      ...filteredRows.map((r) =>
        [
          user?.collegeName || '', r.employeeCode, r.name, r.department || '', r.academicYear || '', r.workMode || '',
          r.joiningDate || '', r.internshipEndDate || '', r.workingDays, r.presentDays, r.halfDayDays, r.lateDays,
          r.leaveDays, r.absentDays, r.presentOnlyPercentage, r.presentPlusLeavePercentage,
          r.presentPlusLeavePlusLatePercentage, r.totalTasks, r.completedTasks, r.dailyUpdatesCount, r.totalHoursLogged,
        ]
          .map(escape)
          .join(',')
      ),
    ].join('\n');

    const blob = new Blob(['\uFEFF' + csvRows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeCode}_Intern_Performance_Report.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    toast.success('CSV report downloaded.', 'Exported');
  };

  const handleExportExcel = () => {
    const wsData = filteredRows.map((r) => ({
      College: user?.collegeName || '',
      'Intern ID': r.employeeCode,
      Name: r.name,
      Department: r.department || '',
      Year: r.academicYear || '',
      'Work Mode': r.workMode || '',
      Joined: r.joiningDate || '',
      'Working Days': r.workingDays,
      Present: r.presentDays,
      'Half Day': r.halfDayDays,
      Late: r.lateDays,
      Leave: r.leaveDays,
      Absent: r.absentDays,
      'Present Only (%)': r.presentOnlyPercentage,
      'Present + Leave (%)': r.presentPlusLeavePercentage,
      'Present + Leave + Late (%)': r.presentPlusLeavePlusLatePercentage,
      'Tasks Completed': `${r.completedTasks}/${r.totalTasks}`,
      'Daily Updates': r.dailyUpdatesCount,
      'Hours Logged': r.totalHoursLogged,
    }));
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(wsData);
    XLSX.utils.book_append_sheet(wb, ws, 'Intern Report');
    XLSX.writeFile(wb, `${safeCode}_Intern_Performance_Report.xlsx`);
    toast.success('Excel workbook downloaded.', 'Exported');
  };

  const handleExportPdf = () => {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    doc.setFontSize(14);
    doc.setTextColor(26, 16, 69);
    doc.text(`${user?.collegeName || 'Partner College'} (${user?.collegeCode || ''}) — Official Intern Report`, 14, 15);
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Window: ${joiningToDate ? 'Joining Date to Today' : `${startDate} to ${endDate}`} | Intern Status: ${accountStatus} | Dept: ${department || 'All'} | Year: ${academicYear || 'All'} | Interns: ${filteredRows.length} | Mode: ${pctMode}`,
      14,
      21
    );

    autoTable(doc, {
      startY: 26,
      head: [['ID', 'Intern Name', 'Dept / Year', 'Mode', 'Work Days', 'Present', 'Leave', 'Late', 'Absent', 'Att. %', 'Tasks', 'Updates', 'Hours']],
      body: filteredRows.map((r) => [
        r.employeeCode,
        r.name,
        `${r.department || ''} (${r.academicYear || '—'})`,
        r.workMode || 'Onsite',
        r.workingDays,
        r.presentDays,
        r.leaveDays,
        r.lateDays,
        r.absentDays,
        `${getSelectedPct(r).toFixed(1)}%`,
        `${r.completedTasks}/${r.totalTasks}`,
        r.dailyUpdatesCount,
        `${r.totalHoursLogged}h`,
      ]),
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [91, 77, 183] },
    });

    doc.save(`${safeCode}_Intern_Official_Report.pdf`);
    toast.success('Official PDF report downloaded.', 'PDF Exported');
  };

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="Intern Reports"
        description={`View attendance percentages, daily work updates, and task progress for ${user?.collegeName || 'your college'}.`}
        breadcrumbs={[{ label: 'College Portal' }, { label: 'Intern Reports' }]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadReports}
              title="Refresh Report"
              className="p-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-[#5B4DB7]' : ''}`} />
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={filteredRows.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-xl hover:bg-emerald-100 cursor-pointer disabled:opacity-50"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Export Excel</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredRows.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl hover:bg-slate-50 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={filteredRows.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#5B4DB7] hover:bg-[#4E41A2] rounded-xl shadow-xs cursor-pointer disabled:opacity-50"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>PDF Report</span>
            </button>
          </div>
        }
      />

      {/* 5 KPI Summary Cards (PerformanceReportPage Pattern) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Evaluated Interns</span>
            <div className="w-8 h-8 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-[#5B4DB7] dark:text-purple-300 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white font-mono">{stats.count}</div>
          <p className="mt-1 text-[10px] text-slate-400">Matching current filters</p>
        </div>

        <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Average Attendance</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-300 flex items-center justify-center">
              <Percent className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-600 dark:text-emerald-400 font-mono">
            {stats.avgAtt.toFixed(1)}%
          </div>
          <p className="mt-1 text-[10px] text-slate-400">Based on selected option</p>
        </div>

        <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Tasks Completed</span>
            <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-300 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white font-mono">
            {stats.doneTasks}<span className="text-xs font-normal text-slate-400">/{stats.totalTasks}</span>
          </div>
          <p className="mt-1 text-[10px] text-slate-400">Task completion rate</p>
        </div>

        <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Daily Updates</span>
            <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 flex items-center justify-center">
              <ClipboardCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-indigo-600 dark:text-indigo-400 font-mono">
            {stats.totalUpdates}
          </div>
          <p className="mt-1 text-[10px] text-slate-400">Work log entries</p>
        </div>

        <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Total Hours Logged</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-300 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-amber-600 dark:text-amber-400 font-mono">
            {stats.totalHours.toFixed(1)}h
          </div>
          <p className="mt-1 text-[10px] text-slate-400">Verified daily hours</p>
        </div>
      </div>

      {/* Filters */}
      <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setJoiningToDate(true)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                joiningToDate
                  ? 'bg-[#5B4DB7] text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              Joining Date &rarr; Today
            </button>
            <button
              type="button"
              onClick={() => setJoiningToDate(false)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                !joiningToDate
                  ? 'bg-[#5B4DB7] text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              Custom Range
            </button>
            {!joiningToDate && (
              <>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5"
                />
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5"
                />
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { key: 'presentOnly', label: 'Present Only' },
              { key: 'presentPlusLeave', label: 'Present + Leave' },
              { key: 'presentPlusLeavePlusLate', label: 'Present + Leave + Late' },
            ].map((m) => (
              <button
                key={m.key}
                type="button"
                onClick={() => setPctMode(m.key as any)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                  pctMode === m.key
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search intern name, code, department..."
              className="w-full pl-8 pr-7 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 outline-none"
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

          <select
            value={accountStatus}
            onChange={(e) => setAccountStatus(e.target.value)}
            aria-label="Filter by Intern Account Status"
            className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 cursor-pointer"
          >
            <option value="Active">Active Interns (Default)</option>
            <option value="active_pool">Active &amp; On Leave</option>
            <option value="On Leave">On Leave</option>
            <option value="Completed">Completed</option>
            <option value="Inactive">Inactive</option>
            <option value="Suspended">Suspended</option>
            <option value="ALL">All Statuses</option>
          </select>

          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5"
          >
            <option value="">All Departments</option>
            {knownDepartments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            value={academicYear}
            onChange={(e) => setAcademicYear(e.target.value)}
            className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5"
          >
            <option value="">All Years</option>
            {knownYears.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>

          {hasFilters && (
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

      {/* Report Table (Desktop Table + Mobile Card Layout) */}
      <div className="hidden lg:block overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs">
        <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
          <thead className="bg-slate-50/80 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider font-semibold text-slate-500">
            <tr>
              <th className="py-3 px-4">Intern</th>
              <th className="py-3 px-3">Department / Year</th>
              <th className="py-3 px-3">Work Mode</th>
              <th className="py-3 px-3">Work Days</th>
              <th className="py-3 px-3">Present / Late / Leave</th>
              <th className="py-3 px-3">Attendance %</th>
              <th className="py-3 px-3">Tasks Done</th>
              <th className="py-3 px-3">Daily Updates</th>
              <th className="py-3 px-3">Hours Logged</th>
              <th className="py-3 px-4 text-right">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {isLoading ? (
              <tr>
                <td colSpan={10} className="py-12 text-center text-slate-400">
                  <Loader2 className="w-5 h-5 animate-spin inline mr-2 text-[#5B4DB7]" />
                  Generating college report...
                </td>
              </tr>
            ) : pagedRows.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-12 text-center text-slate-400">
                  No intern report data found for the selected filters.
                </td>
              </tr>
            ) : (
              pagedRows.map((r) => {
                const pct = getSelectedPct(r);
                const pctBadgeClass =
                  pct >= 75
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                    : pct >= 60
                    ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
                    : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800';
                const taskPct = r.totalTasks > 0 ? Math.min(100, Math.round((r.completedTasks / r.totalTasks) * 100)) : 0;
                return (
                  <tr
                    key={r.internId}
                    onClick={() => openReportDetail(r)}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                  >
                    <td className="py-3.5 px-4 max-w-[200px]">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <EmployeeAvatar name={r.name} email={r.email} size="sm" />
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 dark:text-white truncate">{r.name}</div>
                          <div className="text-[10px] font-mono text-slate-500 truncate">{r.employeeCode}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 max-w-[180px]">
                      <div className="font-medium text-slate-800 dark:text-slate-200">
                        <TruncatedTextCell
                          text={r.department}
                          maxWords={15}
                          onViewDetails={() => openReportDetail(r)}
                        />
                      </div>
                      <div className="text-[10px] text-[#5B4DB7] dark:text-purple-400 truncate">
                        {r.academicYear || '—'}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">{r.workMode || 'Onsite'}</td>
                    <td className="py-3.5 px-3 whitespace-nowrap font-mono font-bold">{r.workingDays}</td>
                    <td className="py-3.5 px-3 whitespace-nowrap font-mono text-[11px]">
                      <span className="text-emerald-600 font-semibold">{r.presentDays}P</span> /{' '}
                      <span className="text-amber-600 font-semibold">{r.lateDays}L</span> /{' '}
                      <span className="text-purple-600 font-semibold">{r.leaveDays}Lv</span>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full border font-mono text-[11px] font-bold ${pctBadgeClass}`}>
                        {pct.toFixed(1)}%
                      </span>
                    </td>
                    <td className="py-3.5 px-3 min-w-[120px]">
                      <div className="flex items-center justify-between text-[11px] font-mono mb-1">
                        <span>{r.completedTasks}/{r.totalTasks}</span>
                        <span className="text-[#5B4DB7] font-bold">{taskPct}%</span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                        <div className="h-full bg-[#5B4DB7] rounded-full" style={{ width: `${taskPct}%` }} />
                      </div>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap font-mono">{r.dailyUpdatesCount}</td>
                    <td className="py-3.5 px-3 whitespace-nowrap font-mono font-semibold">{r.totalHoursLogged}h</td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openReportDetail(r);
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
            Generating college report...
          </div>
        ) : pagedRows.length === 0 ? (
          <div className="p-10 text-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-400">
            No intern report data found for the selected filters.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {pagedRows.map((r) => {
              const pct = getSelectedPct(r);
              const pctBadgeClass =
                pct >= 75
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                  : pct >= 60
                  ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
                  : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800';
              const taskPct = r.totalTasks > 0 ? Math.min(100, Math.round((r.completedTasks / r.totalTasks) * 100)) : 0;
              return (
                <div
                  key={r.internId}
                  onClick={() => openReportDetail(r)}
                  className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs space-y-2.5 cursor-pointer hover:border-[#5B4DB7]/50 transition-all"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <EmployeeAvatar name={r.name} email={r.email} size="sm" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{r.name}</div>
                        <div className="text-[10px] font-mono text-slate-500 truncate">
                          {r.employeeCode} • {r.department || '—'}
                        </div>
                      </div>
                    </div>
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full border font-mono text-xs font-bold shrink-0 ${pctBadgeClass}`}>
                      {pct.toFixed(1)}%
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                    {r.academicYear && (
                      <span className="px-2 py-0.5 rounded-md bg-purple-50 dark:bg-purple-950/50 text-[#5B4DB7] dark:text-purple-300 font-semibold">
                        {r.academicYear}
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium">
                      {r.workMode || 'Onsite'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-[11px]">
                    <div>
                      <span className="text-[10px] text-slate-400 block">Attendance Breakdown</span>
                      <span className="font-mono">
                        <strong className="text-emerald-600">{r.presentDays}P</strong> /{' '}
                        <strong className="text-amber-600">{r.lateDays}L</strong> /{' '}
                        <strong className="text-purple-600">{r.leaveDays}Lv</strong> ({r.workingDays}d)
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">Updates &amp; Hours</span>
                      <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                        {r.dailyUpdatesCount} logs • {r.totalHoursLogged}h
                      </span>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-[11px] font-mono mb-1">
                      <span className="text-slate-500">Tasks: {r.completedTasks}/{r.totalTasks}</span>
                      <span className="text-[#5B4DB7] font-bold">{taskPct}%</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                      <div className="h-full bg-[#5B4DB7] rounded-full" style={{ width: `${taskPct}%` }} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {filteredRows.length > 0 && (
        <ServerPaginationBar
          page={page}
          pageSize={pageSize}
          totalElements={filteredRows.length}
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

      <CollegeRecordDetailModal
        detail={detailModal}
        onClose={() => setDetailModal(null)}
      />
    </div>
  );
};
