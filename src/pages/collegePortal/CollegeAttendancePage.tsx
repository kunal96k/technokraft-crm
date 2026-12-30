import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  RefreshCw,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileSpreadsheet,
  FileText,
  Download,
  RotateCcw,
  X,
  CalendarDays,
  CalendarCheck,
  Hourglass,
  UserX,
  CalendarOff,
  ClockAlert,
  Eye,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import {
  fetchPortalAttendance,
  fetchPortalAttendancePercentages,
  fetchPortalCalendarMonth,
  fetchPortalInterns,
} from '../../services/collegeService';
import { getHolidayTypeMeta } from '../../services/calendarService';
import { CollegeInternDTO } from '../../types/college';
import { Employee } from '../../types/employees';
import { MonthCalendarResponse, ResolvedCalendarDay } from '../../types/calendar';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { hasCollegeModuleAccess } from '../../utils/securityUtils';
import { PageHeader } from '../../components/layout/PageHeader';
import { EmployeeAvatar } from '../../components/common/EmployeeAvatar';
import { EmployeeSelect } from '../../components/common/EmployeeSelect';
import { AttendanceStatusBadge, WorkStatusBadge } from '../../components/employees/EmployeeStatusBadge';
import { ServerPaginationBar } from '../../components/common/ServerPaginationBar';
import { TruncatedTextCell } from '../../components/common/TruncatedTextCell';
import {
  CollegeRecordDetailModal,
  CollegeRecordDetailPayload,
} from '../../components/collegePortal/CollegeRecordDetailModal';

type SubTab = 'logs' | 'percentages' | 'calendar';
type PercentageFilterMode = 'presentOnly' | 'presentPlusLeave' | 'presentPlusLeavePlusLate';
type LogsPresetKey = 'Today' | 'This Week' | 'This Month' | 'Custom Range';

const DAY_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function getDayFlags(day: ResolvedCalendarDay) {
  return {
    isHoliday: Boolean(day.isHoliday ?? day.holiday),
    isWeeklyOff: Boolean(day.isWeeklyOff ?? day.weeklyOff),
    isCustomHoliday: Boolean(day.isCustomHoliday ?? day.customHoliday),
  };
}

