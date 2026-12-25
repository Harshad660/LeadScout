import Lead from '../models/Lead.js';
import SavedLead from '../models/SavedLead.js';
import providerRegistry from '../services/providers/ProviderRegistry.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getProvidersInfo = (_req, res) => {
  res.json({
    success: true,
    data: {
      providers: providerRegistry.listProviders()
    }
  });
};

export const deleteAllUserLeads = asyncHandler(async (req, res) => {
  const [leadResult] = await Promise.all([
    Lead.deleteMany({ userId: req.user._id }),
    SavedLead.deleteMany({ userId: req.user._id })
  ]);

  res.json({
    success: true,
    data: {
      deletedCount: leadResult.deletedCount || 0
    }
  });
});

