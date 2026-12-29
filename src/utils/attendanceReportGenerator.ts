import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { DailyAttendanceRecord } from '../types/employees';
import {
  AttendancePercentageRecord,
  PercentageCalculationMode,
} from '../services/attendanceService';
import { TECHNOKRAFT_LOGO_BASE64 } from '../assets/brandLogoBase64';

export interface ReportMetadata {
  dateRangeLabel: string;
  startDate: string;
  endDate: string;
  statusFilter: string;
  accountStatusFilter?: string;
  departmentFilter?: string;
  percentageMode?: PercentageCalculationMode;
  generatedBy?: string;
  generatedAt?: string;
}

export function getPercentageByMode(
  row: AttendancePercentageRecord,
  mode: PercentageCalculationMode
): number {
  if (mode === 'PRESENT_ONLY') return row.presentOnlyPercentage ?? 0;
  if (mode === 'PRESENT_PLUS_LEAVE') return row.presentPlusLeavePercentage ?? 0;
  return row.presentPlusLeavePlusLatePercentage ?? 0;
}

export function getPercentageModeLabel(mode: PercentageCalculationMode): string {
  switch (mode) {
    case 'PRESENT_ONLY':
      return 'Present Only';
    case 'PRESENT_PLUS_LEAVE':
      return 'Present + Leave';
    case 'PRESENT_PLUS_LEAVE_PLUS_LATE':
    default:
      return 'Present + Leave + Late';
  }
}

export function getPercentageModeFormula(mode: PercentageCalculationMode): string {
  switch (mode) {
    case 'PRESENT_ONLY':
      return '(Present [incl. Early] + 0.5 × Half Day) ÷ Working Days × 100';
    case 'PRESENT_PLUS_LEAVE':
      return '(Present + 0.5 × Half Day + Leave) ÷ Working Days × 100';
    case 'PRESENT_PLUS_LEAVE_PLUS_LATE':
    default:
      return '(Present + 0.5 × Half Day + Leave + Late) ÷ Working Days × 100';
  }
}

export interface ReportSummaryStats {
  total: number;
  present: number;
  late: number;
  halfDay: number;
  absent: number;
  onLeave: number;
  holiday?: number;
  attendanceRate: number;
}

export const COMPANY_DETAILS = {
  name: 'TechnoKraft Services LLP',
  address: "3rd Floor, Kanchwala Avenue, Above Viju's Dabeli, Thatte Nagar Marg, College Road, Nashik, Maharashtra 422005",
  mobile: '+91 93701 74424',
  email: 'info@technokraftservices.com',
  website: 'https://crm.technokraftservices.com',
};

/**
 * Builds a styled SheetJS workbook for attendance records
 */
export function buildAttendanceWorkbook(
  records: DailyAttendanceRecord[],
  metadata: ReportMetadata
): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();

  // 1. Prepare Header rows
  const generatedTimestamp = metadata.generatedAt || new Date().toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  const headerRows = [
    [COMPANY_DETAILS.name],
    ['OFFICIAL ATTENDANCE & TELEMETRY REPORT'],
    [`Report Period: ${metadata.dateRangeLabel} (${metadata.startDate} to ${metadata.endDate})`],
    [
      `Account Filter: ${metadata.accountStatusFilter || 'Active'} | Attendance Status Filter: ${metadata.statusFilter} | Total Records: ${records.length} | Generated: ${generatedTimestamp}`,
    ],
    [], // Blank spacing row
    [
      'S.No',
      'Date',
      'Employee Code',
      'Employee Name',
      'Department',
      'Designation / Role',
      'Account Status',
      'Shift Schedule',
      'Punch In Time',
      'Punch Out Time',
      'Working Hours',
      'Break Duration',
      'Attendance Status',
      'Operational Status',
    ],
  ];

  // 2. Prepare Data rows
  const dataRows = records.map((rec, index) => {
    const shift =
      rec.shiftStartTime && rec.shiftEndTime
        ? `${rec.shiftStartTime} - ${rec.shiftEndTime}`
        : '10:00 AM - 07:00 PM';

    return [
      index + 1,
      rec.date || '—',
      rec.employeeCode || '—',
      rec.employeeName || '—',
      rec.department || 'General',
      rec.employeeRole || 'Employee',
      rec.employeeStatus || 'Active',
      shift,
      rec.loginTime || '—',
      rec.logoutTime || '—',
      rec.workingHours || '0h 00m',
      rec.breakTime || '0m',
      rec.status || 'Present',
      rec.workStatus || 'Active',
    ];
  });

  const allRows = [...headerRows, ...dataRows];
  const ws = XLSX.utils.aoa_to_sheet(allRows);

  // 3. Define responsive column widths
  ws['!cols'] = [
    { wch: 6 },  // S.No
    { wch: 13 }, // Date
    { wch: 15 }, // Emp Code
    { wch: 22 }, // Emp Name
    { wch: 18 }, // Department
    { wch: 20 }, // Designation
    { wch: 16 }, // Account Status
    { wch: 24 }, // Shift Schedule
    { wch: 16 }, // Punch In
    { wch: 16 }, // Punch Out
    { wch: 15 }, // Working Hours
    { wch: 15 }, // Break Duration
    { wch: 18 }, // Attendance Status
    { wch: 18 }, // Operational Status
  ];

  XLSX.utils.book_append_sheet(wb, ws, 'Attendance Report');
  return wb;
}

