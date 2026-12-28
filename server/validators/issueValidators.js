const { z } = require('zod');
const {
  ISSUE_CATEGORIES,
  ISSUE_URGENCIES,
  ISSUE_STATUSES,
  isSafeImageUrl
} = require('../models/Issue');

const objectIdRegex = /^[a-fA-F0-9]{24}$/;

const objectIdParamSchema = z
  .object({
    id: z.string().regex(objectIdRegex, 'Invalid issue ID format')
  })
  .strict();

const longitudeSchema = z.coerce.number().finite().min(-180, 'Longitude must be between -180 and 180').max(180);
const latitudeSchema = z.coerce.number().finite().min(-90, 'Latitude must be between -90 and 90').max(90);

const geoPointInputSchema = z
  .object({
    type: z.literal('Point').default('Point'),
    coordinates: z.tuple([longitudeSchema, latitudeSchema])
  })
  .strict();

const imageUrlSchema = z
  .string()
  .trim()
  .max(2048, 'imageUrl cannot exceed 2048 characters')
  .refine(isSafeImageUrl, {
    message: 'imageUrl must be an http(s) URL or a valid /uploads/ path (data URIs are not allowed).'
  });

const triageSchema = z
  .object({
    description: z.string().trim().min(5, 'Description must be at least 5 characters').max(2000),
    address: z.string().trim().max(300).optional().default('')
  })
  .strict();

// Strict schema: forbids forging status, reporter*, aiSummary, triage*, upvotes, or escalation fields
const createIssueSchema = z
  .object({
    title: z.string().trim().min(3).max(140).optional(),
    description: z.string().trim().min(5, 'Description must be at least 5 characters').max(2000),
    category: z.enum(ISSUE_CATEGORIES).optional(),
    urgency: z.enum(ISSUE_URGENCIES).optional(),
    address: z.string().trim().min(3, 'Address must be at least 3 characters').max(300),
    location: geoPointInputSchema,
    imageUrl: imageUrlSchema.optional().default('')
  })
  .strict();

const listIssuesQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(12),
    sortBy: z.enum(['createdAt', 'updatedAt', 'urgency', 'upvotes']).default('createdAt'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
    status: z.enum(ISSUE_STATUSES).optional(),
    category: z.enum(ISSUE_CATEGORIES).optional(),
    urgency: z.enum(ISSUE_URGENCIES).optional(),
    search: z.string().trim().max(120).optional(),
    mine: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
    reporterEmail: z.string().trim().toLowerCase().email().max(254).optional(),
    lat: latitudeSchema.optional(),
    lng: longitudeSchema.optional(),
    radiusMeters: z.coerce.number().finite().min(10).max(50000).optional()
  })
  .strict()
  .superRefine((data, ctx) => {
    const hasLat = data.lat !== undefined;
    const hasLng = data.lng !== undefined;
    if (hasLat !== hasLng) {
      ctx.addIssue({
        code: 'custom',
        path: [hasLat ? 'lng' : 'lat'],
        message: 'Both lat and lng are required when filtering by radius.'
      });
    }
    if (data.radiusMeters !== undefined && (!hasLat || !hasLng)) {
      ctx.addIssue({
        code: 'custom',
        path: ['radiusMeters'],
        message: 'lat and lng must be provided when specifying radiusMeters.'
      });
    }
  });

const nearbyIssuesQuerySchema = z
  .object({
    lat: latitudeSchema,
    lng: longitudeSchema,
    radiusMeters: z.coerce.number().finite().min(10).max(50000).default(5000),
    category: z.enum(ISSUE_CATEGORIES).optional(),
    status: z.enum(ISSUE_STATUSES).optional(),
    urgency: z.enum(ISSUE_URGENCIES).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(50)
  })
  .strict();

const updateStatusSchema = z
  .object({
    status: z.enum(ISSUE_STATUSES),
    note: z.string().trim().max(500).optional().default('')
  })
  .strict();

const upvoteSchema = z
  .object({
    action: z.enum(['toggle', 'add', 'remove']).optional().default('toggle')
  })
  .strict();

const checkDuplicateSchema = z
  .object({
    lat: latitudeSchema,
    lng: longitudeSchema,
    category: z.enum(ISSUE_CATEGORIES).optional(),
    description: z.string().trim().min(5).max(2000).optional(),
    address: z.string().trim().max(300).optional().default(''),
    radiusMeters: z.coerce.number().finite().min(10).max(2000).optional()
  })
  .strict()
  .superRefine((data, ctx) => {
    if (!data.category && !data.description) {
      ctx.addIssue({
        code: 'custom',
        path: ['category'],
        message: 'Provide either category or description for duplicate detection.'
      });
    }
  });

module.exports = {
  objectIdParamSchema,
  triageSchema,
  createIssueSchema,
  listIssuesQuerySchema,
  nearbyIssuesQuerySchema,
  updateStatusSchema,
  upvoteSchema,
  checkDuplicateSchema
};
