import Lead from '../models/Lead.js';
import ExportHistory from '../models/ExportHistory.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { buildLeadFilterQuery } from './leadController.js';
import { generateCsvBuffer } from '../services/export/csvExporter.js';
import { generateExcelBuffer } from '../services/export/excelExporter.js';

async function resolveLeadsForExport(userId, payload) {
  const { scope, selectedIds, searchJobId, filters } = payload;

  if (scope === 'selected') {
    if (!selectedIds || selectedIds.length === 0) {
      throw new AppError(
        'Select at least one lead for selected export',
        400,
        'NO_SELECTED_LEADS'
      );
    }
    return Lead.find({ userId, _id: { $in: selectedIds } })
      .sort({ createdAt: -1 })
      .lean();
  }

  if (scope === 'search_job') {
    if (!searchJobId) {
      throw new AppError(
        'searchJobId is required when exporting by search job',
        400,
        'MISSING_SEARCH_JOB_ID'
      );
    }
    return Lead.find({ userId, searchJobId }).sort({ createdAt: -1 }).lean();
  }

  if (scope === 'filtered') {
    const query = await buildLeadFilterQuery(userId, filters || {});
    return Lead.find(query).sort({ createdAt: -1 }).limit(5000).lean();
  }

  return Lead.find({ userId }).sort({ createdAt: -1 }).limit(5000).lean();
}

function makeFileName(ext) {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  return `leadscout-leads-${stamp}.${ext}`;
}

export const exportCsv = asyncHandler(async (req, res) => {
  const leads = await resolveLeadsForExport(req.user._id, req.body);
  const columns = req.body.columns;
  const fileName = makeFileName('csv');

  const buffer = generateCsvBuffer(leads, columns);

  await ExportHistory.create({
    userId: req.user._id,
    format: 'csv',
    scope: req.body.scope,
    recordCount: leads.length,
    columns,
    fileName,
    filtersSnapshot: req.body.filters || {}
  });

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
  res.send(buffer);
});

export const exportExcel = asyncHandler(async (req, res) => {
  const leads = await resolveLeadsForExport(req.user._id, req.body);
  const columns = req.body.columns;
  const fileName = makeFileName('xlsx');

  const buffer = await generateExcelBuffer(leads, columns);

  await ExportHistory.create({
    userId: req.user._id,
    format: 'xlsx',
    scope: req.body.scope,
    recordCount: leads.length,
    columns,
    fileName,
    filtersSnapshot: req.body.filters || {}
  });

  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
  res.send(buffer);
});

export const getExportHistory = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    ExportHistory.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    ExportHistory.countDocuments({ userId: req.user._id })
  ]);

  res.json({
    success: true,
    data: {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1
      }
    }
  });
});

