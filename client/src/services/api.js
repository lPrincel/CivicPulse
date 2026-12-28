import axios from 'axios';

const TOKEN_STORAGE_KEY = 'civicpulse_token';

const resolveApiBaseUrl = () => {
  const envUrl = import.meta.env.VITE_API_BASE_URL;
  if (!envUrl) return 'http://localhost:5000/api';
  const clean = envUrl.trim().replace(/\/+$/, '');
  return clean.endsWith('/api') ? clean : `${clean}/api`;
};

export const API_BASE_URL = resolveApiBaseUrl();
export const API_ORIGIN = API_BASE_URL.startsWith('http')
  ? API_BASE_URL.replace(/\/api$/, '')
  : '';

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'API_ERROR', details = [] } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const getStoredToken = () => {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
};

export const setStoredToken = (token) => {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Storage unavailable (private mode or quota)
  }
};

export const clearStoredToken = () => {
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore
  }
};

let unauthorizedHandler = null;

export const setUnauthorizedHandler = (handler) => {
  unauthorizedHandler = handler;
};

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json'
  }
});

apiClient.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

const toApiError = (error) => {
  if (error instanceof ApiError) return error;
  if (axios.isCancel(error)) {
    return new ApiError('Request canceled.', { code: 'CANCELED' });
  }
  if (error.response) {
    const data = error.response.data || {};
    return new ApiError(
      data.error || `Request failed with status ${error.response.status}.`,
      {
        status: error.response.status,
        code: data.code || 'HTTP_ERROR',
        details: Array.isArray(data.details) ? data.details : []
      }
    );
  }
  if (error.code === 'ECONNABORTED') {
    return new ApiError('Request timed out. Please check your connection and try again.', {
      code: 'TIMEOUT'
    });
  }
  return new ApiError('Unable to reach the server. Please verify the API is running and retry.', {
    code: 'NETWORK_ERROR'
  });
};

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const apiError = toApiError(error);
    const requestUrl = String(error.config?.url || '');
    const isAuthAttempt = requestUrl.includes('/auth/login') || requestUrl.includes('/auth/register');

    if (apiError.status === 401 && !isAuthAttempt && typeof unauthorizedHandler === 'function') {
      unauthorizedHandler(apiError);
    }

    return Promise.reject(apiError);
  }
);

export const getStreamUrl = () => `${API_BASE_URL}/issues/stream`;

// Authentication
export const loginUser = async ({ email, password }) => {
  const response = await apiClient.post('/auth/login', { email, password });
  return response.data;
};

export const registerUser = async ({ name, email, password }) => {
  const response = await apiClient.post('/auth/register', { name, email, password });
  return response.data;
};

export const getMe = async (signal) => {
  const response = await apiClient.get('/auth/me', { signal });
  return response.data;
};

// Issues
export const fetchIssues = async (params = {}, signal) => {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== '' && value !== 'All')
  );
  const response = await apiClient.get('/issues', { params: cleanParams, signal });
  return response.data;
};

export const fetchIssueById = async (id, signal) => {
  const response = await apiClient.get(`/issues/${id}`, { signal });
  return response.data.data;
};

export const fetchNearbyIssues = async ({ lat, lng, radiusMeters, category, status, urgency, limit = 100 }, signal) => {
  const params = { lat, lng, radiusMeters, limit };
  if (category && category !== 'All') params.category = category;
  if (status && status !== 'All') params.status = status;
  if (urgency && urgency !== 'All') params.urgency = urgency;

  const response = await apiClient.get('/issues/nearby', { params, signal });
  return response.data;
};

export const fetchAnalytics = async (signal) => {
  const response = await apiClient.get('/issues/analytics', { signal });
  return response.data.data;
};

export const uploadIssueImage = async (file) => {
  const formData = new FormData();
  formData.append('image', file);

  const response = await apiClient.post('/issues/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 30000
  });
  return response.data.data;
};

export const createIssue = async (payload) => {
  const response = await apiClient.post('/issues', payload);
  return response.data.data;
};

export const triageIssue = async (description, address = '') => {
  const response = await apiClient.post('/issues/triage', { description, address });
  return response.data.data;
};

export const checkDuplicateIssue = async ({ lat, lng, category, description, address, radiusMeters }) => {
  const body = { lat, lng };
  if (category) body.category = category;
  if (description) body.description = description;
  if (address) body.address = address;
  if (radiusMeters !== undefined) body.radiusMeters = radiusMeters;

  const response = await apiClient.post('/issues/check-duplicate', body);
  return response.data;
};

export const updateIssueStatus = async (id, { status, note = '' }) => {
  const response = await apiClient.patch(`/issues/${id}/status`, { status, note });
  return response.data.data;
};

export const upvoteIssue = async (id, action = 'toggle') => {
  const response = await apiClient.post(`/issues/${id}/upvote`, { action });
  return response.data;
};

export const deleteIssue = async (id) => {
  const response = await apiClient.delete(`/issues/${id}`);
  return response.data;
};
