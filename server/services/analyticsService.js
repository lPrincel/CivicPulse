const Issue = require('../models/Issue');

/**
 * Compute dashboard KPI metrics and category/urgency breakdowns
 * using a single MongoDB $facet aggregation pipeline.
 */
const getIssueStats = async (matchFilter = {}) => {
  const [result] = await Issue.aggregate([
    { $match: matchFilter },
    {
      $facet: {
        summary: [
          {
            $group: {
              _id: null,
              total: { $sum: 1 },
              open: {
                $sum: { $cond: [{ $eq: ['$status', 'OPEN'] }, 1, 0] }
              },
              inProgress: {
                $sum: { $cond: [{ $eq: ['$status', 'IN_PROGRESS'] }, 1, 0] }
              },
              resolved: {
                $sum: { $cond: [{ $eq: ['$status', 'RESOLVED'] }, 1, 0] }
              },
              rejected: {
                $sum: { $cond: [{ $eq: ['$status', 'REJECTED'] }, 1, 0] }
              },
              urgentOpen: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $in: ['$urgency', ['High', 'Emergency']] },
                        { $in: ['$status', ['OPEN', 'IN_PROGRESS']] }
                      ]
                    },
                    1,
                    0
                  ]
                }
              },
              escalated: {
                $sum: { $cond: [{ $eq: ['$isEscalated', true] }, 1, 0] }
              }
            }
          }
        ],
        byCategory: [
          { $group: { _id: '$category', count: { $sum: 1 } } },
          { $sort: { count: -1, _id: 1 } }
        ],
        byUrgency: [
          { $group: { _id: '$urgency', count: { $sum: 1 } } },
          { $sort: { _id: 1 } }
        ]
      }
    }
  ]);

  const summary = result?.summary?.[0] || {
    total: 0,
    open: 0,
    inProgress: 0,
    resolved: 0,
    rejected: 0,
    urgentOpen: 0,
    escalated: 0
  };

  const actionableTotal = summary.total - summary.rejected;
  const resolutionRate = actionableTotal > 0 ? Math.round((summary.resolved / actionableTotal) * 100) : 0;

  const byCategory = Object.fromEntries((result?.byCategory || []).map((row) => [row._id, row.count]));
  const byUrgency = Object.fromEntries((result?.byUrgency || []).map((row) => [row._id, row.count]));

  return {
    total: summary.total,
    open: summary.open,
    inProgress: summary.inProgress,
    resolved: summary.resolved,
    rejected: summary.rejected,
    urgentOpen: summary.urgentOpen,
    escalated: summary.escalated,
    resolutionRate,
    byCategory,
    byUrgency
  };
};

module.exports = {
  getIssueStats
};
