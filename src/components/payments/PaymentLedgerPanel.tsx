import React, { useState, useEffect, useCallback } from 'react';
import {
  IndianRupee,
  Plus,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Receipt,
  Download,
  Upload,
  Bell,
  Ban,
  Edit3,
  Trash2,
  Loader2,
  Sparkles,
  FileText,
  ExternalLink,
  X,
  CreditCard,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  InstallmentItemPayload,
  PaymentAccountRecord,
  PaymentInstallmentRecord,
  PaymentMode,
  PaymentTransactionRecord,
  PaymentTransactionType,
} from '../../types/payments';
import {
  addInstallment,
  createPaymentAccount,
  deleteInstallment,
  fetchPaymentAccountById,
  fetchPaymentAccountByOpportunity,
  fetchPaymentAccountByProject,
  getPaymentStatusMeta,
  getTransactionProofUrl,
  PAYMENT_MODE_LABELS,
  recordPaymentTransaction,
  saveInstallmentsBatch,
  sendInstallmentReminder,
  updateInstallment,
  updatePaymentAccount,
  uploadTransactionProof,
  voidPaymentTransaction,
} from '../../services/paymentService';
import { formatCurrencyINR } from '../../utils/currencyFormatters';
import { generatePaymentReceiptPdf } from '../../utils/paymentPdfGenerator';
import { useAuth } from '../../context/AuthContext';
import { canManagePayments } from '../../utils/securityUtils';

interface PaymentLedgerPanelProps {
  accountId?: number;
  opportunityId?: number | string;
  projectId?: number | string;
  seedContext?: {
    title: string;
    companyName: string;
    contactName?: string;
    contactEmail?: string;
    contactPhone?: string;
    leadId?: number;
    leadCode?: string;
    opportunityCode?: string;
    projectCode?: string;
    serviceType?: string;
    ownerName?: string;
    projectManagerId?: number;
    projectManagerName?: string;
    quotedAmount?: number;
    finalAgreedAmount?: number;
  };
  embedded?: boolean;
}

const SPLIT_TEMPLATES: { id: string; label: string; splits: { title: string; pct: number; days: number }[] }[] = [
  {
    id: '50_50',
    label: '50% / 50%',
    splits: [
      { title: 'Advance Payment (50%)', pct: 50, days: 0 },
      { title: 'Final Handover (50%)', pct: 50, days: 30 },
    ],
  },
  {
    id: '30_40_30',
    label: '30% / 40% / 30%',
    splits: [
      { title: 'Booking Advance (30%)', pct: 30, days: 0 },
      { title: 'Mid-Delivery Milestone (40%)', pct: 40, days: 15 },
      { title: 'Final Go-Live (30%)', pct: 30, days: 30 },
    ],
  },
  {
    id: '40_30_30',
    label: '40% / 30% / 30%',
    splits: [
      { title: 'Advance (40%)', pct: 40, days: 0 },
      { title: 'UAT / Review (30%)', pct: 30, days: 20 },
      { title: 'Production Live (30%)', pct: 30, days: 40 },
    ],
  },
  {
    id: '25x4',
    label: '4 × 25%',
    splits: [
      { title: 'Installment 1 (25%)', pct: 25, days: 0 },
      { title: 'Installment 2 (25%)', pct: 25, days: 15 },
      { title: 'Installment 3 (25%)', pct: 25, days: 30 },
      { title: 'Installment 4 (25%)', pct: 25, days: 45 },
    ],
  },
];

function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