/**
 * Trigger immediate client-side download of the Excel file
 */
export function downloadAttendanceExcel(
  records: DailyAttendanceRecord[],
  metadata: ReportMetadata
): void {
  const wb = buildAttendanceWorkbook(records, metadata);
  const cleanDate = metadata.startDate === metadata.endDate
    ? metadata.startDate
    : `${metadata.startDate}_to_${metadata.endDate}`;
  const fileName = `attendance_report_${cleanDate}.xlsx`;
  XLSX.writeFile(wb, fileName);
}

/**
 * Generate in-memory Base64 string of the Excel file for backend email attachment
 */
export function getAttendanceExcelBase64(
  records: DailyAttendanceRecord[],
  metadata: ReportMetadata
): string {
  const wb = buildAttendanceWorkbook(records, metadata);
  const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'base64' });
  return excelBuffer;
}

/**
 * Generate branded PDF with corporate header, summary metric boxes and clean autoTable grid
 */
export function generateAttendancePdf(
  records: DailyAttendanceRecord[],
  summary: ReportSummaryStats,
  metadata: ReportMetadata
): void {
  // Landscape A4 orientation: 297mm width x 210mm height
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;

  // 1. Corporate Header Background Bar
  doc.setFillColor(91, 77, 183); // #5B4DB7 Brand Purple
  doc.rect(0, 0, pageWidth, 3.5, 'F');

  // Try adding Brand Logo
  let logoOffset = margin;
  try {
    if (TECHNOKRAFT_LOGO_BASE64) {
      doc.addImage(TECHNOKRAFT_LOGO_BASE64, 'PNG', margin, 7.5, 26, 12);
      logoOffset = margin + 29;
    }
  } catch (err) {
    console.debug('[PDF] Could not render base64 logo:', err);
  }

  // Left Block: Company Name & Office Address (Stacked dynamically with splitTextToSize to guarantee zero overlap)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(30, 41, 59); // slate-800
  doc.text(COMPANY_DETAILS.name, logoOffset, 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139); // slate-500

  // Word-wrap address strictly within 125mm so it never breaches center whitespace
  const addressLines: string[] = doc.splitTextToSize(COMPANY_DETAILS.address, 125);
  let leftY = 16.2;
  addressLines.forEach((line: string) => {
    doc.text(line, logoOffset, leftY);
    leftY += 3.6;
  });
  doc.text(
    `Mobile: ${COMPANY_DETAILS.mobile}  •  Email: ${COMPANY_DETAILS.email}`,
    logoOffset,
    leftY
  );

  // Right Block: Report Title & Period Metadata (Right-aligned, cleanly stacked)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(91, 77, 183); // #5B4DB7 Brand Purple
  doc.text('ATTENDANCE REPORT', pageWidth - margin, 12, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85); // slate-700
  doc.text(`Period: ${metadata.dateRangeLabel}`, pageWidth - margin, 16.2, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139); // slate-500
  doc.text(
    `Staff: ${metadata.accountStatusFilter || 'Active'}  •  Status: ${metadata.statusFilter}`,
    pageWidth - margin,
    19.8,
    { align: 'right' }
  );

  const timestampStr = metadata.generatedAt || new Date().toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  doc.setFontSize(7);
  doc.setTextColor(148, 163, 184); // slate-400
  doc.text(`Generated: ${timestampStr}`, pageWidth - margin, 23.4, { align: 'right' });

  // Subtle separator line below header blocks
  doc.setDrawColor(226, 232, 240); // slate-200
  doc.setLineWidth(0.4);
  doc.line(margin, 26.5, pageWidth - margin, 26.5);

  // 2. Summary Metric Badges Box
  const summaryY = 29.5;
  const cardWidth = (pageWidth - margin * 2 - 25) / 6;
  const cardHeight = 13;

  const summaryCards = [
    { label: 'TOTAL LOGGED', value: String(summary.total), color: [79, 70, 229], bg: [238, 242, 255] },      // Indigo
    { label: 'PRESENT', value: String(summary.present), color: [16, 185, 129], bg: [236, 253, 245] },          // Emerald
    { label: 'LATE ARRIVALS', value: String(summary.late), color: [245, 158, 11], bg: [254, 243, 199] },       // Amber
    { label: 'HALF DAY', value: String(summary.halfDay), color: [99, 102, 241], bg: [238, 242, 255] },         // Indigo
    { label: 'ABSENT', value: String(summary.absent), color: [239, 68, 68], bg: [254, 242, 242] },             // Rose
    { label: 'HOLIDAY', value: String(summary.holiday ?? 0), color: [15, 118, 110], bg: [204, 251, 241] },     // Teal
  ];

  summaryCards.forEach((card, idx) => {
    const cardX = margin + idx * (cardWidth + 5);

    doc.setFillColor(card.bg[0], card.bg[1], card.bg[2]);
    doc.roundedRect(cardX, summaryY, cardWidth, cardHeight, 1.5, 1.5, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(card.color[0], card.color[1], card.color[2]);
    doc.text(card.label, cardX + cardWidth / 2, summaryY + 4.5, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(30, 41, 59);
    doc.text(card.value, cardX + cardWidth / 2, summaryY + 10.5, { align: 'center' });
  });

  // 3. Tabular Attendance Grid
  const tableHeaders = [
    'S.N',
    'Date',
    'Emp Code',
    'Name',
    'Department',
    'Role',
    'Account',
    'Shift',
    'Punch In',
    'Punch Out',
    'Working',
    'Break',
    'Status',
  ];

  const tableBody = records.map((rec, i) => [
    i + 1,
    rec.date || '—',
    rec.employeeCode || '—',
    rec.employeeName || '—',
    rec.department || 'General',
    rec.employeeRole || '—',
    rec.employeeStatus || 'Active',
    rec.shiftStartTime && rec.shiftEndTime ? `${rec.shiftStartTime}-${rec.shiftEndTime}` : '10AM-7PM',
    rec.loginTime || '—',
    rec.logoutTime || '—',
    rec.workingHours || '0h 00m',
    rec.breakTime || '0m',
    rec.status || 'Present',
  ]);

  autoTable(doc, {
    startY: summaryY + cardHeight + 4,
    head: [tableHeaders],
    body: tableBody,
    margin: { left: margin, right: margin, bottom: 14 },
    theme: 'grid',
    styles: {
      fontSize: 7,
      cellPadding: 1.8,
      font: 'helvetica',
      textColor: [51, 65, 85], // slate-700
      lineColor: [226, 232, 240],
      lineWidth: 0.15,
    },
    headStyles: {
      fillColor: [91, 77, 183], // #5B4DB7
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      halign: 'left',
      cellPadding: 2.2,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252], // slate-50
    },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },  // S.No
      1: { cellWidth: 18 },                  // Date
      2: { cellWidth: 18 },                  // Emp Code
      3: { cellWidth: 32, fontStyle: 'bold' }, // Name
      4: { cellWidth: 22 },                  // Department
      5: { cellWidth: 22 },                  // Role
      6: { cellWidth: 16, halign: 'center' }, // Account Status
      7: { cellWidth: 24 },                  // Shift
      8: { cellWidth: 18 },                  // Punch In
      9: { cellWidth: 18 },                  // Punch Out
      10: { cellWidth: 16, halign: 'center' }, // Working
      11: { cellWidth: 15, halign: 'center' }, // Break
      12: { cellWidth: 20, halign: 'center', fontStyle: 'bold' }, // Status
    },
    didParseCell: (data) => {
      // Highlight Attendance Status cell
      if (data.section === 'body' && data.column.index === 12) {
        const statusVal = String(data.cell.raw).trim();
        if (statusVal === 'Late') {
          data.cell.styles.textColor = [180, 83, 9]; // amber-700
          data.cell.styles.fillColor = [254, 243, 199]; // amber-100
        } else if (statusVal === 'Present') {
          data.cell.styles.textColor = [4, 120, 87]; // emerald-700
          data.cell.styles.fillColor = [209, 250, 229]; // emerald-100
        } else if (statusVal === 'Half Day') {
          data.cell.styles.textColor = [67, 56, 202]; // indigo-700
          data.cell.styles.fillColor = [224, 231, 255]; // indigo-100
        } else if (statusVal === 'Absent') {
          data.cell.styles.textColor = [185, 28, 28]; // rose-700
          data.cell.styles.fillColor = [254, 226, 226]; // rose-100
        } else if (statusVal === 'Holiday') {
          data.cell.styles.textColor = [15, 118, 110]; // teal-700
          data.cell.styles.fillColor = [204, 251, 241]; // teal-100
        }
      }
    },
    didDrawPage: (data) => {
      // Page Numbering Footer on every page
      const str = `Page ${data.pageNumber} of ${doc.getNumberOfPages()} • © 2026 TechnoKraft Services LLP`;
      doc.setFontSize(7);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(148, 163, 184); // slate-400
      doc.text(str, pageWidth / 2, pageHeight - 6, { align: 'center' });
    },
  });

  const cleanDate = metadata.startDate === metadata.endDate
    ? metadata.startDate
    : `${metadata.startDate}_to_${metadata.endDate}`;
  const fileName = `attendance_report_${cleanDate}.pdf`;
  doc.save(fileName);
}

