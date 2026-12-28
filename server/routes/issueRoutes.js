const express = require('express');
const router = express.Router();
const {
  streamIssuesHandler,
  uploadImageHandler,
  triageIssueHandler,
  checkDuplicateHandler,
  listIssuesHandler,
  nearbyIssuesHandler,
  getAnalyticsHandler,
  getIssueByIdHandler,
  createIssueHandler,
  updateIssueStatusHandler,
  upvoteIssueHandler,
  deleteIssueHandler
} = require('../controllers/issueController');
const { authenticate, optionalAuthenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { aiLimiter } = require('../middleware/rateLimiter');
const { uploadSingleImage } = require('../middleware/upload');
const {
  objectIdParamSchema,
  triageSchema,
  createIssueSchema,
  listIssuesQuerySchema,
  nearbyIssuesQuerySchema,
  updateStatusSchema,
  upvoteSchema,
  checkDuplicateSchema
} = require('../validators/issueValidators');

// Static routes must be registered before /:id
// SSE stream uses Authorization: Bearer header only (never query-string tokens)
router.get('/stream', authenticate, streamIssuesHandler);

router.get('/analytics', authenticate, authorize('admin'), getAnalyticsHandler);

router.get(
  '/nearby',
  optionalAuthenticate,
  validate({ query: nearbyIssuesQuerySchema }),
  nearbyIssuesHandler
);

router.post(
  '/upload',
  authenticate,
  aiLimiter,
  uploadSingleImage,
  uploadImageHandler
);

router.post(
  '/triage',
  authenticate,
  aiLimiter,
  validate({ body: triageSchema }),
  triageIssueHandler
);

router.post(
  '/check-duplicate',
  authenticate,
  validate({ body: checkDuplicateSchema }),
  checkDuplicateHandler
);

router
  .route('/')
  .get(optionalAuthenticate, validate({ query: listIssuesQuerySchema }), listIssuesHandler)
  .post(authenticate, aiLimiter, validate({ body: createIssueSchema }), createIssueHandler);

router
  .route('/:id')
  .get(optionalAuthenticate, validate({ params: objectIdParamSchema }), getIssueByIdHandler)
  .delete(authenticate, validate({ params: objectIdParamSchema }), deleteIssueHandler);

router.patch(
  '/:id/status',
  authenticate,
  authorize('admin'),
  validate({ params: objectIdParamSchema, body: updateStatusSchema }),
  updateIssueStatusHandler
);

router.post(
  '/:id/upvote',
  authenticate,
  validate({ params: objectIdParamSchema, body: upvoteSchema }),
  upvoteIssueHandler
);

module.exports = router;
