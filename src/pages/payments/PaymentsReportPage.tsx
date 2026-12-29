import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../components/layout/PageHeader';
import {
  Download,
  FileSpreadsheet,
  RefreshCw,
  Loader2,
  IndianRupee,
  AlertTriangle,
  CheckCircle2,
  Clock,
  TrendingUp,
  RotateCcw,
  ExternalLink,
} from 'lucide-react';
import {
  fetchPaymentReport,
  getPaymentStatusMeta,
  PAYMENT_MODE_LABELS,
} from '../../services/paymentService';
import { fetchEmployees } from '../../services/employeeService';
import { Employee } from '../../types/employees';
import { PaymentReportResponse } from '../../types/payments';
import { EmployeeSelect } from '../../components/common/EmployeeSelect';
import { formatCurrencyINR } from '../../utils/currencyFormatters';
import { generatePaymentReportPdf } from '../../utils/paymentPdfGenerator';

const PRESETS = [
  { id: 'TODAY', label: 'Today' },
  { id: 'THIS_MONTH', label: 'This Month' },
  { id: 'THIS_QUARTER', label: 'This Quarter' },
  { id: 'THIS_YEAR', label: 'This Year' },
  { id: 'ALL_TIME', label: 'All Time' },
  { id: 'CUSTOM', label: 'Custom Range' },
];