export const PaymentLedgerPanel: React.FC<PaymentLedgerPanelProps> = ({
  accountId,
  opportunityId,
  projectId,
  seedContext,
  embedded = false,
}) => {
  const { user: authUser } = useAuth();
  const canEdit = canManagePayments(authUser);

  const [account, setAccount] = useState<PaymentAccountRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Setup / Edit Final Price modal
  const [showPriceModal, setShowPriceModal] = useState(false);
  const [finalPriceInput, setFinalPriceInput] = useState('');
  const [discountInput, setDiscountInput] = useState('0');
  const [gstApplicable, setGstApplicable] = useState(false);
  const [gstPercent, setGstPercent] = useState('18');
  const [termsNotes, setTermsNotes] = useState('');
  const [statusOverride, setStatusOverride] = useState('AUTO');
  const [savingPrice, setSavingPrice] = useState(false);

  // Add / Edit Installment modal
  const [showInstModal, setShowInstModal] = useState(false);
  const [editingInst, setEditingInst] = useState<PaymentInstallmentRecord | null>(null);
  const [instTitle, setInstTitle] = useState('');
  const [instAmount, setInstAmount] = useState('');
  const [instDueDate, setInstDueDate] = useState(addDaysIso(7));
  const [instReminderDays, setInstReminderDays] = useState('3');
  const [instNotes, setInstNotes] = useState('');
  const [savingInst, setSavingInst] = useState(false);

  // Record Payment modal
  const [showTxnModal, setShowTxnModal] = useState(false);
  const [txnInstId, setTxnInstId] = useState<string>('AUTO');
  const [txnType, setTxnType] = useState<PaymentTransactionType>('PAYMENT');
  const [txnAmount, setTxnAmount] = useState('');
  const [txnDate, setTxnDate] = useState(new Date().toISOString().split('T')[0]);
  const [txnMode, setTxnMode] = useState<PaymentMode>('UPI');
  const [txnUtr, setTxnUtr] = useState('');
  const [txnRemarks, setTxnRemarks] = useState('');
  const [txnFile, setTxnFile] = useState<File | null>(null);
  const [savingTxn, setSavingTxn] = useState(false);

  // Void modal
  const [voidTarget, setVoidTarget] = useState<PaymentTransactionRecord | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [voiding, setVoiding] = useState(false);

  // Reminder modal
  const [reminderTarget, setReminderTarget] = useState<PaymentInstallmentRecord | null>(null);
  const [sendClientEmail, setSendClientEmail] = useState(false);
  const [reminderMsg, setReminderMsg] = useState('');
  const [sendingReminder, setSendingReminder] = useState(false);

  const showToastMsg = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const loadAccount = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      let res: PaymentAccountRecord | null = null;
      if (accountId) {
        res = await fetchPaymentAccountById(accountId);
      } else if (projectId) {
        res = await fetchPaymentAccountByProject(projectId);
        if (!res && opportunityId) {
          res = await fetchPaymentAccountByOpportunity(opportunityId);
        }
      } else if (opportunityId) {
        res = await fetchPaymentAccountByOpportunity(opportunityId);
      }
      setAccount(res);
    } catch (err: any) {
      setError(err?.message || 'Failed to load payment account');
    } finally {
      setLoading(false);
    }
  }, [accountId, opportunityId, projectId]);

  useEffect(() => {
    loadAccount();
  }, [loadAccount]);

  useEffect(() => {
    const sync = () => loadAccount();
    window.addEventListener('crm-payments-updated', sync);
    return () => window.removeEventListener('crm-payments-updated', sync);
  }, [loadAccount]);

  const openPriceModal = (existing?: PaymentAccountRecord | null) => {
    if (existing) {
      setFinalPriceInput(String(existing.finalAgreedAmount || 0));
      setDiscountInput(String(existing.discountAmount || 0));
      setGstApplicable(Boolean(existing.gstApplicable));
      setGstPercent(String(existing.gstPercent ?? 18));
      setTermsNotes(existing.termsNotes || '');
      setStatusOverride(existing.manualStatusOverride || 'AUTO');
    } else {
      const seedAmt = seedContext?.finalAgreedAmount || seedContext?.quotedAmount || 0;
      setFinalPriceInput(seedAmt > 0 ? String(seedAmt) : '');
      setDiscountInput('0');
      setGstApplicable(false);
      setGstPercent('18');
      setTermsNotes('');
      setStatusOverride('AUTO');
    }
    setShowPriceModal(true);
  };

  const handleSavePrice = async (e: React.FormEvent) => {
    e.preventDefault();
    const agreed = Number(finalPriceInput);
    if (!agreed || agreed <= 0) {
      setError('Final agreed project price must be greater than zero.');
      return;
    }
    try {
      setSavingPrice(true);
      setError(null);
      if (account) {
        const updated = await updatePaymentAccount(account.id, {
          finalAgreedAmount: agreed,
          discountAmount: Number(discountInput) || 0,
          gstApplicable,
          gstPercent: Number(gstPercent) || 18,
          termsNotes: termsNotes.trim(),
          manualStatusOverride: statusOverride,
        });
        setAccount(updated);
        showToastMsg('Final pricing updated.');
      } else {
        const created = await createPaymentAccount({
          title: seedContext?.title || 'Project Payment Account',
          companyName: seedContext?.companyName || 'Client',
          contactName: seedContext?.contactName,
          contactEmail: seedContext?.contactEmail,
          contactPhone: seedContext?.contactPhone,
          leadId: seedContext?.leadId,
          leadCode: seedContext?.leadCode,
          opportunityId: opportunityId ? Number(opportunityId) : undefined,
          opportunityCode: seedContext?.opportunityCode,
          projectId: projectId ? Number(projectId) : undefined,
          projectCode: seedContext?.projectCode,
          serviceType: seedContext?.serviceType,
          ownerName: seedContext?.ownerName,
          projectManagerId: seedContext?.projectManagerId,
          projectManagerName: seedContext?.projectManagerName,
          quotedAmount: seedContext?.quotedAmount || agreed,
          finalAgreedAmount: agreed,
          discountAmount: Number(discountInput) || 0,
          gstApplicable,
          gstPercent: Number(gstPercent) || 18,
          termsNotes: termsNotes.trim(),
        });
        setAccount(created);
        showToastMsg(`Payment account ${created.accountCode} created.`);
      }
      setShowPriceModal(false);
    } catch (err: any) {
      setError(err?.message || 'Failed to save pricing');
    } finally {
      setSavingPrice(false);
    }
  };

  const handleApplyTemplate = async (templateId: string) => {
    if (!account) return;
    const tpl = SPLIT_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    const baseTotal = account.totalContractValue;
    let allocated = 0;
    const items: InstallmentItemPayload[] = tpl.splits.map((s, idx) => {
      let amt = Math.round(((baseTotal * s.pct) / 100) * 100) / 100;
      if (idx === tpl.splits.length - 1) {
        amt = Math.round((baseTotal - allocated) * 100) / 100;
      } else {
        allocated += amt;
      }
      return {
        installmentNo: idx + 1,
        title: s.title,
        percentage: s.pct,
        dueAmount: amt,
        dueDate: addDaysIso(s.days),
        reminderDaysBefore: 3,
      };
    });
    try {
      setLoading(true);
      const updated = await saveInstallmentsBatch(account.id, items, true);
      setAccount(updated);
      showToastMsg(`Applied ${tpl.label} installment schedule.`);
    } catch (err: any) {
      setError(err?.message || 'Failed to apply schedule template');
    } finally {
      setLoading(false);
    }
  };

  const openAddInst = (inst?: PaymentInstallmentRecord) => {
    if (inst) {
      setEditingInst(inst);
      setInstTitle(inst.title);
      setInstAmount(String(inst.dueAmount));
      setInstDueDate(inst.dueDate);
      setInstReminderDays(String(inst.reminderDaysBefore ?? 3));
      setInstNotes(inst.notes || '');
    } else {
      setEditingInst(null);
      const suggested = account && account.unscheduledAmount > 0 ? account.unscheduledAmount : '';
      setInstTitle('');
      setInstAmount(suggested ? String(suggested) : '');
      setInstDueDate(addDaysIso(15));
      setInstReminderDays('3');
      setInstNotes('');
    }
    setShowInstModal(true);
  };

  const handleSaveInst = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!account) return;
    try {
      setSavingInst(true);
      setError(null);
      if (editingInst) {
        await updateInstallment(editingInst.id, {
          title: instTitle.trim(),
          dueAmount: Number(instAmount),
          dueDate: instDueDate,
          reminderDaysBefore: Number(instReminderDays) || 3,
          notes: instNotes.trim(),
        });
        showToastMsg('Installment updated.');
      } else {
        await addInstallment(account.id, {
          title: instTitle.trim(),
          dueAmount: Number(instAmount),
          dueDate: instDueDate,
          reminderDaysBefore: Number(instReminderDays) || 3,
          notes: instNotes.trim(),
        });
        showToastMsg('Installment added.');
      }
      setShowInstModal(false);
      await loadAccount();
    } catch (err: any) {
      setError(err?.message || 'Failed to save installment');
    } finally {
      setSavingInst(false);
    }
  };

  const handleDeleteInst = async (inst: PaymentInstallmentRecord) => {
    if (!confirm(`Delete installment "${inst.title}"?`)) return;
    try {
      await deleteInstallment(inst.id);
      showToastMsg('Installment deleted.');
      await loadAccount();
    } catch (err: any) {
      setError(err?.message || 'Failed to delete installment');
    }
  };

  const openRecordTxn = (inst?: PaymentInstallmentRecord) => {
    if (inst) {
      setTxnInstId(String(inst.id));
      setTxnAmount(String(inst.remainingAmount > 0 ? inst.remainingAmount : inst.dueAmount));
    } else {
      setTxnInstId('AUTO');
      setTxnAmount(account && account.remainingAmount > 0 ? String(account.remainingAmount) : '');
    }
    setTxnType('PAYMENT');
    setTxnDate(new Date().toISOString().split('T')[0]);
    setTxnMode('UPI');
    setTxnUtr('');
    setTxnRemarks('');
    setTxnFile(null);
    setShowTxnModal(true);
  };

  const handleRecordTxn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!account) return;
    const amt = Number(txnAmount);
    if (!amt || amt <= 0) {
      setError('Payment amount must be greater than zero.');
      return;
    }
    try {
      setSavingTxn(true);
      setError(null);
      const isSpecific = txnInstId !== 'AUTO' && txnInstId !== 'UNALLOCATED';
      const updated = await recordPaymentTransaction(account.id, {
        installmentId: isSpecific ? Number(txnInstId) : null,
        autoAllocate: txnInstId === 'AUTO',
        transactionType: txnType,
        amount: amt,
        paymentDate: txnDate,
        paymentMode: txnMode,
        referenceUtr: txnUtr.trim(),
        remarks: txnRemarks.trim(),
      });

      // Upload proof to the latest receipt if attached
      if (txnFile && updated.transactions && updated.transactions.length > 0) {
        const latest = updated.transactions[0];
        try {
          await uploadTransactionProof(latest.id, txnFile);
        } catch (uploadErr: any) {
          console.warn('Receipt recorded but proof upload failed:', uploadErr);
        }
      }

      setAccount(updated);
      await loadAccount();
      setShowTxnModal(false);
      showToastMsg(`${txnType === 'REFUND' ? 'Refund' : 'Payment'} of ${formatCurrencyINR(amt)} recorded.`);
    } catch (err: any) {
      setError(err?.message || 'Failed to record transaction');
    } finally {
      setSavingTxn(false);
    }
  };

  const handleVoid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!voidTarget || !voidReason.trim()) return;
    try {
      setVoiding(true);
      const updated = await voidPaymentTransaction(voidTarget.id, voidReason.trim());
      setAccount(updated);
      setVoidTarget(null);
      setVoidReason('');
      showToastMsg(`Receipt ${voidTarget.receiptNumber} voided.`);
    } catch (err: any) {
      setError(err?.message || 'Failed to void receipt');
    } finally {
      setVoiding(false);
    }
  };

  const handleSendReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reminderTarget) return;
    try {
      setSendingReminder(true);
      await sendInstallmentReminder(reminderTarget.id, {
        sendClientEmail,
        customMessage: reminderMsg.trim(),
      });
      setReminderTarget(null);
      setReminderMsg('');
      setSendClientEmail(false);
      showToastMsg('Payment reminder sent.');
      await loadAccount();
    } catch (err: any) {
      setError(err?.message || 'Failed to send reminder');
    } finally {
      setSendingReminder(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12 text-slate-500 text-xs gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-[#5B4DB7]" />
        <span>Loading payment ledger...</span>
      </div>
    );
  }

  if (!account) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-purple-50 dark:bg-purple-950/60 text-[#5B4DB7] flex items-center justify-center mx-auto">
          <IndianRupee className="w-6 h-6" />
        </div>
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          No Payment Ledger Set Up Yet
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          Set the final agreed project price to create an installment schedule, record partial payments, track remaining balances, and enable due-date reminders.
        </p>
        {error && <p className="text-xs text-rose-600">{error}</p>}
        {canEdit && (
          <button
            type="button"
            onClick={() => openPriceModal(null)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#5B4DB7] hover:bg-[#4E41A2] text-white shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Set Final Price & Create Payment Account</span>
          </button>
        )}

        {showPriceModal && (
          <PriceModal
            isEdit={false}
            finalPriceInput={finalPriceInput}
            setFinalPriceInput={setFinalPriceInput}
            discountInput={discountInput}
            setDiscountInput={setDiscountInput}
            gstApplicable={gstApplicable}
            setGstApplicable={setGstApplicable}
            gstPercent={gstPercent}
            setGstPercent={setGstPercent}
            termsNotes={termsNotes}
            setTermsNotes={setTermsNotes}
            statusOverride={statusOverride}
            setStatusOverride={setStatusOverride}
            saving={savingPrice}
            onClose={() => setShowPriceModal(false)}
            onSubmit={handleSavePrice}
          />
        )}
      </div>
    );
  }

  const meta = getPaymentStatusMeta(account.paymentStatus);
  const installments = account.installments || [];
  const transactions = account.transactions || [];
  const hasScheduleMismatch = Math.abs(account.unscheduledAmount) > 0.5 && installments.length > 0;

  return (
    <div className="space-y-5">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold shadow-xl">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-2xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-lg bg-purple-50 dark:bg-purple-950/60 text-[#5B4DB7] border border-purple-200 dark:border-purple-800">
                {account.accountCode}
              </span>
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${meta.badgeClass}`}>
                {meta.label}
              </span>
              {embedded && (
                <Link
                  to={`/payments/${account.id}`}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5B4DB7] hover:underline"
                >
                  <span>Open Full Ledger</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              )}
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mt-1.5">{account.title}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {account.companyName}
              {account.contactName ? ` • ${account.contactName}` : ''}
              {account.projectCode ? ` • Project: ${account.projectCode}` : ''}
              {account.opportunityCode ? ` • Deal: ${account.opportunityCode}` : ''}
            </p>
          </div>

          {canEdit && (
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => openPriceModal(account)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-100 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Final Price</span>
              </button>
              <button
                type="button"
                onClick={() => openRecordTxn()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-xs cursor-pointer"
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>Record Payment</span>
              </button>
            </div>
          )}
        </div>

        {/* Summary KPI Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Final Contract Value</span>
            <p className="text-lg font-bold font-mono text-slate-900 dark:text-white mt-0.5">
              {formatCurrencyINR(account.totalContractValue)}
            </p>
            <p className="text-[10px] text-slate-400 mt-0.5">
              {account.gstApplicable ? `Incl. ${account.gstPercent}% GST` : 'Net amount (No GST)'}
              {account.discountAmount > 0 ? ` • Disc ${formatCurrencyINR(account.discountAmount)}` : ''}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/50">
            <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">Total Collected</span>
            <p className="text-lg font-bold font-mono text-emerald-700 dark:text-emerald-300 mt-0.5">
              {formatCurrencyINR(account.totalPaidAmount)}
            </p>
            <p className="text-[10px] text-emerald-600/80 dark:text-emerald-400 mt-0.5">
              {account.collectionPercent}% received
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/50">
            <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300">Remaining Balance</span>
            <p className="text-lg font-bold font-mono text-amber-700 dark:text-amber-300 mt-0.5">
              {formatCurrencyINR(account.remainingAmount)}
            </p>
            <p className="text-[10px] text-amber-600/80 dark:text-amber-400 mt-0.5">
              {account.paidInstallmentCount} / {account.installmentCount} installments paid
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-rose-50/50 dark:bg-rose-950/25 border border-rose-200/60 dark:border-rose-900/50">
            <span className="text-[11px] font-medium text-rose-700 dark:text-rose-300">Next Due Date</span>
            <p className="text-sm font-bold font-mono text-slate-900 dark:text-white mt-1">
              {account.nextDueDate || '—'}
            </p>
            <p className="text-[10px] text-rose-600 dark:text-rose-400 mt-0.5">
              {account.nextDueAmount > 0 ? formatCurrencyINR(account.nextDueAmount) : 'No pending due'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Quoted / Proposal</span>
            <p className="text-sm font-bold font-mono text-slate-700 dark:text-slate-200 mt-1">
              {formatCurrencyINR(account.quotedAmount)}
            </p>
            <p className="text-[10px] text-slate-400 mt-0.5">
              {account.proposalCode ? account.proposalCode : 'Initial estimate'}
            </p>
          </div>
        </div>

        {/* Collection Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-semibold">
            <span className="text-slate-600 dark:text-slate-300">Collection Progress</span>
            <span className="font-mono text-[#5B4DB7] dark:text-purple-300">{account.collectionPercent}%</span>
          </div>
          <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#5B4DB7] to-emerald-500 rounded-full transition-all duration-500"
              style={{ width: `${Math.min(100, account.collectionPercent)}%` }}
            />
          </div>
        </div>

        {hasScheduleMismatch && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              Installment schedule total ({formatCurrencyINR(account.scheduledAmount)}) differs from Final Contract Value ({formatCurrencyINR(account.totalContractValue)}) by{' '}
              <strong>{formatCurrencyINR(Math.abs(account.unscheduledAmount))}</strong>
              {account.unscheduledAmount > 0 ? ' unscheduled.' : ' over-scheduled.'}
            </span>
          </div>
        )}
      </div>

      {/* Installment Schedule Section */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#5B4DB7]" />
              <span>Installment Schedule ({installments.length})</span>
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Break the final project price into milestone installments with automated due-date reminders.
            </p>
          </div>
          {canEdit && (
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1 bg-slate-50 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
                <Sparkles className="w-3.5 h-3.5 text-[#5B4DB7] ml-1.5" />
                {SPLIT_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleApplyTemplate(tpl.id)}
                    className="px-2 py-1 rounded-lg text-[10px] font-bold text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 hover:text-[#5B4DB7] cursor-pointer transition-colors"
                    title="Auto-split pending schedule using this ratio"
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => openAddInst()}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-white bg-[#5B4DB7] hover:bg-[#4E41A2] rounded-xl cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Installment</span>
              </button>
            </div>
          )}
        </div>

        {installments.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 space-y-2">
            <p>No installments scheduled yet.</p>
            <p className="text-[11px] text-slate-400">
              Choose a quick split template above (e.g., 30% / 40% / 30%) or add custom installments.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3 font-semibold">#</th>
                  <th className="px-4 py-3 font-semibold">Installment / Milestone</th>
                  <th className="px-4 py-3 font-semibold">Due Date</th>
                  <th className="px-4 py-3 font-semibold text-right">Due Amount</th>
                  <th className="px-4 py-3 font-semibold text-right">Paid</th>
                  <th className="px-4 py-3 font-semibold text-right">Balance</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  {canEdit && <th className="px-4 py-3 font-semibold text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {installments.map((inst) => {
                  const sMeta = getPaymentStatusMeta(inst.status);
                  return (
                    <tr key={inst.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                      <td className="px-4 py-3 font-mono font-bold text-slate-500">{inst.installmentNo}</td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900 dark:text-white">{inst.title}</p>
                        {inst.notes && <p className="text-[11px] text-slate-400">{inst.notes}</p>}
                        {inst.lastReminderSentAt && (
                          <p className="text-[10px] text-purple-600 dark:text-purple-400 flex items-center gap-1 mt-0.5">
                            <Bell className="w-2.5 h-2.5" />
                            <span>Reminded: {new Date(inst.lastReminderSentAt).toLocaleDateString('en-IN')}</span>
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="font-mono text-slate-700 dark:text-slate-300">{inst.dueDate}</span>
                        {inst.status !== 'PAID' && inst.status !== 'WAIVED' && (
                          <p
                            className={`text-[10px] font-semibold mt-0.5 ${
                              inst.daysUntilDue < 0
                                ? 'text-rose-600'
                                : inst.daysUntilDue <= 3
                                  ? 'text-amber-600'
                                  : 'text-slate-400'
                            }`}
                          >
                            {inst.daysUntilDue < 0
                              ? `${Math.abs(inst.daysUntilDue)}d overdue`
                              : inst.daysUntilDue === 0
                                ? 'Due today'
                                : `In ${inst.daysUntilDue}d`}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 dark:text-white">
                        {formatCurrencyINR(inst.dueAmount)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-emerald-600 dark:text-emerald-400">
                        {formatCurrencyINR(inst.paidAmount)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                        {formatCurrencyINR(inst.remainingAmount)}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${sMeta.badgeClass}`}>
                          {inst.status === 'OVERDUE' && inst.paidAmount > 0 ? 'Overdue (Partial)' : sMeta.label}
                        </span>
                      </td>
                      {canEdit && (
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1">
                            {inst.status !== 'PAID' && inst.status !== 'WAIVED' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openRecordTxn(inst)}
                                  className="px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold hover:bg-emerald-100 cursor-pointer"
                                  title="Record payment for this installment"
                                >
                                  Pay
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReminderTarget(inst);
                                    setSendClientEmail(false);
                                    setReminderMsg('');
                                  }}
                                  className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/50 cursor-pointer"
                                  title="Send due-date reminder"
                                >
                                  <Bell className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => openAddInst(inst)}
                              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              title="Edit installment"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            {inst.paidAmount === 0 && (
                              <button
                                type="button"
                                onClick={() => handleDeleteInst(inst)}
                                className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                                title="Delete installment"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Receipts & Transaction History */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Receipt className="w-4 h-4 text-emerald-600" />
              <span>Payment Receipts & History ({transactions.length})</span>
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Immutable ledger of all received payments, refunds, proofs, and downloadable PDF receipts.
            </p>
          </div>
        </div>

        {transactions.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">
            No payment receipts recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3 font-semibold">Receipt #</th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold">Installment</th>
                  <th className="px-4 py-3 font-semibold">Mode / UTR</th>
                  <th className="px-4 py-3 font-semibold text-right">Amount</th>
                  <th className="px-4 py-3 font-semibold">Recorded By</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {transactions.map((txn) => (
                  <tr
                    key={txn.id}
                    className={`hover:bg-slate-50/60 dark:hover:bg-slate-800/30 ${txn.isVoided ? 'opacity-55 line-through' : ''}`}
                  >
                    <td className="px-4 py-3 font-mono font-bold text-[#5B4DB7] dark:text-purple-300">
                      {txn.receiptNumber}
                      {txn.isVoided && (
                        <span className="ml-1.5 inline-block no-underline px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[9px] font-bold">
                          VOID
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {txn.paymentDate}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {txn.installmentTitle || 'Advance / Unallocated'}
                      </span>
                      {txn.remarks && <p className="text-[10px] text-slate-400 no-underline">{txn.remarks}</p>}
                      {txn.isVoided && txn.voidReason && (
                        <p className="text-[10px] text-rose-600 no-underline">Void reason: {txn.voidReason}</p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        {PAYMENT_MODE_LABELS[txn.paymentMode] || txn.paymentMode}
                      </span>
                      {txn.referenceUtr && (
                        <p className="text-[10px] font-mono text-slate-400">{txn.referenceUtr}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold whitespace-nowrap">
                      <span className={txn.transactionType === 'REFUND' ? 'text-rose-600' : 'text-emerald-600 dark:text-emerald-400'}>
                        {txn.transactionType === 'REFUND' ? '- ' : ''}
                        {formatCurrencyINR(txn.amount)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-400">{txn.recordedByName || '—'}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        {!txn.isVoided && (
                          <button
                            type="button"
                            onClick={() => generatePaymentReceiptPdf(account, txn)}
                            className="p-1.5 rounded-lg text-[#5B4DB7] hover:bg-purple-50 dark:hover:bg-purple-950/50 cursor-pointer"
                            title="Download Receipt PDF"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {txn.hasProof && (
                          <a
                            href={getTransactionProofUrl(txn.id)}
                            target="_blank"
                            rel="noreferrer"
                            className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/50"
                            title={`View Proof: ${txn.proofOriginalName || 'File'}`}
                          >
                            <FileText className="w-3.5 h-3.5" />
                          </a>
                        )}
                        {canEdit && !txn.isVoided && (
                          <button
                            type="button"
                            onClick={() => {
                              setVoidTarget(txn);
                              setVoidReason('');
                            }}
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                            title="Void receipt (with reason)"
                          >
                            <Ban className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Price Modal */}
      {showPriceModal && (
        <PriceModal
          isEdit={true}
          finalPriceInput={finalPriceInput}
          setFinalPriceInput={setFinalPriceInput}
          discountInput={discountInput}
          setDiscountInput={setDiscountInput}
          gstApplicable={gstApplicable}
          setGstApplicable={setGstApplicable}
          gstPercent={gstPercent}
          setGstPercent={setGstPercent}
          termsNotes={termsNotes}
          setTermsNotes={setTermsNotes}
          statusOverride={statusOverride}
          setStatusOverride={setStatusOverride}
          saving={savingPrice}
          onClose={() => setShowPriceModal(false)}
          onSubmit={handleSavePrice}
        />
      )}

      {/* Installment Modal */}
      {showInstModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl w-full max-w-md shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {editingInst ? 'Edit Installment' : 'Add Installment'}
              </h3>
              <button type="button" onClick={() => setShowInstModal(false)} className="cursor-pointer">
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>
            <form onSubmit={handleSaveInst} className="p-5 space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300">Installment Title <span className="text-rose-500">*</span></label>
                <input
                  required
                  value={instTitle}
                  onChange={(e) => setInstTitle(e.target.value)}
                  placeholder="e.g., Phase 1 Milestone Payment"
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300">Amount (INR) <span className="text-rose-500">*</span></label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="1"
                    value={instAmount}
                    onChange={(e) => setInstAmount(e.target.value)}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300">Due Date <span className="text-rose-500">*</span></label>
                  <input
                    required
                    type="date"
                    value={instDueDate}
                    onChange={(e) => setInstDueDate(e.target.value)}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>
              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300">Reminder Lead Time (days before due)</label>
                <input
                  type="number"
                  min="0"
                  max="30"
                  value={instReminderDays}
                  onChange={(e) => setInstReminderDays(e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300">Notes</label>
                <textarea
                  rows={2}
                  value={instNotes}
                  onChange={(e) => setInstNotes(e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowInstModal(false)}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingInst}
                  className="px-4 py-2 rounded-xl bg-[#5B4DB7] text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {savingInst ? 'Saving...' : 'Save Installment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Payment Modal */}
      {showTxnModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl w-full max-w-lg shadow-xl overflow-hidden">
            <div className="px-5 py-4 bg-emerald-50 dark:bg-emerald-950/40 border-b border-emerald-100 dark:border-emerald-900/50 flex items-center justify-between">
              <h3 className="text-sm font-bold text-emerald-950 dark:text-emerald-200 flex items-center gap-2">
                <CreditCard className="w-4 h-4" />
                <span>Record Payment / Receipt</span>
              </h3>
              <button type="button" onClick={() => setShowTxnModal(false)} className="cursor-pointer">
                <X className="w-4 h-4 text-emerald-700" />
              </button>
            </div>
            <form onSubmit={handleRecordTxn} className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300">Transaction Type</label>
                  <select
                    value={txnType}
                    onChange={(e) => setTxnType(e.target.value as PaymentTransactionType)}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="PAYMENT">Payment Received</option>
                    <option value="REFUND">Refund Issued</option>
                    <option value="ADJUSTMENT">Adjustment / Credit</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300">Payment Mode</label>
                  <select
                    value={txnMode}
                    onChange={(e) => setTxnMode(e.target.value as PaymentMode)}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    {Object.entries(PAYMENT_MODE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300">Apply To Installment</label>
                <select
                  value={txnInstId}
                  onChange={(e) => setTxnInstId(e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="AUTO">Auto-split across oldest unpaid installments</option>
                  <option value="UNALLOCATED">Unallocated Advance / General Account</option>
                  {installments
                    .filter((i) => i.status !== 'WAIVED')
                    .map((i) => (
                      <option key={i.id} value={String(i.id)}>
                        #{i.installmentNo} {i.title} — Balance {formatCurrencyINR(i.remainingAmount)} (Due {i.dueDate})
                      </option>
                    ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300">Amount (INR) <span className="text-rose-500">*</span></label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={txnAmount}
                    onChange={(e) => setTxnAmount(e.target.value)}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300">Payment Date <span className="text-rose-500">*</span></label>
                  <input
                    required
                    type="date"
                    value={txnDate}
                    onChange={(e) => setTxnDate(e.target.value)}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300">UTR / Cheque / Transaction Reference</label>
                <input
                  value={txnUtr}
                  onChange={(e) => setTxnUtr(e.target.value)}
                  placeholder="e.g., 423819283746 / Cheque #004521"
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300">Receipt Proof Upload (Optional, max 10MB)</label>
                <label className="mt-1 flex items-center gap-2 px-3 py-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                  <Upload className="w-4 h-4 text-[#5B4DB7]" />
                  <span className="text-slate-600 dark:text-slate-300 truncate">
                    {txnFile ? txnFile.name : 'Choose screenshot / bank advice PDF'}
                  </span>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    onChange={(e) => setTxnFile(e.target.files?.[0] || null)}
                  />
                </label>
              </div>

              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300">Remarks</label>
                <textarea
                  rows={2}
                  value={txnRemarks}
                  onChange={(e) => setTxnRemarks(e.target.value)}
                  placeholder="Optional payment note..."
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowTxnModal(false)}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingTxn}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {savingTxn ? 'Recording...' : 'Save Receipt'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Void Receipt Modal */}
      {voidTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <form onSubmit={handleVoid} className="bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800 rounded-2xl w-full max-w-md p-5 space-y-3 text-xs shadow-xl">
            <h3 className="text-sm font-bold text-rose-700 dark:text-rose-400">
              Void Receipt {voidTarget.receiptNumber}
            </h3>
            <p className="text-slate-500">
              Voiding keeps the audit record but reverses {formatCurrencyINR(voidTarget.amount)} from the account balance.
            </p>
            <div>
              <label className="font-semibold">Reason <span className="text-rose-500">*</span></label>
              <textarea
                required
                rows={3}
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
                placeholder="e.g., Duplicate entry / bounced cheque"
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setVoidTarget(null)} className="px-3 py-2 rounded-xl border cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={voiding} className="px-4 py-2 rounded-xl bg-rose-600 text-white font-bold cursor-pointer">
                {voiding ? 'Voiding...' : 'Confirm Void'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Send Reminder Modal */}
      {reminderTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <form onSubmit={handleSendReminder} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl w-full max-w-md p-5 space-y-3 text-xs shadow-xl">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Bell className="w-4 h-4 text-amber-500" />
              <span>Send Payment Reminder</span>
            </h3>
            <p className="text-slate-500">
              {reminderTarget.title} • <strong>{formatCurrencyINR(reminderTarget.remainingAmount)}</strong> pending (Due {reminderTarget.dueDate}).
            </p>
            {account.contactEmail && (
              <label className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendClientEmail}
                  onChange={(e) => setSendClientEmail(e.target.checked)}
                />
                <span>Also email client ({account.contactEmail})</span>
              </label>
            )}
            <div>
              <label className="font-semibold">Custom Note (Optional)</label>
              <textarea
                rows={2}
                value={reminderMsg}
                onChange={(e) => setReminderMsg(e.target.value)}
                placeholder="Add follow-up context..."
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReminderTarget(null)} className="px-3 py-2 rounded-xl border cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={sendingReminder} className="px-4 py-2 rounded-xl bg-amber-600 text-white font-bold cursor-pointer">
                {sendingReminder ? 'Sending...' : 'Send Reminder'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

interface PriceModalProps {
  isEdit: boolean;
  finalPriceInput: string;
  setFinalPriceInput: (v: string) => void;
  discountInput: string;
  setDiscountInput: (v: string) => void;
  gstApplicable: boolean;
  setGstApplicable: (v: boolean) => void;
  gstPercent: string;
  setGstPercent: (v: string) => void;
  termsNotes: string;
  setTermsNotes: (v: string) => void;
  statusOverride: string;
  setStatusOverride: (v: string) => void;
  saving: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

const PriceModal: React.FC<PriceModalProps> = ({
  isEdit,
  finalPriceInput,
  setFinalPriceInput,
  discountInput,
  setDiscountInput,
  gstApplicable,
  setGstApplicable,
  gstPercent,
  setGstPercent,
  termsNotes,
  setTermsNotes,
  statusOverride,
  setStatusOverride,
  saving,
  onClose,
  onSubmit,
}) => {
  const base = Math.max(0, Number(finalPriceInput) || 0);
  const disc = Math.min(base, Math.max(0, Number(discountInput) || 0));
  const net = base - disc;
  const tax = gstApplicable ? (net * (Math.max(0, Number(gstPercent) || 0))) / 100 : 0;
  const total = net + tax;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 text-left">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl w-full max-w-md shadow-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            {isEdit ? 'Edit Final Agreed Price & Terms' : 'Set Final Agreed Project Price'}
          </h3>
          <button type="button" onClick={onClose} className="cursor-pointer">
            <X className="w-4 h-4 text-slate-500" />
          </button>
        </div>
        <form onSubmit={onSubmit} className="p-5 space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-semibold text-slate-700 dark:text-slate-300">Final Agreed Price (INR) <span className="text-rose-500">*</span></label>
              <input
                required
                type="number"
                step="0.01"
                min="1"
                value={finalPriceInput}
                onChange={(e) => setFinalPriceInput(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono font-bold"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-700 dark:text-slate-300">Discount (INR)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={discountInput}
                onChange={(e) => setDiscountInput(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
              />
            </div>
          </div>

          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <label className="flex items-center gap-2 font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={gstApplicable}
                onChange={(e) => setGstApplicable(e.target.checked)}
              />
              <span>Apply GST</span>
            </label>
            {gstApplicable && (
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max="50"
                  value={gstPercent}
                  onChange={(e) => setGstPercent(e.target.value)}
                  className="w-16 px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-mono text-right"
                />
                <span>%</span>
              </div>
            )}
          </div>

          <div className="p-3 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 flex items-center justify-between">
            <span className="font-semibold text-[#5B4DB7] dark:text-purple-300">Total Contract Value</span>
            <span className="font-mono text-base font-bold text-[#5B4DB7] dark:text-purple-200">
              {formatCurrencyINR(total)}
            </span>
          </div>

          {isEdit && (
            <div>
              <label className="font-semibold text-slate-700 dark:text-slate-300">Account Status Control</label>
              <select
                value={statusOverride}
                onChange={(e) => setStatusOverride(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                <option value="AUTO">Auto (computed from installments)</option>
                <option value="ON_HOLD">On Hold (pause reminders)</option>
                <option value="CANCELLED">Cancelled (exclude from receivables)</option>
              </select>
            </div>
          )}

          <div>
            <label className="font-semibold text-slate-700 dark:text-slate-300">Payment Terms / Notes</label>
            <textarea
              rows={2}
              value={termsNotes}
              onChange={(e) => setTermsNotes(e.target.value)}
              placeholder="e.g., 30% advance before kickoff, balance on milestones"
              className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-3.5 py-2 rounded-xl border font-semibold cursor-pointer">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-[#5B4DB7] hover:bg-[#4E41A2] text-white font-bold cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Pricing'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
