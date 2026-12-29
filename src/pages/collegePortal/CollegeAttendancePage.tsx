import React, { useState, useEffect, useCallback } from 'react';
import {
  Calendar as CalendarIcon,
  Search,
  RefreshCw,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CheckCircle2,
} from 'lucide-react';
import {
  fetchPortalAttendance,
  fetchPortalAttendancePercentages,
  fetchPortalCalendarMonth,
  fetchPortalInterns,
} from '../../services/collegeService';
import { CollegeInternDTO } from '../../types/college';
import { MonthCalendarResponse } from '../../types/calendar';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { hasCollegeModuleAccess } from '../../utils/securityUtils';

type SubTab = 'logs' | 'percentages' | 'calendar';
type PercentageFilterMode = 'presentOnly' | 'presentPlusLeave' | 'presentPlusLeavePlusLate';

export const CollegeAttendancePage: React.FC = () => {
  const { user } = useAuth();
  const { toast } = useToast();

  const [subTab, setSubTab] = useState<SubTab>('logs');
  const [interns, setInterns] = useState<CollegeInternDTO[]>([]);

  // Logs state
  const [logs, setLogs] = useState<any[]>([]);
  const [logsLoading, setLogsLoading] = useState(true);
  const [datePreset, setDatePreset] = useState<'today' | 'week' | 'month' | 'custom'>('today');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [internFilter, setInternFilter] = useState('');
  const [search, setSearch] = useState('');

  // Percentage state
  const [pctRows, setPctRows] = useState<any[]>([]);
  const [pctLoading, setPctLoading] = useState(false);
  const [joiningToDate, setJoiningToDate] = useState(true);
  const [pctStartDate, setPctStartDate] = useState('');
  const [pctEndDate, setPctEndDate] = useState('');
  const [pctMode, setPctMode] = useState<PercentageFilterMode>('presentPlusLeavePlusLate');

  // Calendar state
  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth() + 1);
  const [calendarData, setCalendarData] = useState<MonthCalendarResponse | null>(null);
  const [calLoading, setCalLoading] = useState(false);

  useEffect(() => {
    if (hasCollegeModuleAccess(user, 'college-interns')) {
      fetchPortalInterns().then(setInterns).catch(() => {});
    }
  }, [user]);

  const loadLogs = useCallback(async () => {
    if (datePreset === 'custom' && (!startDate || !endDate)) return;
    setLogsLoading(true);
    try {
      const res = await fetchPortalAttendance({
        datePreset,
        startDate: datePreset === 'custom' ? startDate : undefined,
        endDate: datePreset === 'custom' ? endDate : undefined,
        internId: internFilter || undefined,
        status: statusFilter || undefined,
        search: search.trim() || undefined,
      });
      setLogs(res);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load intern attendance logs', 'Error');
    } finally {
      setLogsLoading(false);
    }
  }, [datePreset, startDate, endDate, internFilter, statusFilter, search, toast]);

  const loadPercentages = useCallback(async () => {
    if (!joiningToDate && (!pctStartDate || !pctEndDate)) return;
    setPctLoading(true);
    try {
      const res = await fetchPortalAttendancePercentages({
        joiningToDate,
        startDate: !joiningToDate ? pctStartDate : undefined,
        endDate: !joiningToDate ? pctEndDate : undefined,
      });
      setPctRows(res);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to calculate attendance percentages', 'Error');
    } finally {
      setPctLoading(false);
    }
  }, [joiningToDate, pctStartDate, pctEndDate, toast]);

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

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];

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

  const pctValue = (row: any) => {
    if (pctMode === 'presentOnly') return Number(row.presentOnlyPercentage || 0);
    if (pctMode === 'presentPlusLeave') return Number(row.presentPlusLeavePercentage || 0);
    return Number(row.presentPlusLeavePlusLatePercentage || 0);
  };

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Intern Attendance &amp; Holiday Calendar
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Attendance telemetry, percentage reports, and TechnoKraft Company Holidays for <strong>{user?.collegeName}</strong>.
          </p>
        </div>
      </div>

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
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {(['today', 'week', 'month', 'custom'] as const).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setDatePreset(preset)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize cursor-pointer ${
                      datePreset === preset
                        ? 'bg-[#5B4DB7] text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {preset === 'week' ? 'This Week' : preset === 'month' ? 'This Month' : preset}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={loadLogs}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${logsLoading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {datePreset === 'custom' && (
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
                  className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none"
                />
              </div>

              <select
                value={internFilter}
                onChange={(e) => setInternFilter(e.target.value)}
                className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-700 dark:text-slate-200"
              >
                <option value="">All College Interns</option>
                {interns.map((i) => (
                  <option key={i.id} value={i.id}>{i.name} ({i.employeeCode})</option>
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
              </select>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
              <thead className="bg-slate-50/80 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider font-semibold text-slate-500">
                <tr>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-3">Intern</th>
                  <th className="py-3 px-3">Department</th>
                  <th className="py-3 px-3">Login / Logout</th>
                  <th className="py-3 px-3">Working Hours</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {logsLoading ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400">
                      <Loader2 className="w-5 h-5 animate-spin inline mr-2" />
                      Loading attendance records...
                    </td>
                  </tr>
                ) : logs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400">
                      No attendance records found for the selected filter range.
                    </td>
                  </tr>
                ) : (
                  logs.map((r: any) => (
                    <tr key={r.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-mono text-[11px]">{r.date}</td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-slate-900 dark:text-white">{r.employeeName}</div>
                        <div className="text-[10px] font-mono text-slate-500">{r.employeeCode}</div>
                      </td>
                      <td className="py-3 px-3">{r.department}</td>
                      <td className="py-3 px-3 font-mono text-[11px]">
                        {r.loginTime || '—'} &rarr; {r.logoutTime || '—'}
                      </td>
                      <td className="py-3 px-3 font-mono font-semibold">{r.workingHours || '0h 00m'}</td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800">
                          {r.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: PERCENTAGE REPORTS */}
      {subTab === 'percentages' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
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

          <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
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
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {pctLoading ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-slate-400">
                      <Loader2 className="w-5 h-5 animate-spin inline mr-2" />
                      Calculating intern percentages...
                    </td>
                  </tr>
                ) : pctRows.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-slate-400">
                      No percentage data available for selected window.
                    </td>
                  </tr>
                ) : (
                  pctRows.map((row: any) => {
                    const score = pctValue(row);
                    return (
                      <tr key={row.employeeId} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900 dark:text-white">{row.employeeName}</div>
                          <div className="text-[10px] font-mono text-slate-500">{row.employeeCode} • {row.department}</div>
                        </td>
                        <td className="py-3 px-3 font-mono text-[11px]">
                          {row.evaluationStartDate} &rarr; {row.evaluationEndDate}
                        </td>
                        <td className="py-3 px-3 font-mono font-bold">{row.workingDays}</td>
                        <td className="py-3 px-3 font-mono text-emerald-600">{row.presentDays}</td>
                        <td className="py-3 px-3 font-mono text-indigo-600">{row.halfDayDays}</td>
                        <td className="py-3 px-3 font-mono text-amber-600">{row.lateDays}</td>
                        <td className="py-3 px-3 font-mono text-sky-600">{row.leaveDays}</td>
                        <td className="py-3 px-3 font-mono text-rose-600">{row.absentDays}</td>
                        <td className="py-3 px-4">
                          <span className="font-mono font-bold text-sm text-[#5B4DB7] dark:text-purple-300">
                            {score.toFixed(1)}%
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: COMPANY HOLIDAY CALENDAR (READ-ONLY) */}
      {subTab === 'calendar' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => moveMonth(-1)}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white min-w-[150px] text-center">
                {monthNames[calMonth - 1]} {calYear}
              </h2>
              <button
                type="button"
                onClick={() => moveMonth(1)}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
              <span>Working Days: <strong className="text-emerald-600">{calendarData?.workingDays ?? 0}</strong></span>
              <span>Weekly Offs: <strong>{calendarData?.weeklyOffCount ?? 0}</strong></span>
              <span>Custom Holidays: <strong className="text-[#5B4DB7]">{calendarData?.customHolidayCount ?? 0}</strong></span>
            </div>
          </div>

          {calLoading ? (
            <div className="py-16 text-center text-slate-400 text-xs">
              <Loader2 className="w-6 h-6 animate-spin inline mr-2 text-[#5B4DB7]" />
              Loading monthly calendar...
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2.5">
              {(calendarData?.days || []).map((day) => {
                const isHoliday = Boolean(day.isHoliday ?? day.holiday);
                const isWeeklyOff = Boolean(day.isWeeklyOff ?? day.weeklyOff);
                const isCustom = Boolean(day.isCustomHoliday ?? day.customHoliday);
                return (
                  <div
                    key={day.date}
                    className={`p-3 rounded-xl border min-h-[84px] flex flex-col justify-between ${
                      isCustom
                        ? 'bg-purple-50/70 dark:bg-purple-950/30 border-purple-300 dark:border-purple-800'
                        : isHoliday || isWeeklyOff
                        ? 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                        {day.date.slice(-2)}
                      </span>
                      <span className="text-[10px] font-semibold uppercase text-slate-400">
                        {day.dayOfWeek?.slice(0, 3)}
                      </span>
                    </div>
                    <div className="text-[10px] font-medium mt-1">
                      {day.label ? (
                        <span className="inline-block px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200">
                          {day.label}
                        </span>
                      ) : (
                        <span className="text-emerald-600/80 dark:text-emerald-400/80">Working Day</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
