export type PaymentAccountStatus =
  | 'UNPAID'
  | 'PARTIALLY_PAID'
  | 'OVERDUE'
  | 'FULLY_PAID'
  | 'ON_HOLD'
  | 'CANCELLED';

export type InstallmentStatus = 'PENDING' | 'PARTIAL' | 'PAID' | 'OVERDUE' | 'WAIVED';

export type PaymentTransactionType = 'PAYMENT' | 'REFUND' | 'ADJUSTMENT';

export type PaymentMode =
  | 'UPI'
  | 'NEFT'
  | 'RTGS'
  | 'IMPS'
  | 'BANK_TRANSFER'
  | 'CHEQUE'
  | 'CASH'
  | 'CARD'
  | 'GATEWAY'
  | 'OTHER';

export interface PaymentInstallmentRecord {
  id: number;
  accountId: number;
  accountCode?: string;
  accountTitle?: string;
  companyName?: string;
  contactName?: string;
  projectCode?: string;
  opportunityCode?: string;
  projectId?: number;
  opportunityId?: number;

  installmentNo: number;
  title: string;
  percentage?: number | null;
  dueAmount: number;
  paidAmount: number;
  remainingAmount: number;
  dueDate: string;
  status: InstallmentStatus;
  daysUntilDue: number;

  reminderDaysBefore: number;
  lastReminderSentAt?: string | null;
  reminderStage?: string;
  milestoneLabel?: string | null;
  notes?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface PaymentTransactionRecord {
  id: number;
  receiptNumber: string;
  accountId: number;
  accountCode?: string;
  accountTitle?: string;
  companyName?: string;
  contactName?: string;
  projectCode?: string;
  opportunityCode?: string;

  installmentId?: number | null;
  installmentNo?: number | null;
  installmentTitle?: string | null;

  transactionType: PaymentTransactionType;
  amount: number;
  paymentDate: string;
  paymentMode: PaymentMode;
  referenceUtr?: string | null;

  hasProof: boolean;
  proofOriginalName?: string | null;
  proofContentType?: string | null;
  remarks?: string | null;

  isVoided: boolean;
  voidReason?: string | null;
  voidedByName?: string | null;
  voidedAt?: string | null;

  recordedByName?: string | null;
  createdAt?: string;
}

export interface PaymentAccountRecord {
  id: number;
  accountCode: string;
  title: string;

  leadId?: number | null;
  leadCode?: string | null;
  opportunityId?: number | null;
  opportunityCode?: string | null;
  projectId?: number | null;
  projectCode?: string | null;
  proposalId?: number | null;
  proposalCode?: string | null;

  companyName: string;
  contactName?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;

  ownerId?: number | null;
  ownerName?: string | null;
  projectManagerId?: number | null;
  projectManagerName?: string | null;
  serviceType?: string | null;

  quotedAmount: number;
  finalAgreedAmount: number;
  discountAmount: number;
  gstApplicable: boolean;
  gstPercent: number;
  taxAmount: number;
  totalContractValue: number;

  totalPaidAmount: number;
  remainingAmount: number;
  scheduledAmount: number;
  unscheduledAmount: number;
  collectionPercent: number;

  nextDueDate?: string | null;
  nextDueAmount: number;
  installmentCount: number;
  paidInstallmentCount: number;
  overdueInstallmentCount: number;

  paymentStatus: PaymentAccountStatus;
  manualStatusOverride?: string | null;
  wonDate?: string | null;
  termsNotes?: string | null;

  createdByName?: string | null;
  createdAt?: string;
  updatedAt?: string;

  installments?: PaymentInstallmentRecord[];
  transactions?: PaymentTransactionRecord[];
}

export interface SavePaymentAccountPayload {
  title?: string;
  leadId?: number;
  leadCode?: string;
  opportunityId?: number;
  opportunityCode?: string;
  projectId?: number;
  projectCode?: string;
  proposalId?: number;
  proposalCode?: string;
  companyName?: string;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  ownerId?: number;
  ownerName?: string;
  projectManagerId?: number;
  projectManagerName?: string;
  serviceType?: string;
  quotedAmount?: number;
  finalAgreedAmount?: number;
  discountAmount?: number;
  gstApplicable?: boolean;
  gstPercent?: number;
  manualStatusOverride?: string;
  wonDate?: string;
  termsNotes?: string;
  initialInstallments?: InstallmentItemPayload[];
}

export interface InstallmentItemPayload {
  installmentNo?: number;
  title: string;
  percentage?: number;
  dueAmount?: number;
  dueDate: string;
  reminderDaysBefore?: number;
  milestoneLabel?: string;
  notes?: string;
  status?: string;
}

export interface RecordTransactionPayload {
  installmentId?: number | null;
  autoAllocate?: boolean;
  transactionType: PaymentTransactionType;
  amount: number;
  paymentDate: string;
  paymentMode: PaymentMode;
  referenceUtr?: string;
  remarks?: string;
}

export interface PaymentSummaryRecord {
  asOfDate: string;
  totalAccounts: number;
  unpaidAccounts: number;
  partiallyPaidAccounts: number;
  overdueAccounts: number;
  fullyPaidAccounts: number;
  totalContractValue: number;
  totalCollected: number;
  totalRemaining: number;
  overdueAmount: number;
  dueNext7DaysAmount: number;
  collectedThisMonth: number;
  collectedToday: number;
  overallCollectionRate: number;
  upcomingDue: PaymentInstallmentRecord[];
  overdueItems: PaymentInstallmentRecord[];
}

export interface PaymentAgingBucket {
  key: string;
  label: string;
  count: number;
  amount: number;
}

export interface PaymentMonthlyFlow {
  monthKey: string;
  label: string;
  contracted: number;
  expectedDue: number;
  collected: number;
}

export interface PaymentModeStat {
  mode: string;
  count: number;
  amount: number;
}

export interface PaymentOwnerCollection {
  ownerName: string;
  accountCount: number;
  contracted: number;
  collected: number;
  remaining: number;
  overdue: number;
  collectionRate: number;
}

export interface PaymentReportResponse {
  dateFrom: string;
  dateTo: string;
  summary: PaymentSummaryRecord;
  agingBuckets: PaymentAgingBucket[];
  monthlyTrend: PaymentMonthlyFlow[];
  paymentModes: PaymentModeStat[];
  ownerBreakdown: PaymentOwnerCollection[];
  accounts: PaymentAccountRecord[];
  transactions: PaymentTransactionRecord[];
  pendingInstallments: PaymentInstallmentRecord[];
}

export interface PaymentAccountsPageResponse {
  content: PaymentAccountRecord[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}
