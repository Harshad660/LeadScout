import Lead from '../models/Lead.js';
import SavedLead from '../models/SavedLead.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { enrichWebsite } from '../services/enrichment/websiteEnricher.js';
import { cleanLeadRecord } from '../services/deduplication/normalizer.js';

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function buildLeadFilterQuery(userId, queryParams = {}) {
  const filter = { userId };

  if (queryParams.searchJobId) {
    filter.searchJobId = queryParams.searchJobId;
  }

  if (queryParams.dataSource) {
    filter.dataSource = queryParams.dataSource;
  }

  if (queryParams.category) {
    filter.category = {
      $regex: new RegExp(`^${escapeRegex(queryParams.category)}$`, 'i')
    };
  }

  if (queryParams.city) {
    filter.city = {
      $regex: new RegExp(`^${escapeRegex(queryParams.city)}$`, 'i')
    };
  }

  if (queryParams.hasEmail === 'true') {
    filter.primaryEmail = { $ne: null };
  } else if (queryParams.hasEmail === 'false') {
    filter.primaryEmail = null;
  }

  if (queryParams.hasPhone === 'true') {
    filter.phone = { $ne: null };
  } else if (queryParams.hasPhone === 'false') {
    filter.phone = null;
  }

  if (queryParams.hasWebsite === 'true') {
    filter.website = { $ne: null };
  } else if (queryParams.hasWebsite === 'false') {
    filter.website = null;
  }

  if (queryParams.minRating !== undefined && queryParams.minRating !== '') {
    filter.rating = { $gte: Number(queryParams.minRating) };
  }

  if (queryParams.search) {
    const rx = new RegExp(escapeRegex(queryParams.search), 'i');
    filter.$or = [
      { businessName: rx },
      { category: rx },
      { city: rx },
      { fullAddress: rx },
      { primaryEmail: rx },
      { phone: rx },
      { website: rx }
    ];
  }

  if (queryParams.savedOnly === 'true') {
    const savedDocs = await SavedLead.find({ userId }).select('leadId').lean();
    const savedIds = savedDocs.map((s) => s.leadId);
    filter._id = { $in: savedIds };
  }

  return filter;
}

export const listLeads = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 20,
    sortBy = 'createdAt',
    sortOrder = 'desc'
  } = req.query;

  const filter = await buildLeadFilterQuery(req.user._id, req.query);
  const skip = (page - 1) * limit;
  const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };

  const [leads, total, savedDocs, filterFacets] = await Promise.all([
    Lead.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Lead.countDocuments(filter),
    SavedLead.find({ userId: req.user._id }).select('leadId notes').lean(),
    Promise.all([
      Lead.distinct('category', { userId: req.user._id }),
      Lead.distinct('city', { userId: req.user._id })
    ])
  ]);

  const savedMap = new Map(
    savedDocs.map((s) => [s.leadId.toString(), s.notes || ''])
  );

  const enrichedLeads = leads.map((lead) => ({
    ...lead,
    isSaved: savedMap.has(lead._id.toString()),
    savedNotes: savedMap.get(lead._id.toString()) || ''
  }));

  res.json({
    success: true,
    data: {
      leads: enrichedLeads,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1
      },
      facets: {
        categories: filterFacets[0].filter(Boolean).sort(),
        cities: filterFacets[1].filter(Boolean).sort()
      }
    }
  });
});

export const getLeadById = asyncHandler(async (req, res) => {
  const lead = await Lead.findOne({
    _id: req.params.id,
    userId: req.user._id
  }).lean();

  if (!lead) {
    throw new AppError('Lead not found', 404, 'LEAD_NOT_FOUND');
  }

  const saved = await SavedLead.findOne({
    userId: req.user._id,
    leadId: lead._id
  }).lean();

  res.json({
    success: true,
    data: {
      lead: {
        ...lead,
        isSaved: Boolean(saved),
        savedNotes: saved?.notes || ''
      }
    }
  });
});

export const updateLead = asyncHandler(async (req, res) => {
  const lead = await Lead.findOne({ _id: req.params.id, userId: req.user._id });
  if (!lead) {
    throw new AppError('Lead not found', 404, 'LEAD_NOT_FOUND');
  }

  const updates = { ...req.body };
  if (updates.primaryEmail === '') {
    updates.primaryEmail = null;
  }

  const merged = cleanLeadRecord({
    ...lead.toObject(),
    ...updates
  });

  Object.assign(lead, {
    businessName: merged.businessName,
    normalizedName: merged.normalizedName,
    category: merged.category,
    fullAddress: merged.fullAddress,
    normalizedAddress: merged.normalizedAddress,
    city: merged.city,
    pincode: merged.pincode,
    phone: merged.phone,
    normalizedPhone: merged.normalizedPhone,
    website: merged.website,
    websiteDomain: merged.websiteDomain,
    primaryEmail: merged.primaryEmail,
    businessHours: merged.businessHours,
    completenessScore: merged.completenessScore,
    lastRefreshedAt: new Date()
  });

  await lead.save();

  res.json({
    success: true,
    data: { lead }
  });
});

