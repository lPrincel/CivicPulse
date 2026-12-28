const Issue = require('../models/Issue');
const { URGENCY_RANK, ISSUE_STATUSES } = require('../models/Issue');
const { triageIssue, fallbackTriage, enrichIssueWithAI } = require('./aiService');
const { getIssueStats } = require('./analyticsService');
const eventService = require('./eventService');
const { getEnv } = require('../config/env');
const AppError = require('../utils/AppError');

// Strict workflow state machine: terminal states cannot transition
const ALLOWED_TRANSITIONS = Object.freeze({
  OPEN: ['IN_PROGRESS', 'REJECTED'],
  IN_PROGRESS: ['RESOLVED', 'REJECTED'],
  RESOLVED: [],
  REJECTED: []
});

const ACTIVE_STATUSES = ['OPEN', 'IN_PROGRESS'];
const EARTH_RADIUS_METERS = 6378100;
const DEFAULT_RADAR_RADIUS_METERS = 5000;

const SORT_FIELD_MAP = {
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  urgency: 'urgencyRank',
  upvotes: 'upvotes'
};

/**
 * Strip PII (reporterEmail) for anyone except admins and the issue's own reporter.
 * Always remove upvotedBy ObjectId array and expose boolean hasUpvoted for authenticated viewers.
 */
const serializeIssue = (issueDoc, viewer = null) => {
  const doc = issueDoc && typeof issueDoc.toObject === 'function'
    ? issueDoc.toObject()
    : { ...issueDoc };

  const viewerId = viewer?._id ? String(viewer._id) : null;
  const reporterId = doc.reporter?._id ? String(doc.reporter._id) : String(doc.reporter || '');
  const isAdmin = viewer?.role === 'admin';
  const isOwner = Boolean(viewerId && reporterId && viewerId === reporterId);

  if (!isAdmin && !isOwner) {
    delete doc.reporterEmail;
  }

  const upvotedBy = Array.isArray(doc.upvotedBy) ? doc.upvotedBy : [];
  delete doc.upvotedBy;

  if (viewerId) {
    doc.hasUpvoted = upvotedBy.some((uid) => String(uid) === viewerId);
  }

  if (typeof doc.distanceMeters === 'number') {
    doc.distanceMeters = Math.round(doc.distanceMeters);
  }

  return doc;
};

const triagePreview = async ({ description, address = '' }) => {
  return triageIssue(description, address);
};

/**
 * Detached background Gemini enrichment task.
 * Never throws, never downgrades an already community-escalated urgency,
 * and respects any fields manually provided at creation time.
 */
const runBackgroundEnrichment = async ({ issueId, description, address, lockedFields }) => {
  try {
    const outcome = await enrichIssueWithAI(description, address);

    if (!outcome.ok) {
      const failed = await Issue.findByIdAndUpdate(
        issueId,
        { $set: { triageStatus: 'FAILED' } },
        { returnDocument: 'after' }
      ).lean();

      if (failed) {
        eventService.broadcast('issue:updated', serializeIssue(failed, null));
      }
      return;
    }

    const ai = outcome.result;
    const baseUpdate = {
      aiSummary: ai.aiSummary,
      triageSource: 'gemini',
      triageStatus: 'COMPLETED'
    };

    if (!lockedFields.title) baseUpdate.title = ai.title;
    if (!lockedFields.category) baseUpdate.category = ai.category;

    // Only apply AI urgency if the issue has NOT been community-escalated since creation
    let updated = null;
    if (!lockedFields.urgency) {
      updated = await Issue.findOneAndUpdate(
        { _id: issueId, isEscalated: false },
        {
          $set: {
            ...baseUpdate,
            urgency: ai.urgency,
            urgencyRank: URGENCY_RANK[ai.urgency] || 2
          }
        },
        { returnDocument: 'after', runValidators: true }
      ).lean();
    }

    if (!updated) {
      updated = await Issue.findByIdAndUpdate(
        issueId,
        { $set: baseUpdate },
        { returnDocument: 'after', runValidators: true }
      ).lean();
    }

    if (updated) {
      eventService.broadcast('issue:updated', serializeIssue(updated, null));
    }
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') {
      console.error(`[Background Triage Error] issue=${issueId}: ${err.message}`);
    }
  }
};

/**
 * Persist immediately using deterministic fallback triage and enrich asynchronously with Gemini.
 * Issue submission never blocks or fails if the AI provider is slow or unavailable.
 */
