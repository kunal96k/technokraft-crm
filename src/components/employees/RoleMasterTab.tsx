import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Award,
  Plus,
  Search,
  RefreshCw,
  Edit2,
  Trash2,
  Eye,
  X,
  Loader2,
  ShieldCheck,
  CheckCircle2,
  ImagePlus,
  Upload,
  MoreVertical,
  ArrowUpDown,
  ChevronUp,
  ChevronDown,
  Users,
  Power,
  AlertCircle,
  Sparkles,
  FileCheck2,
  Lock,
} from 'lucide-react';
import {
  RoleMasterRecord,
  RoleMasterSummary,
} from '../../types/roles';
import {
  fetchRoleSummary,
  fetchRolesPage,
  createRole,
  updateRole,
  updateRoleStatus,
  uploadRoleLogo,
  removeRoleLogo,
  deleteRole,
} from '../../services/roleMasterService';
import { RoleLogoBadge } from '../common/RoleLogoBadge';
import { ServerPaginationBar } from '../common/ServerPaginationBar';
import { ConfirmationModal } from '../common/ConfirmationModal';
import { buildSafeApiUrl } from '../../utils/urlUtils';

type SortField = 'displayOrder' | 'roleName' | 'roleCode' | 'isActive' | 'updatedAt';

interface RoleMasterTabProps {
  onRolesChanged?: () => void;
  onShowToast?: (msg: string) => void;
}

const MAX_LOGO_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif'];

