import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { RankedStudentRow, RankingMode, SchoolHeaderConfig } from '../types/ranker';
import { formatClassSection, formatMarks, formatPageRef } from './ranking';

function buildExportSlug(header: SchoolHeaderConfig): string {
  const base = header.classLabel || header.schoolName || 'ranked-list';
  return (
    base
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'ranked-list'
  );
}

/**
 * Cross-platform Blob download helper safe for iOS Safari, Android Chrome,
 * macOS, and Windows. Delays URL.revokeObjectURL so mobile browsers never
 * abort the download stream prematurely.
 */
function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);
}

/**
 * Generates a crisp, downloadable Ranked PDF report with automatic pagination,
 * tabular alignment, and bold red styling for any uncertain/unreadable student names.
 */
export function exportCleanRankedPdf(
  rows: RankedStudentRow[],
  header: SchoolHeaderConfig,
  rankingMode: RankingMode,
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 36;
  let cursorY = 40;

  // Title & School Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  const schoolLine = header.schoolName.trim() || 'Holistic Progress Report — Merit Rank List';
  doc.text(schoolLine, pageWidth / 2, cursorY, { align: 'center' });
  cursorY += 16;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  const subParts = [
    header.schoolName.trim() ? header.examTitle.trim() : header.districtLine.trim(),
    header.classLabel.trim() ? `Class: ${header.classLabel.trim()}` : '',
    header.academicSession.trim() ? `Session: ${header.academicSession.trim()}` : '',
  ].filter(Boolean);
  if (subParts.length > 0) {
    doc.text(subParts.join('  |  '), pageWidth / 2, cursorY, { align: 'center' });
    cursorY += 14;
  }

  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  const modeLabel =
    rankingMode === 'competition'
      ? 'Competition Ranking (1, 2, 2, 4)'
      : 'Dense Ranking (1, 2, 3)';
  const generatedDate = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const uncertainCount = rows.filter((r) => r.hasUncertainName).length;
  const metaLine = `Sorted strictly by Marks Obtained (descending)  ·  ${modeLabel}  ·  Records: ${rows.length}${
    uncertainCount > 0 ? `  ·  Red Bold = Verify Name (${uncertainCount})` : ''
  }  ·  Generated: ${generatedDate}`;
  doc.text(metaLine, pageWidth / 2, cursorY, { align: 'center' });
  cursorY += 12;

  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.75);
  doc.line(marginX, cursorY, pageWidth - marginX, cursorY);
  cursorY += 10;

  const bodyData = rows.map((row) => [
    row.effectiveRank !== null ? String(row.effectiveRank) : '—',
    row.displayName,
    formatClassSection(row),
    row.oldRoll.trim() || '—',
    formatMarks(row.marksObtained),
    row.statusNote.trim() || (row.isTied ? 'TIE' : ''),
    formatPageRef(row),
  ]);

  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX, bottom: 38 },
    head: [['New Rank', 'Name', 'Class / Sec', 'Old Roll No.', 'Marks Obtained', 'Status / Notes', 'Page Ref']],
    body: bodyData,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 9,
      cellPadding: 5.5,
      textColor: [15, 23, 42],
      lineColor: [203, 213, 225],
      lineWidth: 0.5,
      valign: 'middle',
    },
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      fontSize: 8.5,
      halign: 'left',
    },
    alternateRowStyles: {
      fillColor: [250, 251, 253],
    },
    columnStyles: {
      0: { halign: 'right', cellWidth: 50, fontStyle: 'bold' },
      1: { halign: 'left', cellWidth: 162 },
      2: { halign: 'left', cellWidth: 62 },
      3: { halign: 'right', cellWidth: 58 },
      4: { halign: 'right', cellWidth: 68, fontStyle: 'bold' },
      5: { halign: 'left', cellWidth: 78 },
      6: { halign: 'right', cellWidth: 45 },
    },
    didParseCell(data) {
      if (data.section === 'head') {
        if (data.column.index === 0 || data.column.index === 3 || data.column.index === 4 || data.column.index === 6) {
          data.cell.styles.halign = 'right';
        }
        return;
      }
      if (data.section === 'body') {
        const row = rows[data.row.index];
        if (!row) return;
        // Bold red rendering for uncertain / partial / unreadable names
        if (data.column.index === 1 && row.hasUncertainName) {
          data.cell.styles.textColor = [220, 38, 38];
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.fillColor = [254, 242, 242];
        }
        // Subtle monospace-style clarity on numeric columns
        if (data.column.index === 0 || data.column.index === 3 || data.column.index === 4 || data.column.index === 6) {
          data.cell.styles.font = 'courier';
        }
        if (data.column.index === 5 && /ab|ml|tie|medical|verify/i.test(String(data.cell.raw || ''))) {
          data.cell.styles.textColor = [180, 83, 9];
          data.cell.styles.fontStyle = 'bold';
        }
      }
    },
    didDrawPage(data) {
      const pageCount = doc.getNumberOfPages();
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(
        'Generated locally in browser — Holistic Report Card Ranker (zero server uploads)',
        marginX,
        doc.internal.pageSize.getHeight() - 18,
      );
      doc.text(
        `Page ${data.pageNumber} of ${pageCount}`,
        pageWidth - marginX,
        doc.internal.pageSize.getHeight() - 18,
        { align: 'right' },
      );
    },
  });

  const stamp = new Date().toISOString().slice(0, 10);
  const pdfBlob = doc.output('blob');
  triggerBlobDownload(pdfBlob, `hpr-ranked-report-${buildExportSlug(header)}-${stamp}.pdf`);
}

