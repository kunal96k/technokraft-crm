import React, { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PageHeader } from '../../components/layout/PageHeader';
import {
  IndianRupee,
  Search,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Calendar,
  FileBarChart2,
  Plus,
  ExternalLink,
  RotateCcw,
  Loader2,
  X,
  Briefcase,
  FolderKanban,
  TrendingUp,
} from 'lucide-react';
import {
  PaymentAccountRecord,
  PaymentSummaryRecord,
} from '../../types/payments';
import {
  createPaymentAccount,
  fetchPaymentAccounts,
  fetchPaymentSummary,
  getPaymentStatusMeta,
} from '../../services/paymentService';
import { fetchEmployees } from '../../services/employeeService';
import { Employee } from '../../types/employees';
import { EmployeeSelect } from '../../components/common/EmployeeSelect';
import { formatCurrencyINR } from '../../utils/currencyFormatters';

export const PaymentsListPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [summary, setSummary] = useState<PaymentSummaryRecord | null>(null);
  const [accounts, setAccounts] = useState<PaymentAccountRecord[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || 'ALL');
  const [linkedType, setLinkedType] = useState('ALL');
  const [ownerId, setOwnerId] = useState('ALL');
  const [dueFrom, setDueFrom] = useState('');
  const [dueTo, setDueTo] = useState('');

  // Quick Manual Account modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCompany, setNewCompany] = useState('');
  const [newContact, setNewContact] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newGst, setNewGst] = useState(false);
  const [newTerms, setNewTerms] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(0);
    }, 250);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    fetchEmployees({ status: 'all', size: 200 })
      .then((res) => setEmployees(res?.content || []))
      .catch(() => {});
  }, []);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [sumRes, pageRes] = await Promise.all([
        fetchPaymentSummary(),
        fetchPaymentAccounts({
          search: debouncedSearch || undefined,
          status: statusFilter,
          linkedType,
          ownerId: ownerId !== 'ALL' ? ownerId : undefined,
          dueFrom: dueFrom || undefined,
          dueTo: dueTo || undefined,
          page,
          size: 20,
          sortBy: statusFilter === 'OVERDUE' ? 'nextDueDate' : 'createdAt',
          sortDirection: statusFilter === 'OVERDUE' ? 'asc' : 'desc',
        }),
      ]);
      setSummary(sumRes);
      setAccounts(pageRes.content || []);
      setTotalElements(pageRes.totalElements || 0);
      setTotalPages(pageRes.totalPages || 1);
    } catch (err: any) {
      setError(err?.message || 'Failed to load payment accounts');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter, linkedType, ownerId, dueFrom, dueTo, page]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const sync = () => loadData();
    window.addEventListener('crm-payments-updated', sync);
    return () => window.removeEventListener('crm-payments-updated', sync);
  }, [loadData]);

  const handleReset = () => {
    setSearch('');
    setStatusFilter('ALL');
    setLinkedType('ALL');
    setOwnerId('ALL');
    setDueFrom('');
    setDueTo('');
    setPage(0);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setCreating(true);
      setError(null);
      await createPaymentAccount({
        title: newTitle.trim(),
        companyName: newCompany.trim(),
        contactName: newContact.trim() || undefined,
        contactEmail: newEmail.trim() || undefined,
        quotedAmount: Number(newPrice),
        finalAgreedAmount: Number(newPrice),
        gstApplicable: newGst,
        gstPercent: 18,
        termsNotes: newTerms.trim() || undefined,
      });
      setShowCreateModal(false);
      setNewTitle('');
      setNewCompany('');
      setNewContact('');
      setNewEmail('');
      setNewPrice('');
      setNewGst(false);
      setNewTerms('');
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to create payment account');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payments & Installments"
        description="Track final agreed budgets, installment schedules, partial receipts, remaining balances, and overdue payment reminders for all Won leads and projects."
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={loadData}
              className="p-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl hover:bg-slate-50 cursor-pointer"
              title="Refresh"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#5B4DB7]' : 'text-slate-600 dark:text-slate-300'}`} />
            </button>
            <Link
              to="/reports/payments"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#5B4DB7] dark:text-purple-300 bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 rounded-xl hover:bg-purple-100"
            >
              <FileBarChart2 className="w-3.5 h-3.5" />
              <span>Payments Report</span>
            </Link>
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#5B4DB7] hover:bg-[#4E41A2] rounded-xl shadow-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>New Payment Account</span>
            </button>
          </div>
        }
      />

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div
          onClick={() => { setStatusFilter('ALL'); setPage(0); }}
          className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs cursor-pointer hover:border-[#5B4DB7]"
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total Contract Value</span>
            <IndianRupee className="w-4 h-4 text-[#5B4DB7]" />
          </div>
          <p className="text-xl font-bold font-mono text-slate-900 dark:text-white mt-2">
            {formatCurrencyINR(summary?.totalContractValue ?? 0)}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">{summary?.totalAccounts ?? 0} active accounts</p>
        </div>

        <div
          onClick={() => { setStatusFilter('FULLY_PAID'); setPage(0); }}
          className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs cursor-pointer hover:border-emerald-500"
        >
          <div className="flex items-center justify-between text-xs text-emerald-700 dark:text-emerald-300">
            <span>Total Collected</span>
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <p className="text-xl font-bold font-mono text-emerald-700 dark:text-emerald-300 mt-2">
            {formatCurrencyINR(summary?.totalCollected ?? 0)}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            {summary?.overallCollectionRate ?? 0}% collection rate
          </p>
        </div>

        <div
          onClick={() => { setStatusFilter('PARTIALLY_PAID'); setPage(0); }}
          className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs cursor-pointer hover:border-amber-500"
        >
          <div className="flex items-center justify-between text-xs text-amber-700 dark:text-amber-300">
            <span>Remaining Balance</span>
            <Clock className="w-4 h-4" />
          </div>
          <p className="text-xl font-bold font-mono text-amber-700 dark:text-amber-300 mt-2">
            {formatCurrencyINR(summary?.totalRemaining ?? 0)}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            {(summary?.unpaidAccounts ?? 0) + (summary?.partiallyPaidAccounts ?? 0) + (summary?.overdueAccounts ?? 0)} pending
          </p>
        </div>

        <div
          onClick={() => { setStatusFilter('OVERDUE'); setPage(0); }}
          className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-rose-200/80 dark:border-rose-900/50 shadow-2xs cursor-pointer hover:border-rose-500"
        >
          <div className="flex items-center justify-between text-xs text-rose-700 dark:text-rose-300">
            <span>Overdue Amount</span>
            <AlertTriangle className="w-4 h-4" />
          </div>
          <p className="text-xl font-bold font-mono text-rose-600 dark:text-rose-400 mt-2">
            {formatCurrencyINR(summary?.overdueAmount ?? 0)}
          </p>
          <p className="text-[11px] text-rose-500 mt-1">{summary?.overdueAccounts ?? 0} overdue account(s)</p>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-blue-700 dark:text-blue-300">
            <span>Collected This Month</span>
            <TrendingUp className="w-4 h-4" />
          </div>
          <p className="text-xl font-bold font-mono text-blue-700 dark:text-blue-300 mt-2">
            {formatCurrencyINR(summary?.collectedThisMonth ?? 0)}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            Due next 7d: {formatCurrencyINR(summary?.dueNext7DaysAmount ?? 0)}
          </p>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 grid grid-cols-1 md:grid-cols-6 gap-3 shadow-2xs">
        <div className="md:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search client, deal, project, PAY code..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }}
          className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
        >
          <option value="ALL">All Statuses</option>
          <option value="UNPAID">Unpaid</option>
          <option value="PARTIALLY_PAID">Partially Paid</option>
          <option value="OVERDUE">Overdue</option>
          <option value="FULLY_PAID">Fully Paid</option>
          <option value="ON_HOLD">On Hold</option>
        </select>
        <select
          value={linkedType}
          onChange={(e) => { setLinkedType(e.target.value); setPage(0); }}
          className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
        >
          <option value="ALL">All Sources</option>
          <option value="PROJECT">Linked to Project</option>
          <option value="DEAL_ONLY">Won Deal Only</option>
        </select>
        <EmployeeSelect
          value={ownerId === 'ALL' ? '' : ownerId}
          onChange={(val) => { setOwnerId(val ? String(val) : 'ALL'); setPage(0); }}
          employeesList={employees}
          includeInactive
          valueField="id"
          placeholder="All Owners / PMs"
        />
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="w-full inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Accounts Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs">
        {loading ? (
          <div className="py-16 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-[#5B4DB7]" />
            <span>Loading payment accounts...</span>
          </div>
        ) : accounts.length === 0 ? (
          <div className="py-16 text-center text-xs text-slate-500 space-y-2">
            <IndianRupee className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="font-semibold text-slate-700 dark:text-slate-300">No payment accounts found</p>
            <p>Mark an Opportunity as Won or create a manual payment account to begin tracking installments.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3 font-semibold">Account / Source</th>
                  <th className="px-4 py-3 font-semibold">Client & Title</th>
                  <th className="px-4 py-3 font-semibold text-right">Contract Value</th>
                  <th className="px-4 py-3 font-semibold text-right">Paid</th>
                  <th className="px-4 py-3 font-semibold text-right">Remaining</th>
                  <th className="px-4 py-3 font-semibold">Next Due</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Open</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {accounts.map((acc) => {
                  const stMeta = getPaymentStatusMeta(acc.paymentStatus);
                  return (
                    <tr key={acc.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <Link to={`/payments/${acc.id}`} className="font-mono font-bold text-[#5B4DB7] hover:underline">
                          {acc.accountCode}
                        </Link>
                        <div className="flex items-center gap-1.5 mt-1 text-[10px] text-slate-400">
                          {acc.projectCode ? (
                            <span className="inline-flex items-center gap-0.5 text-blue-600 dark:text-blue-400">
                              <FolderKanban className="w-3 h-3" /> {acc.projectCode}
                            </span>
                          ) : acc.opportunityCode ? (
                            <span className="inline-flex items-center gap-0.5 text-purple-600 dark:text-purple-400">
                              <Briefcase className="w-3 h-3" /> {acc.opportunityCode}
                            </span>
                          ) : (
                            <span>Manual</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-900 dark:text-white">{acc.companyName}</p>
                        <p className="text-[11px] text-slate-500 truncate max-w-[240px]">{acc.title}</p>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {formatCurrencyINR(acc.totalContractValue)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                        {formatCurrencyINR(acc.totalPaidAmount)}
                        <p className="text-[10px] text-slate-400">{acc.collectionPercent}%</p>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        {formatCurrencyINR(acc.remainingAmount)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {acc.nextDueDate ? (
                          <>
                            <span className="font-mono text-slate-700 dark:text-slate-300 flex items-center gap-1">
                              <Calendar className="w-3 h-3 text-slate-400" />
                              {acc.nextDueDate}
                            </span>
                            <p className="text-[10px] text-amber-600 font-mono">{formatCurrencyINR(acc.nextDueAmount)}</p>
                          </>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${stMeta.badgeClass}`}>
                          {stMeta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          to={`/payments/${acc.id}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#5B4DB7]/10 text-[#5B4DB7] dark:text-purple-300 font-semibold hover:bg-[#5B4DB7]/20"
                        >
                          <span>Ledger</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
            <span>Showing page {page + 1} of {totalPages} ({totalElements} accounts)</span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page === 0}
                onClick={() => setPage((p) => p - 1)}
                className="px-3 py-1 rounded-lg border disabled:opacity-40 cursor-pointer"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={page + 1 >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1 rounded-lg border disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Create Manual Account Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl w-full max-w-md shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">New Payment Account</h3>
              <button type="button" onClick={() => setShowCreateModal(false)} className="cursor-pointer">
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-5 space-y-3 text-xs">
              <div>
                <label className="font-semibold">Project / Deal Title <span className="text-rose-500">*</span></label>
                <input required value={newTitle} onChange={(e) => setNewTitle(e.target.value)} className="mt-1 w-full px-3 py-2 rounded-xl border bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700" />
              </div>
              <div>
                <label className="font-semibold">Company / Client Name <span className="text-rose-500">*</span></label>
                <input required value={newCompany} onChange={(e) => setNewCompany(e.target.value)} className="mt-1 w-full px-3 py-2 rounded-xl border bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold">Contact Name</label>
                  <input value={newContact} onChange={(e) => setNewContact(e.target.value)} className="mt-1 w-full px-3 py-2 rounded-xl border bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700" />
                </div>
                <div>
                  <label className="font-semibold">Contact Email</label>
                  <input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} className="mt-1 w-full px-3 py-2 rounded-xl border bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 items-end">
                <div>
                  <label className="font-semibold">Final Agreed Price (INR) <span className="text-rose-500">*</span></label>
                  <input required type="number" step="0.01" min="1" value={newPrice} onChange={(e) => setNewPrice(e.target.value)} className="mt-1 w-full px-3 py-2 rounded-xl border bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 font-mono font-bold" />
                </div>
                <label className="flex items-center gap-2 pb-2 font-semibold cursor-pointer">
                  <input type="checkbox" checked={newGst} onChange={(e) => setNewGst(e.target.checked)} />
                  <span>Include 18% GST</span>
                </label>
              </div>
              <div>
                <label className="font-semibold">Terms / Notes</label>
                <textarea rows={2} value={newTerms} onChange={(e) => setNewTerms(e.target.value)} className="mt-1 w-full px-3 py-2 rounded-xl border bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowCreateModal(false)} className="px-3.5 py-2 rounded-xl border font-semibold cursor-pointer">Cancel</button>
                <button type="submit" disabled={creating} className="px-4 py-2 rounded-xl bg-[#5B4DB7] text-white font-bold cursor-pointer disabled:opacity-50">
                  {creating ? 'Creating...' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
