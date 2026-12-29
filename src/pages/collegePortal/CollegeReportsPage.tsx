import React, { useState, useEffect, useCallback } from 'react';
import {
  BarChart3,
  Download,
  FileSpreadsheet,
  FileText,
  RefreshCw,
  Loader2,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { fetchPortalReports } from '../../services/collegeService';
import { CollegeReportRowDTO } from '../../types/college';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export const CollegeReportsPage: React.FC = () => {
  const { user } = useAuth();
  const { toast } = useToast();

  const [rows, setRows] = useState<CollegeReportRowDTO[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [joiningToDate, setJoiningToDate] = useState(true);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [department, setDepartment] = useState('');
  const [pctMode, setPctMode] = useState<'presentOnly' | 'presentPlusLeave' | 'presentPlusLeavePlusLate'>(
    'presentPlusLeavePlusLate'
  );

  const loadReports = useCallback(async () => {
    if (!joiningToDate && (!startDate || !endDate)) return;
    setIsLoading(true);
    try {
      const res = await fetchPortalReports({
        joiningToDate,
        startDate: !joiningToDate ? startDate : undefined,
        endDate: !joiningToDate ? endDate : undefined,
        department: department || undefined,
      });
      setRows(res);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load college reports', 'Report Error');
    } finally {
      setIsLoading(false);
    }
  }, [joiningToDate, startDate, endDate, department, toast]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const departments = Array.from(new Set(rows.map((r) => r.department).filter(Boolean))) as string[];
  const safeCode = (user?.collegeCode || 'COLLEGE').replace(/[^A-Za-z0-9_-]/g, '');

  const getSelectedPct = (r: CollegeReportRowDTO) => {
    if (pctMode === 'presentOnly') return r.presentOnlyPercentage;
    if (pctMode === 'presentPlusLeave') return r.presentPlusLeavePercentage;
    return r.presentPlusLeavePlusLatePercentage;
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
      ...rows.map((r) =>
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

    const blob = new Blob([csvRows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeCode}_Intern_Performance_Report.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('CSV report downloaded.', 'Exported');
  };

  const handleExportExcel = () => {
    const wsData = rows.map((r) => ({
      'College': user?.collegeName || '',
      'Intern ID': r.employeeCode,
      'Name': r.name,
      'Department': r.department || '',
      'Year': r.academicYear || '',
      'Work Mode': r.workMode || '',
      'Joined': r.joiningDate || '',
      'Working Days': r.workingDays,
      'Present': r.presentDays,
      'Half Day': r.halfDayDays,
      'Late': r.lateDays,
      'Leave': r.leaveDays,
      'Absent': r.absentDays,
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
      `Window: ${joiningToDate ? 'Joining Date to Today' : `${startDate} to ${endDate}`} | Interns: ${rows.length} | Mode: ${pctMode}`,
      14,
      21
    );

    autoTable(doc, {
      startY: 26,
      head: [['ID', 'Intern Name', 'Dept / Year', 'Mode', 'Work Days', 'Present', 'Leave', 'Late', 'Absent', 'Att. %', 'Tasks', 'Updates', 'Hours']],
      body: rows.map((r) => [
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
    <div className="space-y-5 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Consolidated College Intern Reports
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Combined attendance percentage, daily updates, and project completion metrics for <strong>{user?.collegeName}</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={rows.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export Excel</span>
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            disabled={rows.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Export PDF</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={rows.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setJoiningToDate(true)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
              joiningToDate ? 'bg-[#5B4DB7] text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            Joining Date &rarr; Today
          </button>
          <button
            type="button"
            onClick={() => setJoiningToDate(false)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
              !joiningToDate ? 'bg-[#5B4DB7] text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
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
          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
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

      {/* Report Table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs">
        <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
          <thead className="bg-slate-50/80 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider font-semibold text-slate-500">
            <tr>
              <th className="py-3 px-4">Intern &amp; Code</th>
              <th className="py-3 px-3">Department / Year</th>
              <th className="py-3 px-3">Work Mode</th>
              <th className="py-3 px-3">Work Days</th>
              <th className="py-3 px-3">Present / Late / Leave</th>
              <th className="py-3 px-3">Attendance %</th>
              <th className="py-3 px-3">Tasks Done</th>
              <th className="py-3 px-3">Daily Updates</th>
              <th className="py-3 px-4">Hours Logged</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {isLoading ? (
              <tr>
                <td colSpan={9} className="py-12 text-center text-slate-400">
                  <Loader2 className="w-5 h-5 animate-spin inline mr-2" />
                  Generating college report...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-12 text-center text-slate-400">
                  No mapped intern data found for this report criteria.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.internId} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                  <td className="py-3.5 px-4">
                    <div className="font-semibold text-slate-900 dark:text-white">{r.name}</div>
                    <div className="text-[10px] font-mono text-slate-500">{r.employeeCode}</div>
                  </td>
                  <td className="py-3.5 px-3">
                    <div>{r.department || '—'}</div>
                    <div className="text-[10px] text-[#5B4DB7]">{r.academicYear || '—'}</div>
                  </td>
                  <td className="py-3.5 px-3">{r.workMode || 'Onsite'}</td>
                  <td className="py-3.5 px-3 font-mono font-bold">{r.workingDays}</td>
                  <td className="py-3.5 px-3 font-mono text-[11px]">
                    <span className="text-emerald-600">{r.presentDays}P</span> /{' '}
                    <span className="text-amber-600">{r.lateDays}L</span> /{' '}
                    <span className="text-sky-600">{r.leaveDays}Lv</span>
                  </td>
                  <td className="py-3.5 px-3 font-mono font-bold text-[#5B4DB7] dark:text-purple-300">
                    {getSelectedPct(r).toFixed(1)}%
                  </td>
                  <td className="py-3.5 px-3 font-mono">{r.completedTasks}/{r.totalTasks}</td>
                  <td className="py-3.5 px-3 font-mono">{r.dailyUpdatesCount}</td>
                  <td className="py-3.5 px-4 font-mono font-semibold">{r.totalHoursLogged}h</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
