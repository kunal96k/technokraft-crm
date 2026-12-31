import React, { useState, useEffect } from 'react';
import { X, CheckCircle2, Trophy, IndianRupee, FolderKanban, Users, Calendar } from 'lucide-react';
import { OpportunityRecord } from '../../types/opportunities';
import { formatCurrencyINR } from '../../utils/currencyFormatters';
import { createProjectFromOpportunity } from '../../services/projectService';
import { createPaymentAccount, saveInstallmentsBatch } from '../../services/paymentService';
import { fetchEmployees } from '../../services/employeeService';
import { Employee } from '../../types/employees';

interface MarkWonModalProps {
  isOpen: boolean;
  onClose: () => void;
  opportunity: OpportunityRecord | null;
  onConfirmWon?: (id: string, finalValue: number, closingDate: string, notes: string) => void;
  onConfirm?: (id: string, finalValue: number, closingDate: string, notes: string) => void;
}

export const MarkWonModal: React.FC<MarkWonModalProps> = ({
  isOpen,
  onClose,
  opportunity,
  onConfirmWon,
  onConfirm,
}) => {
  const todayStr = new Date().toISOString().split('T')[0];
  const defaultTargetDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    .toISOString()
    .split('T')[0];

  const [finalValue, setFinalValue] = useState<string>(String(opportunity?.estimatedValue || ''));
  const [closingDate, setClosingDate] = useState<string>(todayStr);
  const [notes, setNotes] = useState<string>(
    'Client accepted commercial terms. Contract signed and advance invoice initiated.'
  );

  // Delivery project initiation options
  const [autoCreateProject, setAutoCreateProject] = useState(true);
  const [projectManagerId, setProjectManagerId] = useState<string>('');
  const [targetDeliveryDate, setTargetDeliveryDate] = useState<string>(defaultTargetDate);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Payment plan quick setup
  const [setupPaymentPlan, setSetupPaymentPlan] = useState(true);
  const [paymentSplit, setPaymentSplit] = useState<'NONE' | '50_50' | '30_40_30' | '40_30_30'>('30_40_30');
  const [applyGst, setApplyGst] = useState(false);

  useEffect(() => {
    fetchEmployees({ size: 100 })
      .then((res) => setEmployees(res.content || []))
      .catch((err) => console.warn('Failed to load employee list for PM assignment:', err));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!opportunity) return;
    setIsSubmitting(true);
    const parsed = parseFloat(finalValue.replace(/[^0-9.]/g, ''));
    const numVal = !isNaN(parsed) && parsed >= 0 ? Math.round((parsed + Number.EPSILON) * 100) / 100 : opportunity.estimatedValue;

    try {
      // 1. Mark deal won in Opportunities (await so finalValue persists BEFORE project/payment creation)
      const confirmFn = onConfirm || onConfirmWon;
      if (confirmFn) {
        await Promise.resolve(confirmFn(opportunity.id, numVal, closingDate, notes));
      }

      // 2. If checked, initialize Delivery Project in Jira-style hub
      let createdProjectId: number | undefined;
      if (autoCreateProject) {
        try {
          const proj = await createProjectFromOpportunity(
            opportunity.id,
            projectManagerId ? Number(projectManagerId) : undefined,
            targetDeliveryDate
          );
          createdProjectId = proj?.id;
          window.dispatchEvent(new Event('crm-projects-updated'));
        } catch (projErr) {
          console.error('Failed to auto-create delivery project:', projErr);
        }
      }

      // 3. Configure payment ledger & optional installment split template
      if (setupPaymentPlan && numVal > 0) {
        try {
          const account = await createPaymentAccount({
            title: opportunity.name,
            companyName: opportunity.companyName,
            contactName: opportunity.contactName,
            contactEmail: opportunity.contactEmail,
            contactPhone: opportunity.contactPhone,
            opportunityId: Number(opportunity.id),
            opportunityCode: opportunity.opportunityCode,
            projectId: createdProjectId,
            leadCode: opportunity.leadCode,
            quotedAmount: opportunity.estimatedValue || numVal,
            finalAgreedAmount: numVal,
            gstApplicable: applyGst,
            gstPercent: 18,
            wonDate: closingDate,
            termsNotes: notes,
          });
          if (paymentSplit !== 'NONE' && account?.id) {
            const ratios =
              paymentSplit === '50_50'
                ? [
                    { title: 'Advance Payment (50%)', pct: 50, days: 0 },
                    { title: 'Final Handover (50%)', pct: 50, days: 30 },
                  ]
                : paymentSplit === '40_30_30'
                  ? [
                      { title: 'Advance (40%)', pct: 40, days: 0 },
                      { title: 'UAT Delivery (30%)', pct: 30, days: 20 },
                      { title: 'Final Go-Live (30%)', pct: 30, days: 40 },
                    ]
                  : [
                      { title: 'Booking Advance (30%)', pct: 30, days: 0 },
                      { title: 'Mid-Delivery Milestone (40%)', pct: 40, days: 15 },
                      { title: 'Final Go-Live (30%)', pct: 30, days: 30 },
                    ];
            const total = account.totalContractValue || numVal;
            let alloc = 0;
            const instItems = ratios.map((r, idx) => {
              const d = new Date(closingDate || todayStr);
              d.setDate(d.getDate() + r.days);
              let amt = Math.round(((total * r.pct) / 100) * 100) / 100;
              if (idx === ratios.length - 1) amt = Math.round((total - alloc) * 100) / 100;
              else alloc += amt;
              return {
                installmentNo: idx + 1,
                title: r.title,
                percentage: r.pct,
                dueAmount: amt,
                dueDate: d.toISOString().split('T')[0],
                reminderDaysBefore: 3,
              };
            });
            await saveInstallmentsBatch(account.id, instItems, true);
          }
        } catch (payErr) {
          console.warn('Payment account setup skipped or failed:', payErr);
        }
      }

      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen || !opportunity) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <div className="bg-white dark:bg-[#1E293B] w-full max-w-lg rounded-2xl shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 border border-slate-200 dark:border-slate-700">
        {/* Header */}
        <div className="px-5 py-4 bg-emerald-50 dark:bg-emerald-950/40 border-b border-emerald-100 dark:border-emerald-900/50 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
              <Trophy className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-emerald-950 dark:text-emerald-200">
                Mark Opportunity as Won
              </h3>
              <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                Celebrate closure & transition to Jira-style service delivery
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-emerald-600 dark:text-emerald-400 hover:text-emerald-900 dark:hover:text-emerald-200 rounded-md cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs text-slate-700 dark:text-slate-300">
          <div className="bg-slate-50 dark:bg-slate-800/80 p-3 rounded-lg border border-slate-200 dark:border-slate-700 space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400 font-medium">Company:</span>
              <strong className="text-slate-900 dark:text-white">{opportunity.companyName}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400 font-medium">Opportunity:</span>
              <strong className="text-slate-900 dark:text-white text-right">{opportunity.name}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400 font-medium">Service:</span>
              <span className="text-slate-700 dark:text-slate-300">{opportunity.service}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-800 dark:text-slate-200 mb-1">
                Final Closed Value (₹ INR) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <IndianRupee className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-slate-500" />
                <input
                  type="number"
                  min="0"
                  step="any"
                  required
                  value={finalValue}
                  onChange={(e) => setFinalValue(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
              <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
                Estimated: {formatCurrencyINR(opportunity.estimatedValue)}
              </p>
            </div>

            <div>
              <label className="block font-bold text-slate-800 dark:text-slate-200 mb-1">
                Closing Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                required
                value={closingDate}
                onChange={(e) => setClosingDate(e.target.value)}
                className="w-full p-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-900 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-800 dark:text-slate-200 mb-1">
              Closure Notes / Remarks
            </label>
            <textarea
              rows={2}
              placeholder="Enter closure notes, agreed payment milestones, and contract details..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full p-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-900 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>

          {/* Delivery Project Automatic Initiation Section */}
          <div className="p-3.5 bg-purple-50/70 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-900/60 rounded-xl space-y-3">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoCreateProject}
                onChange={(e) => setAutoCreateProject(e.target.checked)}
                className="w-4 h-4 rounded text-[#5B4DB7] focus:ring-[#5B4DB7] accent-[#5B4DB7]"
              />
              <span className="font-bold text-slate-900 dark:text-purple-200 flex items-center gap-1.5">
                <FolderKanban className="w-3.5 h-3.5 text-[#5B4DB7]" />
                <span>Initialize Delivery Project automatically</span>
              </span>
            </label>

            {autoCreateProject && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-purple-200/60 dark:border-purple-900/40">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Project Manager
                  </label>
                  <select
                    value={projectManagerId}
                    onChange={(e) => setProjectManagerId(e.target.value)}
                    className="w-full p-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-900 dark:text-white"
                  >
                    <option value="">-- Assign Later --</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} ({emp.role})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Estimated Delivery Date
                  </label>
                  <input
                    type="date"
                    value={targetDeliveryDate}
                    onChange={(e) => setTargetDeliveryDate(e.target.value)}
                    className="w-full p-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-900 dark:text-white"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Payment Plan & Installments */}
          <div className="p-3.5 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-900/40 space-y-2.5">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={setupPaymentPlan}
                onChange={(e) => setSetupPaymentPlan(e.target.checked)}
                className="mt-0.5 rounded border-emerald-400 text-emerald-600"
              />
              <div>
                <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <IndianRupee className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Initialize Payment Ledger & Installments</span>
                </span>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Create installment milestones tied to this final price with automatic due reminders
                </p>
              </div>
            </label>
            {setupPaymentPlan && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1.5 border-t border-emerald-200/60 dark:border-emerald-900/40 items-center">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Installment Split Template
                  </label>
                  <select
                    value={paymentSplit}
                    onChange={(e) => setPaymentSplit(e.target.value as any)}
                    className="w-full p-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs"
                  >
                    <option value="30_40_30">30% Advance / 40% Mid / 30% Final</option>
                    <option value="50_50">50% Advance / 50% Handover</option>
                    <option value="40_30_30">40% Advance / 30% UAT / 30% Live</option>
                    <option value="NONE">Set up custom schedule later</option>
                  </select>
                </div>
                <label className="flex items-center gap-2 pt-4 font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={applyGst}
                    onChange={(e) => setApplyGst(e.target.checked)}
                  />
                  <span>Add 18% GST on top</span>
                </label>
              </div>
            )}
          </div>

          <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold rounded-lg text-xs cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg text-xs flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{isSubmitting ? 'Finalizing Deal...' : 'Confirm Mark Won'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