function useDebouncedValue<T>(value: T, delayMs = 250): [T, boolean] {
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

export const RoleMasterTab: React.FC<RoleMasterTabProps> = ({
  onRolesChanged,
  onShowToast,
}) => {
  const [summary, setSummary] = useState<RoleMasterSummary | null>(null);
  const [roles, setRoles] = useState<RoleMasterRecord[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, isDebouncing] = useDebouncedValue(searchInput, 250);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE' | 'SYSTEM'>('ALL');
  const [logoFilter, setLogoFilter] = useState<'ALL' | 'WITH_LOGO' | 'MISSING_LOGO'>('ALL');

  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [sortBy, setSortBy] = useState<SortField>('displayOrder');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  // Floating row action menu
  const [floatingMenu, setFloatingMenu] = useState<{
    record: RoleMasterRecord;
    top: number;
    right: number;
  } | null>(null);

  // Add / Edit / View Modal state
  const [modalMode, setModalMode] = useState<'create' | 'edit' | 'view' | null>(null);
  const [selectedRole, setSelectedRole] = useState<RoleMasterRecord | null>(null);
  const [deletingRole, setDeletingRole] = useState<RoleMasterRecord | null>(null);

  // Modal Form fields
  const [roleNameInput, setRoleNameInput] = useState('');
  const [descriptionInput, setDescriptionInput] = useState('');
  const [displayOrderInput, setDisplayOrderInput] = useState<number>(100);
  const [isActiveInput, setIsActiveInput] = useState<boolean>(true);
  const [selectedLogoFile, setSelectedLogoFile] = useState<File | null>(null);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(null);
  const [removeExistingLogo, setRemoveExistingLogo] = useState(false);
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const logoInputRef = useRef<HTMLInputElement>(null);

  const notify = useCallback(
    (msg: string) => {
      if (onShowToast) {
        onShowToast(msg);
      }
    },
    [onShowToast]
  );

  const loadSummary = useCallback(async () => {
    try {
      const sum = await fetchRoleSummary();
      setSummary(sum);
    } catch (err) {
      console.error('[RoleMasterTab] Failed to load summary:', err);
    }
  }, []);

  const loadRoles = useCallback(async () => {
    setIsLoading(true);
    try {
      const hasLogoParam =
        logoFilter === 'WITH_LOGO' ? true : logoFilter === 'MISSING_LOGO' ? false : null;
      const res = await fetchRolesPage({
        search: debouncedSearch || undefined,
        status: statusFilter,
        hasLogo: hasLogoParam,
        page,
        size: pageSize,
        sortBy,
        sortDirection,
      });
      setRoles(res.content);
      setTotalElements(res.totalElements);
      setTotalPages(res.totalPages);
    } catch (err: any) {
      console.error('[RoleMasterTab] Failed to load roles:', err);
      notify(err?.message || 'Failed to load Role Master records');
    } finally {
      setIsLoading(false);
    }
  }, [debouncedSearch, statusFilter, logoFilter, page, pageSize, sortBy, sortDirection, notify]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    loadRoles();
  }, [loadRoles]);

  // Close floating portal menu on outside click/scroll/resize
  useEffect(() => {
    if (!floatingMenu) return;
    const handleClose = () => setFloatingMenu(null);
    window.addEventListener('click', handleClose);
    window.addEventListener('scroll', handleClose, true);
    window.addEventListener('resize', handleClose);
    return () => {
      window.removeEventListener('click', handleClose);
      window.removeEventListener('scroll', handleClose, true);
      window.removeEventListener('resize', handleClose);
    };
  }, [floatingMenu]);

  // Clean up object URL on unmount or file change
  useEffect(() => {
    return () => {
      if (logoPreviewUrl && logoPreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(logoPreviewUrl);
      }
    };
  }, [logoPreviewUrl]);

  const openModal = (mode: 'create' | 'edit' | 'view', role?: RoleMasterRecord) => {
    if (logoPreviewUrl && logoPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(logoPreviewUrl);
    }
    setModalMode(mode);
    setSelectedRole(role || null);
    setRoleNameInput(role?.roleName || '');
    setDescriptionInput(role?.description || '');
    setDisplayOrderInput(role?.displayOrder ?? 100);
    setIsActiveInput(role ? role.isActive : true);
    setSelectedLogoFile(null);
    setLogoPreviewUrl(role?.roleLogo ? buildSafeApiUrl(role.roleLogo) : null);
    setRemoveExistingLogo(false);
    setFormError('');
    setIsSaving(false);
  };

  const closeModal = () => {
    if (logoPreviewUrl && logoPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(logoPreviewUrl);
    }
    setModalMode(null);
    setSelectedRole(null);
    setSelectedLogoFile(null);
    setLogoPreviewUrl(null);
    setRemoveExistingLogo(false);
    setFormError('');
  };

  const handleFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const validExt = ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext);
    if (!ALLOWED_IMAGE_TYPES.includes(file.type) && !validExt) {
      setFormError('Please select a PNG, JPG, JPEG, WEBP, or GIF image for the designation logo.');
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      setFormError('Role logo image size cannot exceed 5 MB.');
      return;
    }

    if (logoPreviewUrl && logoPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(logoPreviewUrl);
    }
    setFormError('');
    setSelectedLogoFile(file);
    setRemoveExistingLogo(false);
    setLogoPreviewUrl(URL.createObjectURL(file));
  };

  const handleClearLogo = () => {
    if (logoPreviewUrl && logoPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(logoPreviewUrl);
    }
    setSelectedLogoFile(null);
    setLogoPreviewUrl(null);
    setRemoveExistingLogo(true);
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = roleNameInput.trim();
    if (!trimmedName) {
      setFormError('Role / Designation name is mandatory.');
      return;
    }

    setIsSaving(true);
    setFormError('');
    try {
      let saved: RoleMasterRecord;
      if (modalMode === 'create') {
        saved = await createRole({
          roleName: trimmedName,
          description: descriptionInput.trim() || undefined,
          isActive: isActiveInput,
          displayOrder: Number(displayOrderInput) || 100,
        });
      } else if (selectedRole) {
        saved = await updateRole(selectedRole.id, {
          roleName: selectedRole.isSystemRole ? selectedRole.roleName : trimmedName,
          description: descriptionInput.trim(),
          isActive: isActiveInput,
          displayOrder: Number(displayOrderInput) || 100,
        });
      } else {
        return;
      }

      if (selectedLogoFile) {
        saved = await uploadRoleLogo(saved.id, selectedLogoFile);
      } else if (removeExistingLogo && selectedRole?.roleLogo) {
        saved = await removeRoleLogo(saved.id);
      }

      notify(
        modalMode === 'create'
          ? `Role "${saved.roleName}" (${saved.roleCode}) created cleanly.`
          : `Role "${saved.roleName}" updated cleanly.`
      );
      closeModal();
      await Promise.all([loadRoles(), loadSummary()]);
      onRolesChanged?.();
    } catch (err: any) {
      setFormError(err?.message || 'Failed to save role record.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleStatus = async (role: RoleMasterRecord) => {
    try {
      const next = !role.isActive;
      const updated = await updateRoleStatus(role.id, next);
      notify(`Role "${updated.roleName}" is now ${updated.isActive ? 'Active' : 'Inactive'}.`);
      await Promise.all([loadRoles(), loadSummary()]);
      onRolesChanged?.();
    } catch (err: any) {
      notify(err?.message || 'Could not update role status.');
    }
  };

  const handleQuickRemoveLogo = async (role: RoleMasterRecord) => {
    try {
      const updated = await removeRoleLogo(role.id);
      notify(`Removed logo image for "${updated.roleName}".`);
      await Promise.all([loadRoles(), loadSummary()]);
      onRolesChanged?.();
    } catch (err: any) {
      notify(err?.message || 'Failed to remove logo.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingRole) return;
    try {
      await deleteRole(deletingRole.id);
      notify(`Role "${deletingRole.roleName}" removed from active Role Master.`);
      setDeletingRole(null);
      await Promise.all([loadRoles(), loadSummary()]);
      onRolesChanged?.();
    } catch (err: any) {
      notify(err?.message || 'Cannot delete this role.');
      setDeletingRole(null);
    }
  };

  const handleSort = (field: SortField) => {
    if (sortBy === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortDirection('asc');
    }
    setPage(0);
  };

  const renderSortIcon = (field: SortField) => {
    if (sortBy !== field) return <ArrowUpDown className="w-3 h-3 text-slate-400 opacity-60" />;
    return sortDirection === 'asc' ? (
      <ChevronUp className="w-3.5 h-3.5 text-[#5B4DB7] dark:text-purple-400" />
    ) : (
      <ChevronDown className="w-3.5 h-3.5 text-[#5B4DB7] dark:text-purple-400" />
    );
  };

  const openActionMenu = (role: RoleMasterRecord, e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (floatingMenu?.record.id === role.id) {
      setFloatingMenu(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const menuHeight = 250;
    const spaceBelow = window.innerHeight - rect.bottom;
    const top = spaceBelow < menuHeight && rect.top > menuHeight ? rect.top - menuHeight - 4 : rect.bottom + 4;
    const right = Math.max(16, window.innerWidth - rect.right);
    setFloatingMenu({ record: role, top, right });
  };

  return (
    <div className="space-y-5">
      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={() => {
            setStatusFilter('ALL');
            setLogoFilter('ALL');
            setPage(0);
          }}
          className={`flex flex-col text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
            statusFilter === 'ALL' && logoFilter === 'ALL'
              ? 'ring-2 ring-purple-500/40 border-purple-400 dark:border-purple-600 bg-purple-50/20 dark:bg-purple-950/20'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between w-full mb-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Roles</span>
            <div className="w-7 h-7 rounded-lg bg-purple-50 dark:bg-purple-950/50 text-[#5B4DB7] dark:text-purple-300 flex items-center justify-center">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <span className="text-2xl font-bold text-slate-900 dark:text-white font-mono">
            {summary?.totalRoles ?? totalElements}
          </span>
          <span className="text-[11px] text-slate-400 mt-0.5">Central Role Master database</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter('ACTIVE');
            setLogoFilter('ALL');
            setPage(0);
          }}
          className={`flex flex-col text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
            statusFilter === 'ACTIVE'
              ? 'ring-2 ring-emerald-500/40 border-emerald-400 dark:border-emerald-600 bg-emerald-50/20 dark:bg-emerald-950/20'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between w-full mb-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Active Designations</span>
            <div className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <span className="text-2xl font-bold text-slate-900 dark:text-white font-mono">
            {summary?.activeRoles ?? 0}
          </span>
          <span className="text-[11px] text-slate-400 mt-0.5">Shown in system typeahead selectors</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter('ALL');
            setLogoFilter('WITH_LOGO');
            setPage(0);
          }}
          className={`flex flex-col text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
            logoFilter === 'WITH_LOGO'
              ? 'ring-2 ring-indigo-500/40 border-indigo-400 dark:border-indigo-600 bg-indigo-50/20 dark:bg-indigo-950/20'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between w-full mb-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Certificate Logo Ready</span>
            <div className="w-7 h-7 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <FileCheck2 className="w-4 h-4" />
            </div>
          </div>
          <span className="text-2xl font-bold text-slate-900 dark:text-white font-mono">
            {summary?.rolesWithLogo ?? 0}
          </span>
          <span className="text-[11px] text-slate-400 mt-0.5">With uploaded role logo emblem</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter('SYSTEM');
            setLogoFilter('ALL');
            setPage(0);
          }}
          className={`flex flex-col text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
            statusFilter === 'SYSTEM'
              ? 'ring-2 ring-amber-500/40 border-amber-400 dark:border-amber-600 bg-amber-50/20 dark:bg-amber-950/20'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between w-full mb-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">System Protected</span>
            <div className="w-7 h-7 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <span className="text-2xl font-bold text-slate-900 dark:text-white font-mono">
            {summary?.systemProtectedRoles ?? 0}
          </span>
          <span className="text-[11px] text-slate-400 mt-0.5">Core security roles</span>
        </button>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
          <div className="relative flex-1 max-w-md">
            {isDebouncing ? (
              <Loader2 className="w-4 h-4 text-[#5B4DB7] absolute left-3 top-1/2 -translate-y-1/2 animate-spin pointer-events-none" />
            ) : (
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            )}
            <input
              type="text"
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setPage(0);
              }}
              placeholder="Search role name, code, or description..."
              className="w-full pl-9 pr-8 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#5B4DB7]/30"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setPage(0);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as any);
              setPage(0);
            }}
            aria-label="Filter roles by status"
            className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800 px-3 py-2 text-slate-800 dark:text-slate-200 font-medium cursor-pointer"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active Roles Only</option>
            <option value="INACTIVE">Inactive Roles</option>
            <option value="SYSTEM">System Protected</option>
          </select>

          <select
            value={logoFilter}
            onChange={(e) => {
              setLogoFilter(e.target.value as any);
              setPage(0);
            }}
            aria-label="Filter roles by logo status"
            className="text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800 px-3 py-2 text-slate-800 dark:text-slate-200 font-medium cursor-pointer"
          >
            <option value="ALL">All Logo States</option>
            <option value="WITH_LOGO">Has Designation Logo</option>
            <option value="MISSING_LOGO">Missing Logo</option>
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              loadRoles();
              loadSummary();
            }}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => openModal('create')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#5B4DB7] hover:bg-[#4d3fa5] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Role</span>
          </button>
        </div>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-16 text-center text-xs text-slate-500">
          <Loader2 className="w-8 h-8 text-[#5B4DB7] animate-spin mx-auto mb-2" />
          <p className="font-semibold text-slate-800 dark:text-slate-100 text-sm">
            Loading Role Master Directory...
          </p>
        </div>
      ) : roles.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center">
          <Award className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">No Matching Roles Found</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
            No roles match your current filters. Create a new designation role with logo upload for certificate prints and team assignments.
          </p>
          <button
            type="button"
            onClick={() => openModal('create')}
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#5B4DB7] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Role</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
            <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
              <thead className="bg-slate-50/80 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400 select-none">
                <tr>
                  <th
                    className="py-3 px-4 cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
                    onClick={() => handleSort('roleName')}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Role / Designation</span>
                      {renderSortIcon('roleName')}
                    </div>
                  </th>
                  <th
                    className="py-3 px-3 cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
                    onClick={() => handleSort('roleCode')}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Role Code</span>
                      {renderSortIcon('roleCode')}
                    </div>
                  </th>
                  <th className="py-3 px-3">Certificate Logo</th>
                  <th className="py-3 px-3">Assigned Staff</th>
                  <th
                    className="py-3 px-3 cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
                    onClick={() => handleSort('isActive')}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Status</span>
                      {renderSortIcon('isActive')}
                    </div>
                  </th>
                  <th
                    className="py-3 px-3 cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
                    onClick={() => handleSort('displayOrder')}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Order</span>
                      {renderSortIcon('displayOrder')}
                    </div>
                  </th>
                  <th
                    className="py-3 px-3 cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
                    onClick={() => handleSort('updatedAt')}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Last Updated</span>
                      {renderSortIcon('updatedAt')}
                    </div>
                  </th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {roles.map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => openModal('view', r)}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 cursor-pointer transition-colors group"
                  >
                    <td className="py-3 px-4 max-w-xs">
                      <div className="flex items-center gap-3">
                        <RoleLogoBadge
                          roleName={r.roleName}
                          roleLogo={r.roleLogo}
                          isSystemRole={r.isSystemRole}
                          size="md"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-semibold text-slate-900 dark:text-white group-hover:text-[#5B4DB7] dark:group-hover:text-purple-400">
                              {r.roleName}
                            </span>
                            {r.isSystemRole && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-full text-[9.5px] font-semibold bg-purple-100 dark:bg-purple-950/70 text-[#5B4DB7] dark:text-purple-300 border border-purple-200 dark:border-purple-800/60">
                                <Lock className="w-2.5 h-2.5" />
                                System
                              </span>
                            )}
                          </div>
                          {r.description && (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[260px]">
                              {r.description}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap font-mono text-xs font-medium text-slate-700 dark:text-slate-300">
                      {r.roleCode}
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      {r.roleLogo ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                          <CheckCircle2 className="w-3 h-3" />
                          Uploaded
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openModal('edit', r);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 hover:bg-amber-100 dark:hover:bg-amber-900/50 cursor-pointer"
                        >
                          <Upload className="w-3 h-3" />
                          Upload Logo
                        </button>
                      )}
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono text-[11px] font-semibold">
                        <Users className="w-3 h-3 text-slate-400" />
                        {r.assignedEmployeeCount ?? 0}
                      </span>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                          r.isActive
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${r.isActive ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                        {r.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap font-mono text-[11px] text-slate-500">
                      #{r.displayOrder ?? 100}
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap text-[11px] text-slate-500 dark:text-slate-400">
                      {r.updatedAt || r.createdAt || '—'}
                    </td>

                    <td className="py-3 px-3 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={(e) => openActionMenu(r, e)}
                        aria-label={`Actions for ${r.roleName}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards View */}
          <div className="md:hidden grid grid-cols-1 sm:grid-cols-2 gap-3">
            {roles.map((r) => (
              <div
                key={r.id}
                onClick={() => openModal('view', r)}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs space-y-3 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <RoleLogoBadge
                      roleName={r.roleName}
                      roleLogo={r.roleLogo}
                      isSystemRole={r.isSystemRole}
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h4 className="font-bold text-sm text-slate-900 dark:text-white truncate">{r.roleName}</h4>
                        {r.isSystemRole && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-semibold bg-purple-100 text-[#5B4DB7] dark:bg-purple-950 dark:text-purple-300">
                            System
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-[10.5px] text-slate-500">{r.roleCode}</span>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                      r.isActive
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    {r.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>

                {r.description && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{r.description}</p>
                )}

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px]">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 font-medium">
                      <Users className="w-3.5 h-3.5 text-slate-400" />
                      {r.assignedEmployeeCount ?? 0} assigned
                    </span>
                    <span className={r.roleLogo ? 'text-emerald-600 font-semibold' : 'text-amber-600 font-medium'}>
                      {r.roleLogo ? '• Logo Ready' : '• No Logo'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openModal('edit', r);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-50 dark:bg-purple-950/50 text-[#5B4DB7] dark:text-purple-300 font-semibold cursor-pointer"
                  >
                    <Edit2 className="w-3 h-3" />
                    <span>Edit</span>
                  </button>
                </div>
              </div>
            ))}
          </div>

          <ServerPaginationBar
            page={page}
            pageSize={pageSize}
            totalElements={totalElements}
            totalPages={totalPages}
            itemLabel="roles"
            isLoading={isLoading}
            onPageChange={setPage}
            onPageSizeChange={(nextSize) => {
              setPageSize(nextSize);
              setPage(0);
            }}
          />
        </div>
      )}

      {/* Floating Action Menu */}
      {floatingMenu &&
        createPortal(
          <div
            style={{
              position: 'fixed',
              top: floatingMenu.top,
              right: floatingMenu.right,
              zIndex: 9999,
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-52 rounded-xl shadow-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 py-1.5 text-xs animate-in fade-in zoom-in-95 duration-100"
          >
            <button
              type="button"
              onClick={() => {
                const target = floatingMenu.record;
                setFloatingMenu(null);
                openModal('view', target);
              }}
              className="w-full px-3.5 py-2 text-left flex items-center gap-2.5 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-slate-500" />
              <span>View Role &amp; Logo</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const target = floatingMenu.record;
                setFloatingMenu(null);
                openModal('edit', target);
              }}
              className="w-full px-3.5 py-2 text-left flex items-center gap-2.5 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 cursor-pointer"
            >
              <Edit2 className="w-3.5 h-3.5 text-[#5B4DB7] dark:text-purple-400" />
              <span>Edit &amp; Upload Logo</span>
            </button>

            {!floatingMenu.record.isSystemRole ||
            !['system administrator', 'super admin'].includes(floatingMenu.record.roleName.trim().toLowerCase()) ? (
              <button
                type="button"
                onClick={() => {
                  const target = floatingMenu.record;
                  setFloatingMenu(null);
                  handleToggleStatus(target);
                }}
                className="w-full px-3.5 py-2 text-left flex items-center gap-2.5 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 cursor-pointer"
              >
                <Power className="w-3.5 h-3.5 text-amber-500" />
                <span>{floatingMenu.record.isActive ? 'Deactivate Role' : 'Activate Role'}</span>
              </button>
            ) : null}

            {floatingMenu.record.roleLogo && (
              <button
                type="button"
                onClick={() => {
                  const target = floatingMenu.record;
                  setFloatingMenu(null);
                  handleQuickRemoveLogo(target);
                }}
                className="w-full px-3.5 py-2 text-left flex items-center gap-2.5 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Remove Logo Image</span>
              </button>
            )}

            {!floatingMenu.record.isSystemRole && (
              <button
                type="button"
                onClick={() => {
                  const target = floatingMenu.record;
                  setFloatingMenu(null);
                  setDeletingRole(target);
                }}
                className="w-full px-3.5 py-2 text-left flex items-center gap-2.5 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer border-t border-slate-100 dark:border-slate-700/60 mt-1 pt-2"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Role</span>
              </button>
            )}
          </div>,
          document.body
        )}

      {/* Create / Edit / View Role Modal */}
      {modalMode &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto"
            onClick={(e) => {
              if (e.target === e.currentTarget) closeModal();
            }}
            role="dialog"
            aria-modal="true"
            aria-label="Role Master Dialog"
          >
            <div className="w-full max-w-xl bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150 my-4">
              {/* Header */}
              <div className="px-6 py-4 bg-slate-50/80 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-purple-100 dark:bg-purple-950/60 text-[#5B4DB7] dark:text-purple-300 flex items-center justify-center">
                    <Award className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                      {modalMode === 'create'
                        ? 'Add Role to Role Master'
                        : modalMode === 'edit'
                          ? 'Edit Role & Designation Logo'
                          : 'Role & Designation Details'}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {selectedRole?.roleCode
                        ? `Code: ${selectedRole.roleCode} • Certification & CRM role configuration`
                        : 'Dynamically available in all CRM role selectors'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeModal}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Close</span>
                </button>
              </div>

              {modalMode === 'view' && selectedRole ? (
                <div className="p-6 space-y-5 text-xs max-h-[75vh] overflow-y-auto">
                  <div className="p-4 rounded-2xl bg-gradient-to-br from-purple-50/90 via-indigo-50/40 to-white dark:from-purple-950/30 dark:via-slate-900 dark:to-slate-900 border border-purple-200/70 dark:border-purple-800/50 flex flex-col sm:flex-row items-center gap-4">
                    <RoleLogoBadge
                      roleName={selectedRole.roleName}
                      roleLogo={selectedRole.roleLogo}
                      isSystemRole={selectedRole.isSystemRole}
                      size="xl"
                    />
                    <div className="text-center sm:text-left min-w-0 flex-1">
                      <div className="flex items-center justify-center sm:justify-start gap-2 flex-wrap">
                        <h4 className="text-lg font-bold text-slate-900 dark:text-white">{selectedRole.roleName}</h4>
                        <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
                          {selectedRole.roleCode}
                        </span>
                        {selectedRole.isSystemRole && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-100 dark:bg-purple-950 text-[#5B4DB7] dark:text-purple-300">
                            <ShieldCheck className="w-3 h-3" />
                            System Protected
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                        {selectedRole.description || 'No description added yet.'}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-2">
                        {selectedRole.roleLogo
                          ? 'Certificate emblem ready for print layouts.'
                          : 'No designation logo uploaded yet. Edit this role to attach an emblem image.'}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60">
                      <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold block">
                        Status
                      </span>
                      <span className={`font-bold mt-1 block ${selectedRole.isActive ? 'text-emerald-600' : 'text-slate-500'}`}>
                        {selectedRole.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60">
                      <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold block">
                        Assigned Staff
                      </span>
                      <span className="font-bold font-mono text-slate-900 dark:text-white mt-1 block">
                        {selectedRole.assignedEmployeeCount ?? 0} Employee(s)
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 col-span-2 sm:col-span-1">
                      <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold block">
                        Display Order
                      </span>
                      <span className="font-bold font-mono text-slate-900 dark:text-white mt-1 block">
                        #{selectedRole.displayOrder ?? 100}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={closeModal}
                      className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Close
                    </button>
                    <button
                      type="button"
                      onClick={() => openModal('edit', selectedRole)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#5B4DB7] hover:bg-[#4d3fa5] text-white text-xs font-semibold cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      <span>Edit Role &amp; Logo</span>
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSaveRole} className="p-6 space-y-4 text-xs max-h-[75vh] overflow-y-auto">
                  {formError && (
                    <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/60 flex items-center gap-2 text-rose-700 dark:text-rose-300">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{formError}</span>
                    </div>
                  )}

                  {/* Role Name */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Role / Designation Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      disabled={Boolean(modalMode === 'edit' && selectedRole?.isSystemRole)}
                      value={roleNameInput}
                      onChange={(e) => setRoleNameInput(e.target.value)}
                      placeholder="e.g. AI / ML Engineer, Java Full Stack Intern"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#5B4DB7]/40 disabled:bg-slate-100 disabled:dark:bg-slate-800/60 disabled:text-slate-500 disabled:cursor-not-allowed"
                    />
                    {modalMode === 'edit' && selectedRole?.isSystemRole && (
                      <p className="text-[10.5px] text-amber-600 dark:text-amber-400 mt-1 flex items-center gap-1">
                        <Lock className="w-3 h-3 shrink-0" />
                        Core system privilege names are locked to protect authorization rules; you can upload a logo and update description.
                      </p>
                    )}
                  </div>

                  {/* Role / Designation Logo Image Upload */}
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
                          Role / Designation Logo Image
                        </span>
                        <span className="text-[10.5px] text-slate-500 dark:text-slate-400">
                          Stored for certification prints &amp; role selector badges (PNG, JPG, WEBP, GIF • max 5 MB)
                        </span>
                      </div>
                      {logoPreviewUrl && (
                        <button
                          type="button"
                          onClick={handleClearLogo}
                          className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                        >
                          Remove Logo
                        </button>
                      )}
                    </div>

                    <div className="flex flex-col sm:flex-row items-center gap-4">
                      <div className="w-24 h-24 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 flex items-center justify-center overflow-hidden shrink-0 p-1.5 shadow-2xs">
                        {logoPreviewUrl ? (
                          <img
                            src={logoPreviewUrl}
                            alt="Designation logo preview"
                            className="w-full h-full object-contain rounded-xl"
                          />
                        ) : (
                          <div className="text-center text-slate-400 p-2">
                            <ImagePlus className="w-7 h-7 mx-auto mb-1 opacity-60" />
                            <span className="text-[10px] block">No Logo</span>
                          </div>
                        )}
                      </div>

                      <div className="flex-1 w-full space-y-2.5">
                        <input
                          ref={logoInputRef}
                          type="file"
                          accept="image/png, image/jpeg, image/jpg, image/webp, image/gif"
                          className="hidden"
                          onChange={handleFilePicked}
                        />
                        <button
                          type="button"
                          onClick={() => logoInputRef.current?.click()}
                          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-purple-200 dark:border-purple-800 bg-purple-50 dark:bg-purple-950/50 text-[#5B4DB7] dark:text-purple-300 font-semibold text-xs hover:bg-purple-100 dark:hover:bg-purple-900/50 transition-colors cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>{logoPreviewUrl ? 'Replace Logo Image' : 'Upload Logo Image'}</span>
                        </button>

                        {/* Mini Certificate Header Preview */}
                        <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center overflow-hidden shrink-0">
                            {logoPreviewUrl ? (
                              <img src={logoPreviewUrl} alt="Cert badge" className="w-full h-full object-contain" />
                            ) : (
                              <Sparkles className="w-3.5 h-3.5 text-[#5B4DB7]" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <span className="text-[9.5px] uppercase tracking-wider text-slate-400 font-semibold block">
                              Certificate Emblem Preview
                            </span>
                            <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100 truncate block">
                              {roleNameInput.trim() || 'Designation Title'}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Description */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Description / Certificate Subtitle
                    </label>
                    <textarea
                      rows={2}
                      value={descriptionInput}
                      onChange={(e) => setDescriptionInput(e.target.value)}
                      placeholder="Brief summary of responsibilities or certification specialization..."
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#5B4DB7]/40"
                    />
                  </div>

                  {/* Order & Active Status */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Display Order
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={9999}
                        value={displayOrderInput}
                        onChange={(e) => setDisplayOrderInput(Number(e.target.value) || 100)}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-[#5B4DB7]/40"
                      />
                    </div>

                    <div className="flex items-end pb-1">
                      <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={isActiveInput}
                          disabled={
                            Boolean(
                              modalMode === 'edit' &&
                                selectedRole &&
                                ['system administrator', 'super admin'].includes(
                                  selectedRole.roleName.trim().toLowerCase()
                                )
                            )
                          }
                          onChange={(e) => setIsActiveInput(e.target.checked)}
                          className="w-4 h-4 rounded border-slate-300 text-[#5B4DB7] focus:ring-[#5B4DB7]"
                        />
                        <div>
                          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 block">
                            Active in Selectors
                          </span>
                          <span className="text-[10px] text-slate-400 block">
                            Show in system role dropdowns
                          </span>
                        </div>
                      </label>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={closeModal}
                      disabled={isSaving}
                      className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSaving}
                      className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#5B4DB7] hover:bg-[#4d3fa5] disabled:opacity-60 text-white text-xs font-semibold shadow-xs cursor-pointer"
                    >
                      {isSaving ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Saving...</span>
                        </>
                      ) : (
                        <span>{modalMode === 'create' ? 'Save Role & Logo' : 'Update Role'}</span>
                      )}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>,
          document.body
        )}

      {/* Delete Role Confirmation */}
      {deletingRole && (
        <ConfirmationModal
          isOpen={!!deletingRole}
          title="Delete Role from Master"
          message={`Are you sure you want to remove "${deletingRole.roleName}" (${deletingRole.roleCode}) from Role Master? Roles currently assigned to employees cannot be deleted and must be reassigned or deactivated instead.`}
          confirmLabel="Delete Role"
          cancelLabel="Cancel"
          variant="danger"
          iconType="trash"
          itemDetails={[
            { label: 'Role Name', value: deletingRole.roleName },
            { label: 'Role Code', value: deletingRole.roleCode },
            { label: 'Assigned Employees', value: String(deletingRole.assignedEmployeeCount ?? 0) },
          ]}
          onConfirm={handleConfirmDelete}
          onCancel={() => setDeletingRole(null)}
        />
      )}
    </div>
  );
};
