import { useEffect, useRef, useState, useCallback } from 'react';
import L from 'leaflet';
import { Crosshair, Loader2, RefreshCw } from 'lucide-react';
import { fetchNearbyIssues, API_ORIGIN } from '../services/api';
import {
  DEFAULT_MAP_CENTER,
  RADIUS_OPTIONS,
  CATEGORY_COLORS,
  STATUS_META,
  getCoordinatesLatLng,
  resolveImageUrl
} from '../constants/issues';
import { ErrorBanner, StatusBadge, UrgencyDot } from './Feedback';

const formatRadius = (meters) => (meters >= 1000 ? `${meters / 1000} km` : `${meters} m`);

/**
 * Build a Leaflet popup DOM tree strictly via createElement + textContent.
 * Zero HTML string interpolation — completely immune to Stored XSS.
 */
function buildSafePopupElement(issue) {
  const root = document.createElement('div');
  root.className = 'p-3 min-w-[210px] max-w-[250px] font-sans text-neutral-900 dark:text-neutral-100 space-y-1.5';

  const top = document.createElement('div');
  top.className = 'flex items-center justify-between gap-2 text-[11px] text-neutral-500 dark:text-neutral-400';
  const cat = document.createElement('span');
  cat.textContent = issue.category || 'Safety';
  const urg = document.createElement('span');
  urg.textContent = issue.urgency || 'Medium';
  top.append(cat, urg);
  root.appendChild(top);

  const safeImgUrl = resolveImageUrl(issue.imageUrl, API_ORIGIN);
  if (safeImgUrl) {
    const img = document.createElement('img');
    img.src = safeImgUrl;
    img.alt = issue.title || 'Issue attachment';
    img.className = 'w-full h-24 object-cover rounded border border-neutral-200 dark:border-neutral-700';
    root.appendChild(img);
  }

  const titleEl = document.createElement('h4');
  titleEl.textContent = issue.title || 'Untitled issue';
  titleEl.className = 'font-semibold text-xs leading-snug text-neutral-900 dark:text-neutral-100';
  root.appendChild(titleEl);

  const metaEl = document.createElement('div');
  metaEl.className = 'text-[11px] text-neutral-500 dark:text-neutral-400 space-y-0.5 tabular-nums';

  const addrEl = document.createElement('div');
  addrEl.textContent = issue.address || 'Address unavailable';
  metaEl.appendChild(addrEl);

  const detailEl = document.createElement('div');
  const statusLabel = STATUS_META[issue.status]?.label || issue.status || 'Open';
  const distText = typeof issue.distanceMeters === 'number' ? ` · ${formatRadius(issue.distanceMeters)} away` : '';
  detailEl.textContent = `${statusLabel}${distText}`;
  metaEl.appendChild(detailEl);

  root.appendChild(metaEl);
  return root;
}

function createMarkerIcon(issue) {
  const color = CATEGORY_COLORS[issue.category] || '#404040';
  const isEmergency = issue.urgency === 'Emergency' && issue.status !== 'RESOLVED' && issue.status !== 'REJECTED';

  const pin = document.createElement('div');
  pin.style.width = isEmergency ? '16px' : '12px';
  pin.style.height = isEmergency ? '16px' : '12px';
  pin.style.borderRadius = '9999px';
  pin.style.backgroundColor = color;
  pin.style.border = isEmergency ? '2.5px solid #dc2626' : '2px solid #ffffff';
  pin.style.boxShadow = '0 1px 4px rgba(10, 10, 10, 0.35)';

  const size = isEmergency ? 16 : 12;
  return L.divIcon({
    html: pin,
    className: 'custom-leaflet-marker',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -(size / 2 + 2)]
  });
}