export const CollegeAttendancePage: React.FC = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [searchParams] = useSearchParams();

  const [subTab, setSubTab] = useState<SubTab>('logs');
  const [interns, setInterns] = useState<CollegeInternDTO[]>([]);
  const [knownDepartments, setKnownDepartments] = useState<string[]>([]);

  // Logs state
  const [logs, setLogs] = useState<any[]>([]);
  const [logsLoading, setLogsLoading] = useState(true);
  const [datePreset, setDatePreset] = useState<LogsPresetKey>('Today');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [logsAccountStatus, setLogsAccountStatus] = useState<string>('Active');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [internFilter, setInternFilter] = useState(() => searchParams.get('internId') || '');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [logsPage, setLogsPage] = useState(0);
  const [logsPageSize, setLogsPageSize] = useState(25);

  // Percentage state
  const [pctRows, setPctRows] = useState<any[]>([]);
  const [pctLoading, setPctLoading] = useState(false);
  const [joiningToDate, setJoiningToDate] = useState(true);
  const [pctStartDate, setPctStartDate] = useState('');
  const [pctEndDate, setPctEndDate] = useState('');
  const [pctMode, setPctMode] = useState<PercentageFilterMode>('presentPlusLeavePlusLate');
  const [pctAccountStatus, setPctAccountStatus] = useState<string>('Active');
  const [pctDept, setPctDept] = useState('');
  const [pctSearch, setPctSearch] = useState('');
  const [pctThreshold, setPctThreshold] = useState<'ALL' | 'ELIGIBLE' | 'WARNING'>('ALL');
  const [pctPage, setPctPage] = useState(0);
  const [pctPageSize, setPctPageSize] = useState(25);

  // Calendar state
  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth() + 1);
  const [calendarData, setCalendarData] = useState<MonthCalendarResponse | null>(null);
  const [calLoading, setCalLoading] = useState(false);
  const [selectedDay, setSelectedDay] = useState<string>(todayIso);
  const [detailModal, setDetailModal] = useState<CollegeRecordDetailPayload | null>(null);

  const openLogDetail = (r: any) => {
    const hasNotLoggedIn =
      !r.loginTime || r.loginTime === '—' || r.loginTime === '---' || String(r.loginTime).trim() === '';
    const displayStatus = hasNotLoggedIn ? (r.status === 'Leave' ? 'Leave' : r.status || 'Absent') : r.status;
    const displayActivity = hasNotLoggedIn ? 'Offline' : r.currentActivity || r.workStatus || 'Offline';
    setDetailModal({
      subtitle: `${r.date || '—'} • ${r.employeeCode || '—'}`,
      title: r.employeeName || 'Intern Attendance Record',
      badges: (
        <>
          <AttendanceStatusBadge status={displayStatus} size="sm" />
          <WorkStatusBadge status={displayActivity} size="sm" />
        </>
      ),
      metadata: [
        { label: 'Intern ID', value: r.employeeCode || '—', mono: true },
        { label: 'Role', value: r.employeeRole || 'Intern' },
        { label: 'Department', value: r.department || '—' },
        { label: 'Login Time', value: hasNotLoggedIn ? '—' : r.loginTime, mono: true },
        { label: 'Logout Time', value: r.logoutTime || '—', mono: true },
        { label: 'Working Hours', value: r.workingHours || '0h 00m', mono: true },
        { label: 'Break Time', value: r.breakTime || '0m', mono: true },
        { label: 'Date', value: r.date || '—', mono: true },
      ],
      sections: r.notes
        ? [{ title: 'Attendance Notes / Remarks', content: r.notes }]
        : undefined,
    });
  };

  const openPctDetail = (row: any) => {
    setDetailModal({
      subtitle: `${row.employeeCode || '—'} • ${row.department || 'Intern'}`,
      title: row.employeeName || 'Intern Attendance Breakdown',
      metadata: [
        { label: 'Evaluation Window', value: `${row.evaluationStartDate || '—'} → ${row.evaluationEndDate || '—'}`, mono: true },
        { label: 'Working Days', value: String(row.workingDays ?? 0), mono: true },
        { label: 'Present Days', value: String(row.presentDays ?? 0), mono: true },
        { label: 'Half Days', value: String(row.halfDayDays ?? 0), mono: true },
        { label: 'Late Days', value: String(row.lateDays ?? 0), mono: true },
        { label: 'Leave Days', value: String(row.leaveDays ?? 0), mono: true },
        { label: 'Absent Days', value: String(row.absentDays ?? 0), mono: true },
        { label: 'Present Only %', value: `${Number(row.presentOnlyPercentage ?? 0).toFixed(1)}%`, mono: true },
        { label: 'Present + Leave %', value: `${Number(row.presentPlusLeavePercentage ?? 0).toFixed(1)}%`, mono: true },
        {
          label: 'Present + Leave + Late %',
          value: `${Number(row.presentPlusLeavePlusLatePercentage ?? 0).toFixed(1)}%`,
          mono: true,
        },
      ],
    });
  };

  const safeCode = (user?.collegeCode || 'COLLEGE').replace(/[^A-Za-z0-9_-]/g, '');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (hasCollegeModuleAccess(user, 'college-interns')) {
      fetchPortalInterns({ status: logsAccountStatus })
        .then((res) => {
          setInterns(res);
          const depts = Array.from(new Set(res.map((i) => i.department).filter(Boolean) as string[])).sort();
          if (depts.length > 0) setKnownDepartments((prev) => Array.from(new Set([...prev, ...depts])).sort());
        })
        .catch(() => {});
    }
  }, [user, logsAccountStatus]);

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

  const loadLogs = useCallback(async () => {
    if (datePreset === 'Custom Range' && (!startDate || !endDate)) return;
    setLogsLoading(true);
    try {
      const res = await fetchPortalAttendance({
        datePreset,
        startDate: datePreset === 'Custom Range' ? startDate : undefined,
        endDate: datePreset === 'Custom Range' ? endDate : undefined,
        internId: internFilter || undefined,
        department: departmentFilter || undefined,
        status: statusFilter || undefined,
        accountStatus: logsAccountStatus,
        search: debouncedSearch || undefined,
      });
      const list = Array.isArray(res) ? res : [];
      setLogs(list);
      setKnownDepartments((prev) => {
        const merged = new Set(prev);
        list.forEach((r: any) => {
          if (r.department) merged.add(r.department);
        });
        return Array.from(merged).sort();
      });
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load intern attendance logs', 'Error');
    } finally {
      setLogsLoading(false);
    }
  }, [datePreset, startDate, endDate, internFilter, departmentFilter, statusFilter, logsAccountStatus, debouncedSearch, toast]);

  const loadPercentages = useCallback(async () => {
    if (!joiningToDate && (!pctStartDate || !pctEndDate)) return;
    setPctLoading(true);
    try {
      const res = await fetchPortalAttendancePercentages({
        joiningToDate,
        startDate: !joiningToDate ? pctStartDate : undefined,
        endDate: !joiningToDate ? pctEndDate : undefined,
        department: pctDept || undefined,
        accountStatus: pctAccountStatus,
      });
      const list = Array.isArray(res) ? res : [];
      setPctRows(list);
      setKnownDepartments((prev) => {
        const merged = new Set(prev);
        list.forEach((r: any) => {
          if (r.department) merged.add(r.department);
        });
        return Array.from(merged).sort();
      });
      if (interns.length === 0 && list.length > 0) {
        setInterns((prev) =>
          prev.length > 0
            ? prev
            : list.map((r: any) => ({
                id: r.employeeId,
                employeeCode: r.employeeCode || '',
                name: r.employeeName,
                department: r.department,
                role: 'Intern',
                status: 'Active',
                workStatus: 'Offline',
                totalTasks: 0,
                completedTasks: 0,
                progressPercentage: 0,
              }))
        );
      }
    } catch (err: any) {
      toast.error(err?.message || 'Failed to calculate attendance percentages', 'Error');
    } finally {
      setPctLoading(false);
    }
  }, [joiningToDate, pctStartDate, pctEndDate, pctDept, pctAccountStatus, interns.length, toast]);

  const loadCalendar = useCallback(async () => {
    setCalLoading(true);
    try {
      const res = await fetchPortalCalendarMonth(calYear, calMonth);
      setCalendarData(res);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load company holiday calendar', 'Error');
    } finally {
      setCalLoading(false);
    }
  }, [calYear, calMonth, toast]);

  useEffect(() => {
    if (subTab === 'logs') loadLogs();
    else if (subTab === 'percentages') loadPercentages();
    else if (subTab === 'calendar') loadCalendar();
  }, [subTab, loadLogs, loadPercentages, loadCalendar]);

  useEffect(() => {
    setLogsPage(0);
  }, [datePreset, startDate, endDate, statusFilter, logsAccountStatus, departmentFilter, internFilter, debouncedSearch]);

  useEffect(() => {
    setPctPage(0);
  }, [joiningToDate, pctStartDate, pctEndDate, pctAccountStatus, pctDept, pctSearch, pctThreshold, pctMode]);

  const moveMonth = (delta: number) => {
    let m = calMonth + delta;
    let y = calYear;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    setCalMonth(m);
    setCalYear(y);
  };

  // Summary cards matching AttendanceSummaryCards.tsx
  const logsSummaryCounts = useMemo(() => {
    const present = logs.filter((r) => r.status === 'Present' || r.status === 'Late' || r.status === 'Early').length;
    const halfDay = logs.filter((r) => r.status === 'Half Day').length;
    const absent = logs.filter((r) => r.status === 'Absent').length;
    const onLeave = logs.filter((r) => r.status === 'Leave' || r.status === 'On Leave').length;
    const holiday = logs.filter((r) => r.status === 'Holiday').length;
    const late = logs.filter((r) => r.status === 'Late').length;
    const working = logs.filter((r) => (r.workStatus || r.currentActivity) === 'Working').length;
    return { present, halfDay, absent, onLeave, holiday, late, working };
  }, [logs]);

  const pctValue = (row: any) => {
    if (pctMode === 'presentOnly') return Number(row.presentOnlyPercentage || 0);
    if (pctMode === 'presentPlusLeave') return Number(row.presentPlusLeavePercentage || 0);
    return Number(row.presentPlusLeavePlusLatePercentage || 0);
  };

  const filteredPctRows = useMemo(() => {
    return pctRows.filter((row: any) => {
      if (pctSearch.trim()) {
        const q = pctSearch.trim().toLowerCase();
        const match =
          (row.employeeName || '').toLowerCase().includes(q) ||
          (row.employeeCode || '').toLowerCase().includes(q) ||
          (row.department || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      const val = pctValue(row);
      if (pctThreshold === 'ELIGIBLE' && val < 75) return false;
      if (pctThreshold === 'WARNING' && val >= 75) return false;
      return true;
    });
  }, [pctRows, pctSearch, pctThreshold, pctMode]);

  const pctStats = useMemo(() => {
    const count = pctRows.length;
    const avg = count > 0 ? pctRows.reduce((acc, r) => acc + pctValue(r), 0) / count : 0;
    const eligible = pctRows.filter((r) => pctValue(r) >= 75).length;
    const warning = count - eligible;
    return { count, avg, eligible, warning };
  }, [pctRows, pctMode]);

  const pagedLogs = logs.slice(logsPage * logsPageSize, (logsPage + 1) * logsPageSize);
  const logsTotalPages = Math.max(1, Math.ceil(logs.length / logsPageSize));

  const pagedPct = filteredPctRows.slice(pctPage * pctPageSize, (pctPage + 1) * pctPageSize);
  const pctTotalPages = Math.max(1, Math.ceil(filteredPctRows.length / pctPageSize));

  const firstDayOffset = useMemo(() => new Date(calYear, calMonth - 1, 1).getDay(), [calYear, calMonth]);
  const monthHolidays = useMemo(
    () => (calendarData?.days || []).filter((d) => getDayFlags(d).isCustomHoliday),
    [calendarData]
  );
  const selectedDayObj = useMemo(
    () => calendarData?.days?.find((d) => d.date === selectedDay) || null,
    [calendarData, selectedDay]
  );

  // Exports
  const handleExportLogsCsv = () => {
    const escape = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const headers = ['Date', 'Intern ID', 'Name', 'Department', 'Login', 'Logout', 'Working Hours', 'Break Time', 'Status'];
    const csv =
      '\uFEFF' +
      [
        headers.join(','),
        ...logs.map((r: any) =>
          [r.date, r.employeeCode, r.employeeName, r.department, r.loginTime || '—', r.logoutTime || '—', r.workingHours || '0h 00m', r.breakTime || '0m', r.status]
            .map(escape)
            .join(',')
        ),
      ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeCode}_Attendance_Logs.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    toast.success('Attendance logs CSV exported.', 'Exported');
  };

  const handleExportLogsExcel = () => {
    const ws = XLSX.utils.json_to_sheet(
      logs.map((r: any) => ({
        Date: r.date,
        'Intern ID': r.employeeCode,
        'Intern Name': r.employeeName,
        Department: r.department,
        'Login Time': r.loginTime || '—',
        'Logout Time': r.logoutTime || '—',
        'Working Hours': r.workingHours || '0h 00m',
        'Break Time': r.breakTime || '0m',
        Status: r.status,
      }))
    );
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Attendance Logs');
    XLSX.writeFile(wb, `${safeCode}_Attendance_Logs.xlsx`);
    toast.success('Attendance logs Excel downloaded.', 'Exported');
  };

  const handleExportLogsPdf = () => {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    doc.setFontSize(14);
    doc.setTextColor(26, 16, 69);
    doc.text(`${user?.collegeName || 'Partner College'} — Intern Attendance Logs`, 14, 14);
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Preset: ${datePreset}${datePreset === 'Custom Range' ? ` (${startDate} to ${endDate})` : ''} | Intern Status: ${logsAccountStatus} | Records: ${logs.length}`,
      14,
      20
    );
    autoTable(doc, {
      startY: 25,
      head: [['Date', 'Intern ID', 'Name', 'Department', 'Login Time', 'Logout Time', 'Working Hours', 'Break Time', 'Status']],
      body: logs.map((r: any) => [
        r.date,
        r.employeeCode,
        r.employeeName,
        r.department,
        r.loginTime || '—',
        r.logoutTime || '—',
        r.workingHours || '0h 00m',
        r.breakTime || '0m',
        r.status,
      ]),
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [91, 77, 183] },
    });
    doc.save(`${safeCode}_Attendance_Logs.pdf`);
    toast.success('Attendance logs PDF downloaded.', 'Exported');
  };

  const handleExportPctExcel = () => {
    const ws = XLSX.utils.json_to_sheet(
      filteredPctRows.map((r: any) => ({
        'Intern ID': r.employeeCode,
        Name: r.employeeName,
        Department: r.department,
        'Window Start': r.evaluationStartDate,
        'Window End': r.evaluationEndDate,
        'Working Days': r.workingDays,
        Present: r.presentDays,
        'Half Day': r.halfDayDays,
        Late: r.lateDays,
        Leave: r.leaveDays,
        Absent: r.absentDays,
        'Present Only (%)': r.presentOnlyPercentage,
        'Present+Leave (%)': r.presentPlusLeavePercentage,
        'Present+Leave+Late (%)': r.presentPlusLeavePlusLatePercentage,
      }))
    );
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Attendance Percentage');
    XLSX.writeFile(wb, `${safeCode}_Attendance_Percentage_Report.xlsx`);
    toast.success('Attendance percentage Excel downloaded.', 'Exported');
  };

  const handleExportPctPdf = () => {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    doc.setFontSize(14);
    doc.setTextColor(26, 16, 69);
    doc.text(`${user?.collegeName || 'Partner College'} — Intern Attendance Percentage Report`, 14, 14);
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Window: ${joiningToDate ? 'Joining Date to Today' : `${pctStartDate} to ${pctEndDate}`} | Intern Status: ${pctAccountStatus} | Mode: ${pctMode} | Interns: ${filteredPctRows.length}`,
      14,
      20
    );
    autoTable(doc, {
      startY: 25,
      head: [['ID', 'Intern Name', 'Dept', 'Evaluation Window', 'Work Days', 'Present', 'Half Day', 'Late', 'Leave', 'Absent', 'Attendance %']],
      body: filteredPctRows.map((r: any) => [
        r.employeeCode,
        r.name || r.employeeName,
        r.department || '—',
        `${r.evaluationStartDate} → ${r.evaluationEndDate}`,
        r.workingDays,
        r.presentDays,
        r.halfDayDays,
        r.lateDays,
        r.leaveDays,
        r.absentDays,
        `${pctValue(r).toFixed(1)}%`,
      ]),
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [91, 77, 183] },
    });
    doc.save(`${safeCode}_Attendance_Percentage_Report.pdf`);
    toast.success('Attendance percentage PDF downloaded.', 'Exported');
  };

  const hasLogFilters =
    datePreset !== 'Today' ||
    statusFilter !== '' ||
    logsAccountStatus !== 'Active' ||
    departmentFilter !== '' ||
    internFilter !== '' ||
    search.trim() !== '';

  const attendanceCards = [
    { id: 'present', title: 'Present Today', value: logsSummaryCounts.present, subtitle: 'Logged in interns', icon: CalendarCheck, color: 'text-emerald-600 dark:text-emerald-400', bgColor: 'bg-emerald-50 dark:bg-emerald-950/40', filterKey: 'Present' },
    { id: 'half-day', title: 'Half Day', value: logsSummaryCounts.halfDay, subtitle: 'Partial day shifts', icon: Hourglass, color: 'text-blue-600 dark:text-blue-400', bgColor: 'bg-blue-50 dark:bg-blue-950/40', filterKey: 'Half Day' },
    { id: 'absent', title: 'Absent', value: logsSummaryCounts.absent, subtitle: 'Unreported / missing', icon: UserX, color: 'text-rose-600 dark:text-rose-400', bgColor: 'bg-rose-50 dark:bg-rose-950/40', filterKey: 'Absent' },
    { id: 'leave', title: 'On Leave', value: logsSummaryCounts.onLeave, subtitle: 'Approved time off', icon: CalendarOff, color: 'text-purple-600 dark:text-purple-400', bgColor: 'bg-purple-50 dark:bg-purple-950/40', filterKey: 'Leave' },
    { id: 'holiday', title: 'Holiday', value: logsSummaryCounts.holiday, subtitle: 'Weekly off / calendar', icon: CalendarDays, color: 'text-teal-600 dark:text-teal-400', bgColor: 'bg-teal-50 dark:bg-teal-950/40', filterKey: 'Holiday' },
    { id: 'late', title: 'Late Logins', value: logsSummaryCounts.late, subtitle: 'Arrived > 15m after shift', icon: ClockAlert, color: 'text-amber-600 dark:text-amber-400', bgColor: 'bg-amber-50 dark:bg-amber-950/40', filterKey: 'Late' },
    { id: 'working', title: 'Currently Working', value: logsSummaryCounts.working, subtitle: 'Live online sessions', icon: Clock, color: 'text-indigo-600 dark:text-indigo-400', bgColor: 'bg-indigo-50 dark:bg-indigo-950/40', filterKey: '' },
  ];

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="Attendance & Holiday Calendar"
        description={`View attendance logs, attendance percentages, and company holidays for ${user?.collegeName || 'your college'}.`}
        breadcrumbs={[{ label: 'College Portal' }, { label: 'Attendance & Calendar' }]}
        actions={
          <span className="text-xs font-mono font-semibold px-2.5 py-1 rounded-full bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300">
            {logs.length} Records
          </span>
        }
      />

      {/* Sub-Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        <button
          type="button"
          onClick={() => setSubTab('logs')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
            subTab === 'logs'
              ? 'bg-[#5B4DB7] text-white'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          Attendance Logs ({logs.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('percentages')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
            subTab === 'percentages'
              ? 'bg-[#5B4DB7] text-white'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          Attendance Percentage Report
        </button>
        <button
          type="button"
          onClick={() => setSubTab('calendar')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
            subTab === 'calendar'
              ? 'bg-[#5B4DB7] text-white'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          Company Holiday Calendar
        </button>
      </div>

      {/* SUB-TAB 1: LOGS */}
      {subTab === 'logs' && (
        <div className="space-y-4">
          {/* 7-Card Telemetry Strip (AttendanceSummaryCards Pattern) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            {attendanceCards.map((c) => {
              const Icon = c.icon;
              const isSelected = Boolean(c.filterKey && statusFilter === c.filterKey);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => c.filterKey && setStatusFilter(isSelected ? '' : c.filterKey)}
                  className={`p-3.5 rounded-xl border text-left bg-white dark:bg-slate-900 transition-all shadow-2xs ${
                    c.filterKey ? 'cursor-pointer hover:border-purple-300 dark:hover:border-purple-800/60' : 'cursor-default'
                  } ${
                    isSelected
                      ? 'border-[#5B4DB7] ring-2 ring-[#5B4DB7]/20'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                      {c.title}
                    </span>
                    <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${c.bgColor}`}>
                      <Icon className={`w-3.5 h-3.5 ${c.color}`} />
                    </div>
                  </div>
                  <div className="mt-2 text-xl font-bold text-slate-900 dark:text-white font-mono">
                    {c.value}
                  </div>
                  <p className="mt-0.5 text-[10px] text-slate-400 truncate">{c.subtitle}</p>
                </button>
              );
            })}
          </div>

          <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {(['Today', 'This Week', 'This Month', 'Custom Range'] as LogsPresetKey[]).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setDatePreset(preset)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                      datePreset === preset
                        ? 'bg-[#5B4DB7] text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={loadLogs}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${logsLoading ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportLogsExcel}
                  disabled={logs.length === 0}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Excel</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportLogsPdf}
                  disabled={logs.length === 0}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>PDF</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportLogsCsv}
                  disabled={logs.length === 0}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>CSV</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
              {datePreset === 'Custom Range' && (
                <>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white"
                  />
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white"
                  />
                </>
              )}

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search intern name, code..."
                  className="w-full pl-8 pr-7 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none"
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
                value={internFilter}
                onChange={(e) => setInternFilter(typeof e === 'string' ? e : e.target.value)}
                valueField="id"
                showAllOption="All Interns"
                placeholder="All Interns"
                employeesList={internEmployeeOptions}
                includeInactive={true}
                showRoleInLabel={false}
                showCodeInLabel={true}
              />

              <select
                value={logsAccountStatus}
                onChange={(e) => {
                  setLogsAccountStatus(e.target.value);
                  setInternFilter('');
                }}
                aria-label="Filter Logs by Intern Status"
                className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-700 dark:text-slate-200 cursor-pointer"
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
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
                className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-700 dark:text-slate-200"
              >
                <option value="">All Departments</option>
                {knownDepartments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-700 dark:text-slate-200"
              >
                <option value="">All Statuses</option>
                <option value="Present">Present</option>
                <option value="Late">Late</option>
                <option value="Half Day">Half Day</option>
                <option value="Leave">On Leave</option>
                <option value="Absent">Absent</option>
                <option value="Holiday">Holiday</option>
              </select>

              {hasLogFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setDatePreset('Today');
                    setStartDate('');
                    setEndDate('');
                    setStatusFilter('');
                    setLogsAccountStatus('Active');
                    setDepartmentFilter('');
                    setInternFilter('');
                    setSearch('');
                    setDebouncedSearch('');
                  }}
                  className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          {/* AttendanceTable Pattern (Desktop Table + Mobile Card Layout) */}
          <div className="hidden lg:block overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
            <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
              <thead className="bg-slate-50/80 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider font-semibold text-slate-500">
                <tr>
                  <th className="py-3 px-4">Intern</th>
                  <th className="py-3 px-3">Department</th>
                  <th className="py-3 px-3">Date</th>
                  <th className="py-3 px-3">Login Time</th>
                  <th className="py-3 px-3">Logout Time</th>
                  <th className="py-3 px-3">Working Hours</th>
                  <th className="py-3 px-3">Break Time</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Current Activity</th>
                  <th className="py-3 px-3">Notes</th>
                  <th className="py-3 px-4 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {logsLoading ? (
                  <tr>
                    <td colSpan={11} className="py-12 text-center text-slate-400">
                      <Loader2 className="w-5 h-5 animate-spin inline mr-2 text-[#5B4DB7]" />
                      Loading attendance records...
                    </td>
                  </tr>
                ) : pagedLogs.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="py-12 text-center text-slate-400">
                      No attendance records found for the selected filter range.
                    </td>
                  </tr>
                ) : (
                  pagedLogs.map((r: any) => {
                    const hasNotLoggedIn = !r.loginTime || r.loginTime === '—' || r.loginTime === '---' || r.loginTime.trim() === '';
                    const displayStatus = hasNotLoggedIn ? (r.status === 'Leave' ? 'Leave' : r.status || 'Absent') : r.status;
                    const displayActivity = hasNotLoggedIn ? 'Offline' : (r.currentActivity || r.workStatus || 'Offline');
                    return (
                      <tr
                        key={r.id}
                        onClick={() => openLogDetail(r)}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                      >
                        <td className="py-3.5 px-4 max-w-[200px]">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <EmployeeAvatar name={r.employeeName || 'Intern'} avatar={r.avatar} size="sm" />
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 dark:text-white truncate">{r.employeeName}</div>
                              <div className="text-[10px] font-mono text-slate-500 truncate">
                                {r.employeeCode}{r.employeeRole ? ` • ${r.employeeRole}` : ''}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-3 max-w-[150px] font-medium text-slate-700 dark:text-slate-300">
                          <TruncatedTextCell
                            text={r.department}
                            maxWords={15}
                            onViewDetails={() => openLogDetail(r)}
                          />
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap font-mono text-[11px] text-slate-500">
                          {r.date}
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap font-mono text-[11px]">
                          {hasNotLoggedIn ? '—' : r.loginTime}
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap font-mono text-[11px]">
                          {r.logoutTime || '—'}
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap font-mono font-semibold">
                          {r.workingHours || '0h 00m'}
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap font-mono text-[11px] text-slate-500">
                          {r.breakTime || '0m'}
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <AttendanceStatusBadge status={displayStatus} size="sm" />
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <WorkStatusBadge status={displayActivity} size="sm" />
                        </td>
                        <td className="py-3.5 px-3 max-w-[190px] text-[11px] text-slate-600 dark:text-slate-300">
                          <TruncatedTextCell
                            text={r.notes}
                            maxWords={15}
                            onViewDetails={() => openLogDetail(r)}
                          />
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openLogDetail(r);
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
            {logsLoading ? (
              <div className="p-10 text-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-400">
                <Loader2 className="w-5 h-5 animate-spin inline mr-2 text-[#5B4DB7]" />
                Loading attendance records...
              </div>
            ) : pagedLogs.length === 0 ? (
              <div className="p-10 text-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-400">
                No attendance records found for the selected filter range.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {pagedLogs.map((r: any) => {
                  const hasNotLoggedIn = !r.loginTime || r.loginTime === '—' || r.loginTime === '---' || r.loginTime.trim() === '';
                  const displayStatus = hasNotLoggedIn ? (r.status === 'Leave' ? 'Leave' : r.status || 'Absent') : r.status;
                  const displayActivity = hasNotLoggedIn ? 'Offline' : (r.currentActivity || r.workStatus || 'Offline');
                  return (
                    <div
                      key={r.id}
                      onClick={() => openLogDetail(r)}
                      className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs space-y-2.5 cursor-pointer hover:border-[#5B4DB7]/50 transition-all"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <EmployeeAvatar name={r.employeeName || 'Intern'} avatar={r.avatar} size="sm" />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              {r.employeeName}
                            </div>
                            <div className="text-[10px] font-mono text-slate-500 truncate">
                              {r.employeeCode}{r.department ? ` • ${r.department}` : ''}
                            </div>
                          </div>
                        </div>
                        <span className="font-mono text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
                          {r.date}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <AttendanceStatusBadge status={displayStatus} size="sm" />
                        <WorkStatusBadge status={displayActivity} size="sm" />
                      </div>

                      <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-[11px]">
                        <div>
                          <span className="text-[10px] text-slate-400 block">Login Time</span>
                          <strong className="font-mono text-slate-800 dark:text-slate-200">
                            {hasNotLoggedIn ? '—' : r.loginTime}
                          </strong>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 block">Logout Time</span>
                          <strong className="font-mono text-slate-800 dark:text-slate-200">
                            {r.logoutTime || '—'}
                          </strong>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 block">Working Hours</span>
                          <strong className="font-mono text-slate-900 dark:text-white">
                            {r.workingHours || '0h 00m'}
                          </strong>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 block">Break Time</span>
                          <strong className="font-mono text-slate-600 dark:text-slate-300">
                            {r.breakTime || '0m'}
                          </strong>
                        </div>
                      </div>

                      {r.notes && (
                        <div className="text-[11px] text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/40 p-2 rounded-lg">
                          <TruncatedTextCell
                            text={r.notes}
                            maxWords={15}
                            onViewDetails={() => openLogDetail(r)}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {logs.length > 0 && (
            <ServerPaginationBar
              page={logsPage}
              pageSize={logsPageSize}
              totalElements={logs.length}
              totalPages={logsTotalPages}
              itemLabel="records"
              isLoading={logsLoading}
              onPageChange={setLogsPage}
              onPageSizeChange={(sz) => {
                setLogsPageSize(sz);
                setLogsPage(0);
              }}
            />
          )}
        </div>
      )}

      {/* SUB-TAB 2: PERCENTAGE REPORTS */}
      {subTab === 'percentages' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <span className="text-[11px] text-slate-500 block">Evaluated Interns</span>
              <span className="text-xl font-bold font-mono text-slate-900 dark:text-white">{pctStats.count}</span>
            </div>
            <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <span className="text-[11px] text-slate-500 block">Average Attendance</span>
              <span className="text-xl font-bold font-mono text-[#5B4DB7]">{pctStats.avg.toFixed(1)}%</span>
            </div>
            <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <span className="text-[11px] text-slate-500 block">&ge; 75% Target</span>
              <span className="text-xl font-bold font-mono text-emerald-600">{pctStats.eligible}</span>
            </div>
            <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <span className="text-[11px] text-slate-500 block">Below 75%</span>
              <span className={`text-xl font-bold font-mono ${pctStats.warning > 0 ? 'text-rose-600' : 'text-slate-400'}`}>
                {pctStats.warning}
              </span>
            </div>
          </div>

          <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3 shadow-2xs">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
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
                      value={pctStartDate}
                      onChange={(e) => setPctStartDate(e.target.value)}
                      className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5"
                    />
                    <input
                      type="date"
                      value={pctEndDate}
                      onChange={(e) => setPctEndDate(e.target.value)}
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
                    onClick={() => setPctMode(m.key as PercentageFilterMode)}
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

            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[200px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={pctSearch}
                    onChange={(e) => setPctSearch(e.target.value)}
                    placeholder="Filter intern name or code..."
                    className="w-full pl-8 pr-7 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 outline-none"
                  />
                  {pctSearch && (
                    <button
                      type="button"
                      onClick={() => setPctSearch('')}
                      aria-label="Clear filter"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <select
                  value={pctAccountStatus}
                  onChange={(e) => setPctAccountStatus(e.target.value)}
                  aria-label="Filter Percentages by Intern Status"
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
                  value={pctDept}
                  onChange={(e) => setPctDept(e.target.value)}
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
                  value={pctThreshold}
                  onChange={(e) => setPctThreshold(e.target.value as any)}
                  className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5"
                >
                  <option value="ALL">Threshold: All</option>
                  <option value="ELIGIBLE">&ge; 75% Eligible</option>
                  <option value="WARNING">&lt; 75% Warning</option>
                </select>

                {(!joiningToDate ||
                  pctMode !== 'presentPlusLeavePlusLate' ||
                  pctAccountStatus !== 'Active' ||
                  pctDept !== '' ||
                  pctThreshold !== 'ALL' ||
                  pctSearch.trim() !== '') && (
                  <button
                    type="button"
                    onClick={() => {
                      setJoiningToDate(true);
                      setPctStartDate('');
                      setPctEndDate('');
                      setPctMode('presentPlusLeavePlusLate');
                      setPctAccountStatus('Active');
                      setPctDept('');
                      setPctThreshold('ALL');
                      setPctSearch('');
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-purple-600 dark:text-purple-400 hover:underline px-2 py-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportPctExcel}
                  disabled={filteredPctRows.length === 0}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Excel</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportPctPdf}
                  disabled={filteredPctRows.length === 0}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>PDF</span>
                </button>
              </div>
            </div>
          </div>

          <div className="hidden lg:block overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
            <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
              <thead className="bg-slate-50/80 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider font-semibold text-slate-500">
                <tr>
                  <th className="py-3 px-4">Intern</th>
                  <th className="py-3 px-3">Evaluation Window</th>
                  <th className="py-3 px-3">Working Days</th>
                  <th className="py-3 px-3">Present</th>
                  <th className="py-3 px-3">Half Day</th>
                  <th className="py-3 px-3">Late</th>
                  <th className="py-3 px-3">Leave</th>
                  <th className="py-3 px-3">Absent</th>
                  <th className="py-3 px-4">Selected Attendance %</th>
                  <th className="py-3 px-4 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {pctLoading ? (
                  <tr>
                    <td colSpan={10} className="py-12 text-center text-slate-400">
                      <Loader2 className="w-5 h-5 animate-spin inline mr-2 text-[#5B4DB7]" />
                      Calculating intern percentages...
                    </td>
                  </tr>
                ) : pagedPct.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-12 text-center text-slate-400">
                      No percentage data available for selected window.
                    </td>
                  </tr>
                ) : (
                  pagedPct.map((row: any) => {
                    const score = pctValue(row);
                    const scoreColor =
                      score >= 75
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : score >= 60
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-rose-600 dark:text-rose-400';
                    return (
                      <tr
                        key={row.employeeId}
                        onClick={() => openPctDetail(row)}
                        className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                      >
                        <td className="py-3 px-4 max-w-[200px]">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <EmployeeAvatar name={row.employeeName || 'Intern'} size="sm" />
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 dark:text-white truncate">{row.employeeName}</div>
                              <div className="text-[10px] font-mono text-slate-500 truncate">
                                {row.employeeCode} • {row.department}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap font-mono text-[11px]">
                          {row.evaluationStartDate} &rarr; {row.evaluationEndDate}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap font-mono font-bold">{row.workingDays}</td>
                        <td className="py-3 px-3 whitespace-nowrap font-mono text-emerald-600">{row.presentDays}</td>
                        <td className="py-3 px-3 whitespace-nowrap font-mono text-indigo-600">{row.halfDayDays}</td>
                        <td className="py-3 px-3 whitespace-nowrap font-mono text-amber-600">{row.lateDays}</td>
                        <td className="py-3 px-3 whitespace-nowrap font-mono text-sky-600">{row.leaveDays}</td>
                        <td className="py-3 px-3 whitespace-nowrap font-mono text-rose-600">{row.absentDays}</td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className={`font-mono font-bold text-sm ${scoreColor}`}>
                            {score.toFixed(1)}%
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openPctDetail(row);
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
            {pctLoading ? (
              <div className="p-10 text-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-400">
                <Loader2 className="w-5 h-5 animate-spin inline mr-2 text-[#5B4DB7]" />
                Calculating intern percentages...
              </div>
            ) : pagedPct.length === 0 ? (
              <div className="p-10 text-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-400">
                No percentage data available for selected window.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {pagedPct.map((row: any) => {
                  const score = pctValue(row);
                  const scoreBadge =
                    score >= 75
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                      : score >= 60
                      ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
                      : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800';
                  return (
                    <div
                      key={row.employeeId}
                      onClick={() => openPctDetail(row)}
                      className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs space-y-2.5 cursor-pointer hover:border-[#5B4DB7]/50 transition-all"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <EmployeeAvatar name={row.employeeName || 'Intern'} size="sm" />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              {row.employeeName}
                            </div>
                            <div className="text-[10px] font-mono text-slate-500 truncate">
                              {row.employeeCode} • {row.department || '—'}
                            </div>
                          </div>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full border font-mono text-xs font-bold shrink-0 ${scoreBadge}`}>
                          {score.toFixed(1)}%
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        <span>{row.evaluationStartDate} &rarr; {row.evaluationEndDate}</span>
                        <span className="font-bold text-slate-700 dark:text-slate-200">{row.workingDays} work days</span>
                      </div>

                      <div className="grid grid-cols-5 gap-1.5 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-center text-[10px]">
                        <div>
                          <span className="text-slate-400 block">Present</span>
                          <strong className="font-mono text-emerald-600">{row.presentDays}</strong>
                        </div>
                        <div>
                          <span className="text-slate-400 block">Half</span>
                          <strong className="font-mono text-indigo-600">{row.halfDayDays}</strong>
                        </div>
                        <div>
                          <span className="text-slate-400 block">Late</span>
                          <strong className="font-mono text-amber-600">{row.lateDays}</strong>
                        </div>
                        <div>
                          <span className="text-slate-400 block">Leave</span>
                          <strong className="font-mono text-sky-600">{row.leaveDays}</strong>
                        </div>
                        <div>
                          <span className="text-slate-400 block">Absent</span>
                          <strong className="font-mono text-rose-600">{row.absentDays}</strong>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {filteredPctRows.length > 0 && (
            <ServerPaginationBar
              page={pctPage}
              pageSize={pctPageSize}
              totalElements={filteredPctRows.length}
              totalPages={pctTotalPages}
              itemLabel="interns"
              isLoading={pctLoading}
              onPageChange={setPctPage}
              onPageSizeChange={(sz) => {
                setPctPageSize(sz);
                setPctPage(0);
              }}
            />
          )}
        </div>
      )}

      {/* SUB-TAB 3: COMPANY HOLIDAY CALENDAR (Matching CompanyCalendarPage.tsx UI) */}
      {subTab === 'calendar' && (
        <div className="space-y-4">
          {/* 4 KPI Summary Cards matching CompanyCalendarPage.tsx */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="p-3 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
              <span className="text-[11px] sm:text-xs text-slate-500">Calendar Days</span>
              <p className="text-xl sm:text-2xl font-bold font-mono text-slate-900 dark:text-white mt-1">
                {calendarData?.totalDays ?? '—'}
              </p>
              <span className="text-[10px] sm:text-[11px] text-slate-400">
                {MONTH_NAMES[calMonth - 1]} {calYear}
              </span>
            </div>
            <div className="p-3 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
              <span className="text-[11px] sm:text-xs text-slate-500">Working Days</span>
              <p className="text-xl sm:text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1">
                {calendarData?.workingDays ?? '—'}
              </p>
              <span className="text-[10px] sm:text-[11px] text-slate-400">Counted in attendance %</span>
            </div>
            <div className="p-3 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
              <span className="text-[11px] sm:text-xs text-slate-500">Weekly Offs</span>
              <p className="text-xl sm:text-2xl font-bold font-mono text-slate-700 dark:text-slate-300 mt-1">
                {calendarData?.weeklyOffCount ?? '—'}
              </p>
              <span className="text-[10px] sm:text-[11px] text-slate-400">
                {calendarData?.settings?.weeklyOffDays?.join(', ') || 'SUNDAY'}
              </span>
            </div>
            <div className="p-3 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
              <span className="text-[11px] sm:text-xs text-slate-500">Custom Holidays</span>
              <p className="text-xl sm:text-2xl font-bold font-mono text-[#5B4DB7] dark:text-purple-400 mt-1">
                {calendarData?.customHolidayCount ?? '—'}
              </p>
              <span className="text-[10px] sm:text-[11px] text-slate-400">Scheduled this month</span>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-4 gap-4 items-start">
            <div className="xl:col-span-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs">
              <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => moveMonth(-1)}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white min-w-[150px] text-center">
                    {MONTH_NAMES[calMonth - 1]} {calYear}
                  </h2>
                  <button
                    type="button"
                    onClick={() => moveMonth(1)}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCalYear(now.getFullYear());
                    setCalMonth(now.getMonth() + 1);
                    setSelectedDay(todayIso);
                  }}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Today
                </button>
              </div>

              {calLoading ? (
                <div className="py-16 text-center text-slate-400 text-xs">
                  <Loader2 className="w-6 h-6 animate-spin inline mr-2 text-[#5B4DB7]" />
                  Loading monthly calendar...
                </div>
              ) : (
                <div className="p-3 sm:p-4 space-y-3">
                  <div className="grid grid-cols-7 gap-1 sm:gap-2 text-center text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    {DAY_HEADERS.map((d) => (
                      <div key={d} className={`py-1 ${d === 'Sun' ? 'text-rose-500' : ''}`}>
                        {d}
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-7 gap-1 sm:gap-2">
                    {Array.from({ length: firstDayOffset }).map((_, idx) => (
                      <div
                        key={`pad-${idx}`}
                        className="min-h-[54px] sm:min-h-[82px] rounded-xl bg-slate-50/40 dark:bg-slate-800/15"
                      />
                    ))}
                    {(calendarData?.days || []).map((day) => {
                      const { isWeeklyOff, isCustomHoliday } = getDayFlags(day);
                      const meta = isCustomHoliday
                        ? getHolidayTypeMeta(day.holidayType)
                        : isWeeklyOff
                        ? getHolidayTypeMeta('WEEKLY_OFF')
                        : null;
                      const isToday = day.date === todayIso;
                      const isSelected = day.date === selectedDay;
                      const dayNum = Number(day.date.split('-')[2]);

                      return (
                        <button
                          type="button"
                          key={day.date}
                          onClick={() => setSelectedDay(day.date)}
                          title={day.label || day.date}
                          className={`text-left min-h-[54px] sm:min-h-[82px] p-1.5 sm:p-2 rounded-xl border transition-all flex flex-col justify-between cursor-pointer ${
                            meta
                              ? meta.cellClass
                              : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800'
                          } ${isToday ? 'ring-2 ring-[#5B4DB7]' : isSelected ? 'ring-2 ring-slate-400' : ''}`}
                        >
                          <div className="flex items-center justify-between w-full">
                            <span className="font-mono font-bold text-xs text-slate-800 dark:text-slate-200">
                              {dayNum}
                            </span>
                            {meta && <span className={`w-2 h-2 rounded-full ${meta.dotClass}`} />}
                          </div>
                          <div className="text-[10px] font-medium truncate">
                            {day.label ? (
                              <span className="text-slate-700 dark:text-slate-200 font-semibold">
                                {day.label}
                              </span>
                            ) : (
                              <span className="hidden sm:inline text-emerald-600/80 dark:text-emerald-400/80">
                                Working
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {selectedDayObj && (
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 text-xs">
                      <div>
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          {selectedDayObj.date}
                        </span>{' '}
                        <span className="text-slate-500">({selectedDayObj.dayOfWeek})</span>
                      </div>
                      <span className="font-semibold text-[#5B4DB7] dark:text-purple-300">
                        {selectedDayObj.label || 'Standard Working Day'}
                      </span>
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[10px] sm:text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-400" /> Weekly Off</span>
                    <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-orange-500" /> National</span>
                    <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#5B4DB7]" /> Festival</span>
                    <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500" /> Company</span>
                    <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-teal-500" /> Regional</span>
                    <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500" /> Half-Day</span>
                    <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-sky-500" /> Optional</span>
                  </div>
                </div>
              )}
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3 shadow-2xs">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <CalendarDays className="w-3.5 h-3.5 text-[#5B4DB7]" />
                <span>
                  {MONTH_NAMES[calMonth - 1]} {calYear} Holidays ({monthHolidays.length})
                </span>
              </h3>

              {monthHolidays.length === 0 ? (
                <div className="py-5 px-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-700 text-center text-xs text-slate-500">
                  No custom holidays in {MONTH_NAMES[calMonth - 1]} {calYear}.
                </div>
              ) : (
                <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                  {monthHolidays.map((h) => {
                    const meta = getHolidayTypeMeta(h.holidayType);
                    return (
                      <div
                        key={h.date}
                        className="p-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 text-xs space-y-1"
                      >
                        <p className="font-bold text-slate-900 dark:text-white">{h.label}</p>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono text-[10px] text-slate-500 flex items-center gap-0.5">
                            <Clock className="w-2.5 h-2.5" /> {h.date}
                          </span>
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${meta.badgeClass}`}>
                            {meta.label}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <CollegeRecordDetailModal
        detail={detailModal}
        onClose={() => setDetailModal(null)}
      />
    </div>
  );
};
