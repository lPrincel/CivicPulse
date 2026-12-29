import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Search,
  RefreshCw,
  X,
  Loader2,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Trash2
} from 'lucide-react';
import { fetchIssueById, API_ORIGIN } from '../services/api';
import {
  ISSUE_CATEGORIES,
  ISSUE_URGENCIES,
  STATUS_META,
  ALLOWED_TRANSITIONS,
  getCoordinatesLatLng,
  resolveImageUrl,
  formatRelativeTime
} from '../constants/issues';
import CityMapRadar from './CityMapRadar';
import {
  ErrorBanner,
  ConfirmDialog,
  Pagination,
  StatusBadge,
  UrgencyBadge,
  UrgencyDot
} from './Feedback';

const NEXT_STEP_LABEL = {
  IN_PROGRESS: 'Start Work',
  RESOLVED: 'Mark Resolved'
};

const TRIAGE_LABEL = {
  gemini: 'Gemini AI',
  fallback: 'Rule-based',
  manual: 'Manual'
};

function IssueDetailModal({
  issueId,
  refreshSignal,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
  onStatusChange,
  onRequestDelete,
  onNotFound,
  onClose
}) {
  const [issue, setIssue] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [noteError, setNoteError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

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
        setError(err.message || 'Failed to load issue details.');
      })
      .finally(() => {
        setIsLoading(false);
      });

    return () => controller.abort();
  }, [issueId, refreshSignal, onNotFound]);

  const handleTransition = async (nextStatus) => {
    if (!issue) return;
    const trimmed = note.trim();
    if (nextStatus === 'REJECTED' && trimmed.length === 0) {
      setNoteError('Please enter a reason before rejecting this issue.');
      return;
    }

    setNoteError('');
    setIsSubmitting(true);
    setError('');
    try {
      const updated = await onStatusChange(issue._id, nextStatus, trimmed);
      if (updated) {
        setIssue(updated);
      }
      setNote('');
    } catch (err) {
      setError(err.message || 'Status update failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const allowedNext = issue ? ALLOWED_TRANSITIONS[issue.status] || [] : [];
  const primaryNext = allowedNext.find((s) => s !== 'REJECTED') || null;
  const canReject = allowedNext.includes('REJECTED');
  const coords = issue ? getCoordinatesLatLng(issue) : null;
  const imgSrc = issue ? resolveImageUrl(issue.imageUrl, API_ORIGIN) : '';
  const showAiSummary =
    issue &&
    issue.triageSource === 'gemini' &&
    Boolean(issue.aiSummary) &&
    issue.aiSummary.trim().toLowerCase() !== (issue.description || '').trim().toLowerCase();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/75 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Issue details"
        className="w-full max-w-2xl max-h-[86vh] flex flex-col overflow-hidden bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Pinned Modal Header */}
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
              <span className="text-xs font-medium text-neutral-500">Issue details</span>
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

            {issue && (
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
              aria-label="Close modal"
              className="p-1.5 text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 dark:hover:text-neutral-100 dark:hover:bg-neutral-800 rounded-md cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Modal Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {isLoading ? (
            <div className="py-16 flex items-center justify-center gap-2 text-xs text-neutral-500">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Loading issue…</span>
            </div>
          ) : error && !issue ? (
            <ErrorBanner title="Could not load issue" message={error} />
          ) : issue ? (
            <>
              {error && <ErrorBanner title="Action failed" message={error} />}

              {/* Title & triage source */}
              <div className="space-y-1">
                <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100 leading-snug">
                  {issue.title}
                </h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Triage: {TRIAGE_LABEL[issue.triageSource] || 'Rule-based'}
                  {issue.triageStatus === 'PENDING' ? ' (pending)' : ''}
                </p>
              </div>

              {/* 2-column metadata grid */}
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-xs tabular-nums pt-1">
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
                  <dt className="text-neutral-500">Reporter</dt>
                  <dd className="text-neutral-800 dark:text-neutral-200 break-words">
                    {issue.reporterName}
                    {issue.reporterEmail ? (
                      <span className="block text-neutral-500 dark:text-neutral-400 truncate">
                        {issue.reporterEmail}
                      </span>
                    ) : null}
                  </dd>
                </div>
                <div className="space-y-0.5 min-w-0">
                  <dt className="text-neutral-500">Category / Upvotes</dt>
                  <dd className="text-neutral-800 dark:text-neutral-200">
                    {issue.category} · ▲ {issue.upvotes ?? 0}
                  </dd>
                </div>
              </dl>

              {/* Description */}
              <div className="space-y-1.5">
                <h3 className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  Description
                </h3>
                <p className="text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed whitespace-pre-wrap">
                  {issue.description}
                </p>
              </div>

              {/* Optional Gemini-only summary */}
              {showAiSummary && (
                <div className="rounded-md bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-700 px-3 py-2.5 space-y-0.5">
                  <p className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                    AI Summary
                  </p>
                  <p className="text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed">
                    {issue.aiSummary}
                  </p>
                </div>
              )}

              {/* Optional Photo */}
              {imgSrc && (
                <a
                  href={imgSrc}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group block relative rounded-lg overflow-hidden border border-neutral-200 dark:border-neutral-700"
                >
                  <img src={imgSrc} alt={issue.title} className="w-full max-h-64 object-cover" />
                  <span className="absolute bottom-2 right-2 px-2 py-1 rounded bg-neutral-900/80 text-white text-[11px] font-medium inline-flex items-center gap-1 opacity-90 group-hover:opacity-100">
                    <ExternalLink className="w-3 h-3" />
                    Open photo
                  </span>
                </a>
              )}

              {/* Dispatch Action */}
              <div className="rounded-lg bg-neutral-50/80 dark:bg-neutral-800/40 border border-neutral-200 dark:border-neutral-800 p-4 space-y-3">
                <h3 className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  Dispatch Action
                </h3>

                {allowedNext.length === 0 ? (
                  <span className="inline-flex items-center px-2.5 py-1 rounded-md border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-medium text-neutral-600 dark:text-neutral-400">
                    Closed · Terminal state
                  </span>
                ) : (
                  <div className="space-y-2.5">
                    <textarea
                      rows={2}
                      maxLength={500}
                      value={note}
                      onChange={(e) => {
                        setNote(e.target.value);
                        if (noteError) setNoteError('');
                      }}
                      placeholder="Add dispatch or rejection note..."
                      aria-label="Dispatch or rejection note"
                      className="w-full px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-xs text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 focus:outline-none focus:border-neutral-500 focus:ring-1 focus:ring-neutral-500 resize-none"
                    />

                    {noteError && (
                      <p className="text-xs text-red-600 dark:text-red-400">{noteError}</p>
                    )}

                    <div className="flex items-center gap-2">
                      {primaryNext && (
                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={() => handleTransition(primaryNext)}
                          className="flex-1 px-3 py-2 rounded-md bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                        >
                          {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                          <span>{NEXT_STEP_LABEL[primaryNext] || STATUS_META[primaryNext]?.label}</span>
                        </button>
                      )}

                      {canReject && (
                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={() => handleTransition('REJECTED')}
                          className="px-3.5 py-2 rounded-md bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300 text-xs font-medium cursor-pointer disabled:opacity-60"
                        >
                          Reject
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Audit Timeline */}
              <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 space-y-3">
                <h3 className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  Audit Timeline
                </h3>

                {(issue.statusHistory || []).length === 0 ? (
                  <p className="text-xs text-neutral-500">No history entries.</p>
                ) : (
                  <ol className="space-y-3 border-l border-neutral-200 dark:border-neutral-700 pl-4 ml-1">
                    {issue.statusHistory.map((entry, idx) => (
                      <li key={`${entry.timestamp}-${idx}`} className="relative space-y-0.5">
                        <span className="absolute -left-[20.5px] top-1.5 w-2 h-2 rounded-full bg-neutral-400 dark:bg-neutral-500" />
                        <div className="flex flex-wrap items-center gap-x-2 text-xs tabular-nums">
                          <span className="font-medium text-neutral-900 dark:text-neutral-100">
                            {entry.from
                              ? `${STATUS_META[entry.from]?.label || entry.from} → `
                              : 'Created as '}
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

export default function AdminDashboard({
  issues,
  pagination,
  stats,
  filters,
  updateFilters,
  setPage,
  isLoading,
  error,
  onRefresh,
  streamVersion,
  onStatusChange,
  onDeleteIssue
}) {
  const [viewMode, setViewMode] = useState('queue'); // 'queue' | 'map'
  const [searchInput, setSearchInput] = useState(filters.search || '');
  const [selectedIssueId, setSelectedIssueId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [actionError, setActionError] = useState('');

  // Default to OPEN tab once on mount so admins land directly on active work
  const initializedRef = useRef(false);
  useEffect(() => {
    if (!initializedRef.current) {
      initializedRef.current = true;
      if (filters.status === 'All') {
        updateFilters({ status: 'OPEN' });
      }
    }
  }, [filters.status, updateFilters]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput.trim() !== (filters.search || '')) {
        updateFilters({ search: searchInput.trim() });
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput, filters.search, updateFilters]);

  // Lock background scroll while the issue modal is open
  useEffect(() => {
    if (!selectedIssueId) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [selectedIssueId]);

  // Close modal on Escape unless ConfirmDialog is open on top
  useEffect(() => {
    if (!selectedIssueId || deleteTarget) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setSelectedIssueId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedIssueId, deleteTarget]);

  const currentIndex = selectedIssueId
    ? issues.findIndex((item) => item._id === selectedIssueId)
    : -1;
  const prevIssueId = currentIndex > 0 ? issues[currentIndex - 1]._id : null;
  const nextIssueId =
    currentIndex >= 0 && currentIndex < issues.length - 1
      ? issues[currentIndex + 1]._id
      : currentIndex === -1 && issues.length > 0
        ? issues[0]._id
        : null;

  const hasActiveFilters = Boolean(
    filters.category !== 'All' || filters.urgency !== 'All' || filters.search
  );

  const handleReset = () => {
    setSearchInput('');
    updateFilters({
      category: 'All',
      urgency: 'All',
      search: '',
      sortBy: 'createdAt',
      sortOrder: 'desc'
    });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setActionError('');
    try {
      await onDeleteIssue(deleteTarget._id);
      if (selectedIssueId === deleteTarget._id) {
        setSelectedIssueId(null);
      }
      setDeleteTarget(null);
    } catch (err) {
      setActionError(err.message || 'Failed to delete issue.');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleModalNotFound = useCallback(() => {
    setSelectedIssueId(null);
  }, []);

  const statusTabs = [
    { key: 'OPEN', label: 'Open', count: stats.open ?? 0 },
    { key: 'IN_PROGRESS', label: 'In Progress', count: stats.inProgress ?? 0 },
    { key: 'RESOLVED', label: 'Resolved', count: stats.resolved ?? 0 },
    { key: 'REJECTED', label: 'Rejected', count: stats.rejected ?? 0 },
    { key: 'All', label: 'All', count: stats.total ?? 0 }
  ];

  const urgentCount = stats.urgentOpen ?? 0;
  const containerWidth = viewMode === 'map' ? 'max-w-6xl' : 'max-w-4xl';

  return (
    <div className={`${containerWidth} mx-auto px-4 sm:px-6 py-6 space-y-5`}>
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <h1 className="text-xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
            Dispatch Queue
          </h1>
          {urgentCount > 0 && (
            <span className="px-2 py-0.5 rounded-full border border-red-200 bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300 dark:border-red-900/60 text-[11px] font-medium tabular-nums">
              {urgentCount} urgent
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="inline-flex rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 overflow-hidden">
            <button
              type="button"
              onClick={() => setViewMode('queue')}
              className={`px-3 py-1.5 text-xs font-medium cursor-pointer ${
                viewMode === 'queue'
                  ? 'bg-neutral-100 text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100'
                  : 'text-neutral-500 hover:text-neutral-800 dark:text-neutral-400'
              }`}
            >
              Queue
            </button>
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`px-3 py-1.5 text-xs font-medium border-l border-neutral-300 dark:border-neutral-700 cursor-pointer ${
                viewMode === 'map'
                  ? 'bg-neutral-100 text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100'
                  : 'text-neutral-500 hover:text-neutral-800 dark:text-neutral-400'
              }`}
            >
              Map
            </button>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="px-3 py-1.5 rounded-md bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-xs font-medium text-neutral-700 dark:text-neutral-300 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Status Tabs (no negative margins, zero vertical scrollbar) */}
      <div className="flex items-center gap-6 overflow-x-auto overflow-y-hidden border-b border-neutral-200 dark:border-neutral-800">
        {statusTabs.map((tab) => {
          const isActive = filters.status === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => updateFilters({ status: tab.key })}
              className={`pb-2.5 text-sm font-medium border-b-2 whitespace-nowrap inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer ${
                isActive
                  ? 'border-neutral-900 text-neutral-900 dark:border-neutral-100 dark:text-neutral-100'
                  : 'border-transparent text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-neutral-200'
              }`}
            >
              <span>{tab.label}</span>
              <span className="text-xs text-neutral-400 tabular-nums">{tab.count}</span>
            </button>
          );
        })}
      </div>

      {/* Filter Row */}
      <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-2.5" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search title, description, address…"
            aria-label="Search issues"
            className="w-full pl-8 pr-2.5 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          />
        </div>

        <select
          value={filters.category}
          onChange={(e) => updateFilters({ category: e.target.value })}
          aria-label="Filter by category"
          className="px-2.5 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs text-neutral-700 dark:text-neutral-200 cursor-pointer"
        >
          <option value="All">Category: All</option>
          {ISSUE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={filters.urgency}
          onChange={(e) => updateFilters({ urgency: e.target.value })}
          aria-label="Filter by urgency"
          className="px-2.5 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs text-neutral-700 dark:text-neutral-200 cursor-pointer"
        >
          <option value="All">Urgency: All</option>
          {ISSUE_URGENCIES.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </select>

        <select
          value={filters.sortBy}
          onChange={(e) => updateFilters({ sortBy: e.target.value, sortOrder: 'desc' })}
          aria-label="Sort issues"
          className="px-2.5 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs text-neutral-700 dark:text-neutral-200 cursor-pointer"
        >
          <option value="createdAt">Sort: Newest</option>
          <option value="urgency">Sort: Urgency</option>
          <option value="upvotes">Sort: Upvotes</option>
          <option value="updatedAt">Sort: Updated</option>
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

      {error && <ErrorBanner title="Failed to load queue" message={error} onRetry={onRefresh} />}
      {actionError && <ErrorBanner title="Action failed" message={actionError} />}

      {viewMode === 'map' ? (
        <CityMapRadar
          categoryFilter={filters.category}
          urgencyFilter={filters.urgency}
          statusFilter={filters.status}
          streamVersion={streamVersion}
          mapHeightClass="h-[calc(100vh-220px)] min-h-[520px]"
        />
      ) : (
        <div className="space-y-3">
          {isLoading ? (
            <div className="space-y-2.5">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="rounded-lg border border-neutral-200/90 bg-white dark:border-neutral-800/80 dark:bg-neutral-900/40 animate-pulse"
                >
                  <div className="p-4 space-y-2">
                    <div className="flex items-center gap-2">
                      <div className="h-5 w-16 rounded-full bg-neutral-200 dark:bg-neutral-800" />
                      <div className="h-3.5 w-14 rounded bg-neutral-100 dark:bg-neutral-800/70" />
                      <div className="h-3.5 w-12 rounded bg-neutral-100 dark:bg-neutral-800/70" />
                    </div>
                    <div className="h-4 w-2/3 rounded bg-neutral-200 dark:bg-neutral-800" />
                    <div className="h-3.5 w-full rounded bg-neutral-100 dark:bg-neutral-800/70" />
                  </div>
                  <div className="px-4 py-2.5 border-t border-neutral-100 dark:border-neutral-800/70 bg-neutral-50/50 dark:bg-neutral-950/30 rounded-b-lg flex items-center justify-between gap-3">
                    <div className="h-3 w-48 rounded bg-neutral-100 dark:bg-neutral-800/70" />
                    <div className="h-3.5 w-16 rounded bg-neutral-200 dark:bg-neutral-800" />
                  </div>
                </div>
              ))}
            </div>
          ) : issues.length === 0 ? (
            error ? null : (
              <div className="py-12 px-4 text-center bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg text-sm text-neutral-500">
                No issues in this view.
              </div>
            )
          ) : (
            <>
              <div className="space-y-2.5">
                {issues.map((issue) => {
                  const imgSrc = resolveImageUrl(issue.imageUrl, API_ORIGIN);

                  return (
                    <article
                      key={issue._id}
                      onClick={() => setSelectedIssueId(issue._id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedIssueId(issue._id);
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
                            {issue.triageSource === 'gemini' && (
                              <span className="text-[11px] font-medium text-neutral-600 dark:text-neutral-300">
                                · AI
                              </span>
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

                        <div className="shrink-0 flex items-center gap-3">
                          <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400 tabular-nums">
                            ▲ {issue.upvotes ?? 0}
                          </span>
                          <span className="hidden sm:inline text-xs font-medium text-neutral-400 group-hover:text-neutral-700 dark:group-hover:text-neutral-200 transition-colors">
                            Inspect →
                          </span>
                        </div>
                      </div>
                    </article>
                  );
                })}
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

      {/* Centered Focus Modal */}
      {selectedIssueId && (
        <IssueDetailModal
          key={selectedIssueId}
          issueId={selectedIssueId}
          refreshSignal={streamVersion}
          hasPrev={Boolean(prevIssueId)}
          hasNext={Boolean(nextIssueId)}
          onPrev={() => prevIssueId && setSelectedIssueId(prevIssueId)}
          onNext={() => nextIssueId && setSelectedIssueId(nextIssueId)}
          onStatusChange={onStatusChange}
          onRequestDelete={setDeleteTarget}
          onNotFound={handleModalNotFound}
          onClose={() => setSelectedIssueId(null)}
        />
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Delete issue"
        message={`Permanently remove "${deleteTarget?.title || ''}" and its audit history?`}
        confirmLabel="Delete"
        isBusy={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
