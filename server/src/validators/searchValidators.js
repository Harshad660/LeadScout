import { z } from 'zod';

export const startSearchSchema = z.object({
  keyword: z
    .string()
    .trim()
    .min(2, 'Business keyword must be at least 2 characters')
    .max(100, 'Business keyword cannot exceed 100 characters'),
  location: z
    .string()
    .trim()
    .min(2, 'City or location must be at least 2 characters')
    .max(120, 'Location cannot exceed 120 characters'),
  areaOrPincode: z
    .string()
    .trim()
    .max(60, 'Area or pincode cannot exceed 60 characters')
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  maxLeads: z.coerce
    .number()
    .int()
    .min(5, 'Minimum 5 leads per search')
    .max(200, 'Maximum 200 leads per search')
    .default(50),
  enableEnrichment: z.boolean().default(true),
  provider: z.enum(['openstreetmap']).default('openstreetmap')
});

export const jobIdParamSchema = z.object({
  jobId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid search job ID')
});

