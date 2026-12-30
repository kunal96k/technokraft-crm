import { authFetch } from './apiClient';
import {
  BatchDailyTaskUpdatePayload,
  DailyTaskUpdatePayload,
  DailyTaskUpdateRecord,
  LogoutTaskCheckResponse,
  ProjectTaskRecord,
  SuperAdminDailyTrackerResponse,
} from '../types/projects';

const BASE_URL = '/api/daily-task-updates';

export interface SuperAdminTrackerQueryParams {
  datePreset?: 'TODAY' | 'YESTERDAY' | 'LAST_7_DAYS' | 'THIS_MONTH' | 'CUSTOM';
  dateFrom?: string;
  dateTo?: string;
  employeeId?: string | number;
  projectId?: string | number;
  department?: string;
  updateType?: string;
  taskStatus?: string;
  complianceFilter?: 'ALL' | 'UPDATED' | 'MISSING';
  accountStatus?: string;
  search?: string;
}

export function emitTaskSyncEvents(): void {
  window.dispatchEvent(new Event('crm-tasks-updated'));
  window.dispatchEvent(new Event('crm-daily-updates-updated'));
}

export async function checkLogoutTaskEligibility(): Promise<LogoutTaskCheckResponse> {
  const res = await authFetch(`${BASE_URL}/logout-check`);
  if (!res.ok) {
    throw new Error(`Failed to verify today's task updates (HTTP ${res.status})`);
  }
  return res.json();
}

export async function submitDailyTaskUpdate(
  payload: DailyTaskUpdatePayload
): Promise<{ update: DailyTaskUpdateRecord; task: ProjectTaskRecord }> {
  const res = await authFetch(BASE_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    let errMsg = `Failed to submit daily update (HTTP ${res.status})`;
    try {
      const errData = await res.json();
      if (errData?.message) errMsg = errData.message;
    } catch {
      // fallback
    }
    throw new Error(errMsg);
  }
  const data = await res.json();
  emitTaskSyncEvents();
  return data;
}

export async function submitBatchDailyTaskUpdates(
  payload: BatchDailyTaskUpdatePayload
): Promise<LogoutTaskCheckResponse> {
  const res = await authFetch(`${BASE_URL}/batch`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    let errMsg = `Failed to submit daily updates (HTTP ${res.status})`;
    try {
      const errData = await res.json();
      if (errData?.message) errMsg = errData.message;
    } catch {
      // fallback
    }
    throw new Error(errMsg);
  }
  const data = await res.json();
  emitTaskSyncEvents();
  return data;
}

export async function fetchMyDailyUpdates(params?: {
  employeeId?: number;
  dateFrom?: string;
  dateTo?: string;
}): Promise<DailyTaskUpdateRecord[]> {
  const q = new URLSearchParams();
  if (params?.employeeId) q.append('employeeId', String(params.employeeId));
  if (params?.dateFrom) q.append('dateFrom', params.dateFrom);
  if (params?.dateTo) q.append('dateTo', params.dateTo);

  const url = q.toString() ? `${BASE_URL}/my?${q.toString()}` : `${BASE_URL}/my`;
  const res = await authFetch(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch daily task updates (HTTP ${res.status})`);
  }
  return res.json();
}

export async function fetchTaskDailyUpdates(taskId: number): Promise<DailyTaskUpdateRecord[]> {
  const res = await authFetch(`${BASE_URL}/task/${taskId}`);
  if (!res.ok) {
    throw new Error(`Failed to fetch daily updates for task #${taskId}`);
  }
  return res.json();
}

export async function fetchSuperAdminDailyTracker(
  params: SuperAdminTrackerQueryParams = {}
): Promise<SuperAdminDailyTrackerResponse> {
  const q = new URLSearchParams();
  if (params.datePreset) q.append('datePreset', params.datePreset);
  if (params.dateFrom) q.append('dateFrom', params.dateFrom);
  if (params.dateTo) q.append('dateTo', params.dateTo);
  if (params.employeeId && params.employeeId !== 'ALL') {
    q.append('employeeId', String(params.employeeId));
  }
  if (params.projectId && params.projectId !== 'ALL') {
    if (params.projectId === 'NONE' || params.projectId === 'GENERAL') {
      q.append('projectId', '-1');
    } else {
      q.append('projectId', String(params.projectId));
    }
  }
  if (params.department && params.department !== 'ALL') q.append('department', params.department);
  if (params.updateType && params.updateType !== 'ALL') q.append('updateType', params.updateType);
  if (params.taskStatus && params.taskStatus !== 'ALL') q.append('taskStatus', params.taskStatus);
  if (params.complianceFilter && params.complianceFilter !== 'ALL') {
    q.append('complianceFilter', params.complianceFilter);
  }
  q.append('accountStatus', params.accountStatus?.trim() || 'Active');
  if (params.search && params.search.trim()) q.append('search', params.search.trim());

  const url = q.toString() ? `${BASE_URL}/admin/tracker?${q.toString()}` : `${BASE_URL}/admin/tracker`;
  const res = await authFetch(url);
  if (!res.ok) {
    let errMsg = `Failed to load SuperAdmin daily task tracker (HTTP ${res.status})`;
    try {
      const errData = await res.json();
      if (errData?.message) errMsg = errData.message;
    } catch {
      // fallback
    }
    throw new Error(errMsg);
  }
  return res.json();
}

export function getUpdateTypeMeta(updateType?: string): {
  label: string;
  shortLabel: string;
  badgeClass: string;
} {
  switch ((updateType || 'PROGRESS').toUpperCase()) {
    case 'COMPLETED':
      return {
        label: 'Completed Today',
        shortLabel: 'Completed',
        badgeClass: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
      };
    case 'BLOCKED':
      return {
        label: 'Blocked / Waiting',
        shortLabel: 'Blocked',
        badgeClass: 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800',
      };
    case 'NO_WORK_TODAY':
      return {
        label: 'No Work Done Today',
        shortLabel: 'No Work Today',
        badgeClass: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
      };
    case 'HALF_DAY':
      return {
        label: 'Half Day',
        shortLabel: 'Half Day',
        badgeClass: 'bg-orange-50 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800',
      };
    case 'ON_LEAVE':
      return {
        label: 'On Leave',
        shortLabel: 'On Leave',
        badgeClass: 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800',
      };
    case 'PROGRESS':
    default:
      return {
        label: 'Worked Today (In Progress)',
        shortLabel: 'Progress',
        badgeClass: 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800',
      };
  }
}
