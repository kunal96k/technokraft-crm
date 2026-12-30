import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  CheckCircle2,
  Clock,
  ClipboardCheck,
  Kanban,
  Calendar,
  BarChart3,
  RefreshCw,
  ArrowRight,
  Loader2,
  UserCheck,
  TrendingUp,
  Filter,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import {
  CollegeDashboardDTO,
  ACADEMIC_YEAR_OPTIONS,
  WORK_MODE_OPTIONS,
} from '../../types/college';
import { fetchPortalDashboard } from '../../services/collegeService';
import { getUpdateTypeMeta } from '../../services/dailyTaskUpdateService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { hasCollegeModuleAccess } from '../../utils/securityUtils';
import { PageHeader } from '../../components/layout/PageHeader';
import { EmployeeAvatar } from '../../components/common/EmployeeAvatar';
import { AttendanceStatusBadge } from '../../components/employees/EmployeeStatusBadge';
import { CollegeDashboardInsights } from '../../components/collegePortal/CollegeDashboardInsights';

export const CollegeDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [data, setData] = useState<CollegeDashboardDTO | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Dashboard filters (Default: Active interns only)
  const [statusFilter, setStatusFilter] = useState<string>('Active');
  const [departmentFilter, setDepartmentFilter] = useState<string>('ALL');
  const [academicYearFilter, setAcademicYearFilter] = useState<string>('ALL');
  const [workModeFilter, setWorkModeFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetchPortalDashboard({
        status: statusFilter,
        department: departmentFilter,
        academicYear: academicYearFilter,
        workMode: workModeFilter,
        search: debouncedSearch || undefined,
      });
      setData(res);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load college dashboard', 'Dashboard Error');
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter, departmentFilter, academicYearFilter, workModeFilter, debouncedSearch, toast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const departmentOptions = useMemo(() => {
    const opts = new Set<string>(data?.availableDepartments || []);
    return Array.from(opts).sort();
  }, [data?.availableDepartments]);

  const yearOptions = useMemo(() => {
    const opts = new Set<string>([...ACADEMIC_YEAR_OPTIONS, ...(data?.availableYears || [])]);
    return Array.from(opts);
  }, [data?.availableYears]);

  const workModeOptions = useMemo(() => {
    const opts = new Set<string>([...WORK_MODE_OPTIONS, ...(data?.availableWorkModes || [])]);
    return Array.from(opts);
  }, [data?.availableWorkModes]);

  const hasCustomFilters =
    statusFilter !== 'Active' ||
    departmentFilter !== 'ALL' ||
    academicYearFilter !== 'ALL' ||
    workModeFilter !== 'ALL' ||
    searchQuery.trim() !== '';

  const handleResetFilters = () => {
    setStatusFilter('Active');
    setDepartmentFilter('ALL');
    setAcademicYearFilter('ALL');
    setWorkModeFilter('ALL');
    setSearchQuery('');
    setDebouncedSearch('');
  };

  if (isLoading && !data) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-slate-500 dark:text-slate-400">
        <Loader2 className="w-7 h-7 animate-spin text-[#5B4DB7] mb-3" />
        <p className="text-xs font-medium">Loading college dashboard...</p>
      </div>
    );
  }

  const collegeTitle = data?.collegeName || user?.collegeName || 'Partner College Portal';
  const collegeCode = data?.collegeCode || user?.collegeCode || '';
  const locationText = data?.city ? `${data.city}${data.state ? `, ${data.state}` : ''}` : '';

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title={`Welcome Back, ${user?.name || 'Authority'}!`}
        description={`${collegeTitle}${collegeCode ? ` (${collegeCode})` : ''}${locationText ? ` • ${locationText}` : ''} • Overview of intern attendance, tasks, and daily updates`}
        showDateBadge={true}
        breadcrumbs={[{ label: 'College Portal' }, { label: 'Dashboard' }]}
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadDashboard}
              title="Refresh live metrics"
              className="p-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-lg transition-colors cursor-pointer shadow-2xs"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-[#5B4DB7]' : ''}`} />
            </button>
            {hasCollegeModuleAccess(user, 'college-reports') && (
              <Link
                to="/college/reports"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#5B4DB7] hover:bg-[#4E41A2] rounded-lg transition-colors shadow-xs"
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Intern Reports</span>
              </Link>
            )}
          </div>
        }
      />

      {/* Dashboard Filters Bar (Default: Active Only) */}
      <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
            <Filter className="w-3.5 h-3.5 text-[#5B4DB7] dark:text-purple-400" />
            <span>Dashboard Filters</span>
            {statusFilter === 'Active' && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60">
                Active Only (Default)
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
            <span>
              Showing <strong className="text-slate-800 dark:text-slate-100">{data?.totalInterns ?? 0}</strong>
              {typeof data?.allCollegeInternsCount === 'number' ? ` of ${data.allCollegeInternsCount}` : ''} interns
            </span>
            {hasCustomFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 hover:bg-rose-100 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* Status Quick Selector Tabs */}
        <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-200 dark:border-slate-700 overflow-x-auto w-fit max-w-full">
          {[
            { id: 'Active', label: 'Active (Default)', dot: 'bg-emerald-500' },
            { id: 'active_pool', label: 'Active & On Leave', dot: 'bg-teal-500' },
            { id: 'On Leave', label: 'On Leave', dot: 'bg-amber-500' },
            { id: 'Completed', label: 'Completed', dot: 'bg-sky-500' },
            { id: 'Inactive', label: 'Inactive', dot: 'bg-slate-400' },
            { id: 'Suspended', label: 'Suspended', dot: 'bg-rose-500' },
            { id: 'ALL', label: 'All Statuses', dot: 'bg-purple-500' },
          ].map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-slate-900 text-[#5B4DB7] dark:text-purple-300 shadow-xs ring-1 ring-slate-200 dark:ring-slate-700'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${tab.dot}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Search & Secondary Attribute Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search intern name, code, dept..."
              className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-8 pr-7 py-2 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500/40"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            aria-label="Filter by Department"
            className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500/40 cursor-pointer"
          >
            <option value="ALL">All Departments</option>
            {departmentOptions.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>

          <select
            value={academicYearFilter}
            onChange={(e) => setAcademicYearFilter(e.target.value)}
            aria-label="Filter by Academic Year"
            className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500/40 cursor-pointer"
          >
            <option value="ALL">All Academic Years</option>
            {yearOptions.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>

          <select
            value={workModeFilter}
            onChange={(e) => setWorkModeFilter(e.target.value)}
            aria-label="Filter by Work Mode"
            className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500/40 cursor-pointer"
          >
            <option value="ALL">All Work Modes</option>
            {workModeOptions.map((wm) => (
              <option key={wm} value={wm}>
                {wm}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Primary KPI Metric Cards (CRM Dashboard Pattern) */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5 sm:gap-4">
        <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Interns</span>
            <div className="w-8 h-8 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-[#5B4DB7] dark:text-purple-300 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white font-mono">
              {data?.totalInterns ?? 0}
            </div>
            <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-1">
              {data?.activeInterns ?? 0} active interns
            </p>
          </div>
        </div>

        <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Present Today</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-300 flex items-center justify-center">
              <UserCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono">
              {data?.presentToday ?? 0}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Logged attendance today</p>
          </div>
        </div>

        <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Working Now</span>
            <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-indigo-600 dark:text-indigo-400 font-mono">
              {data?.workingNow ?? 0}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Working online now</p>
          </div>
        </div>

        <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Updated Today</span>
            <div className="w-8 h-8 rounded-xl bg-violet-50 dark:bg-violet-950/60 text-[#5B4DB7] dark:text-purple-300 flex items-center justify-center">
              <ClipboardCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-[#5B4DB7] dark:text-purple-400 font-mono">
              {data?.updatedTodayCount ?? 0}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Submitted daily updates</p>
          </div>
        </div>

        <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Tasks Completed</span>
            <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-300 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white font-mono">
              {data?.completedTasks ?? 0}
              <span className="text-sm font-normal text-slate-400">/{data?.totalTasks ?? 0}</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Across assigned tasks</p>
          </div>
        </div>

        <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Avg Attendance</span>
            <div className="w-8 h-8 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-300 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-teal-600 dark:text-teal-400 font-mono">
              {(data?.averageAttendancePercentage ?? 0).toFixed(1)}%
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Present + Leave + Late</p>
          </div>
        </div>
      </div>

      {/* Quick Module Shortcuts */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { id: 'college-interns', to: '/college/interns', label: 'Interns', desc: 'View intern list & progress', icon: Users },
          { id: 'college-kanban', to: '/college/kanban', label: 'Kanban Board', desc: 'Track intern tasks & progress', icon: Kanban },
          { id: 'college-daily-updates', to: '/college/daily-updates', label: 'Daily Task Updates', desc: 'Daily work logs & PDF export', icon: ClipboardCheck },
          { id: 'college-attendance', to: '/college/attendance', label: 'Attendance & Calendar', desc: 'Attendance, percentages & holidays', icon: Calendar },
          { id: 'college-reports', to: '/college/reports', label: 'Intern Reports', desc: 'Export Excel, PDF & CSV reports', icon: BarChart3 },
        ]
          .filter((item) => hasCollegeModuleAccess(user, item.id))
          .map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-[#5B4DB7] dark:hover:border-purple-500 transition-all group flex items-center justify-between gap-2 shadow-2xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-[#5B4DB7] dark:text-purple-300 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{item.label}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{item.desc}</div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#5B4DB7] shrink-0" />
              </Link>
            );
          })}
      </div>

      {/* Cohort Attendance Health, Status Mix & Upcoming Holidays */}
      {data && <CollegeDashboardInsights data={data} user={user} />}

      {/* Breakdown Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <BreakdownCard title="Interns by Department" entries={data?.internsByDepartment || {}} />
        <BreakdownCard title="Interns by Academic Year" entries={data?.internsByYear || {}} />
        <BreakdownCard title="Interns by Work Mode" entries={data?.internsByWorkMode || {}} />
      </div>

      {/* Recent Updates & Top Interns */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 shadow-2xs">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Recent Daily Work Updates</h2>
            {hasCollegeModuleAccess(user, 'college-daily-updates') && (
              <Link to="/college/daily-updates" className="text-xs font-semibold text-[#5B4DB7] dark:text-purple-400 hover:underline">
                View All
              </Link>
            )}
          </div>
          {!data?.recentUpdates || data.recentUpdates.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">No daily updates submitted yet for your college interns.</p>
          ) : (
            <div className="space-y-2.5">
              {data.recentUpdates.slice(0, 6).map((u: any) => {
                const meta = getUpdateTypeMeta(u.updateType);
                return (
                  <div key={u.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <EmployeeAvatar name={u.employeeName || 'Intern'} size="xs" />
                        <span className="font-bold text-slate-900 dark:text-white truncate">{u.employeeName}</span>
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border shrink-0 ${meta.badgeClass}`}>
                        {meta.label}
                      </span>
                    </div>
                    <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                      <span className="font-mono font-bold text-[#5B4DB7] dark:text-purple-300">{u.taskKey}</span> • {u.taskTitle}
                    </div>
                    {u.workSummary && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">{u.workSummary}</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 shadow-2xs">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Intern Progress</h2>
            {hasCollegeModuleAccess(user, 'college-interns') && (
              <Link to="/college/interns" className="text-xs font-semibold text-[#5B4DB7] dark:text-purple-400 hover:underline">
                View All Interns
              </Link>
            )}
          </div>
          {!data?.topInterns || data.topInterns.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">No interns found for this college.</p>
          ) : (
            <div className="space-y-2.5">
              {data.topInterns.slice(0, 6).map((intern) => (
                <div key={intern.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <EmployeeAvatar name={intern.name} avatar={intern.avatar} size="xs" />
                      <span className="font-bold text-slate-900 dark:text-white truncate">{intern.name}</span>
                      <span className="text-[11px] text-slate-500 font-mono shrink-0">({intern.employeeCode})</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {intern.todayAttendanceStatus && (
                        <AttendanceStatusBadge status={intern.todayAttendanceStatus} size="sm" />
                      )}
                      <span className="text-[11px] font-mono font-bold text-teal-600 dark:text-teal-400">
                        {intern.presentPlusLeavePlusLatePercentage ?? 0}%
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                    <span>{intern.department} {intern.academicYear ? `• ${intern.academicYear}` : ''}</span>
                    <span>{intern.completedTasks}/{intern.totalTasks} tasks ({intern.progressPercentage}%)</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full mt-1.5 overflow-hidden">
                    <div
                      className="h-full bg-[#5B4DB7] rounded-full transition-all"
                      style={{ width: `${Math.min(100, intern.progressPercentage || 0)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const BreakdownCard: React.FC<{ title: string; entries: Record<string, number> }> = ({ title, entries }) => {
  const list = Object.entries(entries);
  return (
    <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5 shadow-2xs">
      <h3 className="text-xs font-bold text-slate-900 dark:text-white">{title}</h3>
      {list.length === 0 ? (
        <p className="text-[11px] text-slate-400">No data</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {list.map(([label, count]) => (
            <span
              key={label}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-200"
            >
              <span>{label}</span>
              <span className="font-bold text-[#5B4DB7] dark:text-purple-400">{count}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
