import { authFetch } from './apiClient';
import { buildSafeApiUrl } from '../utils/urlUtils';
import {
  CertificateCandidate,
  CertificateRecord,
  CertificateRequestPayload,
  CertificateSummary,
  CertificateVerificationResponse,
  PageResult,
} from '../types/certificates';

const API_BASE_URL = (import.meta.env?.VITE_API_BASE_URL as string)?.replace(/\/leads$/, '') || '';
const CERTS_API_URL = `${API_BASE_URL}/api/certificates`;
const PUBLIC_CERTS_API_URL = `${API_BASE_URL}/api/public/certificates`;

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

export async function fetchCertificateSummary(): Promise<CertificateSummary> {
  const res = await authFetch(`${CERTS_API_URL}/summary`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(await extractErrorMessage(res, `Failed to load certificate summary (HTTP ${res.status})`));
  }
  return res.json();
}

export async function fetchCertificateCandidates(params: {
  search?: string;
  certFilter?: string;
  employmentType?: string;
  employeeStatus?: string;
  collegeId?: number;
  department?: string;
  page?: number;
  size?: number;
  sortBy?: string;
  sortDirection?: 'asc' | 'desc';
} = {}): Promise<PageResult<CertificateCandidate>> {
  const q = new URLSearchParams();
  if (params.search?.trim()) q.append('search', params.search.trim());
  if (params.certFilter && params.certFilter !== 'ALL') q.append('certFilter', params.certFilter);
  if (params.employmentType && params.employmentType !== 'ALL') q.append('employmentType', params.employmentType);
  if (params.employeeStatus && params.employeeStatus !== 'ALL') q.append('employeeStatus', params.employeeStatus);
  if (params.collegeId) q.append('collegeId', String(params.collegeId));
  if (params.department && params.department !== 'ALL') q.append('department', params.department);
  q.append('page', String(params.page ?? 0));
  q.append('size', String(params.size ?? 25));
  if (params.sortBy) q.append('sortBy', params.sortBy);
  if (params.sortDirection) q.append('sortDirection', params.sortDirection);

  const res = await authFetch(`${CERTS_API_URL}/candidates?${q.toString()}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(await extractErrorMessage(res, `Failed to fetch candidates (HTTP ${res.status})`));
  }
  const data = await res.json();
  const meta = data.page || data;
  const content: CertificateCandidate[] = Array.isArray(data.content) ? data.content : [];
  return {
    content,
    totalElements: typeof meta.totalElements === 'number' ? meta.totalElements : content.length,
    totalPages: Math.max(1, typeof meta.totalPages === 'number' ? meta.totalPages : 1),
    number: typeof meta.number === 'number' ? meta.number : (params.page ?? 0),
    size: typeof meta.size === 'number' ? meta.size : (params.size ?? 25),
  };
}

export async function fetchCertificatesPage(params: {
  search?: string;
  status?: string;
  fromDate?: string;
  toDate?: string;
  page?: number;
  size?: number;
  sortBy?: string;
  sortDirection?: 'asc' | 'desc';
} = {}): Promise<PageResult<CertificateRecord>> {
  const q = new URLSearchParams();
  if (params.search?.trim()) q.append('search', params.search.trim());
  if (params.status && params.status !== 'ALL') q.append('status', params.status);
  if (params.fromDate) q.append('fromDate', params.fromDate);
  if (params.toDate) q.append('toDate', params.toDate);
  q.append('page', String(params.page ?? 0));
  q.append('size', String(params.size ?? 25));
  if (params.sortBy) q.append('sortBy', params.sortBy);
  if (params.sortDirection) q.append('sortDirection', params.sortDirection);

  const res = await authFetch(`${CERTS_API_URL}?${q.toString()}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(await extractErrorMessage(res, `Failed to load issued certificates (HTTP ${res.status})`));
  }
  const data = await res.json();
  const meta = data.page || data;
  const content: CertificateRecord[] = Array.isArray(data.content) ? data.content : [];
  return {
    content,
    totalElements: typeof meta.totalElements === 'number' ? meta.totalElements : content.length,
    totalPages: Math.max(1, typeof meta.totalPages === 'number' ? meta.totalPages : 1),
    number: typeof meta.number === 'number' ? meta.number : (params.page ?? 0),
    size: typeof meta.size === 'number' ? meta.size : (params.size ?? 25),
  };
}

export async function fetchCertificateById(id: number): Promise<CertificateRecord> {
  const res = await authFetch(`${CERTS_API_URL}/${id}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(await extractErrorMessage(res, `Certificate #${id} not found`));
  }
  return res.json();
}

export async function issueCertificate(payload: CertificateRequestPayload): Promise<CertificateRecord> {
  const res = await authFetch(`${CERTS_API_URL}/issue`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(await extractErrorMessage(res, `Failed to issue certificate (HTTP ${res.status})`));
  }
  return res.json();
}

export async function updateCertificate(id: number, payload: CertificateRequestPayload): Promise<CertificateRecord> {
  const res = await authFetch(`${CERTS_API_URL}/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(await extractErrorMessage(res, `Failed to update certificate (HTTP ${res.status})`));
  }
  return res.json();
}

export async function revokeCertificate(id: number, reason?: string): Promise<CertificateRecord> {
  const res = await authFetch(`${CERTS_API_URL}/${id}/revoke`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ reason: reason || '' }),
  });
  if (!res.ok) {
    throw new Error(await extractErrorMessage(res, `Failed to revoke certificate (HTTP ${res.status})`));
  }
  return res.json();
}

export async function restoreCertificate(id: number): Promise<CertificateRecord> {
  const res = await authFetch(`${CERTS_API_URL}/${id}/restore`, {
    method: 'PATCH',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(await extractErrorMessage(res, `Failed to restore certificate (HTTP ${res.status})`));
  }
  return res.json();
}

export async function deleteCertificate(id: number): Promise<void> {
  const res = await authFetch(`${CERTS_API_URL}/${id}`, {
    method: 'DELETE',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(await extractErrorMessage(res, `Failed to delete certificate (HTTP ${res.status})`));
  }
}

export async function sendCertificateEmail(params: {
  id: number;
  fileBlob: Blob;
  fileName: string;
  email: string;
  message?: string;
}): Promise<CertificateRecord> {
  const formData = new FormData();
  formData.append('file', params.fileBlob, params.fileName);
  formData.append('email', params.email);
  if (params.message?.trim()) {
    formData.append('message', params.message.trim());
  }

  const res = await authFetch(`${CERTS_API_URL}/${params.id}/send-email`, {
    method: 'POST',
    body: formData,
  });
  if (!res.ok) {
    throw new Error(await extractErrorMessage(res, `Failed to send certificate email (HTTP ${res.status})`));
  }
  return res.json();
}

export async function fetchAuthorizedAssetBlobUrl(pathOrUrl: string): Promise<string | null> {
  try {
    const res = await authFetch(pathOrUrl, {
      method: 'GET',
      headers: { Accept: 'image/*' },
    });
    if (!res.ok) return null;
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

export async function verifyCertificatePublic(params: {
  token?: string;
  certificateNo?: string;
}): Promise<CertificateVerificationResponse> {
  const q = new URLSearchParams();
  if (params.token?.trim()) q.append('token', params.token.trim());
  if (params.certificateNo?.trim()) q.append('certificateNo', params.certificateNo.trim());

  const safeUrl = buildSafeApiUrl(`${PUBLIC_CERTS_API_URL}/verify?${q.toString()}`);
  const res = await fetch(safeUrl, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`Verification service error (HTTP ${res.status})`);
  }
  return res.json();
}
