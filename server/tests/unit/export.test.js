import test from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import { sanitizeSpreadsheetCell } from '../../src/services/export/formulaSanitizer.js';
import { generateCsvBuffer } from '../../src/services/export/csvExporter.js';
import { generateExcelBuffer } from '../../src/services/export/excelExporter.js';

test('prevents spreadsheet formula injection on dangerous prefixes', () => {
  assert.equal(sanitizeSpreadsheetCell('=CMD|"/C calc"!A0'), '\'=CMD|"/C calc"!A0');
  assert.equal(sanitizeSpreadsheetCell('+123456'), '\'+123456');
  assert.equal(sanitizeSpreadsheetCell('-1+1'), '\'-1+1');
  assert.equal(sanitizeSpreadsheetCell('@SUM(A1:A2)'), '\'@SUM(A1:A2)');
  assert.equal(sanitizeSpreadsheetCell(' =1+1'), '\' =1+1');
  assert.equal(sanitizeSpreadsheetCell('Acme Corp'), 'Acme Corp');
});

test('generates CSV and Excel XLSX buffers with sanitized cells and headers', async () => {
  const sampleLeads = [
    {
      businessName: '=EvilCorp',
      category: 'Software / IT Company',
      fullAddress: 'Baner Road, Pune',
      city: 'Pune',
      pincode: '411045',
      phone: '+91 9822001122',
      primaryEmail: 'info@evilcorp.test',
      website: 'https://evilcorp.test',
      dataSource: 'openstreetmap',
      sourceBusinessId: 'node/1',
      completenessScore: 80,
      collectedAt: new Date('2026-01-01T00:00:00.000Z')
    }
  ];

  const columns = ['businessName', 'category', 'city', 'phone', 'primaryEmail'];
  const csvBuffer = generateCsvBuffer(sampleLeads, columns);
  const csvText = csvBuffer.toString('utf8');
  assert.ok(csvText.includes('Business Name'));
  assert.ok(csvText.includes("'=EvilCorp"));

  const xlsxBuffer = await generateExcelBuffer(sampleLeads, columns);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(xlsxBuffer);
  const ws = wb.getWorksheet('Leads');
  assert.ok(ws);
  assert.equal(ws.getRow(1).getCell(1).value, 'Business Name');
  assert.equal(ws.getRow(2).getCell(1).value, "'=EvilCorp");
});

