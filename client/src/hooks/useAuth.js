import { useState, useEffect, useCallback } from 'react';
import { setUnauthorizedHandler, loginUser, registerUser, getMe, getStoredToken, setStoredToken, clearStoredToken } from '../services/api';

export function useAuth({ onSessionExpired } = {}) {
  const initialToken = getStoredToken();
  const [token, setToken] = useState(initialToken);
  const [user, setUser] = useState(null);
  const [isInitializing, setIsInitializing] = useState(Boolean(initialToken));
  const [authError, setAuthError] = useState('');

  const handleAuthFailure = useCallback(
    (message = 'Your session has expired. Please sign in again.') => {
      clearStoredToken();
      setToken('');
      setUser(null);
      setAuthError(message);
      if (typeof onSessionExpired === 'function') {
        onSessionExpired(message);
      }
    },
    [onSessionExpired]
  );

  useEffect(() => {
    setUnauthorizedHandler(() => {
      handleAuthFailure();
    });
    return () => {
      setUnauthorizedHandler(null);
    };
  }, [handleAuthFailure]);

  // Verify any persisted token against GET /api/auth/me before trusting it
  useEffect(() => {
    if (!initialToken) return undefined;

    const controller = new AbortController();
    getMe(controller.signal)
      .then((res) => {
        if (res?.user) {
          setUser(res.user);
        } else {
          handleAuthFailure();
        }
      })
      .catch((err) => {
        if (err.code === 'CANCELED') return;
        if (err.status === 401 || err.status === 403) {
          handleAuthFailure('Your session has expired. Please sign in again.');
        } else {
          clearStoredToken();
          setToken('');
          setUser(null);
          setAuthError(err.message || 'Could not verify your session. Please sign in again.');
        }
      })
      .finally(() => {
        setIsInitializing(false);
      });

    return () => {
      controller.abort();
    };
  }, [initialToken, handleAuthFailure]);

  const login = useCallback(async ({ email, password }) => {
    setAuthError('');
    const res = await loginUser({ email, password });
    setStoredToken(res.token);
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const register = useCallback(async ({ name, email, password }) => {
    setAuthError('');
    const res = await registerUser({ name, email, password });
    setStoredToken(res.token);
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const logout = useCallback(() => {
    clearStoredToken();
    setToken('');
    setUser(null);
    setAuthError('');
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthError('');
  }, []);

  return {
    user,
    token,
    isInitializing,
    authError,
    clearAuthError,
    login,
    register,
    logout,
    handleAuthFailure
  };
}