export const PaymentsReportPage: React.FC = () => {
  const [report, setReport] = useState<PaymentReportResponse | null>(null);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [datePreset, setDatePreset] = useState('THIS_YEAR');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [ownerId, setOwnerId] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [paymentMode, setPaymentMode] = useState('ALL');
  const [linkedType, setLinkedType] = useState('ALL');
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetchEmployees({ status: 'all', size: 200 })
      .then((res) => setEmployees(res?.content || []))
      .catch(() => {});
  }, []);

  const loadReport = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await fetchPaymentReport({
        datePreset,
        dateFrom: datePreset === 'CUSTOM' && dateFrom ? dateFrom : undefined,
        dateTo: datePreset === 'CUSTOM' && dateTo ? dateTo : undefined,
        ownerId: ownerId !== 'ALL' ? ownerId : undefined,
        status,
        paymentMode,
        linkedType,
        search: search.trim() || undefined,
      });
      setReport(data);
    } catch (err: any) {
      setError(err?.message || 'Failed to load payments report');
    } finally {
      setLoading(false);
    }
  }, [datePreset, dateFrom, dateTo, ownerId, status, paymentMode, linkedType, search]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleExportCsv = () => {
    if (!report) return;
    const headers = ['Account Code', 'Company', 'Title', 'Project', 'Owner', 'Contract Value', 'Collected', 'Remaining', 'Next Due', 'Status'];
    const rows = report.accounts.map((a) => [
      a.accountCode,
      `"${(a.companyName || '').replace(/"/g, '""')}"`,
      `"${(a.title || '').replace(/"/g, '""')}"`,
      a.projectCode || 'Deal Only',
      `"${(a.ownerName || '').replace(/"/g, '""')}"`,
      a.totalContractValue,
      a.totalPaidAmount,
      a.remainingAmount,
      a.nextDueDate || '',
      a.paymentStatus,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Payments_Report_${report.dateFrom}_to_${report.dateTo}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPdf = () => {
    if (!report) return;
    const filterLabel = [
      status !== 'ALL' ? `Status=${status}` : null,
      paymentMode !== 'ALL' ? `Mode=${paymentMode}` : null,
      linkedType !== 'ALL' ? `Source=${linkedType}` : null,
      ownerId !== 'ALL' ? `OwnerID=${ownerId}` : null,
    ].filter(Boolean).join(', ') || 'All Accounts';
    generatePaymentReportPdf(report, filterLabel);
  };

  const maxFlow = Math.max(
    1,
    ...(report?.monthlyTrend || []).flatMap((m) => [m.contracted, m.collected, m.expectedDue])
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payments & Receivables Report"
        description="Executive cash-flow analytics: booked vs collected revenue, receivables aging buckets, payment modes, and owner-wise recovery."
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={loadReport}
              className="p-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl cursor-pointer"
              title="Refresh"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#5B4DB7]' : ''}`} />
            </button>
            <button
              type="button"
              disabled={!report}
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-xl cursor-pointer disabled:opacity-50"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              disabled={!report}
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#5B4DB7] hover:bg-[#4E41A2] rounded-xl cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>PDF Report</span>
            </button>
          </div>
        }
      />

      {/* Filter Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 space-y-3 shadow-2xs">
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setDatePreset(p.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                datePreset === p.id
                  ? 'bg-[#5B4DB7] text-white border-[#5B4DB7]'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-6 gap-3">
          {datePreset === 'CUSTOM' && (
            <>
              <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" />
              <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" />
            </>
          )}
          <EmployeeSelect
            value={ownerId === 'ALL' ? '' : ownerId}
            onChange={(val) => setOwnerId(val ? String(val) : 'ALL')}
            employeesList={employees}
            includeInactive
            valueField="id"
            placeholder="All Owners"
          />
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <option value="ALL">All Statuses</option>
            <option value="UNPAID">Unpaid</option>
            <option value="PARTIALLY_PAID">Partially Paid</option>
            <option value="OVERDUE">Overdue</option>
            <option value="FULLY_PAID">Fully Paid</option>
          </select>
          <select value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)} className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <option value="ALL">All Payment Modes</option>
            {Object.entries(PAYMENT_MODE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
          <select value={linkedType} onChange={(e) => setLinkedType(e.target.value)} className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <option value="ALL">All Sources</option>
            <option value="PROJECT">Project Linked</option>
            <option value="DEAL_ONLY">Won Deal Only</option>
          </select>
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search client / project..." className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" />
          <button
            type="button"
            onClick={() => {
              setDatePreset('THIS_YEAR');
              setDateFrom('');
              setDateTo('');
              setOwnerId('ALL');
              setStatus('ALL');
              setPaymentMode('ALL');
              setLinkedType('ALL');
              setSearch('');
            }}
            className="inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {error && <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs">{error}</div>}

      {loading || !report ? (
        <div className="py-16 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin text-[#5B4DB7]" />
          <span>Generating payments report...</span>
        </div>
      ) : (
        <>
          {/* Summary KPI Row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <span className="text-xs text-slate-500 flex items-center justify-between">Booked Contract Value <IndianRupee className="w-4 h-4 text-[#5B4DB7]" /></span>
              <p className="text-2xl font-bold font-mono mt-1.5">{formatCurrencyINR(report.summary.totalContractValue)}</p>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <span className="text-xs text-emerald-700 dark:text-emerald-300 flex items-center justify-between">Realized Collections <CheckCircle2 className="w-4 h-4" /></span>
              <p className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1.5">{formatCurrencyINR(report.summary.totalCollected)}</p>
              <span className="text-[11px] text-slate-400">{report.summary.overallCollectionRate}% collected</span>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <span className="text-xs text-amber-700 dark:text-amber-300 flex items-center justify-between">Pending Receivables <Clock className="w-4 h-4" /></span>
              <p className="text-2xl font-bold font-mono text-amber-600 mt-1.5">{formatCurrencyINR(report.summary.totalRemaining)}</p>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/50">
              <span className="text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between">Total Overdue <AlertTriangle className="w-4 h-4" /></span>
              <p className="text-2xl font-bold font-mono text-rose-600 mt-1.5">{formatCurrencyINR(report.summary.overdueAmount)}</p>
            </div>
          </div>

          {/* Aging Buckets & Payment Modes */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Receivables Aging Buckets</h3>
              <div className="grid grid-cols-2 gap-3">
                {report.agingBuckets.map((b) => (
                  <div key={b.key} className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70">
                    <span className="text-[11px] font-medium text-slate-500">{b.label}</span>
                    <p className={`text-lg font-bold font-mono mt-1 ${b.key.startsWith('OVERDUE') && b.amount > 0 ? 'text-rose-600' : 'text-slate-900 dark:text-white'}`}>
                      {formatCurrencyINR(b.amount)}
                    </p>
                    <span className="text-[10px] text-slate-400">{b.count} installment(s)</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#5B4DB7]" />
                <span>Monthly Booked vs Collected (6 Months)</span>
              </h3>
              <div className="space-y-2.5">
                {report.monthlyTrend.map((m) => (
                  <div key={m.monthKey} className="space-y-1 text-[11px]">
                    <div className="flex justify-between">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">{m.label}</span>
                      <span className="font-mono text-slate-500">
                        Won {formatCurrencyINR(m.contracted)} • Paid {formatCurrencyINR(m.collected)}
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden flex gap-0.5">
                      <div className="h-full bg-[#5B4DB7]" style={{ width: `${(m.contracted / maxFlow) * 100}%` }} title={`Contracted: ${formatCurrencyINR(m.contracted)}`} />
                    </div>
                    <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500" style={{ width: `${(m.collected / maxFlow) * 100}%` }} title={`Collected: ${formatCurrencyINR(m.collected)}`} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Payment Modes & Owner Recovery */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <h3 className="text-sm font-bold">Payment Mode Breakdown</h3>
              {report.paymentModes.length === 0 ? (
                <p className="text-xs text-slate-400">No receipts in selected date range.</p>
              ) : (
                <div className="space-y-2">
                  {report.paymentModes.map((pm) => (
                    <div key={pm.mode} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs">
                      <span className="font-semibold">{PAYMENT_MODE_LABELS[pm.mode] || pm.mode} ({pm.count})</span>
                      <span className="font-mono font-bold text-emerald-600">{formatCurrencyINR(pm.amount)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">
                <h3 className="text-sm font-bold">Owner / PM Recovery</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5">Owner</th>
                      <th className="px-4 py-2.5 text-right">Contracted</th>
                      <th className="px-4 py-2.5 text-right">Collected</th>
                      <th className="px-4 py-2.5 text-right">Overdue</th>
                      <th className="px-4 py-2.5 text-right">Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {report.ownerBreakdown.map((ow) => (
                      <tr key={ow.ownerName}>
                        <td className="px-4 py-2.5 font-semibold">{ow.ownerName}</td>
                        <td className="px-4 py-2.5 text-right font-mono">{formatCurrencyINR(ow.contracted)}</td>
                        <td className="px-4 py-2.5 text-right font-mono text-emerald-600">{formatCurrencyINR(ow.collected)}</td>
                        <td className="px-4 py-2.5 text-right font-mono text-rose-600">{formatCurrencyINR(ow.overdue)}</td>
                        <td className="px-4 py-2.5 text-right font-mono font-bold">{ow.collectionRate}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Account Details Table */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-bold">Filtered Accounts ({report.accounts.length})</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Account</th>
                    <th className="px-4 py-2.5">Client / Title</th>
                    <th className="px-4 py-2.5 text-right">Contract</th>
                    <th className="px-4 py-2.5 text-right">Collected</th>
                    <th className="px-4 py-2.5 text-right">Remaining</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-right">Link</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {report.accounts.map((a) => {
                    const sm = getPaymentStatusMeta(a.paymentStatus);
                    return (
                      <tr key={a.id}>
                        <td className="px-4 py-2.5 font-mono font-bold text-[#5B4DB7]">{a.accountCode}</td>
                        <td className="px-4 py-2.5"><span className="font-semibold">{a.companyName}</span> — {a.title}</td>
                        <td className="px-4 py-2.5 text-right font-mono">{formatCurrencyINR(a.totalContractValue)}</td>
                        <td className="px-4 py-2.5 text-right font-mono text-emerald-600">{formatCurrencyINR(a.totalPaidAmount)}</td>
                        <td className="px-4 py-2.5 text-right font-mono font-bold">{formatCurrencyINR(a.remainingAmount)}</td>
                        <td className="px-4 py-2.5"><span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${sm.badgeClass}`}>{sm.label}</span></td>
                        <td className="px-4 py-2.5 text-right">
                          <Link to={`/payments/${a.id}`} className="inline-flex items-center gap-1 text-[#5B4DB7] font-semibold hover:underline">
                            Open <ExternalLink className="w-3 h-3" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