export const deleteLead = asyncHandler(async (req, res) => {
  const deleted = await Lead.findOneAndDelete({
    _id: req.params.id,
    userId: req.user._id
  });

  if (!deleted) {
    throw new AppError('Lead not found', 404, 'LEAD_NOT_FOUND');
  }

  await SavedLead.deleteMany({ userId: req.user._id, leadId: deleted._id });

  res.json({
    success: true,
    message: 'Lead deleted successfully'
  });
});

export const bulkDeleteLeads = asyncHandler(async (req, res) => {
  const { ids } = req.body;

  const result = await Lead.deleteMany({
    _id: { $in: ids },
    userId: req.user._id
  });

  await SavedLead.deleteMany({
    userId: req.user._id,
    leadId: { $in: ids }
  });

  res.json({
    success: true,
    data: {
      deletedCount: result.deletedCount || 0
    }
  });
});

export const enrichSingleLead = asyncHandler(async (req, res) => {
  const lead = await Lead.findOne({ _id: req.params.id, userId: req.user._id });
  if (!lead) {
    throw new AppError('Lead not found', 404, 'LEAD_NOT_FOUND');
  }

  if (!lead.website) {
    throw new AppError(
      'This lead does not have a website URL to enrich',
      400,
      'NO_WEBSITE'
    );
  }

  const result = await enrichWebsite(lead.website);

  if (result.status === 'completed' || result.status === 'partial') {
    const emailMap = new Map(
      (lead.emails || []).map((e) => [e.address.toLowerCase(), e])
    );
    for (const e of result.emails) {
      if (!emailMap.has(e.address)) {
        emailMap.set(e.address, e);
      }
    }

    const cleaned = cleanLeadRecord({
      ...lead.toObject(),
      emails: Array.from(emailMap.values()),
      phone: lead.phone || result.phones[0] || null,
      phoneSourceUrl: lead.phoneSourceUrl || result.phoneSourceUrl || null,
      socialLinks: {
        facebook: lead.socialLinks?.facebook || result.socialLinks.facebook,
        instagram: lead.socialLinks?.instagram || result.socialLinks.instagram,
        linkedin: lead.socialLinks?.linkedin || result.socialLinks.linkedin,
        twitter: lead.socialLinks?.twitter || result.socialLinks.twitter,
        sourceUrl: lead.socialLinks?.sourceUrl || result.socialLinks.sourceUrl
      }
    });

    lead.emails = cleaned.emails;
    lead.primaryEmail = cleaned.primaryEmail;
    lead.phone = cleaned.phone;
    lead.normalizedPhone = cleaned.normalizedPhone;
    lead.phoneSourceUrl = cleaned.phoneSourceUrl;
    lead.socialLinks = cleaned.socialLinks;
    lead.enrichmentStatus = result.status;
    lead.enrichmentNotes =
      result.pagesVisited.length > 0
        ? `Refreshed from ${result.pagesVisited.length} public page(s)`
        : result.reason;
    lead.lastRefreshedAt = new Date();
  } else {
    lead.enrichmentStatus = result.status;
    lead.enrichmentNotes = result.reason;
    lead.lastRefreshedAt = new Date();
  }

  await lead.save();

  const saved = await SavedLead.findOne({
    userId: req.user._id,
    leadId: lead._id
  }).lean();

  res.json({
    success: true,
    data: {
      lead: {
        ...lead.toObject(),
        isSaved: Boolean(saved),
        savedNotes: saved?.notes || ''
      },
      enrichmentSummary: {
        status: result.status,
        pagesVisited: result.pagesVisited,
        reason: result.reason
      }
    }
  });
});

export const toggleSaveLead = asyncHandler(async (req, res) => {
  const lead = await Lead.findOne({ _id: req.params.id, userId: req.user._id });
  if (!lead) {
    throw new AppError('Lead not found', 404, 'LEAD_NOT_FOUND');
  }

  const existing = await SavedLead.findOne({
    userId: req.user._id,
    leadId: lead._id
  });

  // If notes explicitly passed while already saved, update notes instead of unsaving
  if (existing && req.body?.notes !== undefined) {
    existing.notes = req.body.notes;
    await existing.save();
    return res.json({
      success: true,
      data: { isSaved: true, notes: existing.notes }
    });
  }

  if (existing) {
    await SavedLead.deleteOne({ _id: existing._id });
    return res.json({
      success: true,
      data: { isSaved: false, notes: '' }
    });
  }

  const created = await SavedLead.create({
    userId: req.user._id,
    leadId: lead._id,
    notes: req.body?.notes || ''
  });

  res.json({
    success: true,
    data: { isSaved: true, notes: created.notes }
  });
});