const createIssue = async (payload, actor) => {
  const hasAllManualFields = Boolean(payload.title && payload.category && payload.urgency);
  const hasGeminiKey = Boolean(getEnv().GEMINI_API_KEY);
  const shouldEnrich = !hasAllManualFields && hasGeminiKey;

  const fallback = hasAllManualFields
    ? {
        title: payload.title,
        category: payload.category,
        urgency: payload.urgency,
        aiSummary: ''
      }
    : fallbackTriage(payload.description, payload.address);

  const finalTitle = (payload.title || fallback.title).trim().slice(0, 140);
  const finalCategory = payload.category || fallback.category;
  const finalUrgency = payload.urgency || fallback.urgency;
  const triageSource = hasAllManualFields ? 'manual' : 'fallback';
  const triageStatus = shouldEnrich ? 'PENDING' : 'COMPLETED';

  const created = await Issue.create({
    title: finalTitle,
    description: payload.description,
    category: finalCategory,
    urgency: finalUrgency,
    urgencyRank: URGENCY_RANK[finalUrgency] || 2,
    address: payload.address,
    location: {
      type: 'Point',
      coordinates: payload.location.coordinates
    },
    status: 'OPEN',
    statusHistory: [
      {
        from: null,
        to: 'OPEN',
        updatedBy: actor._id,
        note: 'Issue reported',
        timestamp: new Date()
      }
    ],
    aiSummary: fallback.aiSummary || '',
    triageSource,
    triageStatus,
    upvotes: 1,
    upvotedBy: [actor._id],
    isEscalated: false,
    escalatedAt: null,
    escalationReason: '',
    reporter: actor._id,
    reporterName: actor.name,
    reporterEmail: actor.email,
    imageUrl: payload.imageUrl || ''
  });

  const hydrated = await Issue.findById(created._id)
    .select('+reporterEmail +upvotedBy')
    .populate('statusHistory.updatedBy', 'name role department')
    .lean();

  eventService.broadcast('issue:created', serializeIssue(hydrated, null));

  if (shouldEnrich) {
    // Fully caught fire-and-forget enrichment (never blocks 201 response)
    setImmediate(() => {
      runBackgroundEnrichment({
        issueId: created._id,
        description: payload.description,
        address: payload.address,
        lockedFields: {
          title: Boolean(payload.title),
          category: Boolean(payload.category),
          urgency: Boolean(payload.urgency)
        }
      });
    });
  }

  return serializeIssue(hydrated, actor);
};

const listIssues = async (query, viewer = null) => {
  const {
    page,
    limit,
    sortBy,
    sortOrder,
    status,
    category,
    urgency,
    search,
    mine,
    reporterEmail,
    lat,
    lng,
    radiusMeters
  } = query;

  const filter = {};

  if (status) filter.status = status;
  if (category) filter.category = category;
  if (urgency) filter.urgency = urgency;

  if (mine) {
    if (!viewer) {
      throw new AppError(401, 'Authentication is required to filter your own reports.', {
        code: 'AUTH_REQUIRED'
      });
    }
    filter.reporter = viewer._id;
  }

  if (reporterEmail) {
    if (!viewer) {
      throw new AppError(401, 'Authentication is required.', { code: 'AUTH_REQUIRED' });
    }
    if (viewer.role !== 'admin') {
      throw new AppError(403, 'Only administrators can filter issues by reporter email.', {
        code: 'FORBIDDEN'
      });
    }
    filter.reporterEmail = reporterEmail.toLowerCase();
  }

  if (search) {
    filter.$text = { $search: search };
  }

  // Use $geoWithin/$centerSphere (compatible with countDocuments(); $near is disallowed there)
  if (lat !== undefined && lng !== undefined) {
    const radius = radiusMeters ?? DEFAULT_RADAR_RADIUS_METERS;
    filter.location = {
      $geoWithin: {
        $centerSphere: [[lng, lat], radius / EARTH_RADIUS_METERS]
      }
    };
  }

  const sortDirection = sortOrder === 'asc' ? 1 : -1;
  const sortField = SORT_FIELD_MAP[sortBy] || 'createdAt';
  const sort = sortBy === 'createdAt'
    ? { createdAt: sortDirection, _id: sortDirection }
    : { [sortField]: sortDirection, createdAt: -1, _id: -1 };

  const skip = (page - 1) * limit;

  const [rows, filteredTotal, stats] = await Promise.all([
    Issue.find(filter)
      .select('+reporterEmail +upvotedBy')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    Issue.countDocuments(filter),
    getIssueStats()
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredTotal / limit));

  return {
    data: rows.map((row) => serializeIssue(row, viewer)),
    pagination: {
      page,
      limit,
      total: filteredTotal,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1
    },
    stats
  };
};

