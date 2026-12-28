import { useState, useEffect, useCallback, useRef } from 'react';
import {
  fetchIssues,
  createIssue,
  updateIssueStatus,
  upvoteIssue,
  deleteIssue
} from '../services/api';
import { getUserId } from '../constants/issues';

const DEFAULT_FILTERS = {
  page: 1,
  limit: 12,
  sortBy: 'createdAt',
  sortOrder: 'desc',
  status: 'All',
  category: 'All',
  urgency: 'All',
  search: '',
  mine: false
};

const EMPTY_PAGINATION = {
  page: 1,
  limit: 12,
  total: 0,
  totalPages: 1,
  hasNextPage: false,
  hasPrevPage: false
};

export function useIssues({ user, enabled = false }) {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [issues, setIssues] = useState([]);
  const [pagination, setPagination] = useState(EMPTY_PAGINATION);
  const [stats, setStats] = useState({});
  const [resolvedKey, setResolvedKey] = useState('');
  const [error, setError] = useState('');
  const [streamVersion, setStreamVersion] = useState(0);

  const activeKey = enabled ? `${JSON.stringify(filters)}:${reloadNonce}` : '';
  const isLoading = enabled && resolvedKey !== activeKey;

  const userIdRef = useRef('');
  useEffect(() => {
    userIdRef.current = getUserId(user);
  }, [user]);

  const filtersRef = useRef(filters);
  useEffect(() => {
    filtersRef.current = filters;
  }, [filters]);

  const silentAbortRef = useRef(null);

  const toQueryParams = (activeFilters) => ({
    page: activeFilters.page,
    limit: activeFilters.limit,
    sortBy: activeFilters.sortBy,
    sortOrder: activeFilters.sortOrder,
    status: activeFilters.status,
    category: activeFilters.category,
    urgency: activeFilters.urgency,
    search: activeFilters.search || undefined,
    mine: activeFilters.mine ? 'true' : undefined
  });

  const refreshSilently = useCallback(async () => {
    if (!enabled) return;
    if (silentAbortRef.current) {
      silentAbortRef.current.abort();
    }
    const controller = new AbortController();
    silentAbortRef.current = controller;

    try {
      const res = await fetchIssues(toQueryParams(filtersRef.current), controller.signal);
      setIssues(Array.isArray(res.data) ? res.data : []);
      setPagination(res.pagination || EMPTY_PAGINATION);
      setStats(res.stats || {});
    } catch (err) {
      if (err.code === 'CANCELED') return;
      setError(err.message || 'Failed to refresh issues from the server.');
    } finally {
      if (silentAbortRef.current === controller) {
        silentAbortRef.current = null;
      }
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return undefined;

    const controller = new AbortController();
    const requestKey = `${JSON.stringify(filters)}:${reloadNonce}`;

    fetchIssues(toQueryParams(filters), controller.signal)
      .then((res) => {
        setIssues(Array.isArray(res.data) ? res.data : []);
        setPagination(res.pagination || EMPTY_PAGINATION);
        setStats(res.stats || {});
        setError('');
        setResolvedKey(requestKey);
      })
      .catch((err) => {
        if (err.code === 'CANCELED') return;
        setError(err.message || 'Failed to load issues from the server.');
        setResolvedKey(requestKey);
      });

    return () => {
      controller.abort();
      if (silentAbortRef.current) {
        silentAbortRef.current.abort();
      }
    };
  }, [enabled, filters, reloadNonce]);

  const refresh = useCallback(() => {
    setReloadNonce((n) => n + 1);
  }, []);

  const updateFilters = useCallback((patch) => {
    setFilters((prev) => ({
      ...prev,
      ...patch,
      page: patch.page !== undefined ? patch.page : 1
    }));
  }, []);

  const resetFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
  }, []);

  const setPage = useCallback((page) => {
    setFilters((prev) => ({ ...prev, page }));
  }, []);

  const createNewIssue = useCallback(
    async (payload) => {
      const created = await createIssue(payload);
      setIssues((prev) => {
        if (prev.some((i) => i._id === created._id)) return prev;
        return [created, ...prev].slice(0, filtersRef.current.limit);
      });
      refreshSilently();
      return created;
    },
    [refreshSilently]
  );

  const changeStatus = useCallback(
    async (id, status, note = '') => {
      let snapshot = null;
      setIssues((prev) => {
        snapshot = prev;
        return prev.map((item) => (item._id === id ? { ...item, status } : item));
      });

      try {
        const updated = await updateIssueStatus(id, { status, note });
        setIssues((prev) =>
          prev.map((item) => {
            if (item._id !== id) return item;
            return {
              ...updated,
              hasUpvoted: typeof updated.hasUpvoted === 'boolean' ? updated.hasUpvoted : item.hasUpvoted
            };
          })
        );
        refreshSilently();
        return updated;
      } catch (err) {
        if (snapshot) setIssues(snapshot);
        throw err;
      }
    },
    [refreshSilently]
  );

  const toggleEcho = useCallback(async (id, action = 'toggle') => {
    let snapshot = null;
    setIssues((prev) => {
      snapshot = prev;
      return prev.map((item) => {
        if (item._id !== id) return item;
        const currentlyUpvoted = Boolean(item.hasUpvoted);
        const nextUpvoted =
          action === 'add' ? true : action === 'remove' ? false : !currentlyUpvoted;
        if (nextUpvoted === currentlyUpvoted) return item;
        const delta = nextUpvoted ? 1 : -1;
        return {
          ...item,
          hasUpvoted: nextUpvoted,
          upvotes: Math.max(0, (item.upvotes || 0) + delta)
        };
      });
    });

    try {
      const res = await upvoteIssue(id, action);
      const updated = res.data;
      setIssues((prev) =>
        prev.map((item) => (item._id === id ? { ...updated, hasUpvoted: res.hasUpvoted } : item))
      );
      return res;
    } catch (err) {
      if (snapshot) setIssues(snapshot);
      throw err;
    }
  }, []);

  const removeIssue = useCallback(
    async (id) => {
      let snapshot = null;
      setIssues((prev) => {
        snapshot = prev;
        return prev.filter((item) => item._id !== id);
      });

      try {
        await deleteIssue(id);
        refreshSilently();
      } catch (err) {
        if (snapshot) setIssues(snapshot);
        throw err;
      }
    },
    [refreshSilently]
  );

  /**
   * Merge SSE broadcasts into local state while preserving the current user's hasUpvoted flag.
   */
  const applyStreamEvent = useCallback(
    (eventName, payload) => {
      setStreamVersion((v) => v + 1);

      if (eventName === 'issue:created' && payload?._id) {
        const f = filtersRef.current;
        const matchesActiveFilters =
          f.page === 1 &&
          !f.mine &&
          !f.search &&
          (f.status === 'All' || f.status === payload.status) &&
          (f.category === 'All' || f.category === payload.category) &&
          (f.urgency === 'All' || f.urgency === payload.urgency);
        const isOwn = Boolean(userIdRef.current && String(payload.reporter) === userIdRef.current);
        setIssues((prev) => {
          const existing = prev.find((i) => i._id === payload._id);
          if (existing) {
            return prev.map((i) =>
              i._id === payload._id
                ? { ...payload, hasUpvoted: typeof existing.hasUpvoted === 'boolean' ? existing.hasUpvoted : isOwn }
                : i
            );
          }
          if (!matchesActiveFilters) return prev;
          return [{ ...payload, hasUpvoted: isOwn }, ...prev].slice(0, f.limit);
        });
        refreshSilently();
        return;
      }

      if ((eventName === 'issue:updated' || eventName === 'issue:upvoted') && payload?._id) {
        setIssues((prev) =>
          prev.map((item) => {
            if (item._id !== payload._id) return item;
            return {
              ...payload,
              hasUpvoted: item.hasUpvoted
            };
          })
        );
        if (eventName === 'issue:updated') {
          refreshSilently();
        }
        return;
      }

      if (eventName === 'issue:deleted' && payload?.id) {
        setIssues((prev) => prev.filter((item) => item._id !== payload.id));
        refreshSilently();
      }
    },
    [refreshSilently]
  );

  return {
    issues: enabled ? issues : [],
    pagination: enabled ? pagination : EMPTY_PAGINATION,
    stats: enabled ? stats : {},
    filters,
    updateFilters,
    resetFilters,
    setPage,
    isLoading: enabled ? isLoading : false,
    error: enabled ? error : '',
    refresh,
    streamVersion,
    createNewIssue,
    changeStatus,
    toggleEcho,
    removeIssue,
    applyStreamEvent
  };
}
