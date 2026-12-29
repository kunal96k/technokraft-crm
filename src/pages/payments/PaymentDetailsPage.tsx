import React from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { PaymentLedgerPanel } from '../../components/payments/PaymentLedgerPanel';

export const PaymentDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();

  return (
    <div className="space-y-5">
      <PageHeader
        title="Payment Account & Installment Ledger"
        description="Manage final agreed price, GST/discount breakdown, milestone installments, partial receipts, proofs, and due-date reminders."
        actions={
          <Link
            to="/payments"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Payments</span>
          </Link>
        }
      />

      {id ? (
        <PaymentLedgerPanel accountId={Number(id)} />
      ) : (
        <div className="p-8 text-center text-xs text-slate-500 bg-white dark:bg-slate-900 rounded-2xl border">
          Invalid payment account ID.
        </div>
      )}
    </div>
  );
};
