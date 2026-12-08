import ExcelJS from 'exceljs';

export function fmtINR(val) {
  const n = Number(val) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(n);
}

export function fmtNum(val, decimals = 0) {
  const n = Number(val) || 0;
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: decimals,
    minimumFractionDigits: decimals
  }).format(n);
}

export async function apiFetch(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || 'Request failed');
  }
  return res.json();
}

export function exportCsv(filename, rows) {
  if (!rows || !rows.length) return;
  const headers = Object.keys(rows[0]);
  const csv = [
    headers.join(','),
    ...rows.map(r =>
      headers
        .map(h => {
          const v = r[h] ?? '';
          const s = String(v).replace(/"/g, '""');
          return /[,"\n]/.test(s) ? `"${s}"` : s;
        })
        .join(',')
    )
  ].join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export async function exportExcel({ filename, title, subtitle, columns, rows, totalsRow }) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Report', { views: [{ state: 'frozen', ySplit: 4 }] });

  const colCount = columns.length;
  ws.mergeCells(1, 1, 1, colCount);
  const titleCell = ws.getCell(1, 1);
  titleCell.value = title;
  titleCell.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FF0F172A' } };
  ws.getRow(1).height = 24;

  ws.mergeCells(2, 1, 2, colCount);
  const subCell = ws.getCell(2, 1);
  subCell.value = subtitle || `Generated on ${new Date().toLocaleDateString('en-IN')}`;
  subCell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF475569' } };
  ws.getRow(2).height = 18;

  // Header Row (Row 4)
  const headerRow = ws.getRow(4);
  headerRow.height = 22;
  columns.forEach((col, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = col.header;
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
    cell.alignment = { vertical: 'middle', horizontal: col.type === 'text' || !col.type ? 'left' : 'right' };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FF1E293B' } },
      bottom: { style: 'medium', color: { argb: 'FF0F172A' } },
      left: { style: 'thin', color: { argb: 'FF334155' } },
      right: { style: 'thin', color: { argb: 'FF334155' } }
    };
  });

  // Data Rows
  rows.forEach((r, idx) => {
    const row = ws.getRow(5 + idx);
    row.height = 20;
    const isHighlight = r._highlight === true;
    columns.forEach((col, i) => {
      const cell = row.getCell(i + 1);
      const val = r[col.key];
      cell.value = val ?? '';
      if (col.type === 'currency') {
        cell.numFmt = '₹#,##0;[Red]-₹#,##0';
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
      } else if (col.type === 'number') {
        cell.numFmt = '#,##0.##';
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
      } else if (col.type === 'percent') {
        cell.numFmt = '0.00"%"';
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
      } else {
        cell.alignment = { vertical: 'middle', horizontal: 'left' };
      }
      cell.font = {
        name: 'Calibri',
        size: 10,
        bold: isHighlight,
        color: col.profitColor && typeof val === 'number'
          ? { argb: val >= 0 ? 'FF059669' : 'FFDC2626' }
          : { argb: 'FF1E293B' }
      };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: isHighlight ? 'FFEEF2FF' : idx % 2 === 1 ? 'FFF8FAFC' : 'FFFFFFFF' }
      };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        bottom: { style: 'thin', color: { argb: isHighlight ? 'FF6366F1' : 'FFE2E8F0' } },
        left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
      };
    });
  });

  // Optional Totals Row
  if (totalsRow) {
    const tRow = ws.getRow(5 + rows.length);
    tRow.height = 22;
    columns.forEach((col, i) => {
      const cell = tRow.getCell(i + 1);
      const val = totalsRow[col.key];
      cell.value = val ?? '';
      if (col.type === 'currency') {
        cell.numFmt = '₹#,##0;[Red]-₹#,##0';
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
      } else if (col.type === 'number') {
        cell.numFmt = '#,##0.##';
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
      } else if (col.type === 'percent') {
        cell.numFmt = '0.00"%"';
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
      } else {
        cell.alignment = { vertical: 'middle', horizontal: 'left' };
      }
      cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0E7FF' } };
      cell.border = {
        top: { style: 'medium', color: { argb: 'FF4F46E5' } },
        bottom: { style: 'double', color: { argb: 'FF4F46E5' } },
        left: { style: 'thin', color: { argb: 'FFC7D2FE' } },
        right: { style: 'thin', color: { argb: 'FFC7D2FE' } }
      };
    });
  }

  // Footer Disclaimer
  const footerRowIdx = 5 + rows.length + (totalsRow ? 2 : 1);
  ws.mergeCells(footerRowIdx, 1, footerRowIdx, colCount);
  const discCell = ws.getCell(footerRowIdx, 1);
  const nowStr = new Date().toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
  });
  discCell.value = `Disclaimer: System-generated report based on entries recorded as of ${nowStr}; subject to final audit & reconciliation.`;
  discCell.font = { name: 'Calibri', size: 9, italic: true, color: { argb: 'FF64748B' } };
  discCell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
  ws.getRow(footerRowIdx).height = 22;

  // Auto-fit column widths
  columns.forEach((col, i) => {
    let maxLen = col.header.length;
    rows.forEach(r => {
      const s = String(r[col.key] ?? '');
      if (s.length > maxLen) maxLen = s.length;
    });
    ws.getColumn(i + 1).width = Math.min(38, Math.max(13, maxLen + 5));
  });

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
}
