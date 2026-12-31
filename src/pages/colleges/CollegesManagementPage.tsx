import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  GraduationCap,
  Building2,
  Users,
  ShieldCheck,
  Plus,
  Search,
  RefreshCw,
  Edit2,
  Trash2,
  Lock,
  Unlock,
  KeyRound,
  LogOut,
  Power,
  Eye,
  EyeOff,
  X,
  Loader2,
  UserCog,
  Sparkles,
  Info,
  AlertCircle,
  FileText,
  Globe,
  Phone,
  Mail,
  MapPin,
  MoreVertical,
  ArrowUpDown,
  ChevronUp,
  ChevronDown,
  RotateCcw,
  Copy,
  Check,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { TruncatedTextCell } from '../../components/common/TruncatedTextCell';
import {
  CollegeDTO,
  CollegeSummaryDTO,
  CollegeUserDTO,
  CollegeInternDTO,
  CollegeRequestPayload,
  CollegeUserRequestPayload,
  COLLEGE_TYPE_OPTIONS,
  COLLEGE_USER_DESIGNATIONS,
  COLLEGE_SIDEBAR_MODULE_OPTIONS,
  getDefaultCollegeModulesForDesignation,
  buildCollegeCodePrefix,
  generateAutoCollegeCode,
} from '../../types/college';
import {
  fetchCollegeSummary,
  fetchAllColleges,
  fetchCollegeOptions,
  createCollege,
  updateCollege,
  updateCollegeStatus,
  deleteCollege,
  fetchAllCollegeUsers,
  createCollegeUser,
  updateCollegeUser,
  updateCollegeUsername,
  resetCollegeUserPassword,
  toggleCollegeUserLock,
  updateCollegeUserStatus,
  forceLogoutCollegeUser,
  deleteCollegeUser,
  fetchMappedInternsForAdmin,
  fetchCollegeAuditLogs,
} from '../../services/collegeService';
import { useToast } from '../../context/ToastContext';
import { CollegeSearchSelect } from '../../components/common/CollegeSearchSelect';
import { ServerPaginationBar } from '../../components/common/ServerPaginationBar';

type ActiveTab = 'colleges' | 'users' | 'audit';
type CollegeSortField = 'collegeName' | 'collegeCode' | 'collegeType' | 'city' | 'status' | 'createdAt';
type UserSortField = 'fullName' | 'collegeName' | 'username' | 'workStatus' | 'lastLoginAt' | 'status';

function useDebouncedValue<T>(value: T, delayMs = 300): [T, boolean] {
  const [debounced, setDebounced] = useState<T>(value);
  const [isDebouncing, setIsDebouncing] = useState(false);

  useEffect(() => {
    if (value === debounced) {
      setIsDebouncing(false);
      return;
    }
    setIsDebouncing(true);
    const timer = setTimeout(() => {
      setDebounced(value);
      setIsDebouncing(false);
    }, delayMs);
    return () => clearTimeout(timer);
  }, [value, debounced, delayMs]);

  return [debounced, isDebouncing];
}

interface FloatingMenuState {
  type: 'college' | 'user';
  record: any;
  top: number;
  right: number;
}

