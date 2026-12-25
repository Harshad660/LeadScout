import ExcelJS from 'exceljs';
import { COLUMN_DEFINITIONS } from './csvExporter.js';
import { sanitizeSpreadsheetCell } from './formulaSanitizer.js';

export async function generateExcelBuffer(leads, columns) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'LeadScout';
  workbook.created = new Date();

  const worksheet = workbook.addWorksheet('Leads', {
    views: [{ state: 'frozen', ySplit: 1 }]
  });

  const validColumns = columns.filter((c) => COLUMN_DEFINITIONS[c]);

  worksheet.columns = validColumns.map((colKey) => ({
    header: COLUMN_DEFINITIONS[colKey].label,
    key: colKey,
    width: Math.max(COLUMN_DEFINITIONS[colKey].label.length + 6, 18)
  }));

  const headerRow = worksheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF0F172A' }
  };
  headerRow.alignment = { vertical: 'middle', horizontal: 'left' };
  headerRow.height = 24;

  for (const lead of leads) {
    const rowData = {};
    for (const colKey of validColumns) {
      const rawVal = COLUMN_DEFINITIONS[colKey].get(lead);
      rowData[colKey] =
        typeof rawVal === 'number' ? rawVal : sanitizeSpreadsheetCell(rawVal);
    }
    worksheet.addRow(rowData);
  }

  // Adjust column widths based on sample content (bounded cleanly)
  validColumns.forEach((colKey, idx) => {
    const col = worksheet.getColumn(idx + 1);
    let maxLen = COLUMN_DEFINITIONS[colKey].label.length + 4;
    col.eachCell({ includeEmpty: false }, (cell) => {
      const len = String(cell.value || '').length;
      if (len > maxLen) maxLen = len;
    });
    col.width = Math.min(Math.max(maxLen + 2, 14), 48);
  });

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