/**
 * Nearby radar query using $geoNear aggregation so exact distanceMeters is returned
 * sorted closest-first using the 2dsphere index.
 */
const getNearbyIssues = async (query, viewer = null) => {
  const { lat, lng, radiusMeters, category, status, urgency, limit } = query;
  const geoQuery = {};

  if (category) geoQuery.category = category;
  if (status) geoQuery.status = status;
  if (urgency) geoQuery.urgency = urgency;

  const rows = await Issue.aggregate([
    {
      $geoNear: {
        near: { type: 'Point', coordinates: [lng, lat] },
        distanceField: 'distanceMeters',
        maxDistance: radiusMeters,
        spherical: true,
        query: geoQuery
      }
    },
    { $limit: limit }
  ]);

  return {
    data: rows.map((row) => serializeIssue(row, viewer)),
    center: { type: 'Point', coordinates: [lng, lat] },
    radiusMeters
  };
};

const getIssueById = async (id, viewer = null) => {
  const issue = await Issue.findById(id)
    .select('+reporterEmail +upvotedBy')
    .populate('statusHistory.updatedBy', 'name role department')
    .lean();

  if (!issue) {
    throw new AppError(404, `Issue not found with ID: ${id}`, {
      code: 'ISSUE_NOT_FOUND'
    });
  }

  return serializeIssue(issue, viewer);
};

const updateIssueStatus = async (id, { status: nextStatus, note = '' }, adminUser) => {
  const existing = await Issue.findById(id).select('status').lean();
  if (!existing) {
    throw new AppError(404, `Issue not found with ID: ${id}`, {
      code: 'ISSUE_NOT_FOUND'
    });
  }

  const allowed = ALLOWED_TRANSITIONS[existing.status] || [];
  if (!allowed.includes(nextStatus)) {
    throw new AppError(
      409,
      `Invalid status transition from ${existing.status} to ${nextStatus}.`,
      {
        code: 'INVALID_STATUS_TRANSITION',
        details: [
          {
            field: 'status',
            message:
              allowed.length > 0
                ? `Allowed transitions from ${existing.status}: ${allowed.join(', ')}.`
                : `${existing.status} is a terminal status and cannot transition.`
          }
        ]
      }
    );
  }

  const updated = await Issue.findOneAndUpdate(
    { _id: id, status: existing.status },
    {
      $set: { status: nextStatus },
      $push: {
        statusHistory: {
          from: existing.status,
          to: nextStatus,
          updatedBy: adminUser._id,
          note,
          timestamp: new Date()
        }
      }
    },
    { returnDocument: 'after', runValidators: true }
  )
    .select('+reporterEmail +upvotedBy')
    .populate('statusHistory.updatedBy', 'name role department')
    .lean();

  if (!updated) {
    throw new AppError(409, 'Issue status was modified concurrently. Please refresh and retry.', {
      code: 'STATUS_CONFLICT'
    });
  }

  eventService.broadcast('issue:updated', serializeIssue(updated, null));
  return serializeIssue(updated, adminUser);
};

/**
 * Escalate urgency atomically based on community echo thresholds:
 *  - 5+ upvotes: Low -> Medium, Medium -> High
 *  - 10+ upvotes: High -> Emergency
 * Never mutates aiSummary and never auto-downgrades on upvote removal.
 */
const tryEscalateIssue = async (issueDoc) => {
  if (!issueDoc) return { doc: issueDoc, escalated: false };

  const transitions = [
    {
      match: { upvotes: { $gte: 10 }, urgency: 'High' },
      nextUrgency: 'Emergency',
      reason: 'Community escalated (10+ upvotes)'
    },
    {
      match: { upvotes: { $gte: 5 }, urgency: 'Medium' },
      nextUrgency: 'High',
      reason: 'Community escalated (5+ upvotes)'
    },
    {
      match: { upvotes: { $gte: 5 }, urgency: 'Low' },
      nextUrgency: 'Medium',
      reason: 'Community escalated (5+ upvotes)'
    }
  ];

  for (const rule of transitions) {
    const meetsThreshold =
      issueDoc.upvotes >= rule.match.upvotes.$gte &&
      issueDoc.urgency === rule.match.urgency;

    if (!meetsThreshold) continue;

    const escalated = await Issue.findOneAndUpdate(
      { _id: issueDoc._id, ...rule.match },
      {
        $set: {
          urgency: rule.nextUrgency,
          urgencyRank: URGENCY_RANK[rule.nextUrgency],
          isEscalated: true,
          escalatedAt: new Date(),
          escalationReason: rule.reason
        }
      },
      { returnDocument: 'after' }
    )
      .select('+reporterEmail +upvotedBy')
      .lean();

    if (escalated) {
      return { doc: escalated, escalated: true };
    }
  }

  return { doc: issueDoc, escalated: false };
};