/**
 * Builds a SheetJS workbook for per-employee Attendance Percentage Reports
 */
export function buildAttendancePercentageWorkbook(
  rows: AttendancePercentageRecord[],
  mode: PercentageCalculationMode,
  metadata: ReportMetadata
): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  const modeLabel = getPercentageModeLabel(mode);
  const formulaLabel = getPercentageModeFormula(mode);
  const generatedTimestamp = metadata.generatedAt || new Date().toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  const avgPct = rows.length > 0
    ? (rows.reduce((sum, r) => sum + getPercentageByMode(r, mode), 0) / rows.length).toFixed(1)
    : '0.0';

  const headerRows = [
    [COMPANY_DETAILS.name],
    ['EMPLOYEE ATTENDANCE PERCENTAGE & COMPLIANCE REPORT'],
    [`Period: ${metadata.dateRangeLabel} | Calculation Filter: ${modeLabel} (${formulaLabel})`],
    [`Staff Account Filter: ${metadata.accountStatusFilter || 'Active'} | Department: ${metadata.departmentFilter || 'All'} | Employees: ${rows.length} | Avg Attendance: ${avgPct}% | Generated: ${generatedTimestamp}`],
    [],
    [
      'S.No',
      'Employee Code',
      'Employee Name',
      'Department',
      'Role',
      'Account Status',
      'Joining Date',
      'Eval Start',
      'Eval End',
      'Working Days',
      'Present (incl. Early)',
      'Half Day',
      'Leave',
      'Late',
      'Absent',
      'Holiday (Excl.)',
      `Selected Rate (${modeLabel}) %`,
      'Present Only %',
      'Present + Leave %',
      'Present + Leave + Late %',
    ],
  ];

  const dataRows = rows.map((r, i) => [
    i + 1,
    r.employeeCode || '—',
    r.employeeName || '—',
    r.department || 'General',
    r.role || 'Employee',
    r.employeeStatus || 'Active',
    r.joiningDate || '—',
    r.evaluationStartDate || '—',
    r.evaluationEndDate || '—',
    r.workingDays,
    r.presentDays,
    r.halfDayDays,
    r.leaveDays,
    r.lateDays,
    r.absentDays,
    r.holidayDays,
    `${getPercentageByMode(r, mode).toFixed(1)}%`,
    `${(r.presentOnlyPercentage ?? 0).toFixed(1)}%`,
    `${(r.presentPlusLeavePercentage ?? 0).toFixed(1)}%`,
    `${(r.presentPlusLeavePlusLatePercentage ?? 0).toFixed(1)}%`,
  ]);

  const ws = XLSX.utils.aoa_to_sheet([...headerRows, ...dataRows]);
  ws['!cols'] = [
    { wch: 6 },
    { wch: 14 },
    { wch: 22 },
    { wch: 20 },
    { wch: 20 },
    { wch: 15 },
    { wch: 13 },
    { wch: 13 },
    { wch: 13 },
    { wch: 14 },
    { wch: 18 },
    { wch: 10 },
    { wch: 10 },
    { wch: 10 },
    { wch: 10 },
    { wch: 15 },
    { wch: 24 },
    { wch: 16 },
    { wch: 18 },
    { wch: 24 },
  ];

  XLSX.utils.book_append_sheet(wb, ws, 'Attendance Percentage');
  return wb;
}