/**
 * Generates an Excel workbook (.xlsx) via SheetJS with exact expanded columns.
 */
export function exportRankedXlsx(
  rows: RankedStudentRow[],
  header: SchoolHeaderConfig,
  rankingMode: RankingMode,
): void {
  const sheetRows = rows.map((row) => ({
    'New Rank': row.effectiveRank !== null ? row.effectiveRank : '',
    Name: row.displayName,
    'Class / Sec': formatClassSection(row),
    'Old Roll No.': row.oldRoll.trim(),
    'Marks Obtained': row.marksObtained !== null ? row.marksObtained : '',
    'Status / Notes': [
      row.statusNote.trim(),
      row.hasUncertainName ? 'CHECK NAME' : '',
      row.isTied ? 'TIE' : '',
      row.manualRankLocked ? 'MANUAL RANK' : '',
    ]
      .filter(Boolean)
      .join(' | '),
    'Page Ref': formatPageRef(row),
  }));

  const ws = XLSX.utils.json_to_sheet(sheetRows);
  ws['!cols'] = [
    { wch: 10 },
    { wch: 30 },
    { wch: 14 },
    { wch: 14 },
    { wch: 16 },
    { wch: 24 },
    { wch: 10 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Ranked Students');

  const metaRows = [
    ['School Name', header.schoolName || '—'],
    ['Exam / Report Title', header.examTitle || '—'],
    ['Class', header.classLabel || '—'],
    ['Academic Session', header.academicSession || '—'],
    ['Ranking Rule', `Marks Obtained Descending (${rankingMode === 'competition' ? 'Competition 1,2,2,4' : 'Dense 1,2,3'})`],
    ['Total Ranked Rows', rows.length],
    ['Needs Name Review', rows.filter((r) => r.hasUncertainName).length],
    ['Generated At', new Date().toLocaleString('en-IN')],
  ];
  const metaWs = XLSX.utils.aoa_to_sheet(metaRows);
  metaWs['!cols'] = [{ wch: 22 }, { wch: 46 }];
  XLSX.utils.book_append_sheet(wb, metaWs, 'Summary');

  const stamp = new Date().toISOString().slice(0, 10);
  const xlsxArray = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const xlsxBlob = new Blob([xlsxArray], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerBlobDownload(xlsxBlob, `hpr-ranked-list-${buildExportSlug(header)}-${stamp}.xlsx`);
}

function escapeCsvCell(val: string | number | null | undefined): string {
  const s = val === null || val === undefined ? '' : String(val);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * Generates a UTF-8 BOM CSV export so regional scripts and notes open cleanly
 * in Microsoft Excel and LibreOffice Calc.
 */
export function exportRankedCsv(
  rows: RankedStudentRow[],
  header: SchoolHeaderConfig,
): void {
  const columns = [
    'New Rank',
    'Name',
    'Class / Sec',
    'Old Roll No.',
    'Marks Obtained',
    'Status / Notes',
    'Page Ref',
  ];

  const lines = [columns.map(escapeCsvCell).join(',')];

  for (const row of rows) {
    const note = [
      row.statusNote.trim(),
      row.hasUncertainName ? 'CHECK NAME' : '',
      row.isTied ? 'TIE' : '',
      row.manualRankLocked ? 'MANUAL RANK' : '',
    ]
      .filter(Boolean)
      .join(' | ');

    lines.push(
      [
        row.effectiveRank !== null ? row.effectiveRank : '',
        row.displayName,
        formatClassSection(row),
        row.oldRoll.trim(),
        row.marksObtained !== null ? formatMarks(row.marksObtained) : '',
        note,
        formatPageRef(row),
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  const csvContent = `\uFEFF${lines.join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const stamp = new Date().toISOString().slice(0, 10);
  triggerBlobDownload(blob, `hpr-ranked-list-${buildExportSlug(header)}-${stamp}.csv`);
}