export default function CityMapRadar({
  categoryFilter = 'All',
  urgencyFilter = 'All',
  statusFilter = 'All',
  streamVersion = 0,
  mapHeightClass = 'h-[420px] sm:h-[460px]'
}) {
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const markersLayerRef = useRef(null);
  const radiusCircleRef = useRef(null);

  const [center, setCenter] = useState(DEFAULT_MAP_CENTER);
  const [radiusMeters, setRadiusMeters] = useState(5000);
  const [issues, setIssues] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [geoNotice, setGeoNotice] = useState('');
  const [isLocating, setIsLocating] = useState(false);

  const loadNearby = useCallback(
    async (signal) => {
      setIsLoading(true);
      setError('');
      try {
        const res = await fetchNearbyIssues(
          {
            lat: center[0],
            lng: center[1],
            radiusMeters,
            category: categoryFilter,
            urgency: urgencyFilter,
            status: statusFilter,
            limit: 100
          },
          signal
        );
        const list = Array.isArray(res.data) ? res.data : [];
        setIssues(list);
        setSelectedId((prev) => {
          if (prev && list.some((i) => i._id === prev)) return prev;
          return list[0]?._id || null;
        });
      } catch (err) {
        if (err.code === 'CANCELED') return;
        setError(err.message || 'Failed to load nearby issues.');
      } finally {
        setIsLoading(false);
      }
    },
    [center, radiusMeters, categoryFilter, urgencyFilter, statusFilter]
  );

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return undefined;

    const map = L.map(mapContainerRef.current, {
      center: DEFAULT_MAP_CENTER,
      zoom: 13,
      zoomControl: false
    });
    L.control.zoom({ position: 'topright' }).addTo(map);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    radiusCircleRef.current = L.circle(DEFAULT_MAP_CENTER, {
      radius: 5000,
      color: '#2563eb',
      weight: 1,
      fillColor: '#2563eb',
      fillOpacity: 0.05
    }).addTo(map);

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      radiusCircleRef.current = null;
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const delay = streamVersion > 0 ? 350 : 0;
    const timer = setTimeout(() => {
      loadNearby(controller.signal);
    }, delay);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [loadNearby, streamVersion]);

  useEffect(() => {
    if (!mapRef.current || !markersLayerRef.current || !radiusCircleRef.current) return;

    radiusCircleRef.current.setLatLng(center);
    radiusCircleRef.current.setRadius(radiusMeters);

    markersLayerRef.current.clearLayers();
    for (const issue of issues) {
      const latLng = getCoordinatesLatLng(issue);
      if (!latLng) continue;

      const marker = L.marker(latLng, { icon: createMarkerIcon(issue) });
      marker.bindPopup(buildSafePopupElement(issue), {
        className: 'civicpulse-leaflet-popup'
      });
      marker.on('click', () => {
        setSelectedId(issue._id);
      });
      markersLayerRef.current.addLayer(marker);
    }
  }, [issues, center, radiusMeters]);

  const handleUseMyLocation = () => {
    setGeoNotice('');
    if (!('geolocation' in navigator)) {
      setGeoNotice('Browser geolocation is unavailable.');
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextCenter = [pos.coords.latitude, pos.coords.longitude];
        setCenter(nextCenter);
        setIsLocating(false);
        if (mapRef.current) {
          mapRef.current.flyTo(nextCenter, 14, { duration: 0.8 });
        }
      },
      (err) => {
        setIsLocating(false);
        setGeoNotice(err.message || 'Location permission denied.');
      },
      { timeout: 6000 }
    );
  };

  const handleResetCenter = () => {
    setGeoNotice('');
    setCenter(DEFAULT_MAP_CENTER);
    if (mapRef.current) {
      mapRef.current.flyTo(DEFAULT_MAP_CENTER, 13, { duration: 0.8 });
    }
  };

  const selectedIssue = issues.find((i) => i._id === selectedId) || null;
  const selectedImg = selectedIssue ? resolveImageUrl(selectedIssue.imageUrl, API_ORIGIN) : '';

  return (
    <div className="space-y-3">
      {error && (
        <ErrorBanner title="Map load failed" message={error} onRetry={() => loadNearby()} />
      )}

      {geoNotice && (
        <p className="text-xs text-amber-700 dark:text-amber-400">{geoNotice}</p>
      )}

      <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg overflow-hidden">
        {/* Compact Control Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 border-b border-neutral-200 dark:border-neutral-800">
          <div className="flex items-center gap-2.5">
            <select
              value={radiusMeters}
              onChange={(e) => setRadiusMeters(Number(e.target.value))}
              aria-label="Search radius"
              className="px-2.5 py-1 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs text-neutral-700 dark:text-neutral-200 cursor-pointer"
            >
              {RADIUS_OPTIONS.map((r) => (
                <option key={r} value={r}>
                  Within {formatRadius(r)}
                </option>
              ))}
            </select>

            <span className="text-xs text-neutral-500 dark:text-neutral-400 inline-flex items-center gap-1.5 tabular-nums">
              {isLoading && <Loader2 className="w-3 h-3 animate-spin" />}
              {issues.length} {issues.length === 1 ? 'issue' : 'issues'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResetCenter}
              className="px-2.5 py-1 rounded-md bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-xs font-medium text-neutral-700 dark:text-neutral-300 cursor-pointer"
            >
              Reset
            </button>

            <button
              type="button"
              onClick={handleUseMyLocation}
              disabled={isLocating}
              className="px-2.5 py-1 rounded-md bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Crosshair className="w-3.5 h-3.5" />
              My Location
            </button>

            <button
              type="button"
              onClick={() => loadNearby()}
              disabled={isLoading}
              aria-label="Refresh nearby issues"
              className="p-1.5 rounded-md bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        <div ref={mapContainerRef} className={`w-full ${mapHeightClass} z-10 bg-neutral-100 dark:bg-neutral-950`} />

        {!isLoading && !error && issues.length === 0 && (
          <div className="px-4 py-2.5 border-t border-neutral-200 dark:border-neutral-800 text-xs text-neutral-500 dark:text-neutral-400 text-center tabular-nums">
            No issues within {formatRadius(radiusMeters)} of {center[0].toFixed(4)}, {center[1].toFixed(4)}.
          </div>
        )}

        {selectedIssue && (
          <div className="px-4 py-3 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              {selectedImg && (
                <img
                  src={selectedImg}
                  alt={selectedIssue.title}
                  className="w-12 h-10 rounded-md object-cover border border-neutral-200 dark:border-neutral-700 shrink-0"
                />
              )}
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                    {selectedIssue.title}
                  </span>
                  <StatusBadge status={selectedIssue.status} />
                </div>
                <div className="flex flex-wrap items-center gap-x-2 text-xs text-neutral-500 dark:text-neutral-400 tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <UrgencyDot urgency={selectedIssue.urgency} />
                    {selectedIssue.urgency}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedIssue.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate max-w-xs">{selectedIssue.address}</span>
                  {typeof selectedIssue.distanceMeters === 'number' && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{formatRadius(selectedIssue.distanceMeters)} away</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <span className="hidden sm:inline text-xs text-neutral-500 dark:text-neutral-400 shrink-0">
              {selectedIssue.reporterName}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
