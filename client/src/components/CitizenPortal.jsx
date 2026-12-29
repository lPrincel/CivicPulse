import { useState, useEffect, useCallback } from 'react';
import {
  Search,
  Loader2,
  X,
  ExternalLink,
  Trash2,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { fetchIssueById, API_ORIGIN } from '../services/api';
import {
  ISSUE_CATEGORIES,
  ISSUE_URGENCIES,
  ISSUE_STATUSES,
  STATUS_META,
  isIssueOwner,
  getCoordinatesLatLng,
  resolveImageUrl,
  formatRelativeTime
} from '../constants/issues';
import CityMapRadar from './CityMapRadar';
import { ErrorBanner, ConfirmDialog, Pagination, StatusBadge, UrgencyDot, UrgencyBadge } from './Feedback';

function IssueRowSkeleton() {
  return (
    <div className="rounded-lg border border-neutral-200/90 bg-white dark:border-neutral-800/80 dark:bg-neutral-900/40 animate-pulse">
      <div className="p-4 flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <div className="h-5 w-16 rounded-full bg-neutral-200 dark:bg-neutral-800" />
            <div className="h-3.5 w-14 rounded bg-neutral-100 dark:bg-neutral-800/70" />
            <div className="h-3.5 w-12 rounded bg-neutral-100 dark:bg-neutral-800/70" />
          </div>
          <div className="h-4 w-2/3 rounded bg-neutral-200 dark:bg-neutral-800 mt-2.5" />
          <div className="h-3.5 w-full rounded bg-neutral-100 dark:bg-neutral-800/70 mt-2" />
        </div>
      </div>
      <div className="px-4 py-2.5 border-t border-neutral-100 dark:border-neutral-800/70 bg-neutral-50/50 dark:bg-neutral-950/30 rounded-b-lg flex items-center justify-between gap-3">
        <div className="h-3 w-48 rounded bg-neutral-100 dark:bg-neutral-800/70" />
        <div className="h-5 w-20 rounded-md bg-neutral-200 dark:bg-neutral-800" />
      </div>
    </div>
  );
}

function CitizenDetailModal({
  issueId,
  user,
  streamVersion,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
  onClose,
  onNotFound,
  onUpvote,
  onRequestDelete
}) {
  const [issue, setIssue] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [isUpvoting, setIsUpvoting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetchIssueById(issueId, controller.signal)
      .then((data) => {
        setIssue(data);
        setError('');
      })
      .catch((err) => {
        if (err.code === 'CANCELED') return;
        if (err.status === 404) {
          setIssue(null);
          if (onNotFound) onNotFound();
          return;
        }
        setError(err.message || 'Could not load issue details.');
      })
      .finally(() => {
        setIsLoading(false);
      });

    return () => controller.abort();
  }, [issueId, streamVersion, onNotFound]);

  const handleUpvoteClick = async () => {
    if (!issue) return;
    setIsUpvoting(true);
    try {
      const res = await onUpvote(issue._id);
      if (res?.data) {
        setIssue((prev) =>
          prev
            ? {
                ...prev,
                upvotes: res.data.upvotes,
                urgency: res.data.urgency,
                isEscalated: res.data.isEscalated,
                hasUpvoted: res.hasUpvoted
              }
            : prev
        );
      }
    } finally {
      setIsUpvoting(false);
    }
  };

  const isOwner = issue ? isIssueOwner(issue, user) : false;
  const isClosed = issue ? issue.status === 'RESOLVED' || issue.status === 'REJECTED' : false;
  const coords = issue ? getCoordinatesLatLng(issue) : null;
  const imgSrc = issue ? resolveImageUrl(issue.imageUrl, API_ORIGIN) : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/75 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={issue ? 'citizen-detail-title' : undefined}
        aria-label={!issue ? 'Issue details' : undefined}
        className="w-full max-w-2xl max-h-[86vh] flex flex-col overflow-hidden bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Pinned Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 px-6 py-4 border-b border-neutral-200 dark:border-neutral-800">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            {issue ? (
              <>
                <StatusBadge status={issue.status} />
                <UrgencyBadge urgency={issue.urgency} />
                {issue.isEscalated && (
                  <span className="px-2 py-0.5 rounded-full border border-amber-200 bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900/60 text-[11px] font-medium">
                    Escalated
                  </span>
                )}
              </>
            ) : (
              <span className="text-xs font-medium text-neutral-500">Issue Details</span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="inline-flex items-center rounded-md border border-neutral-200 dark:border-neutral-700 overflow-hidden mr-1">
              <button
                type="button"
                onClick={onPrev}
                disabled={!hasPrev}
                aria-label="Previous issue"
                className="p-1.5 text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:text-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onNext}
                disabled={!hasNext}
                aria-label="Next issue"
                className="p-1.5 border-l border-neutral-200 dark:border-neutral-700 text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:text-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {isOwner && (
              <button
                type="button"
                onClick={() => onRequestDelete(issue)}
                className="px-2.5 py-1 rounded-md border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-950/60 text-xs font-medium text-red-600 dark:text-red-400 inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close details"
              className="p-1.5 text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 dark:hover:text-neutral-100 dark:hover:bg-neutral-800 rounded-md cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {isLoading ? (
            <div className="py-16 flex items-center justify-center gap-2 text-xs text-neutral-500">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Loading details…</span>
            </div>
          ) : error ? (
            <ErrorBanner title="Failed to load issue" message={error} />
          ) : issue ? (
            <>
              <div className="space-y-4">
                <h2
                  id="citizen-detail-title"
                  className="text-lg font-semibold text-neutral-900 dark:text-neutral-100 leading-snug"
                >
                  {issue.title}
                </h2>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-xs tabular-nums">
                  <div className="space-y-0.5 min-w-0">
                    <dt className="text-neutral-500">Location</dt>
                    <dd className="text-neutral-800 dark:text-neutral-200 leading-snug break-words">
                      {issue.address}
                    </dd>
                  </div>
                  <div className="space-y-0.5 min-w-0">
                    <dt className="text-neutral-500">Coordinates</dt>
                    <dd className="text-neutral-800 dark:text-neutral-200">
                      {coords ? `${coords[0].toFixed(5)}, ${coords[1].toFixed(5)}` : '—'}
                    </dd>
                  </div>
                  <div className="space-y-0.5 min-w-0">
                    <dt className="text-neutral-500">Reported by</dt>
                    <dd className="text-neutral-800 dark:text-neutral-200">
                      {issue.reporterName} · {formatRelativeTime(issue.createdAt)}
                    </dd>
                  </div>
                  <div className="space-y-0.5 min-w-0">
                    <dt className="text-neutral-500">Category / Upvotes</dt>
                    <dd className="text-neutral-800 dark:text-neutral-200">
                      {issue.category} · ▲ {issue.upvotes ?? 0}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="space-y-1.5">
                <h3 className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  Description
                </h3>
                <p className="text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed whitespace-pre-wrap">
                  {issue.description}
                </p>
              </div>

              {imgSrc && (
                <a
                  href={imgSrc}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group block relative rounded-lg overflow-hidden border border-neutral-200 dark:border-neutral-700"
                >
                  <img
                    src={imgSrc}
                    alt={issue.title}
                    className="w-full max-h-64 object-cover"
                  />
                  <span className="absolute bottom-2 right-2 px-2 py-1 rounded bg-neutral-900/80 text-white text-[11px] font-medium inline-flex items-center gap-1 opacity-90 group-hover:opacity-100">
                    <ExternalLink className="w-3 h-3" />
                    Open photo
                  </span>
                </a>
              )}

              <div className="flex items-center gap-3 pt-4 border-t border-neutral-200 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={handleUpvoteClick}
                  disabled={isClosed || isUpvoting}
                  title={
                    !user
                      ? 'Sign in to upvote'
                      : isClosed
                      ? 'Closed issues cannot be upvoted'
                      : issue.hasUpvoted
                      ? 'Remove upvote'
                      : 'Upvote this issue'
                  }
                  className={`px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 border cursor-pointer tabular-nums disabled:opacity-45 disabled:cursor-not-allowed transition-colors ${
                    issue.hasUpvoted
                      ? 'bg-neutral-900 text-white border-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 dark:border-neutral-100'
                      : 'bg-white text-neutral-700 border-neutral-300 hover:bg-neutral-50 dark:bg-neutral-900 dark:text-neutral-300 dark:border-neutral-700 dark:hover:bg-neutral-800'
                  }`}
                >
                  {isUpvoting && <Loader2 className="w-3 h-3 animate-spin" />}
                  <span>{issue.hasUpvoted ? 'Upvoted' : 'Upvote'}</span>
                  <span>▲ {issue.upvotes ?? 0}</span>
                </button>
              </div>

              <div className="space-y-3 pt-4 border-t border-neutral-200 dark:border-neutral-800">
                <h3 className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  Status Updates
                </h3>

                {(issue.statusHistory || []).length === 0 ? (
                  <p className="text-xs text-neutral-500">No status updates recorded yet.</p>
                ) : (
                  <ol className="space-y-3 border-l border-neutral-200 dark:border-neutral-700 pl-4 ml-1">
                    {issue.statusHistory.map((entry, idx) => (
                      <li key={`${entry.timestamp}-${idx}`} className="relative space-y-0.5">
                        <span className="absolute -left-[20.5px] top-1.5 w-2 h-2 rounded-full bg-neutral-400 dark:bg-neutral-500" />
                        <div className="flex flex-wrap items-center gap-x-2 text-xs tabular-nums">
                          <span className="font-medium text-neutral-900 dark:text-neutral-100">
                            {entry.from
                              ? `${STATUS_META[entry.from]?.label || entry.from} → `
                              : 'Reported as '}
                            {STATUS_META[entry.to]?.label || entry.to}
                          </span>
                          <span className="text-neutral-400">
                            {new Date(entry.timestamp).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-xs text-neutral-500 dark:text-neutral-400">
                          {entry.updatedBy?.name || 'System'}
                          {entry.updatedBy?.role ? ` (${entry.updatedBy.role})` : ''}
                        </p>
                        {entry.note && (
                          <p className="text-xs text-neutral-700 dark:text-neutral-300 bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700 rounded-md px-2.5 py-1.5 mt-1">
                            {entry.note}
                          </p>
                        )}
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function CitizenIssueRow({ issue, user, onOpen, onUpvote, onRequestDelete, isBusy }) {
  const isOwner = isIssueOwner(issue, user);
  const isClosed = issue.status === 'RESOLVED' || issue.status === 'REJECTED';
  const imgSrc = resolveImageUrl(issue.imageUrl, API_ORIGIN);

  return (
    <article
      onClick={() => onOpen(issue._id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(issue._id);
        }
      }}
      tabIndex={0}
      role="button"
      className="group rounded-lg border border-neutral-200/90 bg-white dark:border-neutral-800/80 dark:bg-neutral-900/40 transition-colors cursor-pointer hover:border-neutral-300 dark:hover:border-neutral-700 focus:outline-none focus-visible:ring-1 focus-visible:ring-neutral-400 dark:focus-visible:ring-neutral-600"
    >
      {/* Main Content Area */}
      <div className="p-4 flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <StatusBadge status={issue.status} />
            <span className="inline-flex items-center gap-1 text-neutral-600 dark:text-neutral-300">
              <UrgencyDot urgency={issue.urgency} />
              {issue.urgency}
            </span>
            <span className="text-neutral-500">{issue.category}</span>
            {issue.triageStatus === 'PENDING' && (
              <span className="text-neutral-400">· Triaging…</span>
            )}
          </div>

          <h3 className="mt-2 text-[15px] font-semibold leading-snug text-neutral-900 dark:text-neutral-100 group-hover:text-black dark:group-hover:text-white transition-colors">
            {issue.title}
          </h3>

          <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400 line-clamp-2 leading-relaxed">
            {issue.description}
          </p>
        </div>

        {imgSrc && (
          <img
            src={imgSrc}
            alt={issue.title}
            className="h-16 w-16 sm:h-18 sm:w-18 shrink-0 rounded-md object-cover border border-neutral-200 dark:border-neutral-800"
          />
        )}
      </div>

      {/* Subtle Card Footer */}
      <div className="px-4 py-2.5 border-t border-neutral-100 dark:border-neutral-800/70 bg-neutral-50/50 dark:bg-neutral-950/30 rounded-b-lg flex items-center justify-between gap-3">
        <div className="min-w-0 flex items-center gap-1.5 text-xs text-neutral-500 tabular-nums">
          <span className="truncate">{issue.address}</span>
          <span aria-hidden="true" className="shrink-0">·</span>
          <span className="shrink-0">{formatRelativeTime(issue.createdAt)}</span>
        </div>

        <div className="shrink-0 flex items-center gap-2">
          {isOwner && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRequestDelete(issue);
              }}
              disabled={isBusy}
              aria-label={`Delete ${issue.title}`}
              className="px-2 py-0.5 rounded-md border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-950/60 text-xs font-medium text-red-600 dark:text-red-400 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 transition-colors"
            >
              <Trash2 className="w-3 h-3" />
              <span>Delete</span>
            </button>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onUpvote(issue._id);
            }}
            disabled={isClosed || isBusy}
            title={
              !user
                ? 'Sign in to upvote'
                : isClosed
                ? 'Closed issues cannot be upvoted'
                : issue.hasUpvoted
                ? 'Remove upvote'
                : 'Upvote this issue'
            }
            className={`px-2 py-0.5 rounded-md text-xs font-medium inline-flex items-center gap-1 border cursor-pointer tabular-nums disabled:opacity-45 disabled:cursor-not-allowed transition-colors ${
              issue.hasUpvoted
                ? 'bg-neutral-900 text-white border-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 dark:border-neutral-100'
                : 'bg-white text-neutral-700 border-neutral-300 hover:bg-neutral-50 dark:bg-neutral-900 dark:text-neutral-300 dark:border-neutral-700 dark:hover:bg-neutral-800'
            }`}
          >
            {isBusy && <Loader2 className="w-3 h-3 animate-spin" />}
            <span>{issue.hasUpvoted ? 'Upvoted' : 'Upvote'} ▲ {issue.upvotes ?? 0}</span>
          </button>

          <span className="hidden sm:inline text-xs font-medium text-neutral-400 group-hover:text-neutral-700 dark:group-hover:text-neutral-200 transition-colors">
            Details →
          </span>
        </div>
      </div>
    </article>
  );
}

export default function CitizenPortal({
  issues,
  pagination,
  stats,
  filters,
  updateFilters,
  resetFilters,
  setPage,
  isLoading,
  error,
  onRefresh,
  streamVersion,
  viewMode: controlledViewMode,
  onViewModeChange,
  selectedIssueId: controlledSelectedIssueId,
  onSelectIssueId,
  onOpenReportModal,
  onRequireAuth,
  onUpvote,
  onDeleteIssue,
  user
}) {
  const [localViewMode, setLocalViewMode] = useState('feed'); // 'feed' | 'map'
  const [searchInput, setSearchInput] = useState(filters.search || '');
  const [busyIssueId, setBusyIssueId] = useState(null);
  const [localDetailIssueId, setLocalDetailIssueId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const viewMode = controlledViewMode ?? localViewMode;
  const setViewMode = (mode) => {
    if (onViewModeChange) onViewModeChange(mode);
    else setLocalViewMode(mode);
  };

  const detailIssueId = controlledSelectedIssueId !== undefined ? controlledSelectedIssueId : localDetailIssueId;
  const setDetailIssueId = useCallback(
    (id) => {
      if (onSelectIssueId) onSelectIssueId(id);
      else setLocalDetailIssueId(id);
    },
    [onSelectIssueId]
  );

  // Lock background scroll while detail modal is open
  useEffect(() => {
    if (!detailIssueId) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [detailIssueId]);

  // Close modal on Escape unless ConfirmDialog is open on top
  useEffect(() => {
    if (!detailIssueId || deleteTarget) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setDetailIssueId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [detailIssueId, deleteTarget, setDetailIssueId]);

  const handleDetailNotFound = useCallback(() => {
    setDetailIssueId(null);
  }, [setDetailIssueId]);

  const detailIndex = detailIssueId
    ? issues.findIndex((item) => item._id === detailIssueId)
    : -1;
  const prevIssueId = detailIndex > 0 ? issues[detailIndex - 1]._id : null;
  const nextIssueId =
    detailIndex >= 0 && detailIndex < issues.length - 1 ? issues[detailIndex + 1]._id : null;

  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput.trim() !== (filters.search || '')) {
        updateFilters({ search: searchInput.trim() });
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput, filters.search, updateFilters]);

  const hasActiveFilters = Boolean(
    filters.mine ||
      filters.category !== 'All' ||
      filters.urgency !== 'All' ||
      filters.status !== 'All' ||
      filters.search
  );

  const handleReset = () => {
    setSearchInput('');
    resetFilters();
  };

  const handleUpvote = async (issueId) => {
    if (!user) {
      if (onRequireAuth) onRequireAuth('Please sign in to upvote an issue.');
      return null;
    }
    setBusyIssueId(issueId);
    try {
      return await onUpvote(issueId);
    } finally {
      setBusyIssueId(null);
    }
  };

  const handleAllIssuesClick = () => {
    updateFilters({ mine: false });
    if (viewMode !== 'feed') setViewMode('feed');
  };

  const handleMyReportsClick = () => {
    if (!user) {
      if (onRequireAuth) onRequireAuth('Please sign in to view your reports.');
      return;
    }
    updateFilters({ mine: true });
    if (viewMode !== 'feed') setViewMode('feed');
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await onDeleteIssue(deleteTarget._id);
      if (detailIssueId === deleteTarget._id) {
        setDetailIssueId(null);
      }
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const containerWidth = viewMode === 'map' ? 'max-w-5xl' : 'max-w-4xl';

  return (
    <div className={`${containerWidth} mx-auto space-y-4 pb-12`}>
      {/* Header Row */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-baseline gap-2.5">
          <h1 className="text-xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
            Issues
          </h1>
          <span className="text-xs text-neutral-500 tabular-nums">
            {stats.total ?? pagination.total ?? 0} total
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenReportModal}
          className="px-3.5 py-1.5 rounded-md bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-100 text-white dark:text-neutral-900 text-sm font-medium cursor-pointer"
        >
          Report Issue
        </button>
      </div>

      {/* Row 1: Monochrome tab strip + List | Map toggle */}
      <div className="flex items-center justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800">
        <div className="flex items-center gap-5">
          <button
            type="button"
            onClick={handleAllIssuesClick}
            className={`pb-2.5 -mb-px text-sm font-medium border-b-2 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 dark:focus-visible:ring-neutral-600 rounded-t-sm ${
              viewMode === 'feed' && !filters.mine
                ? 'border-neutral-900 text-neutral-900 dark:border-neutral-100 dark:text-neutral-100'
                : 'border-transparent text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-neutral-200'
            }`}
          >
            All Issues
          </button>
          {user && (
            <button
              type="button"
              onClick={handleMyReportsClick}
              className={`pb-2.5 -mb-px text-sm font-medium border-b-2 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 dark:focus-visible:ring-neutral-600 rounded-t-sm ${
                viewMode === 'feed' && filters.mine
                  ? 'border-neutral-900 text-neutral-900 dark:border-neutral-100 dark:text-neutral-100'
                  : 'border-transparent text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-neutral-200'
              }`}
            >
              My Reports
            </button>
          )}
        </div>

        <div className="mb-2 inline-flex rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 overflow-hidden shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('feed')}
            className={`px-2.5 py-1 text-xs font-medium cursor-pointer ${
              viewMode === 'feed'
                ? 'bg-neutral-100 text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100'
                : 'text-neutral-500 hover:text-neutral-800 dark:text-neutral-400'
            }`}
          >
            List
          </button>
          <button
            type="button"
            onClick={() => setViewMode('map')}
            className={`px-2.5 py-1 text-xs font-medium border-l border-neutral-300 dark:border-neutral-700 cursor-pointer ${
              viewMode === 'map'
                ? 'bg-neutral-100 text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100'
                : 'text-neutral-500 hover:text-neutral-800 dark:text-neutral-400'
            }`}
          >
            Map
          </button>
        </div>
      </div>

      {/* Row 2: Filter bar (search applies to list view only; map filters by category/status/urgency) */}
      <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
        {viewMode === 'feed' && (
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search issues…"
              aria-label="Search issues"
              className="w-full pl-8 pr-2.5 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>
        )}

        <select
          value={filters.category}
          onChange={(e) => updateFilters({ category: e.target.value })}
          aria-label="Filter by category"
          className="px-2.5 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs text-neutral-700 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 cursor-pointer"
        >
          <option value="All">Category: All</option>
          {ISSUE_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <select
          value={filters.status}
          onChange={(e) => updateFilters({ status: e.target.value })}
          aria-label="Filter by status"
          className="px-2.5 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs text-neutral-700 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 cursor-pointer"
        >
          <option value="All">Status: All</option>
          {ISSUE_STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_META[s].label}
            </option>
          ))}
        </select>

        <select
          value={filters.urgency}
          onChange={(e) => updateFilters({ urgency: e.target.value })}
          aria-label="Filter by urgency"
          className="px-2.5 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs text-neutral-700 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 cursor-pointer"
        >
          <option value="All">Urgency: All</option>
          {ISSUE_URGENCIES.map((urg) => (
            <option key={urg} value={urg}>
              {urg}
            </option>
          ))}
        </select>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={handleReset}
            className="px-2 py-1.5 text-xs font-medium text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100 shrink-0 cursor-pointer"
          >
            Reset
          </button>
        )}
      </div>

      {error && (
        <ErrorBanner title="Could not load issues" message={error} onRetry={onRefresh} />
      )}

      {viewMode === 'map' ? (
        <CityMapRadar
          categoryFilter={filters.category}
          urgencyFilter={filters.urgency}
          statusFilter={filters.status}
          streamVersion={streamVersion}
        />
      ) : (
        <div className="space-y-3">
          {isLoading ? (
            <div className="space-y-2.5">
              <IssueRowSkeleton />
              <IssueRowSkeleton />
              <IssueRowSkeleton />
            </div>
          ) : issues.length === 0 ? (
            error ? null : (
            <div className="py-12 px-4 text-center bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg space-y-2.5">
              <p className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
                {filters.mine
                  ? "You haven't reported any issues yet."
                  : 'No issues match your current filters.'}
              </p>
              <div className="flex items-center justify-center gap-2">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={handleReset}
                    className="px-3 py-1.5 rounded-md bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-xs font-medium text-neutral-700 dark:text-neutral-300 cursor-pointer"
                  >
                    Reset filters
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenReportModal}
                  className="px-3 py-1.5 rounded-md bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-medium cursor-pointer"
                >
                  Report Issue
                </button>
              </div>
            </div>
            )
          ) : (
            <>
              <div className="space-y-2.5">
                {issues.map((issue) => (
                  <CitizenIssueRow
                    key={issue._id}
                    issue={issue}
                    user={user}
                    isBusy={busyIssueId === issue._id}
                    onOpen={setDetailIssueId}
                    onUpvote={handleUpvote}
                    onRequestDelete={setDeleteTarget}
                  />
                ))}
              </div>
              <Pagination
                pagination={pagination}
                onPageChange={setPage}
                isLoading={isLoading}
              />
            </>
          )}
        </div>
      )}

      {detailIssueId && (
        <CitizenDetailModal
          key={detailIssueId}
          issueId={detailIssueId}
          user={user}
          streamVersion={streamVersion}
          hasPrev={Boolean(prevIssueId)}
          hasNext={Boolean(nextIssueId)}
          onPrev={() => prevIssueId && setDetailIssueId(prevIssueId)}
          onNext={() => nextIssueId && setDetailIssueId(nextIssueId)}
          onClose={() => setDetailIssueId(null)}
          onNotFound={handleDetailNotFound}
          onUpvote={handleUpvote}
          onRequestDelete={setDeleteTarget}
        />
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Delete issue"
        message={`Permanently delete "${deleteTarget?.title || ''}"? This cannot be undone.`}
        confirmLabel="Delete"
        isBusy={isDeleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
