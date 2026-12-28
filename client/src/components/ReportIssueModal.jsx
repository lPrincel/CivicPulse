import { useState, useRef, useEffect } from 'react';
import L from 'leaflet';
import { X, Loader2, Crosshair, Upload } from 'lucide-react';
import { uploadIssueImage, checkDuplicateIssue, API_ORIGIN } from '../services/api';
import {
  DEFAULT_MAP_CENTER,
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_SIZE_BYTES,
  resolveImageUrl
} from '../constants/issues';
import { ErrorBanner, StatusBadge, UrgencyDot } from './Feedback';

const MIN_DESCRIPTION_LENGTH = 5;
const MAX_DESCRIPTION_LENGTH = 2000;
const MIN_ADDRESS_LENGTH = 3;
const MAX_ADDRESS_LENGTH = 300;

function MiniLocationPicker({ coords, onPick }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const onPickRef = useRef(onPick);

  useEffect(() => {
    onPickRef.current = onPick;
  }, [onPick]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined;

    const map = L.map(containerRef.current, {
      center: DEFAULT_MAP_CENTER,
      zoom: 12
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);

    map.on('click', (e) => {
      onPickRef.current({ lat: e.latlng.lat, lng: e.latlng.lng });
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mapRef.current) return;
    if (!coords) {
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
      return;
    }

    const latLng = [coords.lat, coords.lng];
    if (!markerRef.current) {
      const dot = document.createElement('div');
      dot.style.width = '14px';
      dot.style.height = '14px';
      dot.style.borderRadius = '9999px';
      dot.style.backgroundColor = '#2563eb';
      dot.style.border = '2px solid #ffffff';
      dot.style.boxShadow = '0 1px 4px rgba(10, 10, 10, 0.4)';

      markerRef.current = L.marker(latLng, {
        draggable: true,
        icon: L.divIcon({
          html: dot,
          className: 'custom-leaflet-marker',
          iconSize: [14, 14],
          iconAnchor: [7, 7]
        })
      }).addTo(mapRef.current);

      markerRef.current.on('dragend', (e) => {
        const next = e.target.getLatLng();
        onPickRef.current({ lat: next.lat, lng: next.lng });
      });
    } else {
      markerRef.current.setLatLng(latLng);
    }

    mapRef.current.setView(latLng, Math.max(mapRef.current.getZoom(), 14));
  }, [coords]);

  return (
    <div
      ref={containerRef}
      className="w-full h-44 rounded-lg overflow-hidden border border-neutral-200 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-950"
      aria-label="Map pin selector — click to place hazard coordinates"
    />
  );
}

export default function ReportIssueModal({
  isOpen,
  onClose,
  onSubmit,
  currentUserName,
  onEchoExisting
}) {
  const [description, setDescription] = useState('');
  const [address, setAddress] = useState('');
  const [coords, setCoords] = useState(null);
  const [isLocating, setIsLocating] = useState(false);
  const [geoMessage, setGeoMessage] = useState('');

  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');

  const [statusText, setStatusText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUpvoting, setIsUpvoting] = useState(false);
  const [error, setError] = useState('');
  const [errorDetails, setErrorDetails] = useState([]);
  const [fieldErrors, setFieldErrors] = useState({});
  const [duplicateResult, setDuplicateResult] = useState(null);

  const fileInputRef = useRef(null);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const resetAndClose = () => {
    setDescription('');
    setAddress('');
    setCoords(null);
    setGeoMessage('');
    setSelectedFile(null);
    setPreviewUrl('');
    setStatusText('');
    setError('');
    setErrorDetails([]);
    setFieldErrors({});
    setDuplicateResult(null);
    setIsSubmitting(false);
    setIsUpvoting(false);
    onClose();
  };

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape' && !isSubmitting && !isUpvoting) {
        resetAndClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  });

  const handleGetLocation = () => {
    setGeoMessage('');
    setError('');

    if (!('geolocation' in navigator)) {
      setGeoMessage('Browser geolocation is unavailable. Click on the map to place a pin.');
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6))
        });
        setFieldErrors((prev) => ({ ...prev, coords: '' }));
        setGeoMessage('Coordinates captured. Enter a street address or landmark above.');
        setIsLocating(false);
      },
      (err) => {
        setGeoMessage(
          `Could not capture GPS (${err.message || 'permission denied'}). Click on the map to place a pin.`
        );
        setIsLocating(false);
      },
      { timeout: 6000 }
    );
  };

  const handleFileChange = (e) => {
    setFieldErrors((prev) => ({ ...prev, image: '' }));
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setFieldErrors((prev) => ({
        ...prev,
        image: 'Only JPEG, PNG, and WebP images are supported. SVG files are not allowed.'
      }));
      e.target.value = '';
      return;
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      setFieldErrors((prev) => ({
        ...prev,
        image: 'Image exceeds the 5 MB maximum upload size.'
      }));
      e.target.value = '';
      return;
    }

    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const clearSelectedFile = () => {
    setSelectedFile(null);
    setPreviewUrl('');
    setFieldErrors((prev) => ({ ...prev, image: '' }));
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const executeSubmit = async () => {
    setError('');
    setErrorDetails([]);
    setIsSubmitting(true);

    try {
      let imageUrl = '';
      if (selectedFile) {
        setStatusText('Uploading photo…');
        const uploaded = await uploadIssueImage(selectedFile);
        imageUrl = uploaded.url;
      }

      setStatusText('Submitting…');
      await onSubmit({
        description: description.trim(),
        address: address.trim(),
        location: {
          type: 'Point',
          coordinates: [coords.lng, coords.lat]
        },
        imageUrl
      });

      resetAndClose();
    } catch (err) {
      setError(err.message || 'Failed to submit report.');
      setErrorDetails(Array.isArray(err.details) ? err.details : []);
    } finally {
      setIsSubmitting(false);
      setStatusText('');
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setErrorDetails([]);

    const trimmedDesc = description.trim();
    const trimmedAddr = address.trim();
    const nextFieldErrors = {};

    if (trimmedDesc.length < MIN_DESCRIPTION_LENGTH) {
      nextFieldErrors.description = `Description must be at least ${MIN_DESCRIPTION_LENGTH} characters.`;
    } else if (trimmedDesc.length > MAX_DESCRIPTION_LENGTH) {
      nextFieldErrors.description = `Description cannot exceed ${MAX_DESCRIPTION_LENGTH} characters.`;
    }

    if (trimmedAddr.length < MIN_ADDRESS_LENGTH) {
      nextFieldErrors.address = `Address must be at least ${MIN_ADDRESS_LENGTH} characters.`;
    } else if (trimmedAddr.length > MAX_ADDRESS_LENGTH) {
      nextFieldErrors.address = `Address cannot exceed ${MAX_ADDRESS_LENGTH} characters.`;
    }

    if (!coords) {
      nextFieldErrors.coords = 'Capture GPS coordinates or click a location on the map.';
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);
    setStatusText('Checking duplicates…');

    try {
      const dupRes = await checkDuplicateIssue({
        lat: coords.lat,
        lng: coords.lng,
        description: trimmedDesc,
        address: trimmedAddr
      });

      if (dupRes?.isDuplicate && dupRes.candidate) {
        setDuplicateResult(dupRes);
        setIsSubmitting(false);
        setStatusText('');
        return;
      }
    } catch (err) {
      setError(`Duplicate check failed: ${err.message}`);
      setIsSubmitting(false);
      setStatusText('');
      return;
    }

    await executeSubmit();
  };

  const handleUpvoteCandidate = async () => {
    const candidateId = duplicateResult?.candidate?._id;
    if (!candidateId || !onEchoExisting) return;

    setIsUpvoting(true);
    setError('');
    try {
      await onEchoExisting(candidateId);
      resetAndClose();
    } catch (err) {
      setError(err.message || 'Failed to upvote existing issue.');
    } finally {
      setIsUpvoting(false);
    }
  };

  if (!isOpen) return null;

  const candidate = duplicateResult?.candidate || null;
  const candidateImg = candidate ? resolveImageUrl(candidate.imageUrl, API_ORIGIN) : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/40"
      onClick={() => {
        if (!isSubmitting && !isUpvoting) resetAndClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-modal-title"
        className="w-full max-w-xl bg-white dark:bg-neutral-900 rounded-lg border border-neutral-200 dark:border-neutral-800 shadow-lg overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-neutral-200 dark:border-neutral-800">
          <div>
            <h2 id="report-modal-title" className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              Report Issue
            </h2>
            {currentUserName && (
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Filing as {currentUserName}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            disabled={isSubmitting || isUpvoting}
            aria-label="Close report modal"
            className="p-1 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 rounded-md cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {error && (
            <ErrorBanner
              title="Unable to complete request"
              message={error}
              details={errorDetails}
            />
          )}

          {candidate ? (
            <div className="space-y-4">
              <div className="px-3.5 py-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 text-amber-800 dark:text-amber-300">
                <p className="text-sm font-medium">
                  Active {duplicateResult.category} issue within{' '}
                  <span className="tabular-nums">{duplicateResult.radiusMeters} m</span>
                </p>
                <p className="text-xs opacity-90 mt-0.5">
                  Upvote the existing report to raise priority instead of filing a duplicate.
                </p>
              </div>

              <div className="p-3.5 rounded-lg bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-700 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                    {candidate.title}
                  </h3>
                  <StatusBadge status={candidate.status} />
                </div>
                {candidateImg && (
                  <img
                    src={candidateImg}
                    alt={candidate.title}
                    className="w-full h-32 object-cover rounded-md border border-neutral-200 dark:border-neutral-700"
                  />
                )}
                <div className="flex flex-wrap items-center gap-x-2 text-xs text-neutral-500 dark:text-neutral-400 tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <UrgencyDot urgency={candidate.urgency} />
                    {candidate.urgency}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{candidate.address}</span>
                  {typeof candidate.distanceMeters === 'number' && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{candidate.distanceMeters} m away</span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span>▲ {candidate.upvotes}</span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={handleUpvoteCandidate}
                  disabled={isUpvoting || isSubmitting}
                  className="flex-1 py-2 px-4 rounded-md bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-100 text-white dark:text-neutral-900 text-sm font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {isUpvoting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Upvote existing issue</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setDuplicateResult(null);
                    executeSubmit();
                  }}
                  disabled={isUpvoting || isSubmitting}
                  className="py-2 px-4 rounded-md bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300 text-sm font-medium cursor-pointer disabled:opacity-60"
                >
                  Submit separately
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleFormSubmit} noValidate className="space-y-4">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="report-description"
                    className="block text-xs font-medium text-neutral-700 dark:text-neutral-300"
                  >
                    Description <span className="text-red-500">*</span>
                  </label>
                  <span className="text-[11px] text-neutral-400 tabular-nums">
                    {description.length}/{MAX_DESCRIPTION_LENGTH}
                  </span>
                </div>
                <textarea
                  id="report-description"
                  rows={3}
                  maxLength={MAX_DESCRIPTION_LENGTH}
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    if (fieldErrors.description) {
                      setFieldErrors((prev) => ({ ...prev, description: '' }));
                    }
                  }}
                  aria-invalid={Boolean(fieldErrors.description)}
                  placeholder="Describe the hazard, location relative to traffic or pedestrians, and immediate risk."
                  className={`w-full px-3 py-2 rounded-md border bg-white dark:bg-neutral-950 text-sm text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 resize-none ${
                    fieldErrors.description
                      ? 'border-red-400 dark:border-red-600'
                      : 'border-neutral-300 dark:border-neutral-700 focus:border-blue-600'
                  }`}
                />
                {fieldErrors.description && (
                  <p className="text-xs text-red-600 dark:text-red-400">{fieldErrors.description}</p>
                )}
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="report-address"
                    className="block text-xs font-medium text-neutral-700 dark:text-neutral-300"
                  >
                    Address or landmark <span className="text-red-500">*</span>
                  </label>
                  <span className="text-[11px] text-neutral-400 tabular-nums">
                    {address.length}/{MAX_ADDRESS_LENGTH}
                  </span>
                </div>
                <input
                  id="report-address"
                  type="text"
                  maxLength={MAX_ADDRESS_LENGTH}
                  value={address}
                  onChange={(e) => {
                    setAddress(e.target.value);
                    if (fieldErrors.address) {
                      setFieldErrors((prev) => ({ ...prev, address: '' }));
                    }
                  }}
                  aria-invalid={Boolean(fieldErrors.address)}
                  placeholder="Street address or nearest intersection"
                  className={`w-full px-3 py-2 rounded-md border bg-white dark:bg-neutral-950 text-sm text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 ${
                    fieldErrors.address
                      ? 'border-red-400 dark:border-red-600'
                      : 'border-neutral-300 dark:border-neutral-700 focus:border-blue-600'
                  }`}
                />
                {fieldErrors.address && (
                  <p className="text-xs text-red-600 dark:text-red-400">{fieldErrors.address}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                    Coordinates <span className="text-red-500">*</span>
                  </span>
                  <button
                    type="button"
                    onClick={handleGetLocation}
                    disabled={isLocating}
                    className="px-2.5 py-1 rounded-md bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-xs font-medium text-neutral-700 dark:text-neutral-300 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {isLocating ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Crosshair className="w-3.5 h-3.5" />
                    )}
                    <span>Use my location</span>
                  </button>
                </div>

                <MiniLocationPicker
                  coords={coords}
                  onPick={(next) => {
                    setCoords({
                      lat: Number(next.lat.toFixed(6)),
                      lng: Number(next.lng.toFixed(6))
                    });
                    setFieldErrors((prev) => ({ ...prev, coords: '' }));
                    setGeoMessage('');
                  }}
                />

                <p className="text-xs text-neutral-500 dark:text-neutral-400 tabular-nums">
                  {coords
                    ? `Lat ${coords.lat.toFixed(5)}, Lng ${coords.lng.toFixed(5)} — drag pin to adjust`
                    : 'Click on the map or use GPS to set coordinates.'}
                </p>
                {fieldErrors.coords && (
                  <p className="text-xs text-red-600 dark:text-red-400">{fieldErrors.coords}</p>
                )}
                {geoMessage && (
                  <p className="text-xs text-amber-700 dark:text-amber-400">{geoMessage}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Photo (optional)
                </span>
                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handleFileChange}
                />

                {previewUrl ? (
                  <div className="flex items-center justify-between gap-3 p-2.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800/40">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={previewUrl}
                        alt="Selected preview"
                        className="w-14 h-12 rounded-md object-cover border border-neutral-200 dark:border-neutral-700 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-neutral-800 dark:text-neutral-200 truncate">
                          {selectedFile?.name}
                        </p>
                        <p className="text-[11px] text-neutral-500 tabular-nums">
                          {((selectedFile?.size || 0) / 1024).toFixed(0)} KB
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={clearSelectedFile}
                      aria-label="Remove selected photo"
                      className="text-xs font-medium text-neutral-500 hover:text-red-600 cursor-pointer shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full py-2.5 px-3 rounded-md border border-dashed border-neutral-300 dark:border-neutral-700 hover:border-neutral-400 dark:hover:border-neutral-600 bg-neutral-50 dark:bg-neutral-950 text-xs text-neutral-600 dark:text-neutral-400 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload JPEG, PNG, or WebP (max 5 MB)</span>
                  </button>
                )}
                {fieldErrors.image && (
                  <p className="text-xs text-red-600 dark:text-red-400">{fieldErrors.image}</p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-100 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={resetAndClose}
                  disabled={isSubmitting}
                  className="px-3.5 py-2 rounded-md bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-sm font-medium text-neutral-700 dark:text-neutral-300 cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-md bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-100 text-white dark:text-neutral-900 text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{isSubmitting ? statusText || 'Submitting…' : 'Submit Issue'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
