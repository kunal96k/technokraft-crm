import { authFetch } from './apiClient';
import { getStoredToken } from './authService';
import {
  InstallmentItemPayload,
  PaymentAccountRecord,
  PaymentAccountsPageResponse,
  PaymentInstallmentRecord,
  PaymentReportResponse,
  PaymentSummaryRecord,
  PaymentTransactionRecord,
  RecordTransactionPayload,
  SavePaymentAccountPayload,
} from '../types/payments';

const BASE_URL = '/api/payments';

export function emitPaymentsUpdated(): void {
  window.dispatchEvent(new Event('crm-payments-updated'));
}

async function parseError(res: Response, fallback: string): Promise<Error> {
  try {
    const data = await res.json();
    if (data?.message) return new Error(data.message);
  } catch {
    // ignore
  }
  return new Error(`${fallback} (HTTP ${res.status})`);
}

export async function fetchPaymentAccounts(params: {
  search?: string;
  status?: string;
  ownerId?: string | number;
  overdueOnly?: boolean;
  linkedType?: string;
  dueFrom?: string;
  dueTo?: string;
  page?: number;
  size?: number;
  sortBy?: string;
  sortDirection?: 'asc' | 'desc';
} = {}): Promise<PaymentAccountsPageResponse> {
  const q = new URLSearchParams();
  if (params.search?.trim()) q.append('search', params.search.trim());
  if (params.status && params.status !== 'ALL') q.append('status', params.status);
  if (params.ownerId && params.ownerId !== 'ALL') q.append('ownerId', String(params.ownerId));
  if (params.overdueOnly) q.append('overdueOnly', 'true');
  if (params.linkedType && params.linkedType !== 'ALL') q.append('linkedType', params.linkedType);
  if (params.dueFrom) q.append('dueFrom', params.dueFrom);
  if (params.dueTo) q.append('dueTo', params.dueTo);
  q.append('page', String(params.page ?? 0));
  q.append('size', String(params.size ?? 20));
  q.append('sortBy', params.sortBy || 'createdAt');
  q.append('sortDirection', params.sortDirection || 'desc');

  const res = await authFetch(`${BASE_URL}/accounts?${q.toString()}`);
  if (!res.ok) throw await parseError(res, 'Failed to load payment accounts');
  return res.json();
}

export async function fetchPaymentAccountById(id: number | string): Promise<PaymentAccountRecord> {
  const res = await authFetch(`${BASE_URL}/accounts/${id}`);
  if (!res.ok) throw await parseError(res, 'Failed to load payment account');
  return res.json();
}

export async function fetchPaymentAccountByOpportunity(
  opportunityId: number | string
): Promise<PaymentAccountRecord | null> {
  const res = await authFetch(`${BASE_URL}/by-opportunity/${opportunityId}`);
  if (!res.ok) {
    if (res.status === 403 || res.status === 404) return null;
    throw await parseError(res, 'Failed to load deal payment account');
  }
  const data = await res.json();
  return data?.exists === false ? null : data;
}

export async function fetchPaymentAccountByProject(
  projectId: number | string
): Promise<PaymentAccountRecord | null> {
  const res = await authFetch(`${BASE_URL}/by-project/${projectId}`);
  if (!res.ok) {
    if (res.status === 403 || res.status === 404) return null;
    throw await parseError(res, 'Failed to load project payment account');
  }
  const data = await res.json();
  return data?.exists === false ? null : data;
}

export async function fetchPaymentAccountByLead(
  leadId: number | string
): Promise<PaymentAccountRecord | null> {
  const res = await authFetch(`${BASE_URL}/by-lead/${leadId}`);
  if (!res.ok) {
    if (res.status === 403 || res.status === 404) return null;
    throw await parseError(res, 'Failed to load lead payment account');
  }
  const data = await res.json();
  return data?.exists === false ? null : data;
}

export async function createPaymentAccount(
  payload: SavePaymentAccountPayload
): Promise<PaymentAccountRecord> {
  const res = await authFetch(`${BASE_URL}/accounts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await parseError(res, 'Failed to create payment account');
  const data = await res.json();
  emitPaymentsUpdated();
  return data;
}

export async function updatePaymentAccount(
  id: number,
  payload: SavePaymentAccountPayload
): Promise<PaymentAccountRecord> {
  const res = await authFetch(`${BASE_URL}/accounts/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await parseError(res, 'Failed to update payment account');
  const data = await res.json();
  emitPaymentsUpdated();
  return data;
}

export async function saveInstallmentsBatch(
  accountId: number,
  installments: InstallmentItemPayload[],
  replacePending = false
): Promise<PaymentAccountRecord> {
  const res = await authFetch(`${BASE_URL}/accounts/${accountId}/installments/batch`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ replacePending, installments }),
  });
  if (!res.ok) throw await parseError(res, 'Failed to save installment schedule');
  const data = await res.json();
  emitPaymentsUpdated();
  return data;
}