export function downloadAttendancePercentageExcel(
  rows: AttendancePercentageRecord[],
  mode: PercentageCalculationMode,
  metadata: ReportMetadata
): void {
  const wb = buildAttendancePercentageWorkbook(rows, mode, metadata);
  const tag = `${metadata.startDate}_to_${metadata.endDate}`;
  XLSX.writeFile(wb, `attendance_percentage_report_${tag}.xlsx`);
}

export function getAttendancePercentageExcelBase64(
  rows: AttendancePercentageRecord[],
  mode: PercentageCalculationMode,
  metadata: ReportMetadata
): string {
  const wb = buildAttendancePercentageWorkbook(rows, mode, metadata);
  return XLSX.write(wb, { bookType: 'xlsx', type: 'base64' });
}

export function generateAttendancePercentagePdf(
  rows: AttendancePercentageRecord[],
  mode: PercentageCalculationMode,
  metadata: ReportMetadata
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const modeLabel = getPercentageModeLabel(mode);
  const formulaLabel = getPercentageModeFormula(mode);

  doc.setFillColor(91, 77, 183);
  doc.rect(0, 0, pageWidth, 3.5, 'F');

  let logoOffset = margin;
  try {
    if (TECHNOKRAFT_LOGO_BASE64) {
      doc.addImage(TECHNOKRAFT_LOGO_BASE64, 'PNG', margin, 7.5, 26, 12);
      logoOffset = margin + 29;
    }
  } catch (err) {
    console.debug('[PDF] Could not render logo:', err);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(30, 41, 59);
  doc.text(COMPANY_DETAILS.name, logoOffset, 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  const addressLines: string[] = doc.splitTextToSize(COMPANY_DETAILS.address, 125);
  let leftY = 16.2;
  addressLines.forEach((line: string) => {
    doc.text(line, logoOffset, leftY);
    leftY += 3.6;
  });
  doc.text(`Mobile: ${COMPANY_DETAILS.mobile}  •  Email: ${COMPANY_DETAILS.email}`, logoOffset, leftY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(91, 77, 183);
  doc.text('ATTENDANCE PERCENTAGE REPORT', pageWidth - margin, 12, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85);
  doc.text(`Period: ${metadata.dateRangeLabel}`, pageWidth - margin, 16.2, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Mode: ${modeLabel}  •  Staff: ${metadata.accountStatusFilter || 'Active'}  •  Dept: ${metadata.departmentFilter || 'All'}`,
    pageWidth - margin,
    19.8,
    { align: 'right' }
  );

  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text(formulaLabel, pageWidth - margin, 23.4, { align: 'right' });

  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.4);
  doc.line(margin, 26.5, pageWidth - margin, 26.5);

  const avgPct = rows.length > 0
    ? (rows.reduce((sum, r) => sum + getPercentageByMode(r, mode), 0) / rows.length).toFixed(1)
    : '0.0';
  const totWorking = rows.reduce((s, r) => s + r.workingDays, 0);
  const totPresent = rows.reduce((s, r) => s + r.presentDays, 0);
  const totLeave = rows.reduce((s, r) => s + r.leaveDays, 0);
  const totLate = rows.reduce((s, r) => s + r.lateDays, 0);
  const totHoliday = rows.reduce((s, r) => s + r.holidayDays, 0);

  const summaryY = 29.5;
  const cardWidth = (pageWidth - margin * 2 - 20) / 5;
  const cardHeight = 13;
  const cards = [
    { label: 'EMPLOYEES', value: String(rows.length), color: [79, 70, 229], bg: [238, 242, 255] },
    { label: `AVG (${modeLabel.toUpperCase()})`, value: `${avgPct}%`, color: [16, 185, 129], bg: [236, 253, 245] },
    { label: 'WORKING DAYS', value: String(totWorking), color: [51, 65, 85], bg: [241, 245, 249] },
    { label: 'P / LV / LT', value: `${totPresent} / ${totLeave} / ${totLate}`, color: [217, 119, 6], bg: [254, 243, 199] },
    { label: 'HOLIDAYS EXCL.', value: String(totHoliday), color: [15, 118, 110], bg: [204, 251, 241] },
  ];

  cards.forEach((card, idx) => {
    const x = margin + idx * (cardWidth + 5);
    doc.setFillColor(card.bg[0], card.bg[1], card.bg[2]);
    doc.roundedRect(x, summaryY, cardWidth, cardHeight, 1.5, 1.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    doc.setTextColor(card.color[0], card.color[1], card.color[2]);
    doc.text(card.label, x + cardWidth / 2, summaryY + 4.5, { align: 'center' });
    doc.setFontSize(10.5);
    doc.setTextColor(30, 41, 59);
    doc.text(card.value, x + cardWidth / 2, summaryY + 10.5, { align: 'center' });
  });

  const headers = [
    'S.N', 'Code', 'Employee', 'Department', 'Joined', 'Eval Period',
    'Work Days', 'Present', 'Half', 'Leave', 'Late', 'Absent', 'Holiday',
    modeLabel + ' %',
  ];

  const body = rows.map((r, i) => [
    i + 1,
    r.employeeCode || '—',
    r.employeeName || '—',
    r.department || 'General',
    r.joiningDate || '—',
    `${r.evaluationStartDate} to ${r.evaluationEndDate}`,
    r.workingDays,
    r.presentDays,
    r.halfDayDays,
    r.leaveDays,
    r.lateDays,
    r.absentDays,
    r.holidayDays,
    `${getPercentageByMode(r, mode).toFixed(1)}%`,
  ]);

  autoTable(doc, {
    startY: summaryY + cardHeight + 4,
    head: [headers],
    body,
    margin: { left: margin, right: margin, bottom: 14 },
    theme: 'grid',
    styles: { fontSize: 7, cellPadding: 1.8, textColor: [51, 65, 85], lineColor: [226, 232, 240], lineWidth: 0.15 },
    headStyles: { fillColor: [91, 77, 183], textColor: [255, 255, 255], fontStyle: 'bold', cellPadding: 2.2 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      6: { halign: 'center' },
      7: { halign: 'center' },
      8: { halign: 'center' },
      9: { halign: 'center' },
      10: { halign: 'center' },
      11: { halign: 'center' },
      12: { halign: 'center' },
      13: { halign: 'center', fontStyle: 'bold' },
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 13) {
        const val = parseFloat(String(data.cell.raw));
        if (!Number.isNaN(val)) {
          if (val >= 85) {
            data.cell.styles.textColor = [4, 120, 87];
            data.cell.styles.fillColor = [209, 250, 229];
          } else if (val >= 65) {
            data.cell.styles.textColor = [180, 83, 9];
            data.cell.styles.fillColor = [254, 243, 199];
          } else {
            data.cell.styles.textColor = [185, 28, 28];
            data.cell.styles.fillColor = [254, 226, 226];
          }
        }
      }
    },
    didDrawPage: (data) => {
      const str = `Page ${data.pageNumber} of ${doc.getNumberOfPages()} • © 2026 TechnoKraft Services LLP`;
      doc.setFontSize(7);
      doc.setTextColor(148, 163, 184);
      doc.text(str, pageWidth / 2, pageHeight - 6, { align: 'center' });
    },
  });

  const tag = `${metadata.startDate}_to_${metadata.endDate}`;
  doc.save(`attendance_percentage_report_${tag}.pdf`);
}
