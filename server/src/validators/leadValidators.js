import { z } from 'zod';

export const leadIdParamSchema = z.object({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid lead ID')
});

export const listLeadsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional(),
  category: z.string().trim().max(100).optional(),
  city: z.string().trim().max(100).optional(),
  dataSource: z.enum(['openstreetmap', 'google_places']).optional(),
  searchJobId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/)
    .optional(),
  hasEmail: z.enum(['true', 'false']).optional(),
  hasPhone: z.enum(['true', 'false']).optional(),
  hasWebsite: z.enum(['true', 'false']).optional(),
  savedOnly: z.enum(['true', 'false']).optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  sortBy: z
    .enum([
      'createdAt',
      'updatedAt',
      'businessName',
      'city',
      'category',
      'completenessScore',
      'rating'
    ])
    .default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc')
});

export const updateLeadSchema = z.object({
  businessName: z.string().trim().min(1).max(200).optional(),
  category: z.string().trim().min(1).max(100).optional(),
  fullAddress: z.string().trim().max(400).nullable().optional(),
  city: z.string().trim().max(100).nullable().optional(),
  pincode: z.string().trim().max(20).nullable().optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  website: z.string().trim().max(300).nullable().optional(),
  primaryEmail: z
    .string()
    .trim()
    .email('Invalid email format')
    .nullable()
    .optional()
    .or(z.literal('')),
  businessHours: z.string().trim().max(200).nullable().optional()
});

export const bulkDeleteLeadsSchema = z.object({
  ids: z
    .array(z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid lead ID'))
    .min(1, 'Select at least one lead')
    .max(200, 'Cannot delete more than 200 leads at once')
});

export const saveLeadSchema = z.object({
  notes: z.string().trim().max(1000).optional()
});