export const CollegesManagementPage: React.FC = () => {
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState<ActiveTab>('colleges');
  const [summary, setSummary] = useState<CollegeSummaryDTO | null>(null);

  // Tab 1: Colleges Directory server pagination, sorting & debounced search
  const [colleges, setColleges] = useState<CollegeDTO[]>([]);
  const [knownCollegeCodes, setKnownCollegeCodes] = useState<string[]>([]);
  const [isCollegesLoading, setIsCollegesLoading] = useState(true);
  const [collegeSearchInput, setCollegeSearchInput] = useState('');
  const [debouncedCollegeSearch, isCollegeDebouncing] = useDebouncedValue(collegeSearchInput, 300);
  const [collegeTypeFilter, setCollegeTypeFilter] = useState('ALL');
  const [collegeStatusFilter, setCollegeStatusFilter] = useState('ALL');
  const [collegePage, setCollegePage] = useState(0);
  const [collegePageSize, setCollegePageSize] = useState(25);
  const [collegeTotalElements, setCollegeTotalElements] = useState(0);
  const [collegeTotalPages, setCollegeTotalPages] = useState(1);
  const [collegeSortBy, setCollegeSortBy] = useState<CollegeSortField>('collegeName');
  const [collegeSortDir, setCollegeSortDir] = useState<'asc' | 'desc'>('asc');

  // Tab 2: Authority Login Accounts server pagination, sorting & debounced search
  const [users, setUsers] = useState<CollegeUserDTO[]>([]);
  const [isUsersLoading, setIsUsersLoading] = useState(true);
  const [selectedCollegeIdForUsers, setSelectedCollegeIdForUsers] = useState<number | ''>('');
  const [userSearchInput, setUserSearchInput] = useState('');
  const [debouncedUserSearch, isUserDebouncing] = useDebouncedValue(userSearchInput, 300);
  const [userStatusFilter, setUserStatusFilter] = useState('ALL');
  const [userWorkStatusFilter, setUserWorkStatusFilter] = useState('ALL');
  const [userPage, setUserPage] = useState(0);
  const [userPageSize, setUserPageSize] = useState(25);
  const [userTotalElements, setUserTotalElements] = useState(0);
  const [userTotalPages, setUserTotalPages] = useState(1);
  const [userSortBy, setUserSortBy] = useState<UserSortField>('fullName');
  const [userSortDir, setUserSortDir] = useState<'asc' | 'desc'>('asc');

  // Tab 3: College Audit Logs server pagination & debounced search
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [auditPage, setAuditPage] = useState(0);
  const [auditPageSize, setAuditPageSize] = useState(25);
  const [auditTotalPages, setAuditTotalPages] = useState(1);
  const [auditTotalElements, setAuditTotalElements] = useState(0);
  const [auditSearchInput, setAuditSearchInput] = useState('');
  const [debouncedAuditSearch, isAuditDebouncing] = useDebouncedValue(auditSearchInput, 300);
  const [auditModuleFilter, setAuditModuleFilter] = useState('all');
  const [auditActionFilter, setAuditActionFilter] = useState('all');
  const [isAuditLoading, setIsAuditLoading] = useState(false);
  const [inspectedAuditLog, setInspectedAuditLog] = useState<any | null>(null);
  const [copiedAuditJson, setCopiedAuditJson] = useState(false);

  // Floating Action Group Dropdown state
  const [floatingMenu, setFloatingMenu] = useState<FloatingMenuState | null>(null);

  // Modals
  const [collegeModalOpen, setCollegeModalOpen] = useState(false);
  const [collegeModalMode, setCollegeModalMode] = useState<'create' | 'edit' | 'view'>('create');
  const [editingCollege, setEditingCollege] = useState<CollegeDTO | null>(null);

  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<CollegeUserDTO | null>(null);
  const [viewingUser, setViewingUser] = useState<CollegeUserDTO | null>(null);
  const [targetCollegeForUser, setTargetCollegeForUser] = useState<number | ''>('');
  const [lockedCollegeForUser, setLockedCollegeForUser] = useState<{
    id: number;
    name?: string;
    code?: string;
  } | null>(null);

  // Mapped Interns Modal with server-side pagination & debounced search
  const [internsModalCollege, setInternsModalCollege] = useState<CollegeDTO | null>(null);
  const [mappedInterns, setMappedInterns] = useState<CollegeInternDTO[]>([]);
  const [isInternsLoading, setIsInternsLoading] = useState(false);
  const [internsSearchInput, setInternsSearchInput] = useState('');
  const [debouncedInternsSearch, isInternsDebouncing] = useDebouncedValue(internsSearchInput, 300);
  const [internsPage, setInternsPage] = useState(0);
  const [internsPageSize, setInternsPageSize] = useState(12);
  const [internsTotalElements, setInternsTotalElements] = useState(0);
  const [internsTotalPages, setInternsTotalPages] = useState(1);

  const [resetPwdUser, setResetPwdUser] = useState<CollegeUserDTO | null>(null);
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [forceResetFlag, setForceResetFlag] = useState(false);

  const [editUsernameUser, setEditUsernameUser] = useState<CollegeUserDTO | null>(null);
  const [newUsernameInput, setNewUsernameInput] = useState('');

  const [actionBusy, setActionBusy] = useState(false);

  // ==================== DATA LOADERS ====================

  const loadSummaryAndCodes = useCallback(async () => {
    try {
      const [sumData, opts] = await Promise.all([
        fetchCollegeSummary(),
        fetchCollegeOptions({ includeInternal: true, limit: 100 }),
      ]);
      setSummary(sumData);
      setKnownCollegeCodes(opts.map((o) => o.collegeCode).filter(Boolean));
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load college KPI summary', 'Load Failed');
    }
  }, [toast]);

  const loadColleges = useCallback(async () => {
    setIsCollegesLoading(true);
    try {
      const res = await fetchAllColleges({
        search: debouncedCollegeSearch.trim() || undefined,
        collegeType: collegeTypeFilter !== 'ALL' ? collegeTypeFilter : undefined,
        status: collegeStatusFilter !== 'ALL' ? collegeStatusFilter : undefined,
        page: collegePage,
        size: collegePageSize,
        sortBy: collegeSortBy,
        sortDirection: collegeSortDir,
      });
      setColleges(res.content);
      setCollegeTotalElements(res.totalElements);
      setCollegeTotalPages(res.totalPages);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load partner colleges', 'Load Failed');
    } finally {
      setIsCollegesLoading(false);
    }
  }, [
    debouncedCollegeSearch,
    collegeTypeFilter,
    collegeStatusFilter,
    collegePage,
    collegePageSize,
    collegeSortBy,
    collegeSortDir,
    toast,
  ]);

  const loadUsers = useCallback(async () => {
    setIsUsersLoading(true);
    try {
      const res = await fetchAllCollegeUsers({
        collegeId: selectedCollegeIdForUsers ? Number(selectedCollegeIdForUsers) : undefined,
        search: debouncedUserSearch.trim() || undefined,
        status: userStatusFilter !== 'ALL' ? userStatusFilter : undefined,
        workStatus: userWorkStatusFilter !== 'ALL' ? userWorkStatusFilter : undefined,
        page: userPage,
        size: userPageSize,
        sortBy: userSortBy,
        sortDirection: userSortDir,
      });
      setUsers(res.content);
      setUserTotalElements(res.totalElements);
      setUserTotalPages(res.totalPages);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load college authority accounts', 'Load Failed');
    } finally {
      setIsUsersLoading(false);
    }
  }, [
    selectedCollegeIdForUsers,
    debouncedUserSearch,
    userStatusFilter,
    userWorkStatusFilter,
    userPage,
    userPageSize,
    userSortBy,
    userSortDir,
    toast,
  ]);

  const loadAuditLogs = useCallback(async () => {
    setIsAuditLoading(true);
    try {
      const res = await fetchCollegeAuditLogs({
        search: debouncedAuditSearch.trim() || undefined,
        module: auditModuleFilter !== 'all' ? auditModuleFilter : undefined,
        action: auditActionFilter !== 'all' ? auditActionFilter : undefined,
        page: auditPage,
        size: auditPageSize,
      });
      const content = Array.isArray(res?.content) ? res.content : [];
      const totalElems = res?.page?.totalElements ?? res?.totalElements ?? content.length;
      const totalPgs = Math.max(
        1,
        res?.page?.totalPages ?? res?.totalPages ?? Math.ceil(totalElems / Math.max(1, auditPageSize))
      );
      setAuditLogs(content);
      setAuditTotalElements(totalElems);
      setAuditTotalPages(totalPgs);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load college audit logs', 'Audit Error');
    } finally {
      setIsAuditLoading(false);
    }
  }, [debouncedAuditSearch, auditModuleFilter, auditActionFilter, auditPage, auditPageSize, toast]);

  const loadMappedInterns = useCallback(async () => {
    if (!internsModalCollege) return;
    setIsInternsLoading(true);
    try {
      const res = await fetchMappedInternsForAdmin(internsModalCollege.id, {
        search: debouncedInternsSearch.trim() || undefined,
        page: internsPage,
        size: internsPageSize,
      });
      setMappedInterns(res.content);
      setInternsTotalElements(res.totalElements);
      setInternsTotalPages(res.totalPages);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load interns', 'Error');
      setMappedInterns([]);
      setInternsTotalElements(0);
      setInternsTotalPages(1);
    } finally {
      setIsInternsLoading(false);
    }
  }, [internsModalCollege, debouncedInternsSearch, internsPage, internsPageSize, toast]);

  const refreshAllData = useCallback(async () => {
    await Promise.all([
      loadSummaryAndCodes(),
      loadColleges(),
      loadUsers(),
      activeTab === 'audit' ? loadAuditLogs() : Promise.resolve(),
    ]);
  }, [loadSummaryAndCodes, loadColleges, loadUsers, loadAuditLogs, activeTab]);

  useEffect(() => {
    loadSummaryAndCodes();
  }, [loadSummaryAndCodes]);

  useEffect(() => {
    loadColleges();
  }, [loadColleges]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    if (activeTab === 'audit') {
      loadAuditLogs();
    }
  }, [activeTab, loadAuditLogs]);

  useEffect(() => {
    if (internsModalCollege) {
      loadMappedInterns();
    }
  }, [internsModalCollege, loadMappedInterns]);

  // Reset pages back to 0 when debounced search text changes
  useEffect(() => {
    setCollegePage(0);
  }, [debouncedCollegeSearch]);

  useEffect(() => {
    setUserPage(0);
  }, [debouncedUserSearch]);

  useEffect(() => {
    setAuditPage(0);
  }, [debouncedAuditSearch]);

  useEffect(() => {
    setInternsPage(0);
  }, [debouncedInternsSearch]);

  // Close floating action menu on click outside, scroll, or resize
  useEffect(() => {
    if (!floatingMenu) return;
    const close = () => setFloatingMenu(null);
    window.addEventListener('click', close);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('click', close);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [floatingMenu]);

  const openFloatingActionMenu = (
    type: 'college' | 'user',
    record: any,
    e: React.MouseEvent<HTMLButtonElement>
  ) => {
    e.stopPropagation();
    if (floatingMenu?.type === type && floatingMenu?.record?.id === record?.id) {
      setFloatingMenu(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const estimatedHeight = type === 'college' ? 270 : 310;
    const spaceBelow = window.innerHeight - rect.bottom;
    const top =
      spaceBelow < estimatedHeight && rect.top > estimatedHeight
        ? Math.max(8, rect.top - estimatedHeight - 4)
        : rect.bottom + 4;
    const right = Math.max(12, window.innerWidth - rect.right);
    setFloatingMenu({ type, record, top, right });
  };

  // ==================== HANDLERS ====================

  const handleOpenMappedInterns = (college: CollegeDTO) => {
    setInternsSearchInput('');
    setInternsPage(0);
    setInternsModalCollege(college);
  };

  const openAddUserModalForCollege = (clg: Pick<CollegeDTO, 'id' | 'collegeName' | 'collegeCode'>) => {
    setEditingUser(null);
    setTargetCollegeForUser(clg.id);
    setLockedCollegeForUser({
      id: clg.id,
      name: clg.collegeName,
      code: clg.collegeCode,
    });
    setUserModalOpen(true);
  };

  const handleOpenAddUserFromHeader = () => {
    setEditingUser(null);
    const filteredClg =
      selectedCollegeIdForUsers !== ''
        ? colleges.find((c) => c.id === Number(selectedCollegeIdForUsers) && !c.isInternalDefault)
        : undefined;
    setTargetCollegeForUser(filteredClg ? filteredClg.id : '');
    setLockedCollegeForUser(null);
    setUserModalOpen(true);
  };

  const handleToggleCollegeStatus = async (clg: CollegeDTO) => {
    const nextStatus = clg.status === 'Active' ? 'Inactive' : 'Active';
    try {
      await updateCollegeStatus(clg.id, nextStatus);
      toast.success(`${clg.collegeName} marked ${nextStatus}.`, 'College Updated');
      await Promise.all([loadSummaryAndCodes(), loadColleges()]);
    } catch (err: any) {
      toast.error(err?.message || 'Could not change college status', 'Restricted');
    }
  };

  const handleDeleteCollege = async (clg: CollegeDTO) => {
    if (!window.confirm(`Archive partner college "${clg.collegeName}"?`)) return;
    try {
      await deleteCollege(clg.id);
      toast.success(`${clg.collegeName} archived successfully.`, 'Archived');
      await refreshAllData();
    } catch (err: any) {
      toast.error(err?.message || 'Cannot archive college', 'Restricted');
    }
  };

  const handleToggleUserLock = async (u: CollegeUserDTO) => {
    const lockNext = !u.isAccountLocked;
    try {
      await toggleCollegeUserLock(u.id, lockNext);
      toast.success(
        `${u.fullName} account ${lockNext ? 'locked (active session terminated)' : 'unlocked'}.`,
        lockNext ? 'Account Locked' : 'Account Unlocked'
      );
      await Promise.all([loadSummaryAndCodes(), loadUsers()]);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to toggle lock', 'Error');
    }
  };

  const handleToggleLoginEnabled = async (u: CollegeUserDTO) => {
    const enableNext = !u.loginEnabled;
    try {
      await updateCollegeUserStatus(u.id, u.status, enableNext);
      toast.success(
        `Portal login ${enableNext ? 'enabled' : 'disabled'} for ${u.fullName}.`,
        'Access Updated'
      );
      await Promise.all([loadSummaryAndCodes(), loadUsers()]);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update login access', 'Error');
    }
  };

  const handleForceLogout = async (u: CollegeUserDTO) => {
    try {
      await forceLogoutCollegeUser(u.id);
      toast.success(`${u.fullName} has been forcefully logged out.`, 'Session Terminated');
      await Promise.all([loadSummaryAndCodes(), loadUsers()]);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to terminate session', 'Error');
    }
  };

  const handleDeleteUser = async (u: CollegeUserDTO) => {
    if (!window.confirm(`Archive college user "${u.fullName} (${u.username})"?`)) return;
    try {
      await deleteCollegeUser(u.id);
      toast.success('College user archived and sessions invalidated.', 'Deleted');
      await Promise.all([loadSummaryAndCodes(), loadColleges(), loadUsers()]);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to delete user', 'Error');
    }
  };

  const handleConfirmResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetPwdUser) return;
    if (newPasswordInput.trim().length < 6) {
      toast.warning('Password must be at least 6 characters.', 'Validation');
      return;
    }
    setActionBusy(true);
    try {
      await resetCollegeUserPassword(resetPwdUser.id, newPasswordInput.trim(), forceResetFlag);
      toast.success(
        `Password updated for ${resetPwdUser.fullName}. Existing portal sessions terminated.`,
        'Password Reset'
      );
      setResetPwdUser(null);
      setNewPasswordInput('');
      loadUsers();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to reset password', 'Error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleConfirmEditUsername = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUsernameUser) return;
    if (newUsernameInput.trim().length < 3) {
      toast.warning('Username must be at least 3 characters.', 'Validation');
      return;
    }
    setActionBusy(true);
    try {
      await updateCollegeUsername(editUsernameUser.id, newUsernameInput.trim().toLowerCase());
      toast.success(`Username updated to "${newUsernameInput.trim().toLowerCase()}".`, 'Username Updated');
      setEditUsernameUser(null);
      setNewUsernameInput('');
      loadUsers();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update username', 'Error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleCollegeSort = (field: CollegeSortField) => {
    if (collegeSortBy === field) {
      setCollegeSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setCollegeSortBy(field);
      setCollegeSortDir('asc');
    }
    setCollegePage(0);
  };

  const handleUserSort = (field: UserSortField) => {
    if (userSortBy === field) {
      setUserSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setUserSortBy(field);
      setUserSortDir('asc');
    }
    setUserPage(0);
  };

  const renderSortIcon = (currentField: string, targetField: string, dir: 'asc' | 'desc') => {
    if (currentField !== targetField) {
      return <ArrowUpDown className="w-3 h-3 text-slate-400 opacity-60" />;
    }
    return dir === 'asc' ? (
      <ChevronUp className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
    ) : (
      <ChevronDown className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
    );
  };

  const generateRandomPassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#';
    let pwd = '';
    for (let i = 0; i < 10; i++) {
      pwd += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return pwd;
  };

  const hasCollegeFilters = Boolean(
    collegeSearchInput.trim() || collegeTypeFilter !== 'ALL' || collegeStatusFilter !== 'ALL'
  );
  const hasUserFilters = Boolean(
    userSearchInput.trim() ||
      selectedCollegeIdForUsers !== '' ||
      userStatusFilter !== 'ALL' ||
      userWorkStatusFilter !== 'ALL'
  );
  const hasAuditFilters = Boolean(
    auditSearchInput.trim() || auditModuleFilter !== 'all' || auditActionFilter !== 'all'
  );

  const isAnyLoading = isCollegesLoading || isUsersLoading || isAuditLoading;

  return (
    <div className="space-y-6 pb-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              Colleges &amp; Authority Accounts
            </h1>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-[#5B4DB7] dark:bg-purple-950 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
              <ShieldCheck className="w-3 h-3" />
              Partner Portal Control
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Manage partner colleges, create HOD / Principal / CR / Monitor login accounts, monitor live portal sessions, and view interns.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => refreshAllData()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isAnyLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleOpenAddUserFromHeader}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-purple-300 dark:border-purple-700 bg-purple-50 dark:bg-purple-950/40 text-xs font-semibold text-[#5B4DB7] dark:text-purple-300 hover:bg-purple-100 dark:hover:bg-purple-900/50 cursor-pointer"
          >
            <UserCog className="w-3.5 h-3.5" />
            <span>Add College User</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingCollege(null);
              setCollegeModalMode('create');
              setCollegeModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#5B4DB7] hover:bg-[#4E41A2] text-white text-xs font-semibold shadow-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Partner College</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Partner Colleges</span>
            <div className="w-8 h-8 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-[#5B4DB7] dark:text-purple-300 flex items-center justify-center">
              <Building2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 dark:text-white">
              {summary?.totalColleges ?? collegeTotalElements}
            </span>
            <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
              {summary?.activeColleges ?? 0} active
            </span>
          </div>
        </div>

        <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">College Authorities</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 dark:text-white">
              {summary?.totalCollegeUsers ?? userTotalElements}
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              {summary?.onlineCollegeUsers ?? 0} Online now
            </span>
          </div>
        </div>

        <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">External Partner Interns</span>
            <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <GraduationCap className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 dark:text-white">
              {summary?.mappedExternalInterns ?? 0}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              +{summary?.internalInterns ?? 0} internal
            </span>
          </div>
        </div>

        <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Security &amp; Locks</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Lock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 dark:text-white">
              {summary?.lockedCollegeUsers ?? 0}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">locked accounts</span>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('colleges')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
            activeTab === 'colleges'
              ? 'bg-[#5B4DB7] text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Building2 className="w-3.5 h-3.5" />
          <span>Colleges Directory ({summary?.totalColleges ?? collegeTotalElements})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('users')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
            activeTab === 'users'
              ? 'bg-[#5B4DB7] text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>Authority Login Accounts ({summary?.totalCollegeUsers ?? userTotalElements})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('audit')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
            activeTab === 'audit'
              ? 'bg-[#5B4DB7] text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>College Login &amp; Admin Audit Logs</span>
        </button>
      </div>

      {/* ==================== TAB 1: COLLEGES DIRECTORY ==================== */}
      {activeTab === 'colleges' && (
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              {isCollegeDebouncing ? (
                <Loader2 className="w-4 h-4 text-[#5B4DB7] absolute left-3 top-1/2 -translate-y-1/2 animate-spin pointer-events-none" />
              ) : (
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              )}
              <input
                type="text"
                value={collegeSearchInput}
                onChange={(e) => setCollegeSearchInput(e.target.value)}
                placeholder="Search college name, code, city, contact..."
                className="w-full pl-9 pr-8 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-purple-500/40"
              />
              {collegeSearchInput && (
                <button
                  type="button"
                  onClick={() => setCollegeSearchInput('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  title="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={collegeTypeFilter}
                onChange={(e) => {
                  setCollegeTypeFilter(e.target.value);
                  setCollegePage(0);
                }}
                className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-700 dark:text-slate-200 outline-none"
              >
                <option value="ALL">All Institute Types</option>
                {COLLEGE_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <select
                value={collegeStatusFilter}
                onChange={(e) => {
                  setCollegeStatusFilter(e.target.value);
                  setCollegePage(0);
                }}
                className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-700 dark:text-slate-200 outline-none"
              >
                <option value="ALL">All Statuses</option>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>

              {hasCollegeFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setCollegeSearchInput('');
                    setCollegeTypeFilter('ALL');
                    setCollegeStatusFilter('ALL');
                    setCollegePage(0);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          {isCollegesLoading ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-14 text-center text-xs text-slate-500">
              <Loader2 className="w-7 h-7 text-[#5B4DB7] animate-spin mx-auto mb-2" />
              <p className="font-semibold text-slate-800 dark:text-slate-200">Loading Partner Colleges...</p>
            </div>
          ) : colleges.length === 0 ? (
            <div className="p-12 text-center bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-purple-50 dark:bg-purple-950/50 border border-purple-200 dark:border-purple-800 flex items-center justify-center text-[#5B4DB7] mb-3">
                <Building2 className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">No partner colleges found</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {hasCollegeFilters
                  ? 'No colleges match your current search or filter criteria.'
                  : 'Register your first partner college to begin mapping external interns.'}
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden lg:block overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
                <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
                  <thead className="bg-slate-50/80 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400 select-none">
                    <tr>
                      <th className="py-3 px-3 text-center w-12">#</th>
                      <th
                        className="py-3 px-4 cursor-pointer hover:bg-slate-100/60 dark:hover:bg-slate-800/60 transition-colors"
                        onClick={() => handleCollegeSort('collegeName')}
                      >
                        <div className="flex items-center gap-1.5">
                          <span>College &amp; Code</span>
                          {renderSortIcon(collegeSortBy, 'collegeName', collegeSortDir)}
                        </div>
                      </th>
                      <th
                        className="py-3 px-3 cursor-pointer hover:bg-slate-100/60 dark:hover:bg-slate-800/60 transition-colors"
                        onClick={() => handleCollegeSort('collegeType')}
                      >
                        <div className="flex items-center gap-1.5">
                          <span>Type</span>
                          {renderSortIcon(collegeSortBy, 'collegeType', collegeSortDir)}
                        </div>
                      </th>
                      <th
                        className="py-3 px-3 cursor-pointer hover:bg-slate-100/60 dark:hover:bg-slate-800/60 transition-colors"
                        onClick={() => handleCollegeSort('city')}
                      >
                        <div className="flex items-center gap-1.5">
                          <span>Location</span>
                          {renderSortIcon(collegeSortBy, 'city', collegeSortDir)}
                        </div>
                      </th>
                      <th className="py-3 px-3">Primary Contact</th>
                      <th className="py-3 px-3">Authority Accounts</th>
                      <th className="py-3 px-3">Interns</th>
                      <th
                        className="py-3 px-3 cursor-pointer hover:bg-slate-100/60 dark:hover:bg-slate-800/60 transition-colors"
                        onClick={() => handleCollegeSort('status')}
                      >
                        <div className="flex items-center gap-1.5">
                          <span>Status</span>
                          {renderSortIcon(collegeSortBy, 'status', collegeSortDir)}
                        </div>
                      </th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {colleges.map((clg, index) => {
                      const isMenuOpen =
                        floatingMenu?.type === 'college' && floatingMenu?.record?.id === clg.id;
                      return (
                        <tr
                          key={clg.id}
                          onClick={() => {
                            setEditingCollege(clg);
                            setCollegeModalMode('view');
                            setCollegeModalOpen(true);
                          }}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                        >
                          <td className="py-3.5 px-3 text-center whitespace-nowrap font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            {collegePage * collegePageSize + index + 1}
                          </td>
                          <td className="py-3.5 px-4 max-w-[240px]">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-9 h-9 rounded-xl bg-purple-100 dark:bg-purple-950 text-[#5B4DB7] dark:text-purple-300 font-bold text-xs flex items-center justify-center shrink-0">
                                {clg.collegeCode?.slice(0, 3) || 'CLG'}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                                  <TruncatedTextCell text={clg.collegeName} maxWords={15} showInlineViewButton={false} />
                                </div>
                                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 block truncate">
                                  {clg.collegeCode} • {clg.collegeCodeId}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                              {clg.collegeType}
                            </span>
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                            {[clg.city, clg.state].filter(Boolean).join(', ') || '—'}
                          </td>
                          <td className="py-3.5 px-3">
                            <div className="text-xs font-medium text-slate-800 dark:text-slate-200">
                              {clg.primaryContactName || '—'}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {clg.contactEmail || clg.contactPhone || ''}
                            </div>
                          </td>
                          <td
                            className="py-3.5 px-3 whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedCollegeIdForUsers(clg.id);
                                setUserPage(0);
                                setActiveTab('users');
                              }}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5B4DB7] dark:text-purple-400 hover:underline cursor-pointer"
                            >
                              <span>{clg.usersCount ?? 0} users</span>
                              {(clg.onlineUsersCount ?? 0) > 0 && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                  {clg.onlineUsersCount} online
                                </span>
                              )}
                            </button>
                          </td>
                          <td
                            className="py-3.5 px-3 whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => handleOpenMappedInterns(clg)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-purple-50 dark:hover:bg-purple-950/50 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5 text-[#5B4DB7]" />
                              <span>{clg.mappedInternsCount ?? 0} interns</span>
                            </button>
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                clg.status === 'Active'
                                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                  : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                              }`}
                            >
                              {clg.status}
                            </span>
                          </td>
                          <td
                            className="py-3.5 px-4 text-right whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={(e) => openFloatingActionMenu('college', clg, e)}
                              aria-label={`Actions for ${clg.collegeName}`}
                              className={`p-1.5 rounded-lg transition-colors focus:outline-none cursor-pointer ${
                                isMenuOpen
                                  ? 'bg-purple-100 dark:bg-purple-900/50 text-purple-700 dark:text-purple-300'
                                  : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                              }`}
                            >
                              <MoreVertical className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile / Tablet Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 lg:hidden">
                {colleges.map((clg) => (
                  <div
                    key={clg.id}
                    className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h3 className="text-sm font-bold text-slate-900 dark:text-white">{clg.collegeName}</h3>
                        </div>
                        <p className="text-[11px] text-slate-500 font-mono">
                          {clg.collegeCode} • {clg.collegeType}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            clg.status === 'Active'
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                              : 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                          }`}
                        >
                          {clg.status}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => openFloatingActionMenu('college', clg, e)}
                          className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-300">
                      <div>Users: <strong>{clg.usersCount ?? 0}</strong> ({clg.onlineUsersCount ?? 0} online)</div>
                      <div>Interns: <strong>{clg.mappedInternsCount ?? 0}</strong></div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => handleOpenMappedInterns(clg)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                      >
                        Interns ({clg.mappedInternsCount ?? 0})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCollege(clg);
                          setCollegeModalMode('view');
                          setCollegeModalOpen(true);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                      >
                        View Details
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCollege(clg);
                          setCollegeModalMode('edit');
                          setCollegeModalOpen(true);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-purple-50 dark:bg-purple-950/50 text-xs font-medium text-[#5B4DB7] dark:text-purple-300 cursor-pointer"
                      >
                        Edit
                      </button>
                      {!clg.isInternalDefault && (
                        <button
                          type="button"
                          onClick={() => openAddUserModalForCollege(clg)}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-xs font-medium text-emerald-700 dark:text-emerald-300 cursor-pointer"
                        >
                          + Authority
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <ServerPaginationBar
                page={collegePage}
                pageSize={collegePageSize}
                totalElements={collegeTotalElements}
                totalPages={collegeTotalPages}
                itemLabel="colleges"
                isLoading={isCollegesLoading}
                onPageChange={setCollegePage}
                onPageSizeChange={(sz) => {
                  setCollegePageSize(sz);
                  setCollegePage(0);
                }}
              />
            </>
          )}
        </div>
      )}

      {/* ==================== TAB 2: COLLEGE AUTHORITY ACCOUNTS ==================== */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              {isUserDebouncing ? (
                <Loader2 className="w-4 h-4 text-[#5B4DB7] absolute left-3 top-1/2 -translate-y-1/2 animate-spin pointer-events-none" />
              ) : (
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              )}
              <input
                type="text"
                value={userSearchInput}
                onChange={(e) => setUserSearchInput(e.target.value)}
                placeholder="Search authority name, username, email, code, college..."
                className="w-full pl-9 pr-8 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-purple-500/40"
              />
              {userSearchInput && (
                <button
                  type="button"
                  onClick={() => setUserSearchInput('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  title="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="w-full sm:w-64">
                <CollegeSearchSelect
                  allowAll
                  allLabel="All Partner Colleges"
                  includeInternal={true}
                  value={selectedCollegeIdForUsers}
                  placeholder="Filter by college..."
                  onChange={(id) => {
                    setSelectedCollegeIdForUsers(id ?? '');
                    setUserPage(0);
                  }}
                />
              </div>

              <select
                value={userStatusFilter}
                onChange={(e) => {
                  setUserStatusFilter(e.target.value);
                  setUserPage(0);
                }}
                className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-700 dark:text-slate-200 outline-none"
              >
                <option value="ALL">All Account Statuses</option>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
                <option value="Suspended">Suspended</option>
                <option value="LOCKED">Locked Only</option>
              </select>

              <select
                value={userWorkStatusFilter}
                onChange={(e) => {
                  setUserWorkStatusFilter(e.target.value);
                  setUserPage(0);
                }}
                className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-700 dark:text-slate-200 outline-none"
              >
                <option value="ALL">All Sessions</option>
                <option value="Online">Online Now</option>
                <option value="Logged Out">Logged Out</option>
              </select>

              {hasUserFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setUserSearchInput('');
                    setSelectedCollegeIdForUsers('');
                    setUserStatusFilter('ALL');
                    setUserWorkStatusFilter('ALL');
                    setUserPage(0);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          {isUsersLoading ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-14 text-center text-xs text-slate-500">
              <Loader2 className="w-7 h-7 text-[#5B4DB7] animate-spin mx-auto mb-2" />
              <p className="font-semibold text-slate-800 dark:text-slate-200">Loading Authority Accounts...</p>
            </div>
          ) : users.length === 0 ? (
            <div className="p-12 text-center bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-purple-50 dark:bg-purple-950/50 border border-purple-200 dark:border-purple-800 flex items-center justify-center text-[#5B4DB7] mb-3">
                <Users className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                No college authority accounts found
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {hasUserFilters
                  ? 'No authority logins match the current college, status, or search filter.'
                  : 'Create an authority login account for a partner college to grant scoped portal access.'}
              </p>
            </div>
          ) : (
            <>
              <div className="hidden lg:block overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
                <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
                  <thead className="bg-slate-50/80 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400 select-none">
                    <tr>
                      <th className="py-3 px-3 text-center w-12">#</th>
                      <th
                        className="py-3 px-4 cursor-pointer hover:bg-slate-100/60 dark:hover:bg-slate-800/60 transition-colors"
                        onClick={() => handleUserSort('fullName')}
                      >
                        <div className="flex items-center gap-1.5">
                          <span>Authority &amp; Designation</span>
                          {renderSortIcon(userSortBy, 'fullName', userSortDir)}
                        </div>
                      </th>
                      <th
                        className="py-3 px-3 cursor-pointer hover:bg-slate-100/60 dark:hover:bg-slate-800/60 transition-colors"
                        onClick={() => handleUserSort('collegeName')}
                      >
                        <div className="flex items-center gap-1.5">
                          <span>College</span>
                          {renderSortIcon(userSortBy, 'collegeName', userSortDir)}
                        </div>
                      </th>
                      <th
                        className="py-3 px-3 cursor-pointer hover:bg-slate-100/60 dark:hover:bg-slate-800/60 transition-colors"
                        onClick={() => handleUserSort('username')}
                      >
                        <div className="flex items-center gap-1.5">
                          <span>Username &amp; Access</span>
                          {renderSortIcon(userSortBy, 'username', userSortDir)}
                        </div>
                      </th>
                      <th
                        className="py-3 px-3 cursor-pointer hover:bg-slate-100/60 dark:hover:bg-slate-800/60 transition-colors"
                        onClick={() => handleUserSort('workStatus')}
                      >
                        <div className="flex items-center gap-1.5">
                          <span>Live Session Status</span>
                          {renderSortIcon(userSortBy, 'workStatus', userSortDir)}
                        </div>
                      </th>
                      <th
                        className="py-3 px-3 cursor-pointer hover:bg-slate-100/60 dark:hover:bg-slate-800/60 transition-colors"
                        onClick={() => handleUserSort('lastLoginAt')}
                      >
                        <div className="flex items-center gap-1.5">
                          <span>Last Login / Logout / IP</span>
                          {renderSortIcon(userSortBy, 'lastLoginAt', userSortDir)}
                        </div>
                      </th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {users.map((u, index) => {
                      const isOnline = u.workStatus === 'Online';
                      const isMenuOpen =
                        floatingMenu?.type === 'user' && floatingMenu?.record?.id === u.id;
                      return (
                        <tr
                          key={u.id}
                          onClick={() => setViewingUser(u)}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                        >
                          <td className="py-3.5 px-3 text-center whitespace-nowrap font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            {userPage * userPageSize + index + 1}
                          </td>
                          <td className="py-3.5 px-4 max-w-[210px]">
                            <div className="font-semibold text-slate-900 dark:text-white">
                              <TruncatedTextCell text={u.fullName} maxWords={15} showInlineViewButton={false} />
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              <TruncatedTextCell
                                text={`${u.designation}${u.departmentScope ? ` • ${u.departmentScope}` : ''}`}
                                maxWords={15}
                                showInlineViewButton={false}
                              />
                            </div>
                            <div className="text-[10px] text-slate-400 truncate">{u.email}</div>
                          </td>
                          <td className="py-3.5 px-3 max-w-[200px]">
                            <div className="font-medium text-slate-800 dark:text-slate-200">
                              <TruncatedTextCell text={u.collegeName} maxWords={15} showInlineViewButton={false} />
                            </div>
                            <span className="font-mono text-[10px] text-slate-500 block truncate">{u.collegeCode}</span>
                          </td>
                          <td className="py-3.5 px-3">
                            <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                              @{u.username}
                            </span>
                            <div className="flex flex-wrap gap-1 mt-1">
                              {u.isAccountLocked && (
                                <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                                  Locked
                                </span>
                              )}
                              {!u.loginEnabled && (
                                <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                                  Login Disabled
                                </span>
                              )}
                              {u.loginEnabled && !u.isAccountLocked && (
                                <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                  {u.status}
                                </span>
                              )}
                              <span
                                className="px-1.5 py-0.5 rounded text-[9px] font-semibold bg-purple-50 text-[#5B4DB7] dark:bg-purple-950/60 dark:text-purple-300"
                                title="Configured Sidebar Navigation Link Access"
                              >
                                {u.allowedModules
                                  ? `${u.allowedModules.length}/${COLLEGE_SIDEBAR_MODULE_OPTIONS.length} Links`
                                  : `${COLLEGE_SIDEBAR_MODULE_OPTIONS.length}/${COLLEGE_SIDEBAR_MODULE_OPTIONS.length} Links`}
                              </span>
                            </div>
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                                isOnline
                                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
                                }`}
                              />
                              {u.workStatus || 'Logged Out'}
                            </span>
                          </td>
                          <td className="py-3.5 px-3 text-[11px] space-y-0.5">
                            <div>
                              <span className="text-slate-400">In:</span>{' '}
                              <span className="font-mono text-slate-700 dark:text-slate-200">
                                {u.lastLoginAt || 'Never'}
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-400">Out:</span>{' '}
                              <span className="font-mono text-slate-700 dark:text-slate-200">
                                {u.lastLogoutAt || '—'}
                              </span>
                            </div>
                            {u.lastLoginIp && (
                              <div className="text-[10px] text-slate-400 font-mono">IP: {u.lastLoginIp}</div>
                            )}
                          </td>
                          <td
                            className="py-3.5 px-4 text-right whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={(e) => openFloatingActionMenu('user', u, e)}
                              aria-label={`Actions for ${u.fullName}`}
                              className={`p-1.5 rounded-lg transition-colors focus:outline-none cursor-pointer ${
                                isMenuOpen
                                  ? 'bg-purple-100 dark:bg-purple-900/50 text-purple-700 dark:text-purple-300'
                                  : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                              }`}
                            >
                              <MoreVertical className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Authority Mobile / Tablet Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 lg:hidden">
                {users.map((u) => {
                  const isOnline = u.workStatus === 'Online';
                  return (
                    <div
                      key={u.id}
                      className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">{u.fullName}</h3>
                          <p className="text-[11px] text-slate-500">
                            {u.designation} • @{u.username}
                          </p>
                          <p className="text-[11px] text-slate-600 dark:text-slate-300 font-medium truncate mt-0.5">
                            {u.collegeName} ({u.collegeCode})
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              isOnline
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                            }`}
                          >
                            {u.workStatus || 'Logged Out'}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => openFloatingActionMenu('user', u, e)}
                            className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                        <span className="px-1.5 py-0.5 rounded bg-purple-50 text-[#5B4DB7] dark:bg-purple-950/60 dark:text-purple-300 font-semibold">
                          {(u.allowedModules || COLLEGE_SIDEBAR_MODULE_OPTIONS.map((m) => m.id)).length}/
                          {COLLEGE_SIDEBAR_MODULE_OPTIONS.length} Links
                        </span>
                        {u.isAccountLocked && (
                          <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 font-bold">Locked</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <ServerPaginationBar
                page={userPage}
                pageSize={userPageSize}
                totalElements={userTotalElements}
                totalPages={userTotalPages}
                itemLabel="accounts"
                isLoading={isUsersLoading}
                onPageChange={setUserPage}
                onPageSizeChange={(sz) => {
                  setUserPageSize(sz);
                  setUserPage(0);
                }}
              />
            </>
          )}
        </div>
      )}

      {/* ==================== TAB 3: COLLEGE LOGIN & ADMIN AUDIT LOGS ==================== */}
      {activeTab === 'audit' && (
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              {isAuditDebouncing ? (
                <Loader2 className="w-4 h-4 text-[#5B4DB7] absolute left-3 top-1/2 -translate-y-1/2 animate-spin pointer-events-none" />
              ) : (
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              )}
              <input
                type="text"
                value={auditSearchInput}
                onChange={(e) => setAuditSearchInput(e.target.value)}
                placeholder="Search college login/logout, username, IP, action..."
                className="w-full pl-9 pr-8 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-purple-500/40"
              />
              {auditSearchInput && (
                <button
                  type="button"
                  onClick={() => setAuditSearchInput('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={auditModuleFilter}
                onChange={(e) => {
                  setAuditModuleFilter(e.target.value);
                  setAuditPage(0);
                }}
                className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-700 dark:text-slate-200 outline-none"
              >
                <option value="all">All College Portal Events</option>
                <option value="college-auth">College Login / Logout Events</option>
                <option value="colleges">Admin College / Credential Changes</option>
              </select>

              <select
                value={auditActionFilter}
                onChange={(e) => {
                  setAuditActionFilter(e.target.value);
                  setAuditPage(0);
                }}
                className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-700 dark:text-slate-200 outline-none"
              >
                <option value="all">All Actions</option>
                <option value="LOGIN">LOGIN</option>
                <option value="LOGOUT">LOGOUT</option>
                <option value="CREATE">CREATE</option>
                <option value="UPDATE">UPDATE</option>
                <option value="STATUS_CHANGE">STATUS_CHANGE</option>
                <option value="CREATE_COLLEGE_USER">CREATE_COLLEGE_USER</option>
                <option value="UPDATE_COLLEGE_USER">UPDATE_COLLEGE_USER</option>
                <option value="RESET_COLLEGE_PASSWORD">RESET_COLLEGE_PASSWORD</option>
                <option value="LOCK_COLLEGE_USER">LOCK_COLLEGE_USER</option>
                <option value="UNLOCK_COLLEGE_USER">UNLOCK_COLLEGE_USER</option>
                <option value="FORCE_LOGOUT_COLLEGE_USER">FORCE_LOGOUT_COLLEGE_USER</option>
              </select>

              {hasAuditFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setAuditSearchInput('');
                    setAuditModuleFilter('all');
                    setAuditActionFilter('all');
                    setAuditPage(0);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          <div className="hidden lg:block overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
            <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
              <thead className="bg-slate-50/80 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-3 px-3 text-center w-12">#</th>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-3">Actor</th>
                  <th className="py-3 px-3">Module / Action</th>
                  <th className="py-3 px-3">Description</th>
                  <th className="py-3 px-3">IP &amp; Status</th>
                  <th className="py-3 px-4 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {isAuditLoading ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400">
                      <Loader2 className="w-5 h-5 animate-spin inline mr-2 text-[#5B4DB7]" />
                      Loading audit trail...
                    </td>
                  </tr>
                ) : auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400">
                      No college audit events match current filters.
                    </td>
                  </tr>
                ) : (
                  auditLogs.map((entry: any, idx: number) => (
                    <tr
                      key={entry.id}
                      onClick={() => setInspectedAuditLog(entry)}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-3 text-center whitespace-nowrap font-mono text-[11px] font-semibold text-slate-500">
                        {auditPage * auditPageSize + idx + 1}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap font-mono text-[11px] text-slate-500">
                        {entry.createdAt ? new Date(entry.createdAt).toLocaleString() : '—'}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-slate-800 dark:text-slate-200">{entry.actorName}</div>
                        <div className="text-[10px] text-slate-500">
                          @{entry.actorUsername} • {entry.actorRole}
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-purple-100 text-[#5B4DB7] dark:bg-purple-950 dark:text-purple-300">
                          {entry.action}
                        </span>
                        <span className="block text-[10px] font-mono text-slate-400 mt-0.5 uppercase">
                          {entry.module}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-700 dark:text-slate-200 max-w-xs">
                        <TruncatedTextCell
                          text={entry.description}
                          maxWords={15}
                          onViewDetails={() => setInspectedAuditLog(entry)}
                        />
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-[11px]">
                        <div className="font-mono text-slate-500">{entry.ipAddress || '—'}</div>
                        {entry.success !== false ? (
                          <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 text-[10px] font-semibold">
                            <CheckCircle2 className="w-3 h-3" /> Success
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 text-[10px] font-semibold">
                            <XCircle className="w-3 h-3" /> Failed
                          </span>
                        )}
                      </td>
                      <td
                        className="py-3 px-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => setInspectedAuditLog(entry)}
                          title="Inspect audit record"
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-[#5B4DB7] hover:bg-purple-50 dark:hover:bg-purple-950/40 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="lg:hidden">
            {isAuditLoading ? (
              <div className="p-10 text-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-400">
                <Loader2 className="w-5 h-5 animate-spin inline mr-2 text-[#5B4DB7]" />
                Loading audit trail...
              </div>
            ) : auditLogs.length === 0 ? (
              <div className="p-10 text-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-400">
                No college audit events match current filters.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {auditLogs.map((entry: any) => (
                  <div
                    key={entry.id}
                    onClick={() => setInspectedAuditLog(entry)}
                    className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5 cursor-pointer hover:border-purple-300 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-purple-100 text-[#5B4DB7] dark:bg-purple-950 dark:text-purple-300">
                          {entry.action}
                        </span>
                        <div className="text-xs font-bold text-slate-900 dark:text-white mt-1.5 truncate">
                          {entry.actorName} (@{entry.actorUsername})
                        </div>
                        <div className="text-[10px] text-slate-500">{entry.actorRole}</div>
                      </div>
                      <div className="text-right shrink-0">
                        {entry.success !== false ? (
                          <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 text-[10px] font-semibold">
                            <CheckCircle2 className="w-3 h-3" /> Success
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 text-[10px] font-semibold">
                            <XCircle className="w-3 h-3" /> Failed
                          </span>
                        )}
                        <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                          {entry.ipAddress || '—'}
                        </div>
                      </div>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-200 line-clamp-2">{entry.description}</p>
                    <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800">
                      <span>{entry.createdAt ? new Date(entry.createdAt).toLocaleString() : '—'}</span>
                      <span className="text-[#5B4DB7] dark:text-purple-400 font-semibold">Inspect &rarr;</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <ServerPaginationBar
            page={auditPage}
            pageSize={auditPageSize}
            totalElements={auditTotalElements}
            totalPages={auditTotalPages}
            itemLabel="events"
            isLoading={isAuditLoading}
            onPageChange={setAuditPage}
            onPageSizeChange={(sz) => {
              setAuditPageSize(sz);
              setAuditPage(0);
            }}
          />
        </div>
      )}

      {/* ==================== FLOATING PORTAL ACTION GROUP MENU ==================== */}
      {floatingMenu &&
        createPortal(
          <div
            style={{
              position: 'fixed',
              top: floatingMenu.top,
              right: floatingMenu.right,
              zIndex: 9998,
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-60 rounded-xl shadow-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 py-1.5 text-left animate-in fade-in zoom-in-95 duration-100"
          >
            {floatingMenu.type === 'college' ? (
              (() => {
                const clg: CollegeDTO = floatingMenu.record;
                return (
                  <>
                    <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      College Overview
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setFloatingMenu(null);
                        setEditingCollege(clg);
                        setCollegeModalMode('view');
                        setCollegeModalOpen(true);
                      }}
                      className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-[#5B4DB7]" />
                      <span>View College Details</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFloatingMenu(null);
                        handleOpenMappedInterns(clg);
                      }}
                      className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 cursor-pointer"
                    >
                      <GraduationCap className="w-3.5 h-3.5 text-indigo-500" />
                      <span>View Interns ({clg.mappedInternsCount ?? 0})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFloatingMenu(null);
                        setSelectedCollegeIdForUsers(clg.id);
                        setUserPage(0);
                        setActiveTab('users');
                      }}
                      className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 cursor-pointer"
                    >
                      <Users className="w-3.5 h-3.5 text-emerald-500" />
                      <span>Authority Accounts ({clg.usersCount ?? 0})</span>
                    </button>

                    <div className="my-1 border-t border-slate-100 dark:border-slate-700/80" />
                    <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Management
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setFloatingMenu(null);
                        setEditingCollege(clg);
                        setCollegeModalMode('edit');
                        setCollegeModalOpen(true);
                      }}
                      className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5 text-slate-400" />
                      <span>Edit College Profile</span>
                    </button>
                    {!clg.isInternalDefault && (
                      <button
                        type="button"
                        onClick={() => {
                          setFloatingMenu(null);
                          openAddUserModalForCollege(clg);
                        }}
                        className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-[#5B4DB7] dark:text-purple-300 hover:bg-purple-50 dark:hover:bg-purple-950/30 font-medium cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Authority User</span>
                      </button>
                    )}

                    {!clg.isInternalDefault && (
                      <>
                        <div className="my-1 border-t border-slate-100 dark:border-slate-700/80" />
                        <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Status &amp; Lifecycle
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setFloatingMenu(null);
                            handleToggleCollegeStatus(clg);
                          }}
                          className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30 cursor-pointer"
                        >
                          <Power className="w-3.5 h-3.5" />
                          <span>{clg.status === 'Active' ? 'Deactivate College' : 'Activate College'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFloatingMenu(null);
                            handleDeleteCollege(clg);
                          }}
                          className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Archive College</span>
                        </button>
                      </>
                    )}
                  </>
                );
              })()
            ) : (
              (() => {
                const u: CollegeUserDTO = floatingMenu.record;
                const isOnline = u.workStatus === 'Online';
                return (
                  <>
                    <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Profile &amp; Access
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setFloatingMenu(null);
                        setViewingUser(u);
                      }}
                      className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-[#5B4DB7]" />
                      <span>View Profile &amp; Links</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFloatingMenu(null);
                        setEditingUser(u);
                        setTargetCollegeForUser(u.collegeId);
                        setLockedCollegeForUser({
                          id: u.collegeId,
                          name: u.collegeName,
                          code: u.collegeCode,
                        });
                        setUserModalOpen(true);
                      }}
                      className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5 text-slate-400" />
                      <span>Edit Authority &amp; Links</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFloatingMenu(null);
                        setEditUsernameUser(u);
                        setNewUsernameInput(u.username);
                      }}
                      className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 cursor-pointer"
                    >
                      <UserCog className="w-3.5 h-3.5 text-slate-400" />
                      <span>Edit Login Username</span>
                    </button>

                    <div className="my-1 border-t border-slate-100 dark:border-slate-700/80" />
                    <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Security &amp; Session
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setFloatingMenu(null);
                        setResetPwdUser(u);
                        setNewPasswordInput('');
                        setForceResetFlag(false);
                      }}
                      className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>Reset Password</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFloatingMenu(null);
                        handleToggleUserLock(u);
                      }}
                      className={`w-full flex items-center gap-2 px-3.5 py-2 text-xs cursor-pointer ${
                        u.isAccountLocked
                          ? 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30'
                          : 'text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30'
                      }`}
                    >
                      {u.isAccountLocked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                      <span>{u.isAccountLocked ? 'Unlock Account' : 'Lock Account'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFloatingMenu(null);
                        handleToggleLoginEnabled(u);
                      }}
                      className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 cursor-pointer"
                    >
                      <Power className={`w-3.5 h-3.5 ${u.loginEnabled ? 'text-emerald-600' : 'text-rose-500'}`} />
                      <span>{u.loginEnabled ? 'Disable Login Access' : 'Enable Login Access'}</span>
                    </button>
                    {isOnline && (
                      <button
                        type="button"
                        onClick={() => {
                          setFloatingMenu(null);
                          handleForceLogout(u);
                        }}
                        className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Force Logout Session</span>
                      </button>
                    )}

                    <div className="my-1 border-t border-slate-100 dark:border-slate-700/80" />
                    <button
                      type="button"
                      onClick={() => {
                        setFloatingMenu(null);
                        handleDeleteUser(u);
                      }}
                      className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Authority User</span>
                    </button>
                  </>
                );
              })()
            )}
          </div>,
          document.body
        )}

      {/* ==================== MODALS ==================== */}

      {/* ADD / EDIT / VIEW PARTNER COLLEGE (80-90vh/vw) */}
      {collegeModalOpen && (
        <CollegeFormModal
          mode={collegeModalMode}
          initialCollege={editingCollege}
          existingCodes={knownCollegeCodes}
          onSwitchToEdit={() => setCollegeModalMode('edit')}
          onViewMappedInterns={(clg) => {
            setCollegeModalOpen(false);
            handleOpenMappedInterns(clg);
          }}
          onAddAuthorityUser={(clg) => {
            setCollegeModalOpen(false);
            openAddUserModalForCollege(clg);
          }}
          onClose={() => setCollegeModalOpen(false)}
          onSaved={() => {
            setCollegeModalOpen(false);
            refreshAllData();
          }}
        />
      )}

      {/* CREATE / EDIT COLLEGE USER (80-90vh/vw) */}
      {userModalOpen && (
        <CollegeUserModal
          initialCollegeId={targetCollegeForUser}
          lockedCollege={lockedCollegeForUser}
          initialUser={editingUser}
          onClose={() => {
            setUserModalOpen(false);
            setLockedCollegeForUser(null);
          }}
          onSaved={() => {
            setUserModalOpen(false);
            setLockedCollegeForUser(null);
            refreshAllData();
          }}
        />
      )}

      {/* VIEW COLLEGE AUTHORITY & SIDEBAR ACCESS (80-90vh/vw) */}
      {viewingUser &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-2 sm:p-4 overflow-hidden">
            <div className="w-[92vw] sm:w-[86vw] lg:w-[82vw] max-w-[90vw] sm:h-[85vh] max-h-[88vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
              <div className="px-5 sm:px-7 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-950/60 shrink-0">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                      College Authority Profile — {viewingUser.fullName}
                    </h2>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-[#5B4DB7] dark:bg-purple-950 dark:text-purple-300">
                      {viewingUser.designation}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                    @{viewingUser.username} • {viewingUser.collegeName} ({viewingUser.collegeCode})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setViewingUser(null)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                  <span>Close</span>
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-6">
                <div className="max-w-5xl mx-auto space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs">
                    <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
                      <span className="text-[11px] text-slate-400 block">Full Name &amp; Code</span>
                      <strong className="text-slate-900 dark:text-white">
                        {viewingUser.fullName} ({viewingUser.userCode})
                      </strong>
                    </div>
                    <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
                      <span className="text-[11px] text-slate-400 block">College</span>
                      <strong className="text-slate-900 dark:text-white">{viewingUser.collegeName}</strong>
                    </div>
                    <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
                      <span className="text-[11px] text-slate-400 block">Username &amp; Email</span>
                      <strong className="font-mono text-slate-900 dark:text-white">
                        @{viewingUser.username} • {viewingUser.email}
                      </strong>
                    </div>
                    <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
                      <span className="text-[11px] text-slate-400 block">Designation &amp; Department Scope</span>
                      <strong className="text-slate-900 dark:text-white">
                        {viewingUser.designation}{' '}
                        {viewingUser.departmentScope ? `• ${viewingUser.departmentScope}` : ''}
                      </strong>
                    </div>
                    <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
                      <span className="text-[11px] text-slate-400 block">Session &amp; Security</span>
                      <strong className="text-slate-900 dark:text-white">
                        {viewingUser.workStatus} •{' '}
                        {viewingUser.isAccountLocked
                          ? 'Locked'
                          : viewingUser.loginEnabled
                            ? 'Login Enabled'
                            : 'Login Disabled'}
                      </strong>
                    </div>
                    <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
                      <span className="text-[11px] text-slate-400 block">Last Login / IP</span>
                      <strong className="font-mono text-slate-900 dark:text-white">
                        {viewingUser.lastLoginAt || 'Never'}{' '}
                        {viewingUser.lastLoginIp ? `(${viewingUser.lastLoginIp})` : ''}
                      </strong>
                    </div>
                  </div>

                  {/* View Sidebar Navigation Link Access */}
                  <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                          Sidebar Navigation Link Access
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Portal sidebar navigation links enabled for this College Authority user
                        </p>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-100 text-[#5B4DB7] dark:bg-purple-950 dark:text-purple-300">
                        {
                          (viewingUser.allowedModules || COLLEGE_SIDEBAR_MODULE_OPTIONS.map((m) => m.id))
                            .length
                        }{' '}
                        of {COLLEGE_SIDEBAR_MODULE_OPTIONS.length} Enabled
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {COLLEGE_SIDEBAR_MODULE_OPTIONS.map((mod) => {
                        const granted = (
                          viewingUser.allowedModules || COLLEGE_SIDEBAR_MODULE_OPTIONS.map((m) => m.id)
                        ).includes(mod.id);
                        return (
                          <div
                            key={mod.id}
                            className={`p-3 rounded-xl border flex items-start justify-between gap-2 ${
                              granted
                                ? 'bg-purple-50/60 dark:bg-purple-950/30 border-purple-200 dark:border-purple-800'
                                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 opacity-60'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900 dark:text-white">{mod.label}</div>
                              <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">{mod.desc}</div>
                            </div>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold shrink-0 ${
                                granted
                                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                                  : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                              }`}
                            >
                              {granted ? 'Has Access' : 'No Access'}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              <div className="px-5 sm:px-7 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex items-center justify-end gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setViewingUser(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const u = viewingUser;
                    setViewingUser(null);
                    setEditingUser(u);
                    setTargetCollegeForUser(u.collegeId);
                    setLockedCollegeForUser({
                      id: u.collegeId,
                      name: u.collegeName,
                      code: u.collegeCode,
                    });
                    setUserModalOpen(true);
                  }}
                  className="px-5 py-2 rounded-xl bg-[#5B4DB7] hover:bg-[#4E41A2] text-white text-xs font-semibold cursor-pointer"
                >
                  Edit Account &amp; Access
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* MAPPED INTERNS OVERVIEW MODAL WITH SERVER PAGINATION & DEBOUNCED SEARCH (80-90vh/vw) */}
      {internsModalCollege &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-2 sm:p-4 overflow-hidden">
            <div className="w-[92vw] sm:w-[86vw] lg:w-[84vw] max-w-[90vw] sm:h-[85vh] max-h-[88vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
              <div className="px-5 sm:px-7 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-950/60 shrink-0">
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                    Interns — {internsModalCollege.collegeName}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Code: {internsModalCollege.collegeCode} • Interns visible in this college portal
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative w-64">
                    {isInternsDebouncing ? (
                      <Loader2 className="w-3.5 h-3.5 text-[#5B4DB7] absolute left-2.5 top-1/2 -translate-y-1/2 animate-spin pointer-events-none" />
                    ) : (
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    )}
                    <input
                      type="text"
                      value={internsSearchInput}
                      onChange={(e) => setInternsSearchInput(e.target.value)}
                      placeholder="Search intern name, code, dept..."
                      className="w-full pl-8 pr-7 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none"
                    />
                    {internsSearchInput && (
                      <button
                        type="button"
                        onClick={() => setInternsSearchInput('')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setInternsModalCollege(null)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                    <span>Close</span>
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-4">
                {isInternsLoading ? (
                  <div className="py-16 text-center text-slate-400 text-sm">
                    <Loader2 className="w-6 h-6 animate-spin inline mr-2 text-[#5B4DB7]" />
                    Loading interns...
                  </div>
                ) : mappedInterns.length === 0 ? (
                  <div className="py-16 text-center text-slate-500 dark:text-slate-400 text-sm border border-dashed border-slate-300 dark:border-slate-700 rounded-2xl">
                    {internsSearchInput.trim()
                      ? `No interns match "${internsSearchInput.trim()}".`
                      : `No interns found for ${internsModalCollege.collegeName}. Assign this college from Employee List -> Add / Edit Employee.`}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {mappedInterns.map((intern) => (
                      <div
                        key={intern.id}
                        className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-bold text-sm text-slate-900 dark:text-white">{intern.name}</div>
                            <div className="text-[11px] font-mono text-slate-500">
                              {intern.employeeCode} • {intern.department}
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-100 text-[#5B4DB7] dark:bg-purple-950 dark:text-purple-300">
                            {intern.academicYear || 'Intern'}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-300 pt-1">
                          <div>
                            Work Mode: <strong>{intern.workMode || 'Onsite'}</strong>
                          </div>
                          <div>
                            Today: <strong>{intern.todayAttendanceStatus || '—'}</strong>
                          </div>
                          <div>
                            Tasks: <strong>{intern.completedTasks ?? 0}/{intern.totalTasks ?? 0}</strong>
                          </div>
                          <div>
                            Attendance: <strong>{intern.presentPlusLeavePlusLatePercentage ?? 0}%</strong>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="px-5 sm:px-7 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
                <div className="flex-1">
                  <ServerPaginationBar
                    page={internsPage}
                    pageSize={internsPageSize}
                    totalElements={internsTotalElements}
                    totalPages={internsTotalPages}
                    itemLabel="interns"
                    pageSizeOptions={[12, 24, 48, 96]}
                    isLoading={isInternsLoading}
                    onPageChange={setInternsPage}
                    onPageSizeChange={(sz) => {
                      setInternsPageSize(sz);
                      setInternsPage(0);
                    }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setInternsModalCollege(null)}
                  className="px-5 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer shrink-0 self-end sm:self-auto"
                >
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* AUDIT RECORD INSPECTOR MODAL */}
      {inspectedAuditLog &&
        createPortal(
          <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-4 overflow-hidden">
            <div className="w-[92vw] sm:w-[80vw] max-w-3xl max-h-[88vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
              <div className="px-5 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-950/60 shrink-0">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Audit Record #{inspectedAuditLog.id}
                  </h3>
                  <p className="text-[11px] font-mono text-slate-500">
                    {inspectedAuditLog.action} • {inspectedAuditLog.module} •{' '}
                    {inspectedAuditLog.createdAt ? new Date(inspectedAuditLog.createdAt).toLocaleString() : '—'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(JSON.stringify(inspectedAuditLog, null, 2));
                      setCopiedAuditJson(true);
                      setTimeout(() => setCopiedAuditJson(false), 1800);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    {copiedAuditJson ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedAuditJson ? 'Copied' : 'Copy JSON'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setInspectedAuditLog(null)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Close</span>
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4 text-xs">
                <div className="p-3.5 rounded-xl bg-purple-50/50 dark:bg-purple-950/20 border border-purple-200/60 dark:border-purple-800/50">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-purple-700 dark:text-purple-300 block mb-1">
                    Event Description
                  </span>
                  <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                    {inspectedAuditLog.description || '—'}
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                    <span className="text-[11px] text-slate-400 block">Actor</span>
                    <strong className="text-slate-900 dark:text-white">
                      {inspectedAuditLog.actorName} (@{inspectedAuditLog.actorUsername})
                    </strong>
                    <div className="text-[11px] text-slate-500 mt-0.5">{inspectedAuditLog.actorRole}</div>
                  </div>
                  <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                    <span className="text-[11px] text-slate-400 block">Network &amp; Entity</span>
                    <strong className="font-mono text-slate-900 dark:text-white block">
                      IP: {inspectedAuditLog.ipAddress || '—'}
                    </strong>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {inspectedAuditLog.entityType || 'System'} #{inspectedAuditLog.entityId || '—'}
                    </div>
                  </div>
                </div>
                <pre className="p-3.5 rounded-xl bg-slate-950 text-slate-100 text-[11px] font-mono overflow-x-auto">
                  {JSON.stringify(inspectedAuditLog, null, 2)}
                </pre>
              </div>

              <div className="px-5 sm:px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex justify-end shrink-0">
                <button
                  type="button"
                  onClick={() => setInspectedAuditLog(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* RESET PASSWORD MODAL */}
      {resetPwdUser &&
        createPortal(
          <div className="fixed inset-0 z-[10000] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Reset College User Password</h3>
                <button
                  type="button"
                  onClick={() => setResetPwdUser(null)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Close</span>
                </button>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Setting a new password for <strong>{resetPwdUser.fullName}</strong> (@{resetPwdUser.username}) immediately invalidates their active sessions.
              </p>
              <form onSubmit={handleConfirmResetPassword} className="space-y-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300">New Password <span className="text-rose-500">*</span></label>
                    <button
                      type="button"
                      onClick={() => setNewPasswordInput(generateRandomPassword())}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5B4DB7] dark:text-purple-400 hover:underline cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" />
                      Generate
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    value={newPasswordInput}
                    onChange={(e) => setNewPasswordInput(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full text-xs font-mono rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white outline-none"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={forceResetFlag}
                    onChange={(e) => setForceResetFlag(e.target.checked)}
                  />
                  <span>Force user to change password on next login</span>
                </label>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setResetPwdUser(null)}
                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={actionBusy}
                    className="px-4 py-2 rounded-xl bg-[#5B4DB7] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {actionBusy ? 'Saving...' : 'Update Password'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* EDIT USERNAME MODAL */}
      {editUsernameUser &&
        createPortal(
          <div className="fixed inset-0 z-[10000] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Edit College Login Username</h3>
                <button
                  type="button"
                  onClick={() => setEditUsernameUser(null)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Close</span>
                </button>
              </div>
              <form onSubmit={handleConfirmEditUsername} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    New Username (globally unique) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newUsernameInput}
                    onChange={(e) => setNewUsernameInput(e.target.value)}
                    className="w-full text-xs font-mono rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white outline-none"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditUsernameUser(null)}
                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={actionBusy}
                    className="px-4 py-2 rounded-xl bg-[#5B4DB7] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {actionBusy ? 'Saving...' : 'Save Username'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

// ==================== SUB-MODAL 1: PARTNER COLLEGE FORM (CREATE / EDIT / VIEW, 80-90vh/vw) ====================

const CollegeFormModal: React.FC<{
  mode: 'create' | 'edit' | 'view';
  initialCollege: CollegeDTO | null;
  existingCodes: string[];
  onSwitchToEdit: () => void;
  onViewMappedInterns: (college: CollegeDTO) => void;
  onAddAuthorityUser?: (college: CollegeDTO) => void;
  onClose: () => void;
  onSaved: () => void;
}> = ({
  mode,
  initialCollege,
  existingCodes,
  onSwitchToEdit,
  onViewMappedInterns,
  onAddAuthorityUser,
  onClose,
  onSaved,
}) => {
  const { toast } = useToast();
  const isViewOnly = mode === 'view';
  const isEditing = mode === 'edit' && !!initialCollege;
  const isCreating = mode === 'create';

  const [collegeName, setCollegeName] = useState(initialCollege?.collegeName || '');
  const [collegeCode, setCollegeCode] = useState(() =>
    initialCollege?.collegeCode || generateAutoCollegeCode(initialCollege?.collegeName || '', existingCodes)
  );
  const [collegeType, setCollegeType] = useState(initialCollege?.collegeType || 'ENGINEERING');
  const [city, setCity] = useState(initialCollege?.city || '');
  const [stateVal, setStateVal] = useState(initialCollege?.state || 'Maharashtra');
  const [address, setAddress] = useState(initialCollege?.address || '');
  const [website, setWebsite] = useState(initialCollege?.website || '');
  const [establishedYear, setEstablishedYear] = useState<string>(
    initialCollege?.establishedYear ? String(initialCollege.establishedYear) : ''
  );
  const [primaryContactName, setPrimaryContactName] = useState(initialCollege?.primaryContactName || '');
  const [primaryContactDesignation, setPrimaryContactDesignation] = useState(
    initialCollege?.primaryContactDesignation || 'Principal'
  );
  const [contactEmail, setContactEmail] = useState(initialCollege?.contactEmail || '');
  const [contactPhone, setContactPhone] = useState(initialCollege?.contactPhone || '');
  const [status, setStatus] = useState(initialCollege?.status || 'Active');
  const [saving, setSaving] = useState(false);

  const usedCodeSet = new Set(existingCodes.map((c) => (c || '').trim().toUpperCase()).filter(Boolean));

  const handleCollegeNameChange = (nextName: string) => {
    setCollegeName(nextName);
    if (isCreating) {
      const nextPrefix = buildCollegeCodePrefix(nextName);
      const currentSuffix = collegeCode.includes('-') ? collegeCode.split('-')[1] : '';
      const candidate = currentSuffix ? `${nextPrefix}-${currentSuffix}` : '';
      if (candidate && !usedCodeSet.has(candidate)) {
        setCollegeCode(candidate);
      } else {
        setCollegeCode(generateAutoCollegeCode(nextName, existingCodes));
      }
    }
  };

  const handleRegenerateCode = () => {
    if (!isCreating) return;
    setCollegeCode(generateAutoCollegeCode(collegeName, [...existingCodes, collegeCode]));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isViewOnly) return;
    if (!collegeName.trim()) {
      toast.warning('College / Institute name is required.', 'Validation');
      return;
    }
    const finalCode = (collegeCode || generateAutoCollegeCode(collegeName, existingCodes)).trim().toUpperCase();
    setSaving(true);
    try {
      const payload: CollegeRequestPayload = {
        collegeName: collegeName.trim(),
        collegeCode: finalCode,
        autoGenerateCode: isCreating,
        collegeType,
        city: city.trim() || undefined,
        state: stateVal.trim() || undefined,
        address: address.trim() || undefined,
        website: website.trim() || undefined,
        establishedYear: establishedYear ? Number(establishedYear) : undefined,
        primaryContactName: primaryContactName.trim() || undefined,
        primaryContactDesignation: primaryContactDesignation.trim() || undefined,
        contactEmail: contactEmail.trim() || undefined,
        contactPhone: contactPhone.trim() || undefined,
        status,
      };
      if (isEditing && initialCollege) {
        await updateCollege(initialCollege.id, payload);
        toast.success('Partner college updated successfully.', 'Saved');
      } else {
        const created = await createCollege(payload);
        toast.success(`Partner college registered with code ${created.collegeCode}.`, 'Created');
      }
      onSaved();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save college', 'Error');
    } finally {
      setSaving(false);
    }
  };

  const collegeTypeLabel =
    COLLEGE_TYPE_OPTIONS.find((t) => t.value === (initialCollege?.collegeType || collegeType))?.label ||
    collegeType;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-2 sm:p-4 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label={
        isViewOnly
          ? `View College — ${initialCollege?.collegeName || ''}`
          : isEditing
            ? `Edit College — ${initialCollege?.collegeName || ''}`
            : 'Register Partner College / Institute'
      }
    >
      <div className="w-[92vw] sm:w-[86vw] lg:w-[82vw] max-w-[90vw] sm:h-[85vh] max-h-[88vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="px-5 sm:px-7 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/80 dark:bg-slate-950/70 shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-purple-100 dark:bg-purple-950/70 text-[#5B4DB7] dark:text-purple-300 flex items-center justify-center shrink-0">
                <Building2 className="w-4 h-4" />
              </div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
                {isViewOnly
                  ? `Partner College — ${initialCollege?.collegeName}`
                  : isEditing
                    ? `Edit College — ${initialCollege?.collegeName}`
                    : 'Register Partner College / Institute'}
              </h2>
              {isViewOnly && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-[#5B4DB7] dark:bg-purple-950 dark:text-purple-300">
                  Read-Only View
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {isViewOnly
                ? `Short Code: ${initialCollege?.collegeCode} • System Ref: ${initialCollege?.collegeCodeId}`
                : 'Configure partner college metadata for student mapping & authority portal login.'}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
            <span>Close</span>
          </button>
        </div>

        {/* Modal Body */}
        {isViewOnly && initialCollege ? (
          <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-5 space-y-5">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">Short College Code</span>
                <strong className="font-mono text-sm text-[#5B4DB7] dark:text-purple-300">
                  {initialCollege.collegeCode}
                </strong>
                <span className="block text-[10px] text-slate-400 mt-0.5 font-mono">
                  Ref: {initialCollege.collegeCodeId}
                </span>
              </div>

              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">Authority Accounts</span>
                <div className="flex items-center gap-2 mt-0.5">
                  <strong className="text-base text-slate-900 dark:text-white">{initialCollege.usersCount ?? 0}</strong>
                  <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                    ({initialCollege.onlineUsersCount ?? 0} online)
                  </span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">Interns</span>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <GraduationCap className="w-4 h-4 text-[#5B4DB7]" />
                  <strong className="text-base text-slate-900 dark:text-white">
                    {initialCollege.mappedInternsCount ?? 0}
                  </strong>
                </div>
              </div>

              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">Portal Status</span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 mt-1 rounded-full text-[11px] font-semibold ${
                    initialCollege.status === 'Active'
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                  }`}
                >
                  {initialCollege.status}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 space-y-3">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#5B4DB7]" />
                  <span>Institution &amp; Campus Details</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <span className="text-[11px] text-slate-400 block">College / Institute Name</span>
                    <strong className="text-slate-900 dark:text-white">{initialCollege.collegeName}</strong>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block">Institute Type</span>
                    <strong className="text-slate-800 dark:text-slate-200">{collegeTypeLabel}</strong>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block">Established Year</span>
                    <strong className="text-slate-800 dark:text-slate-200">{initialCollege.establishedYear || '—'}</strong>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block">City / State</span>
                    <strong className="text-slate-800 dark:text-slate-200">
                      {[initialCollege.city, initialCollege.state].filter(Boolean).join(', ') || '—'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block">Website</span>
                    {initialCollege.website ? (
                      <span className="inline-flex items-center gap-1 font-medium text-[#5B4DB7] dark:text-purple-400 break-all">
                        <Globe className="w-3 h-3 shrink-0" />
                        {initialCollege.website}
                      </span>
                    ) : (
                      <strong className="text-slate-800 dark:text-slate-200">—</strong>
                    )}
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-[11px] text-slate-400 block">Campus Address</span>
                    <strong className="text-slate-800 dark:text-slate-200">{initialCollege.address || '—'}</strong>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 space-y-3">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[#5B4DB7]" />
                  <span>Primary Contact &amp; Audit Record</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <span className="text-[11px] text-slate-400 block">Primary Contact Person</span>
                    <strong className="text-slate-900 dark:text-white">{initialCollege.primaryContactName || '—'}</strong>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block">Designation</span>
                    <strong className="text-slate-800 dark:text-slate-200">
                      {initialCollege.primaryContactDesignation || '—'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block">Contact Email</span>
                    <span className="inline-flex items-center gap-1 font-medium text-slate-800 dark:text-slate-200 break-all">
                      <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                      {initialCollege.contactEmail || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block">Contact Phone</span>
                    <span className="inline-flex items-center gap-1 font-medium text-slate-800 dark:text-slate-200">
                      <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                      {initialCollege.contactPhone || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block">Registered By</span>
                    <strong className="text-slate-800 dark:text-slate-200">{initialCollege.createdBy || 'System'}</strong>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block">Created / Updated</span>
                    <strong className="text-[11px] font-mono text-slate-700 dark:text-slate-300 block">
                      {initialCollege.createdAt || '—'}
                    </strong>
                    {initialCollege.updatedAt && (
                      <span className="text-[10px] font-mono text-slate-400 block">
                        Updated: {initialCollege.updatedAt}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <form id="college-modal-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 sm:px-7 py-5 space-y-5">
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/20 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Institution Identity &amp; Unique Code
                </h3>
                {isCreating && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                    <Sparkles className="w-3 h-3" />
                    Auto Collision Protection Active
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    College / Institute Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={collegeName}
                    onChange={(e) => handleCollegeNameChange(e.target.value)}
                    placeholder="Enter college or institute full name"
                    className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-purple-500/40"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Short College Code <span className="text-rose-500">*</span>
                    </label>
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#5B4DB7] dark:text-purple-300">
                      {isCreating ? (
                        <>
                          <Sparkles className="w-3 h-3" />
                          Auto-generated
                        </>
                      ) : (
                        <>
                          <Lock className="w-3 h-3" />
                          Locked
                        </>
                      )}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      required
                      readOnly
                      value={collegeCode}
                      title={
                        isCreating
                          ? 'Auto-generated unique short code (independent of backend ID) to prevent duplicate collisions'
                          : 'Assigned unique college short code'
                      }
                      className="w-full text-xs font-mono font-semibold uppercase rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/80 px-3 py-2 text-slate-800 dark:text-slate-100 outline-none cursor-default select-all"
                    />
                    {isCreating && (
                      <button
                        type="button"
                        onClick={handleRegenerateCode}
                        title="Regenerate another unique short code"
                        className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-purple-200 dark:border-purple-800 bg-purple-50 dark:bg-purple-950/50 text-[11px] font-semibold text-[#5B4DB7] dark:text-purple-300 hover:bg-purple-100 dark:hover:bg-purple-900/50 cursor-pointer shrink-0"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span className="hidden xl:inline">New</span>
                      </button>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                    {isCreating
                      ? 'Auto-generated unique code (no backend ID dependency) to prevent duplicates.'
                      : `System Ref: ${initialCollege?.collegeCodeId || 'Assigned'}`}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Institute Type</label>
                  <select
                    value={collegeType}
                    onChange={(e) => setCollegeType(e.target.value)}
                    className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white outline-none"
                  >
                    {COLLEGE_TYPE_OPTIONS.map((t) => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Established Year</label>
                  <input
                    type="number"
                    value={establishedYear}
                    onChange={(e) => setEstablishedYear(e.target.value)}
                    placeholder="YYYY"
                    className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Portal Status</label>
                  <select
                    value={status}
                    disabled={initialCollege?.isInternalDefault}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white outline-none disabled:opacity-60"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 space-y-3">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Location &amp; Campus Details
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">City</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Enter city"
                    className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">State</label>
                  <input
                    type="text"
                    value={stateVal}
                    onChange={(e) => setStateVal(e.target.value)}
                    placeholder="Enter state"
                    className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Website</label>
                  <input
                    type="text"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder="Enter official website URL"
                    className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white outline-none"
                  />
                </div>

                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Address</label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Enter campus address"
                    className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 space-y-3">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Primary Institutional Contact
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Primary Contact Person</label>
                  <input
                    type="text"
                    value={primaryContactName}
                    onChange={(e) => setPrimaryContactName(e.target.value)}
                    placeholder="Enter Principal / TPO / HOD name"
                    className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Contact Designation</label>
                  <input
                    type="text"
                    value={primaryContactDesignation}
                    onChange={(e) => setPrimaryContactDesignation(e.target.value)}
                    placeholder="Enter designation"
                    className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Contact Email</label>
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="Enter official contact email"
                    className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Contact Phone</label>
                  <input
                    type="text"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="Enter contact phone number"
                    className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white outline-none"
                  />
                </div>
              </div>
            </div>
          </form>
        )}

        <div className="px-5 sm:px-7 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/70 flex flex-wrap items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
          >
            Close
          </button>
          {isViewOnly && initialCollege ? (
            <>
              <button
                type="button"
                onClick={() => onViewMappedInterns(initialCollege)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-purple-200 dark:border-purple-800 bg-purple-50 dark:bg-purple-950/50 text-xs font-semibold text-[#5B4DB7] dark:text-purple-300 hover:bg-purple-100 cursor-pointer"
              >
                <GraduationCap className="w-3.5 h-3.5" />
                <span>View Interns ({initialCollege.mappedInternsCount ?? 0})</span>
              </button>
              {!initialCollege.isInternalDefault && onAddAuthorityUser && (
                <button
                  type="button"
                  onClick={() => onAddAuthorityUser(initialCollege)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Authority User</span>
                </button>
              )}
              <button
                type="button"
                onClick={onSwitchToEdit}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#5B4DB7] hover:bg-[#4E41A2] text-white text-xs font-semibold cursor-pointer"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>Edit College</span>
              </button>
            </>
          ) : (
            <button
              type="submit"
              form="college-modal-form"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#5B4DB7] hover:bg-[#4E41A2] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving...' : isEditing ? 'Update College' : 'Register College'}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};

// ==================== SUB-MODAL 2: COLLEGE USER FORM (80-90vh/vw) ====================

const CollegeUserModal: React.FC<{
  initialCollegeId: number | '';
  lockedCollege: { id: number; name?: string; code?: string } | null;
  initialUser: CollegeUserDTO | null;
  onClose: () => void;
  onSaved: () => void;
}> = ({ initialCollegeId, lockedCollege, initialUser, onClose, onSaved }) => {
  const { toast } = useToast();
  const isEditing = !!initialUser;
  const isCollegeLocked = isEditing || Boolean(lockedCollege);

  const [collegeId, setCollegeId] = useState<number | ''>(
    initialUser?.collegeId ?? lockedCollege?.id ?? initialCollegeId
  );
  const [selectedCollegeMeta, setSelectedCollegeMeta] = useState<{
    name?: string;
    code?: string;
  }>({
    name: initialUser?.collegeName ?? lockedCollege?.name,
    code: initialUser?.collegeCode ?? lockedCollege?.code,
  });
  const [fullName, setFullName] = useState(initialUser?.fullName || '');
  const [email, setEmail] = useState(initialUser?.email || '');
  const [phone, setPhone] = useState(initialUser?.phone || '');
  const [designation, setDesignation] = useState(initialUser?.designation || 'HOD');
  const [departmentScope, setDepartmentScope] = useState(initialUser?.departmentScope || '');
  const [username, setUsername] = useState(initialUser?.username || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(!isEditing);
  const [forcePasswordReset, setForcePasswordReset] = useState(initialUser?.forcePasswordReset ?? true);
  const [loginEnabled, setLoginEnabled] = useState(initialUser?.loginEnabled ?? true);
  const [status, setStatus] = useState(initialUser?.status || 'Active');
  const [allowedModules, setAllowedModules] = useState<string[]>(
    initialUser?.allowedModules && Array.isArray(initialUser.allowedModules)
      ? initialUser.allowedModules
      : getDefaultCollegeModulesForDesignation(initialUser?.designation || 'HOD')
  );
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Existing authority accounts preview for the selected college
  const [existingCollegeUsers, setExistingCollegeUsers] = useState<CollegeUserDTO[]>([]);
  const [existingUsersTotal, setExistingUsersTotal] = useState(0);
  const [isFetchingExisting, setIsFetchingExisting] = useState(false);

  useEffect(() => {
    if (!collegeId) {
      setExistingCollegeUsers([]);
      setExistingUsersTotal(0);
      return;
    }
    let cancelled = false;
    setIsFetchingExisting(true);
    fetchAllCollegeUsers({ collegeId: Number(collegeId), page: 0, size: 50 })
      .then((res) => {
        if (cancelled) return;
        setExistingCollegeUsers(res.content);
        setExistingUsersTotal(res.totalElements);
      })
      .catch(() => {
        if (!cancelled) {
          setExistingCollegeUsers([]);
          setExistingUsersTotal(0);
        }
      })
      .finally(() => {
        if (!cancelled) setIsFetchingExisting(false);
      });
    return () => {
      cancelled = true;
    };
  }, [collegeId]);

  const handleGeneratePassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#';
    let pwd = '';
    for (let i = 0; i < 10; i++) {
      pwd += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setPassword(pwd);
    setShowPassword(true);
    setFormError('');
  };

  const handleSuggestUsername = () => {
    const rawFromName = fullName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
    const rawFromEmail = email.trim().toLowerCase().split('@')[0]?.replace(/[^a-z0-9._-]/g, '') || '';
    const desigTag = designation
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '')
      .slice(0, 6);
    const codeTag = (selectedCollegeMeta.code || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '')
      .slice(0, 5);
    const base = rawFromName || rawFromEmail || (desigTag || 'authority');
    const candidateBase = codeTag ? `${base}_${codeTag}` : `${base}_${desigTag || 'clg'}`;
    const existingSet = new Set(existingCollegeUsers.map((u) => u.username.toLowerCase()));
    let candidate = candidateBase.slice(0, 32);
    let idx = 2;
    while (existingSet.has(candidate) || candidate.length < 3) {
      candidate = `${candidateBase.slice(0, 26)}${idx++}`;
    }
    setUsername(candidate);
    setFormError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!collegeId) {
      const msg = 'Please select a Partner College.';
      setFormError(msg);
      toast.warning(msg, 'Validation');
      return;
    }
    const cleanName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanUsername = username.trim().replace(/\s+/g, '').toLowerCase();
    const cleanPassword = password.trim();

    if (!cleanName || !cleanEmail) {
      const msg = 'Full name and official email are required.';
      setFormError(msg);
      toast.warning(msg, 'Validation');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      const msg = 'Please enter a valid official email address.';
      setFormError(msg);
      toast.warning(msg, 'Validation');
      return;
    }
    if (cleanUsername.length < 3) {
      const msg = 'Login username must be at least 3 characters (without spaces).';
      setFormError(msg);
      toast.warning(msg, 'Validation');
      return;
    }
    if (!isEditing && cleanPassword.length < 6) {
      const msg = 'Initial password must be at least 6 characters.';
      setFormError(msg);
      toast.warning(msg, 'Validation');
      return;
    }
    if (isEditing && cleanPassword.length > 0 && cleanPassword.length < 6) {
      const msg = 'New password must be at least 6 characters.';
      setFormError(msg);
      toast.warning(msg, 'Validation');
      return;
    }

    setSaving(true);
    try {
      const payload: CollegeUserRequestPayload = {
        fullName: cleanName,
        email: cleanEmail,
        phone: phone.trim() || undefined,
        designation,
        departmentScope: departmentScope.trim() || undefined,
        username: cleanUsername,
        password: cleanPassword || undefined,
        forcePasswordReset,
        loginEnabled,
        status,
        allowedModules,
      };
      if (isEditing && initialUser) {
        await updateCollegeUser(initialUser.id, payload);
        toast.success('College authority account updated.', 'Updated');
      } else {
        await createCollegeUser(Number(collegeId), payload);
        toast.success(
          `Authority account @${cleanUsername} created for ${selectedCollegeMeta.name || 'partner college'}.`,
          'Created'
        );
      }
      onSaved();
    } catch (err: any) {
      const errMsg = err?.message || 'Failed to save college user';
      setFormError(errMsg);
      toast.error(errMsg, 'Error');
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-2 sm:p-4 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? `Edit Authority — ${initialUser?.fullName}` : 'Create College Authority Login Account'}
    >
      <div className="w-[92vw] sm:w-[86vw] lg:w-[82vw] max-w-[90vw] sm:h-[85vh] max-h-[88vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="px-5 sm:px-7 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-950/60 shrink-0">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                {isEditing ? `Edit Authority — ${initialUser?.fullName}` : 'Create College Authority Login Account'}
              </h2>
              {selectedCollegeMeta.name && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-[#5B4DB7] dark:bg-purple-950 dark:text-purple-300">
                  {selectedCollegeMeta.name}
                  {selectedCollegeMeta.code ? ` (${selectedCollegeMeta.code})` : ''}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Create login credentials for Principal, HOD, T&amp;P Coordinator, CR, or Monitor (strictly scoped to this college&apos;s interns).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
            <span>Close</span>
          </button>
        </div>

        <form id="college-user-modal-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 sm:px-7 py-5 space-y-5">
          <div className="max-w-5xl mx-auto space-y-5">
            {formError && (
              <div className="p-3 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            {/* Multi-Authority Support Reminder & Existing Accounts List */}
            <div className="p-3.5 rounded-2xl border border-purple-200/80 dark:border-purple-800/60 bg-purple-50/50 dark:bg-purple-950/20 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#5B4DB7] dark:text-purple-300">
                  <Info className="w-4 h-4 shrink-0" />
                  <span>Multiple Authority Users Supported Per College</span>
                </div>
                {collegeId && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-white dark:bg-slate-900 border border-purple-200 dark:border-purple-800 text-[#5B4DB7] dark:text-purple-300">
                    {isFetchingExisting ? (
                      <>
                        <Loader2 className="w-3 h-3 animate-spin" />
                        <span>Checking accounts...</span>
                      </>
                    ) : (
                      <>
                        <Users className="w-3 h-3" />
                        <span>{existingUsersTotal} existing account(s) for this college</span>
                      </>
                    )}
                  </span>
                )}
              </div>
              <p className="text-[11.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
                Reminder: You can register <strong>more than one</strong> authority login for the same college (e.g., Principal, HOD, T&amp;P Coordinator, CR, and Monitor). Each account has its own unique username, password, and configurable sidebar links.
              </p>
              {collegeId && !isFetchingExisting && existingCollegeUsers.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400 mr-1">
                    Existing accounts:
                  </span>
                  {existingCollegeUsers.slice(0, 8).map((eu) => (
                    <span
                      key={eu.id}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[10.5px] text-slate-700 dark:text-slate-200"
                    >
                      <span className="font-mono font-semibold text-[#5B4DB7] dark:text-purple-300">
                        @{eu.username}
                      </span>
                      <span className="text-slate-400">•</span>
                      <span>{eu.designation}</span>
                    </span>
                  ))}
                  {existingUsersTotal > 8 && (
                    <span className="text-[10.5px] text-slate-500">+{existingUsersTotal - 8} more</span>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Partner College <span className="text-rose-500">*</span>
                  </label>
                  {isCollegeLocked && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#5B4DB7] dark:text-purple-300">
                      <Lock className="w-3 h-3" />
                      {isEditing ? 'Locked to College' : 'Selected College (Locked)'}
                    </span>
                  )}
                </div>
                <CollegeSearchSelect
                  value={collegeId}
                  includeInternal={false}
                  required
                  allowClear={!isCollegeLocked}
                  disabled={isCollegeLocked}
                  initialLabel={selectedCollegeMeta.name}
                  initialCode={selectedCollegeMeta.code}
                  placeholder="Search partner college by name, code, or city..."
                  onChange={(pickedId, opt) => {
                    setCollegeId(pickedId ?? '');
                    setSelectedCollegeMeta({
                      name: opt?.collegeName,
                      code: opt?.collegeCode,
                    });
                    setFormError('');
                  }}
                />
                {isCollegeLocked && !isEditing && (
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                    Pre-selected from this college&apos;s Add Authority action and fixed to prevent adding to another college by mistake.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Authority Designation <span className="text-rose-500">*</span></label>
                <select
                  value={designation}
                  onChange={(e) => {
                    const nextDesig = e.target.value;
                    setDesignation(nextDesig);
                    if (!isEditing) {
                      setAllowedModules(getDefaultCollegeModulesForDesignation(nextDesig));
                    }
                  }}
                  className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white outline-none"
                >
                  {COLLEGE_USER_DESIGNATIONS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Full Name <span className="text-rose-500">*</span></label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    setFormError('');
                  }}
                  placeholder="Enter authority full name"
                  className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-purple-500/40"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Official Email <span className="text-rose-500">*</span></label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setFormError('');
                  }}
                  placeholder="Enter official email address"
                  className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-purple-500/40"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Phone Number</label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Enter mobile number"
                  className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-purple-500/40"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Department / Branch Scope</label>
                <input
                  type="text"
                  value={departmentScope}
                  onChange={(e) => setDepartmentScope(e.target.value)}
                  placeholder="Enter department scope (e.g. Computer Engineering)"
                  className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-purple-500/40"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Login Username <span className="text-rose-500">*</span></label>
                  <button
                    type="button"
                    onClick={handleSuggestUsername}
                    className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#5B4DB7] dark:text-purple-400 hover:underline cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    Suggest
                  </button>
                </div>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value.replace(/\s+/g, '').toLowerCase());
                    setFormError('');
                  }}
                  placeholder="Enter unique login username"
                  className="w-full text-xs font-mono rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-purple-500/40"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    {isEditing ? 'New Password (Optional)' : <>Initial Password <span className="text-rose-500">*</span></>}
                  </label>
                  <button
                    type="button"
                    onClick={handleGeneratePassword}
                    className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#5B4DB7] dark:text-purple-400 hover:underline cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    Generate
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required={!isEditing}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setFormError('');
                    }}
                    placeholder={isEditing ? 'Leave blank to keep existing' : 'Min 6 characters'}
                    className="w-full text-xs font-mono rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-3 pr-9 py-2 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-purple-500/40"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    title={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Account Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white outline-none"
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                  <option value="Suspended">Suspended</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-6 pt-1">
              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={loginEnabled}
                  onChange={(e) => setLoginEnabled(e.target.checked)}
                />
                <span>Enable College Portal Login Access</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={forcePasswordReset}
                  onChange={(e) => setForcePasswordReset(e.target.checked)}
                />
                <span>Require password update on first login (No forgot password available to college users)</span>
              </label>
            </div>

            {/* Sidebar Navigation Link Access Configuration */}
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-semibold text-slate-900 dark:text-white">
                      Sidebar Navigation Link Access
                    </label>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300">
                      {allowedModules.length} of {COLLEGE_SIDEBAR_MODULE_OPTIONS.length} Enabled
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Choose exactly which College Portal sidebar navigation links this authority can access and view
                  </p>
                </div>

                <div className="flex items-center gap-1.5 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => setAllowedModules(COLLEGE_SIDEBAR_MODULE_OPTIONS.map((m) => m.id))}
                    className="px-2.5 py-1 text-[10.5px] font-medium rounded-md bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 hover:bg-purple-100 transition-colors cursor-pointer"
                  >
                    All Links
                  </button>
                  <button
                    type="button"
                    onClick={() => setAllowedModules(getDefaultCollegeModulesForDesignation(designation))}
                    className="px-2.5 py-1 text-[10.5px] font-medium rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 transition-colors cursor-pointer"
                  >
                    Role Default
                  </button>
                  <button
                    type="button"
                    onClick={() => setAllowedModules([])}
                    className="px-2.5 py-1 text-[10.5px] font-medium rounded-md bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 transition-colors cursor-pointer"
                  >
                    Revoke All
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
                {COLLEGE_SIDEBAR_MODULE_OPTIONS.map((mod) => {
                  const isChecked = allowedModules.includes(mod.id);
                  return (
                    <div
                      key={mod.id}
                      onClick={() =>
                        setAllowedModules((prev) =>
                          prev.includes(mod.id) ? prev.filter((id) => id !== mod.id) : [...prev, mod.id]
                        )
                      }
                      className={`p-2.5 rounded-xl border transition-all flex items-start gap-2.5 select-none cursor-pointer ${
                        isChecked
                          ? 'bg-purple-50/60 dark:bg-purple-950/30 border-purple-300 dark:border-purple-800'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 opacity-65 hover:opacity-100'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => {}}
                        className="mt-0.5 rounded border-slate-300 dark:border-slate-600 text-purple-600 focus:ring-purple-500 cursor-pointer pointer-events-none"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                            {mod.label}
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-1.5 py-0.2 rounded shrink-0 ${
                              isChecked
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                            }`}
                          >
                            {isChecked ? 'Has Access' : 'No Access'}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                          {mod.desc}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </form>

        <div className="px-5 sm:px-7 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            Close
          </button>
          <button
            type="submit"
            form="college-user-modal-form"
            disabled={saving}
            className="px-5 py-2 rounded-xl bg-[#5B4DB7] hover:bg-[#4E41A2] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Saving...' : isEditing ? 'Update Account' : 'Create Account'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