export async function addInstallment(
  accountId: number,
  payload: InstallmentItemPayload
): Promise<PaymentInstallmentRecord> {
  const res = await authFetch(`${BASE_URL}/accounts/${accountId}/installments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await parseError(res, 'Failed to add installment');
  const data = await res.json();
  emitPaymentsUpdated();
  return data;
}

export async function updateInstallment(
  installmentId: number,
  payload: Partial<InstallmentItemPayload>
): Promise<PaymentInstallmentRecord> {
  const res = await authFetch(`${BASE_URL}/installments/${installmentId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await parseError(res, 'Failed to update installment');
  const data = await res.json();
  emitPaymentsUpdated();
  return data;
}

export async function deleteInstallment(installmentId: number): Promise<void> {
  const res = await authFetch(`${BASE_URL}/installments/${installmentId}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw await parseError(res, 'Failed to delete installment');
  emitPaymentsUpdated();
}

export async function recordPaymentTransaction(
  accountId: number,
  payload: RecordTransactionPayload
): Promise<PaymentAccountRecord> {
  const res = await authFetch(`${BASE_URL}/accounts/${accountId}/transactions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await parseError(res, 'Failed to record payment transaction');
  const data = await res.json();
  emitPaymentsUpdated();
  return data;
}

export async function voidPaymentTransaction(
  txnId: number,
  reason: string
): Promise<PaymentAccountRecord> {
  const res = await authFetch(`${BASE_URL}/transactions/${txnId}/void`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reason }),
  });
  if (!res.ok) throw await parseError(res, 'Failed to void payment receipt');
  const data = await res.json();
  emitPaymentsUpdated();
  return data;
}

export async function uploadTransactionProof(
  txnId: number,
  file: File
): Promise<PaymentTransactionRecord> {
  const form = new FormData();
  form.append('file', file);
  const res = await authFetch(`${BASE_URL}/transactions/${txnId}/proof`, {
    method: 'POST',
    body: form,
  });
  if (!res.ok) throw await parseError(res, 'Failed to upload receipt proof');
  const data = await res.json();
  emitPaymentsUpdated();
  return data;
}

export function getTransactionProofUrl(txnId: number): string {
  const token = getStoredToken();
  return token
    ? `${BASE_URL}/transactions/${txnId}/proof?token=${encodeURIComponent(token)}`
    : `${BASE_URL}/transactions/${txnId}/proof`;
}

export async function sendInstallmentReminder(
  installmentId: number,
  payload: { sendClientEmail?: boolean; customMessage?: string } = {}
): Promise<{ sent: number; message: string }> {
  const res = await authFetch(`${BASE_URL}/installments/${installmentId}/send-reminder`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await parseError(res, 'Failed to send reminder');
  return res.json();
}

export async function fetchPaymentSummary(): Promise<PaymentSummaryRecord | null> {
  const res = await authFetch(`${BASE_URL}/summary`);
  if (!res.ok) {
    if (res.status === 403) return null;
    throw await parseError(res, 'Failed to fetch payment summary');
  }
  return res.json();
}

export async function fetchPaymentReport(params: {
  datePreset?: string;
  dateFrom?: string;
  dateTo?: string;
  ownerId?: string | number;
  status?: string;
  paymentMode?: string;
  linkedType?: string;
  search?: string;
} = {}): Promise<PaymentReportResponse> {
  const q = new URLSearchParams();
  if (params.datePreset) q.append('datePreset', params.datePreset);
  if (params.dateFrom) q.append('dateFrom', params.dateFrom);
  if (params.dateTo) q.append('dateTo', params.dateTo);
  if (params.ownerId && params.ownerId !== 'ALL') q.append('ownerId', String(params.ownerId));
  if (params.status && params.status !== 'ALL') q.append('status', params.status);
  if (params.paymentMode && params.paymentMode !== 'ALL') q.append('paymentMode', params.paymentMode);
  if (params.linkedType && params.linkedType !== 'ALL') q.append('linkedType', params.linkedType);
  if (params.search?.trim()) q.append('search', params.search.trim());

  const res = await authFetch(`${BASE_URL}/reports?${q.toString()}`);
  if (!res.ok) throw await parseError(res, 'Failed to load payment report');
  return res.json();
}

export function getPaymentStatusMeta(status?: string): { label: string; badgeClass: string } {
  switch ((status || 'UNPAID').toUpperCase()) {
    case 'FULLY_PAID':
    case 'PAID':
      return {
        label: 'Paid',
        badgeClass: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
      };
    case 'PARTIALLY_PAID':
    case 'PARTIAL':
      return {
        label: 'Partial',
        badgeClass: 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800',
      };
    case 'OVERDUE':
      return {
        label: 'Overdue',
        badgeClass: 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800',
      };
    case 'WAIVED':
      return {
        label: 'Waived',
        badgeClass: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700',
      };
    case 'ON_HOLD':
      return {
        label: 'On Hold',
        badgeClass: 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
      };
    case 'CANCELLED':
      return {
        label: 'Cancelled',
        badgeClass: 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-300 dark:border-slate-700',
      };
    case 'PENDING':
      return {
        label: 'Pending',
        badgeClass: 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
      };
    case 'UNPAID':
    default:
      return {
        label: 'Unpaid',
        badgeClass: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
      };
  }
}

export const PAYMENT_MODE_LABELS: Record<string, string> = {
  UPI: 'UPI',
  NEFT: 'NEFT',
  RTGS: 'RTGS',
  IMPS: 'IMPS',
  BANK_TRANSFER: 'Bank Transfer',
  CHEQUE: 'Cheque',
  CASH: 'Cash',
  CARD: 'Card',
  GATEWAY: 'Payment Gateway',
  OTHER: 'Other',
};
