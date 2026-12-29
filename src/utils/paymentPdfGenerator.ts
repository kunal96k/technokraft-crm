import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { PaymentAccountRecord, PaymentReportResponse, PaymentTransactionRecord } from '../types/payments';
import { formatCurrencyINR } from './currencyFormatters';
import { TECHNOKRAFT_LOGO_BASE64 } from '../assets/brandLogoBase64';
import { COMPANY_DETAILS } from './attendanceReportGenerator';
import { PAYMENT_MODE_LABELS } from '../services/paymentService';

function drawBrandHeader(doc: jsPDF, title: string, badgeText: string, rightDate: string): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  try {
    doc.addImage(TECHNOKRAFT_LOGO_BASE64, 'PNG', 14, 10, 18, 18);
  } catch {
    // ignore if image fails
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(30, 41, 59);
  doc.text(COMPANY_DETAILS.name, 36, 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`${COMPANY_DETAILS.website} | ${COMPANY_DETAILS.email} | Tel: ${COMPANY_DETAILS.mobile}`, 36, 21);
  doc.text(COMPANY_DETAILS.address, 36, 25.5, { maxWidth: pageWidth - 96 });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(91, 77, 183);
  doc.text(title, pageWidth - 14, 14, { align: 'right' });

  doc.setFillColor(245, 243, 255);
  doc.setDrawColor(196, 181, 253);
  doc.roundedRect(pageWidth - 60, 16.5, 46, 7.5, 1.8, 1.8, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(91, 77, 183);
  doc.text(badgeText, pageWidth - 37, 21.5, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text(rightDate, pageWidth - 14, 28, { align: 'right' });

  // Maintain clear vertical gap below address text before grey divider line
  const dividerY = 34;
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.35);
  doc.line(14, dividerY, pageWidth - 14, dividerY);
  return dividerY + 6;
}

export function generatePaymentReceiptPdf(
  account: PaymentAccountRecord,
  txn: PaymentTransactionRecord
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  let y = drawBrandHeader(
    doc,
    txn.transactionType === 'REFUND' ? 'REFUND VOUCHER' : 'PAYMENT RECEIPT',
    txn.receiptNumber,
    `Date: ${txn.paymentDate}`
  );

  // Two-column Client & Account summary
  autoTable(doc, {
    startY: y,
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 3, lineColor: [226, 232, 240] },
    columnStyles: { 0: { cellWidth: (pageWidth - 28) / 2 }, 1: { cellWidth: (pageWidth - 28) / 2 } },
    head: [['RECEIVED FROM (CLIENT)', 'PROJECT / ACCOUNT DETAILS']],
    headStyles: { fillColor: [91, 77, 183], textColor: 255, fontSize: 8 },
    body: [
      [
        `${account.companyName}\n${account.contactName || '—'}\n${account.contactEmail || ''}${account.contactPhone ? ` • ${account.contactPhone}` : ''}`,
        `${account.title}\nAccount: ${account.accountCode}${account.projectCode ? ` • Project: ${account.projectCode}` : ''}\n${account.opportunityCode ? `Deal: ${account.opportunityCode}` : ''}`,
      ],
    ],
  });

  y = (doc as any).lastAutoTable.finalY + 8;

  // Payment breakdown
  autoTable(doc, {
    startY: y,
    head: [['Description', 'Installment / Ref', 'Mode', 'UTR / Ref No', 'Amount (INR)']],
    body: [
      [
        txn.transactionType === 'REFUND' ? 'Refund Issued' : 'Payment Received',
        txn.installmentTitle || 'Advance / Account Payment',
        PAYMENT_MODE_LABELS[txn.paymentMode] || txn.paymentMode,
        txn.referenceUtr || '—',
        formatCurrencyINR(txn.amount, { prefix: 'INR' }),
      ],
    ],
    styles: { fontSize: 8.5, cellPadding: 3.5 },
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
  });

  y = (doc as any).lastAutoTable.finalY + 8;

  // Contract balance summary box
  autoTable(doc, {
    startY: y,
    styles: { fontSize: 8.5, cellPadding: 3 },
    columnStyles: { 0: { fontStyle: 'bold' }, 1: { halign: 'right' } },
    head: [['Account Ledger Summary', 'Amount (INR)']],
    headStyles: { fillColor: [241, 245, 249], textColor: [30, 41, 59] },
    body: [
      ['Final Agreed Price', formatCurrencyINR(account.finalAgreedAmount, { prefix: 'INR' })],
      ...(account.discountAmount > 0 ? [['Discount', `- ${formatCurrencyINR(account.discountAmount, { prefix: 'INR' })}`]] : []),
      ...(account.gstApplicable ? [[`GST (${account.gstPercent}%)`, formatCurrencyINR(account.taxAmount, { prefix: 'INR' })]] : []),
      ['Total Contract Value', formatCurrencyINR(account.totalContractValue, { prefix: 'INR' })],
      ['Total Paid Till Date', formatCurrencyINR(account.totalPaidAmount, { prefix: 'INR' })],
      ['Remaining Balance', formatCurrencyINR(account.remainingAmount, { prefix: 'INR' })],
    ],
  });

  y = (doc as any).lastAutoTable.finalY + 8;
  if (txn.remarks) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(30, 41, 59);
    doc.text('Remarks:', 14, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text(txn.remarks, 14, y + 4.5, { maxWidth: pageWidth - 28 });
    y += 14;
  }

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Recorded by: ${txn.recordedByName || 'System'} • This is a computer-generated receipt issued by ${COMPANY_DETAILS.name}.`,
    14,
    pageHeight - 14
  );

  doc.save(`Payment_Receipt_${txn.receiptNumber}.pdf`);
}

export function generatePaymentReportPdf(
  report: PaymentReportResponse,
  filterLabel: string
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  let y = drawBrandHeader(
    doc,
    'PAYMENTS & RECEIVABLES REPORT',
    `${report.dateFrom} → ${report.dateTo}`,
    `Filters: ${filterLabel}`
  );

  const s = report.summary;
  autoTable(doc, {
    startY: y,
    head: [['Contract Value', 'Total Collected', 'Remaining Balance', 'Overdue Amount', 'Due Next 7 Days', 'Collected (This Month)', 'Collection Rate']],
    body: [
      [
        formatCurrencyINR(s.totalContractValue, { prefix: 'INR' }),
        formatCurrencyINR(s.totalCollected, { prefix: 'INR' }),
        formatCurrencyINR(s.totalRemaining, { prefix: 'INR' }),
        formatCurrencyINR(s.overdueAmount, { prefix: 'INR' }),
        formatCurrencyINR(s.dueNext7DaysAmount, { prefix: 'INR' }),
        formatCurrencyINR(s.collectedThisMonth, { prefix: 'INR' }),
        `${s.overallCollectionRate}%`,
      ],
    ],
    styles: { fontSize: 8.5, cellPadding: 3, halign: 'center', fontStyle: 'bold' },
    headStyles: { fillColor: [91, 77, 183], textColor: 255, fontSize: 7.5 },
  });

  y = (doc as any).lastAutoTable.finalY + 7;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(30, 41, 59);
  doc.text(`Account Ledger (${report.accounts.length})`, 14, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    head: [['Account', 'Client / Deal', 'Project', 'Owner', 'Contract (INR)', 'Paid (INR)', 'Remaining (INR)', 'Next Due', 'Status']],
    body: report.accounts.map((a) => [
      a.accountCode,
      `${a.companyName}\n${a.title}`,
      a.projectCode || 'Deal Only',
      a.ownerName || '—',
      formatCurrencyINR(a.totalContractValue, { prefix: '' }),
      formatCurrencyINR(a.totalPaidAmount, { prefix: '' }),
      formatCurrencyINR(a.remainingAmount, { prefix: '' }),
      a.nextDueDate || '—',
      a.paymentStatus,
    ]),
    styles: { fontSize: 7.2, cellPadding: 2 },
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
  });

  if (report.transactions.length > 0) {
    y = (doc as any).lastAutoTable.finalY + 7;
    if (y > pageHeight - 40) {
      doc.addPage();
      y = 16;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(`Receipts in Period (${report.transactions.length})`, 14, y);
    y += 3;
    autoTable(doc, {
      startY: y,
      head: [['Receipt', 'Date', 'Client', 'Installment', 'Type', 'Mode', 'UTR / Ref', 'Amount (INR)']],
      body: report.transactions.map((t) => [
        t.receiptNumber,
        t.paymentDate,
        t.companyName || '—',
        t.installmentTitle || 'Advance / Unallocated',
        t.transactionType,
        PAYMENT_MODE_LABELS[t.paymentMode] || t.paymentMode,
        t.referenceUtr || '—',
        formatCurrencyINR(t.amount, { prefix: '' }),
      ]),
      styles: { fontSize: 7.2, cellPadding: 2 },
      headStyles: { fillColor: [15, 118, 110], textColor: 255 },
    });
  }

  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`TechnoKraft CRM • Filtered Payments Report`, 14, pageHeight - 7);
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - 14, pageHeight - 7, { align: 'right' });
  }

  doc.save(`Payments_Report_${report.dateFrom}_to_${report.dateTo}.pdf`);
}