const toggleUpvote = async (id, user, action = 'toggle') => {
  let updated = null;
  let escalated = false;

  if (action === 'add' || action === 'toggle') {
    updated = await Issue.findOneAndUpdate(
      {
        _id: id,
        status: { $in: ACTIVE_STATUSES },
        upvotedBy: { $ne: user._id }
      },
      {
        $addToSet: { upvotedBy: user._id },
        $inc: { upvotes: 1 }
      },
      { returnDocument: 'after' }
    )
      .select('+reporterEmail +upvotedBy')
      .lean();

    if (updated) {
      const escalationResult = await tryEscalateIssue(updated);
      updated = escalationResult.doc;
      escalated = escalationResult.escalated;

      eventService.broadcast('issue:upvoted', serializeIssue(updated, null));
      return {
        data: serializeIssue(updated, user),
        hasUpvoted: true,
        escalated
      };
    }
  }

  if (action === 'remove' || action === 'toggle') {
    updated = await Issue.findOneAndUpdate(
      {
        _id: id,
        status: { $in: ACTIVE_STATUSES },
        upvotedBy: user._id,
        upvotes: { $gt: 0 }
      },
      {
        $pull: { upvotedBy: user._id },
        $inc: { upvotes: -1 }
      },
      { returnDocument: 'after' }
    )
      .select('+reporterEmail +upvotedBy')
      .lean();

    if (updated) {
      eventService.broadcast('issue:upvoted', serializeIssue(updated, null));
      return {
        data: serializeIssue(updated, user),
        hasUpvoted: false,
        escalated: false
      };
    }
  }

  const current = await Issue.findById(id).select('+reporterEmail +upvotedBy').lean();
  if (!current) {
    throw new AppError(404, `Issue not found with ID: ${id}`, {
      code: 'ISSUE_NOT_FOUND'
    });
  }

  if (!ACTIVE_STATUSES.includes(current.status)) {
    throw new AppError(409, `Cannot upvote an issue with status ${current.status}.`, {
      code: 'ISSUE_CLOSED'
    });
  }

  const hasUpvoted = (current.upvotedBy || []).some((uid) => String(uid) === String(user._id));
  return {
    data: serializeIssue(current, user),
    hasUpvoted,
    escalated: false
  };
};

const deleteIssue = async (id, user) => {
  const existing = await Issue.findById(id).select('reporter').lean();
  if (!existing) {
    throw new AppError(404, `Issue not found with ID: ${id}`, {
      code: 'ISSUE_NOT_FOUND'
    });
  }

  const isOwner = String(existing.reporter) === String(user._id);
  if (user.role !== 'admin' && !isOwner) {
    throw new AppError(403, 'You can only delete your own reports.', {
      code: 'FORBIDDEN'
    });
  }

  await Issue.findByIdAndDelete(id);
  eventService.broadcast('issue:deleted', { id: String(existing._id) });
  return { id: String(existing._id) };
};

/**
 * Geospatial duplicate detection via $geoNear aggregation.
 * Matches active (OPEN / IN_PROGRESS) issues in the same category within radiusMeters.
 */
const checkDuplicateIssue = async (input, viewer = null) => {
  const radiusMeters = input.radiusMeters ?? getEnv().DUPLICATE_RADIUS_METERS;
  const resolvedCategory =
    input.category || fallbackTriage(input.description || '', input.address || '').category;

  const matches = await Issue.aggregate([
    {
      $geoNear: {
        near: { type: 'Point', coordinates: [input.lng, input.lat] },
        distanceField: 'distanceMeters',
        maxDistance: radiusMeters,
        spherical: true,
        query: {
          status: { $in: ACTIVE_STATUSES },
          category: resolvedCategory
        }
      }
    },
    { $limit: 5 }
  ]);

  const candidates = matches.map((doc) => serializeIssue(doc, viewer));

  return {
    isDuplicate: candidates.length > 0,
    category: resolvedCategory,
    radiusMeters,
    candidate: candidates[0] || null,
    candidates
  };
};

module.exports = {
  ISSUE_STATUSES,
  ALLOWED_TRANSITIONS,
  ACTIVE_STATUSES,
  EARTH_RADIUS_METERS,
  serializeIssue,
  triagePreview,
  createIssue,
  listIssues,
  getNearbyIssues,
  getIssueById,
  updateIssueStatus,
  toggleUpvote,
  deleteIssue,
  checkDuplicateIssue,
  runBackgroundEnrichment
};
