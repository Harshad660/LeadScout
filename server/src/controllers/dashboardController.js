import Lead from '../models/Lead.js';
import SavedLead from '../models/SavedLead.js';
import SearchHistory from '../models/SearchHistory.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getDashboardStats = asyncHandler(async (req, res) => {
  const userId = req.user._id;

  const [
    summaryAgg,
    uniqueBusinessesAgg,
    byCityAgg,
    byIndustryAgg,
    recentSearches,
    recentLeads,
    savedCount
  ] = await Promise.all([
    Lead.aggregate([
      { $match: { userId } },
      {
        $group: {
          _id: null,
          totalLeads: { $sum: 1 },
          withEmail: {
            $sum: { $cond: [{ $ne: ['$primaryEmail', null] }, 1, 0] }
          },
          withPhone: {
            $sum: { $cond: [{ $ne: ['$phone', null] }, 1, 0] }
          },
          withWebsite: {
            $sum: { $cond: [{ $ne: ['$website', null] }, 1, 0] }
          },
          withAddress: {
            $sum: { $cond: [{ $ne: ['$fullAddress', null] }, 1, 0] }
          },
          withSocial: {
            $sum: {
              $cond: [
                {
                  $or: [
                    { $ne: ['$socialLinks.facebook', null] },
                    { $ne: ['$socialLinks.instagram', null] },
                    { $ne: ['$socialLinks.linkedin', null] },
                    { $ne: ['$socialLinks.twitter', null] }
                  ]
                },
                1,
                0
              ]
            }
          },
          avgCompleteness: { $avg: '$completenessScore' }
        }
      }
    ]),
    Lead.aggregate([
      { $match: { userId } },
      {
        $group: {
          _id: {
            name: '$normalizedName',
            city: { $ifNull: ['$city', ''] }
          }
        }
      },
      { $count: 'uniqueCount' }
    ]),
    Lead.aggregate([
      { $match: { userId, city: { $ne: null } } },
      { $group: { _id: '$city', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 8 },
      { $project: { _id: 0, city: '$_id', count: 1 } }
    ]),
    Lead.aggregate([
      { $match: { userId } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 8 },
      { $project: { _id: 0, industry: '$_id', count: 1 } }
    ]),
    SearchHistory.find({ userId }).sort({ createdAt: -1 }).limit(6).lean(),
    Lead.find({ userId })
      .sort({ createdAt: -1 })
      .limit(8)
      .select(
        'businessName category city phone primaryEmail website completenessScore dataSource createdAt'
      )
      .lean(),
    SavedLead.countDocuments({ userId })
  ]);

  const rawSummary = summaryAgg[0] || {
    totalLeads: 0,
    withEmail: 0,
    withPhone: 0,
    withWebsite: 0,
    withAddress: 0,
    withSocial: 0,
    avgCompleteness: 0
  };

  const total = rawSummary.totalLeads || 0;
  const pct = (count) => (total > 0 ? Math.round((count / total) * 100) : 0);

  const completenessBreakdown = [
    { metric: 'Business Name', count: total, percentage: total > 0 ? 100 : 0 },
    {
      metric: 'Full Address',
      count: rawSummary.withAddress,
      percentage: pct(rawSummary.withAddress)
    },
    {
      metric: 'Phone Number',
      count: rawSummary.withPhone,
      percentage: pct(rawSummary.withPhone)
    },
    {
      metric: 'Website',
      count: rawSummary.withWebsite,
      percentage: pct(rawSummary.withWebsite)
    },
    {
      metric: 'Email Address',
      count: rawSummary.withEmail,
      percentage: pct(rawSummary.withEmail)
    },
    {
      metric: 'Social Profiles',
      count: rawSummary.withSocial,
      percentage: pct(rawSummary.withSocial)
    }
  ];

  res.json({
    success: true,
    data: {
      kpis: {
        totalLeads: total,
        uniqueBusinesses: uniqueBusinessesAgg[0]?.uniqueCount || 0,
        leadsWithEmail: rawSummary.withEmail,
        leadsWithPhone: rawSummary.withPhone,
        leadsWithWebsite: rawSummary.withWebsite,
        savedLeadsCount: savedCount,
        avgCompleteness: Math.round(rawSummary.avgCompleteness || 0)
      },
      leadsByCity: byCityAgg,
      leadsByIndustry: byIndustryAgg,
      completenessBreakdown,
      recentSearches,
      recentLeads
    }
  });
});

