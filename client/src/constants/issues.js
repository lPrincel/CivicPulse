export const ISSUE_CATEGORIES = ['Roads', 'Sanitation', 'Electricity', 'Water', 'Safety'];
export const ISSUE_URGENCIES = ['Low', 'Medium', 'High', 'Emergency'];
export const ISSUE_STATUSES = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'REJECTED'];

export const ALLOWED_TRANSITIONS = Object.freeze({
  OPEN: ['IN_PROGRESS', 'REJECTED'],
  IN_PROGRESS: ['RESOLVED', 'REJECTED'],
  RESOLVED: [],
  REJECTED: []
});

export const STATUS_META = {
  OPEN: {
    label: 'Open',
    badge: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
    dot: 'bg-amber-500',
    columnBorder: 'border-amber-500/30',
    headerBorder: 'border-b-amber-500/40'
  },
  IN_PROGRESS: {
    label: 'In Progress',
    badge: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30',
    dot: 'bg-blue-500',
    columnBorder: 'border-blue-500/30',
    headerBorder: 'border-b-blue-500/40'
  },
  RESOLVED: {
    label: 'Resolved',
    badge: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    dot: 'bg-emerald-500',
    columnBorder: 'border-emerald-500/30',
    headerBorder: 'border-b-emerald-500/40'
  },
  REJECTED: {
    label: 'Rejected',
    badge: 'bg-neutral-500/15 text-neutral-700 dark:text-neutral-300 border-neutral-500/30',
    dot: 'bg-neutral-500',
    columnBorder: 'border-neutral-400/40 dark:border-neutral-600/40',
    headerBorder: 'border-b-neutral-400/50 dark:border-b-neutral-600/50'
  }
};

export const URGENCY_META = {
  Emergency: {
    label: 'Emergency',
    badge: 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/35 ring-1 ring-red-500/20',
    border: 'border-l-red-500',
    color: '#ef4444'
  },
  High: {
    label: 'High',
    badge: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
    border: 'border-l-amber-500',
    color: '#f59e0b'
  },
  Medium: {
    label: 'Medium',
    badge: 'bg-yellow-500/15 text-yellow-700 dark:text-yellow-300 border-yellow-500/30',
    border: 'border-l-yellow-400',
    color: '#eab308'
  },
  Low: {
    label: 'Low',
    badge: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    border: 'border-l-emerald-500',
    color: '#10b981'
  }
};

export const CATEGORY_COLORS = {
  Electricity: '#f59e0b',
  Water: '#3b82f6',
  Roads: '#ef4444',
  Sanitation: '#10b981',
  Safety: '#8b5cf6'
};

// Leaflet uses [latitude, longitude]; GeoJSON stores [longitude, latitude]
// Default center: Ram Nagar / Sodala, Jaipur
export const DEFAULT_MAP_CENTER = [26.9019, 75.7747];
export const RADIUS_OPTIONS = [500, 1000, 2500, 5000, 10000];

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

export const getUserId = (user) => String(user?.id || user?._id || '');

export const isIssueOwner = (issue, user) => {
  const userId = getUserId(user);
  if (!userId || !issue) return false;
  const reporterId = String(issue.reporter?._id || issue.reporter || '');
  return Boolean(reporterId && reporterId === userId);
};

export const getCoordinatesLatLng = (issue) => {
  const coords = issue?.location?.coordinates;
  if (
    !Array.isArray(coords) ||
    coords.length !== 2 ||
    typeof coords[0] !== 'number' ||
    typeof coords[1] !== 'number' ||
    !Number.isFinite(coords[0]) ||
    !Number.isFinite(coords[1])
  ) {
    return null;
  }
  const [lng, lat] = coords;
  if (lng < -180 || lng > 180 || lat < -90 || lat > 90) return null;
  return [lat, lng];
};

export const resolveImageUrl = (rawUrl, apiOrigin = '') => {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const value = rawUrl.trim();
  if (/^\/uploads\/[a-zA-Z0-9._-]+$/.test(value)) {
    return `${apiOrigin}${value}`;
  }
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
    return '';
  } catch {
    return '';
  }
};

export const formatRelativeTime = (isoDate) => {
  if (!isoDate) return '';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};
