import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  Search,
  RefreshCw,
  Eye,
  X,
  RotateCcw,
  Loader2,
  Kanban,
  ClipboardCheck,
  Calendar,
  Users,
  UserCheck,
  CalendarCheck,
  Clock,
  UserX,
  LayoutGrid,
  List,
  Filter,
  SearchX,
  Mail,
  Phone,
  Briefcase,
  GraduationCap,
} from 'lucide-react';
import { CollegeInternDTO, ACADEMIC_YEAR_OPTIONS } from '../../types/college';
import { fetchPortalInterns, fetchPortalInternById } from '../../services/collegeService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { hasCollegeModuleAccess } from '../../utils/securityUtils';
import { PageHeader } from '../../components/layout/PageHeader';
import { EmployeeAvatar } from '../../components/common/EmployeeAvatar';
import {
  EmployeeStatusBadge,
  AttendanceStatusBadge,
  WorkStatusBadge,
} from '../../components/employees/EmployeeStatusBadge';
import { ServerPaginationBar } from '../../components/common/ServerPaginationBar';
import { TruncatedTextCell } from '../../components/common/TruncatedTextCell';

export const CollegeInternsPage: React.FC = () => {
  const { user } = useAuth();
  const { toast } = useToast();

  const [allUnfilteredInterns, setAllUnfilteredInterns] = useState<CollegeInternDTO[]>([]);
  const [interns, setInterns] = useState<CollegeInternDTO[]>([]);
  const [knownDepartments, setKnownDepartments] = useState<string[]>([]);
  const [knownAcademicYears, setKnownAcademicYears] = useState<string[]>([...ACADEMIC_YEAR_OPTIONS]);
  const [knownWorkModes, setKnownWorkModes] = useState<string[]>(['Onsite', 'Remote', 'Hybrid']);
  const [isLoading, setIsLoading] = useState(true);

  // Filters, view mode & search state (mirroring EmployeeListPage)
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [department, setDepartment] = useState('ALL');
  const [academicYear, setAcademicYear] = useState('ALL');
  const [workMode, setWorkMode] = useState('ALL');
  const [statusTab, setStatusTab] = useState<string>('Active'); // Active | active_pool | ALL | On Leave | Completed | Inactive | Suspended | Present | Working
  const [showFilters, setShowFilters] = useState(false);
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');

  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);

  const [selectedIntern, setSelectedIntern] = useState<CollegeInternDTO | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  const loadInterns = useCallback(async () => {
    setIsLoading(true);
    try {
      const apiStatus =
        statusTab === 'Present' || statusTab === 'Working'
          ? 'Active'
          : statusTab;

      const res = await fetchPortalInterns({
        search: debouncedSearch || undefined,
        department: department !== 'ALL' ? department : undefined,
        academicYear: academicYear !== 'ALL' ? academicYear : undefined,
        status: apiStatus,
      });
      const list = Array.isArray(res) ? res : [];
      setInterns(list);

      if (apiStatus === 'ALL' && !debouncedSearch && department === 'ALL' && academicYear === 'ALL') {
        setAllUnfilteredInterns(list);
      } else if (!debouncedSearch && department === 'ALL' && academicYear === 'ALL') {
        fetchPortalInterns({ status: 'ALL' })
          .then((allRes) => {
            if (Array.isArray(allRes)) {
              setAllUnfilteredInterns(allRes);
            }
          })
          .catch(() => {});
      }

      setKnownDepartments((prev) => {
        const merged = new Set(prev);
        list.forEach((i) => {
          if (i.department && i.department.trim()) merged.add(i.department.trim());
        });
        return Array.from(merged).sort();
      });
      setKnownAcademicYears((prev) => {
        const merged = new Set([...ACADEMIC_YEAR_OPTIONS, ...prev]);
        list.forEach((i) => {
          if (i.academicYear && i.academicYear.trim()) merged.add(i.academicYear.trim());
        });
        return Array.from(merged);
      });
      setKnownWorkModes((prev) => {
        const merged = new Set(prev);
        list.forEach((i) => {
          if (i.workMode && i.workMode.trim()) merged.add(i.workMode.trim());
        });
        return Array.from(merged);
      });
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load interns', 'Load Error');
    } finally {
      setIsLoading(false);
    }
  }, [debouncedSearch, department, academicYear, statusTab, toast]);

  useEffect(() => {
    loadInterns();
  }, [loadInterns]);

  useEffect(() => {
    setPage(0);
  }, [debouncedSearch, department, academicYear, workMode, statusTab]);

  // Summary counters from unfiltered snapshot (or loaded interns)
  const summaryCounts = useMemo(() => {
    const base = allUnfilteredInterns.length > 0 ? allUnfilteredInterns : interns;
    const total = base.length;
    const active = base.filter((e) => e.status === 'Active').length;
    const presentToday = base.filter(
      (e) =>
        e.todayAttendanceStatus === 'Present' ||
        e.todayAttendanceStatus === 'Late' ||
        e.todayAttendanceStatus === 'Early'
    ).length;
    const workingNow = base.filter((e) => e.workStatus === 'Working').length;
    const onLeave = base.filter((e) => e.status === 'On Leave').length;
    const completed = base.filter((e) => e.status === 'Completed').length;
    const inactive = base.filter((e) => e.status === 'Inactive').length;
    const suspended = base.filter((e) => e.status === 'Suspended').length;
    return { total, active, presentToday, workingNow, onLeave, completed, inactive, suspended };
  }, [allUnfilteredInterns, interns]);

  const filteredInterns = useMemo(() => {
    return interns.filter((i) => {
      if (statusTab === 'Active' && i.status !== 'Active') {
        return false;
      }
      if (statusTab === 'active_pool' && i.status !== 'Active' && i.status !== 'On Leave') {
        return false;
      }
      if (
        statusTab === 'Present' &&
        i.todayAttendanceStatus !== 'Present' &&
        i.todayAttendanceStatus !== 'Late' &&
        i.todayAttendanceStatus !== 'Early'
      ) {
        return false;
      }
      if (statusTab === 'Working' && i.workStatus !== 'Working') {
        return false;
      }
      if (workMode !== 'ALL' && (i.workMode || 'Onsite').trim().toLowerCase() !== workMode.toLowerCase()) {
        return false;
      }
      return true;
    });
  }, [interns, statusTab, workMode]);

  const totalElements = filteredInterns.length;
  const totalPages = Math.max(1, Math.ceil(totalElements / pageSize));
  const pagedInterns = useMemo(() => {
    const start = page * pageSize;
    return filteredInterns.slice(start, start + pageSize);
  }, [filteredInterns, page, pageSize]);

  const activeFilterCount = [
    department !== 'ALL' ? department : '',
    academicYear !== 'ALL' ? academicYear : '',
    workMode !== 'ALL' ? workMode : '',
    statusTab !== 'Active' ? statusTab : '',
  ].filter(Boolean).length;

  const hasActiveFilters = search.trim() !== '' || activeFilterCount > 0;

  const handleResetFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setDepartment('ALL');
    setAcademicYear('ALL');
    setWorkMode('ALL');
    setStatusTab('Active');
    setPage(0);
  };

  const handleOpenInternModal = async (intern: CollegeInternDTO) => {
    setSelectedIntern(intern);
    setIsLoadingDetail(true);
    try {
      const fresh = await fetchPortalInternById(intern.id);
      setSelectedIntern(fresh);
    } catch {
      // Keep list snapshot if detail fetch fails
    } finally {
      setIsLoadingDetail(false);
    }
  };

  useEffect(() => {
    if (!selectedIntern) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedIntern(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [selectedIntern]);

  const getAttendancePctClass = (pct?: number) => {
    const val = Number(pct ?? 0);
    if (val >= 75) return 'text-emerald-600 dark:text-emerald-400';
    if (val >= 60) return 'text-amber-600 dark:text-amber-400';
    return 'text-rose-600 dark:text-rose-400';
  };

  const canKanban = hasCollegeModuleAccess(user, 'college-kanban');
  const canDailyUpdates = hasCollegeModuleAccess(user, 'college-daily-updates');
  const canAttendance = hasCollegeModuleAccess(user, 'college-attendance');

  const summaryCards = [
    {
      id: 'all',
      title: 'Total Interns',
      value: summaryCounts.total,
      subtitle: 'All interns from this college',
      icon: Users,
      color: 'text-slate-700 dark:text-slate-200',
      bgColor: 'bg-slate-100 dark:bg-slate-800/80',
      filterKey: 'ALL',
    },
    {
      id: 'active',
      title: 'Active Interns',
      value: summaryCounts.active,
      subtitle: `${Math.round((summaryCounts.active / (summaryCounts.total || 1)) * 100)}% currently active`,
      icon: UserCheck,
      color: 'text-emerald-600 dark:text-emerald-400',
      bgColor: 'bg-emerald-50 dark:bg-emerald-950/40',
      filterKey: 'Active',
    },
    {
      id: 'present',
      title: 'Present Today',
      value: summaryCounts.presentToday,
      subtitle: 'Logged in today',
      icon: CalendarCheck,
      color: 'text-blue-600 dark:text-blue-400',
      bgColor: 'bg-blue-50 dark:bg-blue-950/40',
      filterKey: 'Present',
    },
    {
      id: 'working',
      title: 'Currently Working',
      value: summaryCounts.workingNow,
      subtitle: 'Working online now',
      icon: Clock,
      color: 'text-indigo-600 dark:text-indigo-400',
      bgColor: 'bg-indigo-50 dark:bg-indigo-950/40',
      filterKey: 'Working',
    },
    {
      id: 'inactive',
      title: 'Inactive',
      value: summaryCounts.inactive,
      subtitle: 'Completed or inactive',
      icon: UserX,
      color: 'text-rose-600 dark:text-rose-400',
      bgColor: 'bg-rose-50 dark:bg-rose-950/40',
      filterKey: 'Inactive',
    },
  ];

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="Interns"
        description={`View interns from ${user?.collegeName || 'your college'} at TechnoKraft Services.`}
        breadcrumbs={[{ label: 'College Portal' }, { label: 'Interns' }]}
        actions={
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono font-semibold px-2.5 py-1 rounded-full bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300">
              {totalElements} Interns
            </span>
            <button
              type="button"
              onClick={loadInterns}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer shadow-2xs"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-[#5B4DB7]' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        }
      />

      {/* 5 Summary Cards (EmployeeSummaryCards Pattern) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          const isSelected = statusTab === card.filterKey;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => setStatusTab(card.filterKey === statusTab ? 'Active' : card.filterKey)}
              className={`p-4 rounded-xl border text-left transition-all cursor-pointer bg-white dark:bg-slate-900 shadow-2xs ${
                isSelected
                  ? 'border-[#5B4DB7] ring-2 ring-[#5B4DB7]/20'
                  : 'border-slate-200 dark:border-slate-800 hover:border-purple-300 dark:hover:border-purple-800/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                  {card.title}
                </span>
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${card.bgColor}`}>
                  <Icon className={`w-4 h-4 ${card.color}`} />
                </div>
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white font-mono">
                {card.value}
              </div>
              <p className="mt-0.5 text-[10px] text-slate-400 truncate">{card.subtitle}</p>
            </button>
          );
        })}
      </div>

      {/* Status Quick Tabs (EmployeeListPage Pattern) */}
      <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-200 dark:border-slate-700 overflow-x-auto w-fit max-w-full">
        <button
          type="button"
          onClick={() => setStatusTab('Active')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
            statusTab === 'Active'
              ? 'bg-white dark:bg-slate-900 text-purple-700 dark:text-purple-300 shadow-xs ring-1 ring-slate-200 dark:ring-slate-700'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          <span>Active Interns</span>
          <span className="px-1.5 py-0.2 rounded-full bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 text-[10px]">
            {summaryCounts.active}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setStatusTab('ALL')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
            statusTab === 'ALL'
              ? 'bg-white dark:bg-slate-900 text-purple-700 dark:text-purple-300 shadow-xs ring-1 ring-slate-200 dark:ring-slate-700'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          <span>All Interns</span>
          <span className="px-1.5 py-0.2 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 text-[10px]">
            {summaryCounts.total}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setStatusTab('On Leave')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
            statusTab === 'On Leave'
              ? 'bg-white dark:bg-slate-900 text-purple-700 dark:text-purple-300 shadow-xs ring-1 ring-slate-200 dark:ring-slate-700'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          <span className="w-2 h-2 rounded-full bg-amber-500" />
          <span>On Leave</span>
          <span className="px-1.5 py-0.2 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-[10px]">
            {summaryCounts.onLeave}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setStatusTab('Inactive')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
            statusTab === 'Inactive'
              ? 'bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-300 shadow-xs ring-1 ring-slate-200 dark:ring-slate-700'
              : 'text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400'
          }`}
        >
          <span className="w-2 h-2 rounded-full bg-rose-500" />
          <span>Deactivated / Inactive</span>
          <span className="px-1.5 py-0.2 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[10px]">
            {summaryCounts.inactive}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setStatusTab('Completed')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
            statusTab === 'Completed'
              ? 'bg-white dark:bg-slate-900 text-sky-700 dark:text-sky-300 shadow-xs ring-1 ring-slate-200 dark:ring-slate-700'
              : 'text-slate-600 dark:text-slate-400 hover:text-sky-700 dark:hover:text-sky-300'
          }`}
        >
          <span className="w-2 h-2 rounded-full bg-sky-500" />
          <span>Completed</span>
          <span className="px-1.5 py-0.2 rounded-full bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 text-[10px]">
            {summaryCounts.completed}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setStatusTab('Suspended')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
            statusTab === 'Suspended'
              ? 'bg-white dark:bg-slate-900 text-purple-700 dark:text-purple-300 shadow-xs ring-1 ring-slate-200 dark:ring-slate-700'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          <span className="w-2 h-2 rounded-full bg-slate-400" />
          <span>Suspended</span>
          <span className="px-1.5 py-0.2 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 text-[10px]">
            {summaryCounts.suspended}
          </span>
        </button>
      </div>

      {/* Toolbar (EmployeeToolbar Pattern: Search + List/Grid Toggle + Filter Drawer Toggle) */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search interns by name, email, code, role..."
            className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-9 pr-8 py-2.5 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50 transition-all"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5 rounded cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Desktop Table / Card Grid Toggle */}
          <div className="hidden sm:flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-xl border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              title="Table view"
              className={`p-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-white dark:bg-slate-900 text-purple-700 dark:text-purple-300 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              title="Grid view"
              className={`p-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                viewMode === 'cards'
                  ? 'bg-white dark:bg-slate-900 text-purple-700 dark:text-purple-300 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowFilters(!showFilters)}
            className={`inline-flex items-center gap-2 text-xs font-medium px-3 py-2 rounded-xl border transition-all cursor-pointer ${
              showFilters || activeFilterCount > 0
                ? 'border-purple-300 dark:border-purple-600/60 bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 ring-2 ring-purple-500/20'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Filter className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="w-4 h-4 rounded-full bg-purple-600 text-white text-[10px] font-bold flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </button>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Filter Panel */}
      {showFilters && (
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 shadow-xs animate-in fade-in duration-150">
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
              Department
            </label>
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-slate-700 dark:text-slate-200 outline-none"
            >
              <option value="ALL">All Departments</option>
              {knownDepartments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
              Academic Year
            </label>
            <select
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-slate-700 dark:text-slate-200 outline-none"
            >
              <option value="ALL">All Academic Years</option>
              {knownAcademicYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
              Work Mode
            </label>
            <select
              value={workMode}
              onChange={(e) => setWorkMode(e.target.value)}
              className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-slate-700 dark:text-slate-200 outline-none"
            >
              <option value="ALL">All Work Modes</option>
              {knownWorkModes.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
              Account Status
            </label>
            <select
              value={statusTab}
              onChange={(e) => setStatusTab(e.target.value)}
              className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-slate-700 dark:text-slate-200 outline-none"
            >
              <option value="Active">Active Interns (Default)</option>
              <option value="active_pool">Active &amp; On Leave</option>
              <option value="On Leave">On Leave</option>
              <option value="Completed">Completed</option>
              <option value="Inactive">Inactive</option>
              <option value="Suspended">Suspended</option>
              <option value="ALL">All Interns</option>
            </select>
          </div>
        </div>
      )}

      {/* Loading / Empty / Data Views */}
      {isLoading ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-16 text-center text-xs text-slate-500 dark:text-slate-400">
          <Loader2 className="w-8 h-8 text-[#5B4DB7] animate-spin mx-auto mb-2" />
          <p className="font-semibold text-slate-800 dark:text-slate-100 text-sm">
            Loading Interns...
          </p>
        </div>
      ) : pagedInterns.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center shadow-xs">
          <div className="w-16 h-16 rounded-2xl bg-purple-50 dark:bg-purple-950/60 border border-purple-200 dark:border-purple-800 flex items-center justify-center mx-auto mb-4">
            {hasActiveFilters ? (
              <SearchX className="w-8 h-8 text-amber-500" />
            ) : (
              <Users className="w-8 h-8 text-[#5B4DB7] dark:text-purple-400" />
            )}
          </div>
          <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
            {hasActiveFilters ? 'No Matching Interns Found' : 'No Interns Found'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
            {hasActiveFilters
              ? 'No interns match your selected filters. Reset filters to see all interns.'
              : 'Interns added under this college will appear here automatically.'}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#5B4DB7] text-white text-xs font-semibold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset All Filters</span>
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop Table View (EmployeeTable Pattern) */}
          {viewMode === 'table' && (
            <div className="hidden lg:block overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
              <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
                <thead className="bg-slate-50/80 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="py-3 px-4">Intern</th>
                    <th className="py-3 px-3">Intern ID</th>
                    <th className="py-3 px-3">Department &amp; Year</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3">Today&apos;s Attendance</th>
                    <th className="py-3 px-3">Current Activity</th>
                    <th className="py-3 px-3">Attendance %</th>
                    <th className="py-3 px-3">Task Progress</th>
                    <th className="py-3 px-4 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {pagedInterns.map((intern) => (
                    <tr
                      key={intern.id}
                      onClick={() => handleOpenInternModal(intern)}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                    >
                      <td className="py-3.5 px-4 max-w-[220px]">
                        <div className="flex items-center gap-3 min-w-0">
                          <EmployeeAvatar name={intern.name} avatar={intern.avatar} email={intern.email} size="md" />
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 dark:text-white truncate">
                              <TruncatedTextCell text={intern.name} maxWords={15} showInlineViewButton={false} />
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              <TruncatedTextCell
                                text={intern.email || intern.role}
                                maxWords={15}
                                showInlineViewButton={false}
                              />
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap font-mono font-semibold text-slate-700 dark:text-slate-200">
                        {intern.employeeCode}
                      </td>
                      <td className="py-3.5 px-3 max-w-[190px]">
                        <div className="font-medium text-slate-800 dark:text-slate-200">
                          <TruncatedTextCell
                            text={intern.department}
                            maxWords={15}
                            onViewDetails={() => handleOpenInternModal(intern)}
                          />
                        </div>
                        <div className="text-[11px] text-[#5B4DB7] dark:text-purple-400 truncate">
                          {intern.academicYear || '—'} • {intern.workMode || 'Onsite'}
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        <EmployeeStatusBadge status={intern.status || 'Active'} size="sm" />
                      </td>
                      <td className="py-3.5 px-3">
                        <AttendanceStatusBadge status={intern.todayAttendanceStatus || 'Absent'} size="sm" />
                        <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                          {intern.shiftStartTime && intern.shiftEndTime
                            ? `${intern.shiftStartTime} – ${intern.shiftEndTime}`
                            : '10:00 AM – 04:00 PM'}
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        <WorkStatusBadge status={intern.workStatus || 'Offline'} size="sm" />
                      </td>
                      <td className="py-3.5 px-3 text-[11px] space-y-0.5 font-mono">
                        <div>
                          Present: <strong className={getAttendancePctClass(intern.presentOnlyPercentage)}>{intern.presentOnlyPercentage ?? 0}%</strong>
                        </div>
                        <div>
                          Overall: <strong className={getAttendancePctClass(intern.presentPlusLeavePlusLatePercentage)}>{intern.presentPlusLeavePlusLatePercentage ?? 0}%</strong>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 min-w-[140px]">
                        <div className="flex items-center justify-between text-[11px] mb-1">
                          <span>{intern.completedTasks}/{intern.totalTasks} tasks</span>
                          <span className="font-bold text-[#5B4DB7] font-mono">{intern.progressPercentage}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#5B4DB7] rounded-full"
                            style={{ width: `${Math.min(100, intern.progressPercentage || 0)}%` }}
                          />
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenInternModal(intern);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-purple-50 dark:bg-purple-950/60 hover:bg-purple-100 text-[#5B4DB7] dark:text-purple-300 text-xs font-semibold cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Grid Cards View (shown on desktop if cards viewMode selected, always on mobile/tablet) */}
          <div className={`grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 ${viewMode === 'table' ? 'lg:hidden' : ''}`}>
            {pagedInterns.map((intern) => (
              <div
                key={intern.id}
                onClick={() => handleOpenInternModal(intern)}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs hover:border-purple-300 dark:hover:border-purple-800/60 transition-all cursor-pointer flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <EmployeeAvatar name={intern.name} avatar={intern.avatar} email={intern.email} size="md" />
                    <div className="min-w-0">
                      <h4 className="font-semibold text-sm text-slate-900 dark:text-white truncate">{intern.name}</h4>
                      <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                        {intern.employeeCode} • {intern.role}
                      </p>
                    </div>
                  </div>
                  <EmployeeStatusBadge status={intern.status || 'Active'} size="sm" />
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <AttendanceStatusBadge status={intern.todayAttendanceStatus || 'Absent'} size="sm" />
                  <WorkStatusBadge status={intern.workStatus || 'Offline'} size="sm" />
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <span className="text-[10px] text-slate-400 block">Department</span>
                    <span className="font-medium">{intern.department || '—'}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Academic Year</span>
                    <span className="font-medium text-[#5B4DB7] dark:text-purple-400">{intern.academicYear || '—'}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Attendance %</span>
                    <strong className={`font-mono ${getAttendancePctClass(intern.presentPlusLeavePlusLatePercentage)}`}>
                      {intern.presentPlusLeavePlusLatePercentage ?? 0}%
                    </strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Task Progress</span>
                    <strong className="font-mono">{intern.completedTasks}/{intern.totalTasks} ({intern.progressPercentage}%)</strong>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <ServerPaginationBar
            page={page}
            pageSize={pageSize}
            totalElements={totalElements}
            totalPages={totalPages}
            itemLabel="interns"
            isLoading={isLoading}
            onPageChange={setPage}
            onPageSizeChange={(sz) => {
              setPageSize(sz);
              setPage(0);
            }}
          />
        </>
      )}

      {/* Intern Profile Overview Modal (Centered 80-90vh/vw matching EmployeeOverview without mutating actions) */}
      {selectedIntern &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
            onClick={(e) => {
              if (e.target === e.currentTarget) setSelectedIntern(null);
            }}
            role="dialog"
            aria-modal="true"
            aria-label={`Intern profile ${selectedIntern.name}`}
          >
            <div className="w-[94vw] max-w-4xl max-h-[88vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
              <div className="px-5 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-950/60 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <EmployeeAvatar
                    name={selectedIntern.name}
                    avatar={selectedIntern.avatar}
                    email={selectedIntern.email}
                    size="lg"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
                        {selectedIntern.name}
                      </h2>
                      <EmployeeStatusBadge status={selectedIntern.status || 'Active'} size="sm" />
                      {isLoadingDetail && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#5B4DB7]" />}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono truncate">
                      {selectedIntern.employeeCode} • {selectedIntern.role} • {selectedIntern.collegeName}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedIntern(null)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                  <span>Close</span>
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
                <div className="flex flex-wrap items-center gap-2">
                  <AttendanceStatusBadge status={selectedIntern.todayAttendanceStatus || 'Absent'} />
                  <WorkStatusBadge status={selectedIntern.workStatus || 'Offline'} />
                  {selectedIntern.academicYear && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-50 text-[#5B4DB7] border border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800">
                      <GraduationCap className="w-3.5 h-3.5" />
                      {selectedIntern.academicYear}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
                    <Briefcase className="w-3.5 h-3.5" />
                    {selectedIntern.workMode || 'Onsite'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  <InfoTile label="Intern ID" value={selectedIntern.employeeCode} mono />
                  <InfoTile label="College / Institute" value={selectedIntern.collegeName || '—'} />
                  <InfoTile label="Department / Branch" value={selectedIntern.department || '—'} />
                  <InfoTile label="Internship Role" value={selectedIntern.role || 'Intern'} />
                  <InfoTile label="Reporting Manager / Mentor" value={selectedIntern.reportingManager || '—'} />
                  <InfoTile
                    label="Official Email"
                    value={selectedIntern.email || '—'}
                    icon={<Mail className="w-3 h-3 text-slate-400" />}
                  />
                  <InfoTile
                    label="Contact Phone"
                    value={selectedIntern.phone || '—'}
                    icon={<Phone className="w-3 h-3 text-slate-400" />}
                  />
                  <InfoTile
                    label="Internship Tenure"
                    value={`${selectedIntern.joiningDate || '—'}${selectedIntern.internshipEndDate ? ` → ${selectedIntern.internshipEndDate}` : ''}`}
                    mono
                  />
                  <InfoTile
                    label="Shift Timing"
                    value={
                      selectedIntern.shiftStartTime && selectedIntern.shiftEndTime
                        ? `${selectedIntern.shiftStartTime} – ${selectedIntern.shiftEndTime}`
                        : '10:00 AM – 04:00 PM'
                    }
                    mono
                  />
                  <InfoTile
                    label="Working / Break Today"
                    value={`${selectedIntern.todayWorkingTime || '0h 00m'} (Break: ${selectedIntern.todayBreakTime || '0m'})`}
                  />
                  <InfoTile
                    label="Task Completion"
                    value={`${selectedIntern.completedTasks} / ${selectedIntern.totalTasks} (${selectedIntern.progressPercentage}%)`}
                  />
                </div>

                <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Attendance Percentage Breakdown (Joining Date &rarr; Today)
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                      <span className="text-[11px] text-slate-500 block">Present Only</span>
                      <span className="text-xl font-bold font-mono text-emerald-600">
                        {selectedIntern.presentOnlyPercentage ?? 0}%
                      </span>
                    </div>
                    <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                      <span className="text-[11px] text-slate-500 block">Present + Leave</span>
                      <span className="text-xl font-bold font-mono text-indigo-600">
                        {selectedIntern.presentPlusLeavePercentage ?? 0}%
                      </span>
                    </div>
                    <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                      <span className="text-[11px] text-slate-500 block">Present + Leave + Late</span>
                      <span className="text-xl font-bold font-mono text-[#5B4DB7]">
                        {selectedIntern.presentPlusLeavePlusLatePercentage ?? 0}%
                      </span>
                    </div>
                  </div>
                </div>

                {(canKanban || canDailyUpdates || canAttendance) && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {canKanban && (
                      <Link
                        to={`/college/kanban?internId=${selectedIntern.id}`}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-purple-50 dark:bg-purple-950/50 border border-purple-200 dark:border-purple-800 text-xs font-semibold text-[#5B4DB7] dark:text-purple-300 hover:bg-purple-100 dark:hover:bg-purple-900/50"
                      >
                        <Kanban className="w-3.5 h-3.5" />
                        <span>View Intern Kanban Tasks</span>
                      </Link>
                    )}
                    {canDailyUpdates && (
                      <Link
                        to={`/college/daily-updates?internId=${selectedIntern.id}`}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 text-xs font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/40"
                      >
                        <ClipboardCheck className="w-3.5 h-3.5" />
                        <span>View Daily Task Updates</span>
                      </Link>
                    )}
                    {canAttendance && (
                      <Link
                        to={`/college/attendance?internId=${selectedIntern.id}`}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/40"
                      >
                        <Calendar className="w-3.5 h-3.5" />
                        <span>View Attendance Logs</span>
                      </Link>
                    )}
                  </div>
                )}
              </div>

              <div className="px-5 sm:px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex justify-end shrink-0">
                <button
                  type="button"
                  onClick={() => setSelectedIntern(null)}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Close</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

const InfoTile: React.FC<{ label: string; value: string; mono?: boolean; icon?: React.ReactNode }> = ({
  label,
  value,
  mono,
  icon,
}) => (
  <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
    <span className="text-[11px] text-slate-400 flex items-center gap-1 mb-0.5">
      {icon}
      {label}
    </span>
    <span className={`text-xs font-semibold text-slate-900 dark:text-white break-words ${mono ? 'font-mono' : ''}`}>
      {value}
    </span>
  </div>
);
