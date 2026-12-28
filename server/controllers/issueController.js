const issueService = require('../services/issueService');
const analyticsService = require('../services/analyticsService');
const storageService = require('../services/storageService');
const eventService = require('../services/eventService');

const streamIssuesHandler = (req, res, next) => {
  try {
    eventService.addClient(req, res);
  } catch (err) {
    return next(err);
  }
};

const uploadImageHandler = async (req, res, next) => {
  try {
    const stored = await storageService.uploadImage(req.uploadedImage);
    return res.status(201).json({
      success: true,
      data: stored
    });
  } catch (err) {
    return next(err);
  }
};

const triageIssueHandler = async (req, res, next) => {
  try {
    const result = await issueService.triagePreview(req.validated.body);
    return res.status(200).json({
      success: true,
      data: result
    });
  } catch (err) {
    return next(err);
  }
};

const checkDuplicateHandler = async (req, res, next) => {
  try {
    const result = await issueService.checkDuplicateIssue(req.validated.body, req.user);
    return res.status(200).json({
      success: true,
      ...result
    });
  } catch (err) {
    return next(err);
  }
};

const listIssuesHandler = async (req, res, next) => {
  try {
    const result = await issueService.listIssues(req.validated.query, req.user);
    return res.status(200).json({
      success: true,
      ...result
    });
  } catch (err) {
    return next(err);
  }
};

const nearbyIssuesHandler = async (req, res, next) => {
  try {
    const result = await issueService.getNearbyIssues(req.validated.query, req.user);
    return res.status(200).json({
      success: true,
      ...result
    });
  } catch (err) {
    return next(err);
  }
};

const getAnalyticsHandler = async (req, res, next) => {
  try {
    const stats = await analyticsService.getIssueStats();
    return res.status(200).json({
      success: true,
      data: stats
    });
  } catch (err) {
    return next(err);
  }
};

const getIssueByIdHandler = async (req, res, next) => {
  try {
    const issue = await issueService.getIssueById(req.validated.params.id, req.user);
    return res.status(200).json({
      success: true,
      data: issue
    });
  } catch (err) {
    return next(err);
  }
};

const createIssueHandler = async (req, res, next) => {
  try {
    const issue = await issueService.createIssue(req.validated.body, req.user);
    return res.status(201).json({
      success: true,
      data: issue
    });
  } catch (err) {
    return next(err);
  }
};

const updateIssueStatusHandler = async (req, res, next) => {
  try {
    const issue = await issueService.updateIssueStatus(
      req.validated.params.id,
      req.validated.body,
      req.user
    );
    return res.status(200).json({
      success: true,
      data: issue
    });
  } catch (err) {
    return next(err);
  }
};

const upvoteIssueHandler = async (req, res, next) => {
  try {
    const result = await issueService.toggleUpvote(
      req.validated.params.id,
      req.user,
      req.validated.body.action
    );
    return res.status(200).json({
      success: true,
      ...result
    });
  } catch (err) {
    return next(err);
  }
};

const deleteIssueHandler = async (req, res, next) => {
  try {
    const deleted = await issueService.deleteIssue(req.validated.params.id, req.user);
    return res.status(200).json({
      success: true,
      message: 'Issue deleted successfully.',
      data: deleted
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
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
};
