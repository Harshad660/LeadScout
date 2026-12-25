import { z } from 'zod';

export const ALLOWED_EXPORT_COLUMNS = [
  'businessName',
  'category',
  'fullAddress',
  'city',
  'pincode',
  'phone',
  'primaryEmail',
  'allEmails',
  'website',
  'facebook',
  'instagram',
  'linkedin',
  'twitter',
  'rating',
  'reviewCount',
  'googleMapsUrl',
  'businessHours',
  'latitude',
  'longitude',
  'dataSource',
  'sourceBusinessId',
  'sourceUrl',
  'completenessScore',
  'collectedAt',
  'updatedAt'
];

export const exportLeadsSchema = z.object({
  scope: z.enum(['all', 'selected', 'filtered', 'search_job']).default('all'),
  selectedIds: z
    .array(z.string().regex(/^[0-9a-fA-F]{24}$/))
    .max(500)
    .optional(),
  searchJobId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/)
    .optional(),
  filters: z
    .object({
      search: z.string().trim().optional(),
      category: z.string().trim().optional(),
      city: z.string().trim().optional(),
      hasEmail: z.enum(['true', 'false']).optional(),
      hasPhone: z.enum(['true', 'false']).optional(),
      hasWebsite: z.enum(['true', 'false']).optional(),
      savedOnly: z.enum(['true', 'false']).optional(),
      minRating: z.coerce.number().min(0).max(5).optional()
    })
    .optional(),
  columns: z
    .array(z.enum(ALLOWED_EXPORT_COLUMNS))
    .min(1, 'Select at least one column to export')
    .default([
      'businessName',
      'category',
      'fullAddress',
      'city',
      'pincode',
      'phone',
      'primaryEmail',
      'website',
      'dataSource',
      'completenessScore',
      'collectedAt'
    ])
});

