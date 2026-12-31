import { authFetch } from './apiClient';
import {
  RoleMasterPageResponse,
  RoleMasterRecord,
  RoleMasterRequestPayload,
  RoleMasterSummary,
  RoleOptionDTO,
} from '../types/roles';

const API_BASE_URL = (import.meta.env?.VITE_API_BASE_URL as string)?.replace(/\/leads$/, '') || '';
const ROLES_API_URL = `${API_BASE_URL}/api/roles`;

async function extractErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const text = await res.text();
    try {
      const json = JSON.parse(text);
      if (json?.message) return json.message;
      if (json?.error) return json.error;
    } catch {
      if (text && text.length < 300) return text;
    }
  } catch {
    // ignore
  }
  return fallback;
}

export async function fetchRoleOptions(params: {
  search?: string;
  includeInactive?: boolean;
  selectedName?: string;
  limit?: number;
} = {}): Promise<RoleOptionDTO[]> {
  const query = new URLSearchParams();
  if (params.search?.trim()) query.append('search', params.search.trim());
  if (params.includeInactive !== undefined) query.append('includeInactive', String(params.includeInactive));
  if (params.selectedName?.trim()) query.append('selectedName', params.selectedName.trim());
  query.append('limit', String(params.limit ?? 80));

  const res = await authFetch(`${ROLES_API_URL}/options?${query.toString()}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });

  if (!res.ok) {
    throw new Error(await extractErrorMessage(res, `Failed to load role options (HTTP ${res.status})`));
  }

  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

export async function fetchRoleSummary(): Promise<RoleMasterSummary> {
  const res = await authFetch(`${ROLES_API_URL}/summary`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(await extractErrorMessage(res, `Failed to load Role Master summary (HTTP ${res.status})`));
  }
  return res.json();
}

export async function fetchRolesPage(params: {
  search?: string;
  status?: string;
  hasLogo?: boolean | null;
  page?: number;
  size?: number;
  sortBy?: string;
  sortDirection?: 'asc' | 'desc';
} = {}): Promise<RoleMasterPageResponse> {
  const query = new URLSearchParams();
  if (params.search?.trim()) query.append('search', params.search.trim());
  if (params.status && params.status !== 'ALL') query.append('status', params.status);
  if (params.hasLogo !== null && params.hasLogo !== undefined) query.append('hasLogo', String(params.hasLogo));
  query.append('page', String(params.page ?? 0));
  query.append('size', String(params.size ?? 25));
  if (params.sortBy) query.append('sortBy', params.sortBy);
  if (params.sortDirection) query.append('sortDirection', params.sortDirection);

  const res = await authFetch(`${ROLES_API_URL}?${query.toString()}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });

  if (!res.ok) {
    throw new Error(await extractErrorMessage(res, `Failed to fetch Role Master directory (HTTP ${res.status})`));
  }

  const data = await res.json();
  const pageMeta = data.page || data;
  const content: RoleMasterRecord[] = Array.isArray(data.content) ? data.content : [];
  return {
    content,
    totalElements: typeof pageMeta.totalElements === 'number' ? pageMeta.totalElements : content.length,
    totalPages: Math.max(1, typeof pageMeta.totalPages === 'number' ? pageMeta.totalPages : 1),
    number: typeof pageMeta.number === 'number' ? pageMeta.number : (params.page ?? 0),
    size: typeof pageMeta.size === 'number' ? pageMeta.size : (params.size ?? 25),
  };
}

export async function fetchRoleById(id: number): Promise<RoleMasterRecord> {
  const res = await authFetch(`${ROLES_API_URL}/${id}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(await extractErrorMessage(res, `Failed to load role #${id}`));
  }
  return res.json();
}

export async function createRole(payload: RoleMasterRequestPayload): Promise<RoleMasterRecord> {
  const res = await authFetch(ROLES_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(await extractErrorMessage(res, `Failed to create role (HTTP ${res.status})`));
  }
  return res.json();
}

export async function updateRole(id: number, payload: RoleMasterRequestPayload): Promise<RoleMasterRecord> {
  const res = await authFetch(`${ROLES_API_URL}/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(await extractErrorMessage(res, `Failed to update role (HTTP ${res.status})`));
  }
  return res.json();
}

export async function updateRoleStatus(id: number, isActive: boolean): Promise<RoleMasterRecord> {
  const res = await authFetch(`${ROLES_API_URL}/${id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ isActive }),
  });
  if (!res.ok) {
    throw new Error(await extractErrorMessage(res, `Failed to update role status (HTTP ${res.status})`));
  }
  return res.json();
}

export async function uploadRoleLogo(id: number, file: File): Promise<RoleMasterRecord> {
  const formData = new FormData();
  formData.append('logo', file);

  const res = await authFetch(`${ROLES_API_URL}/${id}/logo`, {
    method: 'POST',
    body: formData,
  });
  if (!res.ok) {
    throw new Error(await extractErrorMessage(res, `Failed to upload role logo image (HTTP ${res.status})`));
  }
  return res.json();
}

export async function removeRoleLogo(id: number): Promise<RoleMasterRecord> {
  const res = await authFetch(`${ROLES_API_URL}/${id}/logo`, {
    method: 'DELETE',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(await extractErrorMessage(res, `Failed to remove role logo (HTTP ${res.status})`));
  }
  return res.json();
}

export async function deleteRole(id: number): Promise<void> {
  const res = await authFetch(`${ROLES_API_URL}/${id}`, {
    method: 'DELETE',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(await extractErrorMessage(res, `Failed to delete role (HTTP ${res.status})`));
  }
}
