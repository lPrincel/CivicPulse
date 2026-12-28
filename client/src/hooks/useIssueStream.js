import { useState, useEffect, useRef } from 'react';
import { getStreamUrl } from '../services/api';

const MAX_BACKOFF_MS = 30000;
const BASE_BACKOFF_MS = 1000;

/**
 * Fetch-based SSE consumer that sends Authorization: Bearer <token> in headers
 * (never in URL query strings). Handles chunked UTF-8 framing, : ping heartbeats,
 * exponential backoff reconnects, and stops immediately on 401/403.
 */
export function useIssueStream({ token, enabled = false, onEvent, onAuthError }) {
  const [connectionState, setConnectionState] = useState('idle');

  const onEventRef = useRef(onEvent);
  const onAuthErrorRef = useRef(onAuthError);

  useEffect(() => {
    onEventRef.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    onAuthErrorRef.current = onAuthError;
  }, [onAuthError]);

  useEffect(() => {
    if (!enabled || !token) {
      return undefined;
    }

    let isDisposed = false;
    let attempt = 0;
    let reconnectTimer = null;
    let activeController = null;

    const processFrame = (rawFrame) => {
      const lines = rawFrame.split('\n');
      let eventName = 'message';
      const dataLines = [];

      for (const line of lines) {
        if (!line || line.startsWith(':')) continue;
        if (line.startsWith('event:')) {
          eventName = line.slice(6).trim();
        } else if (line.startsWith('data:')) {
          dataLines.push(line.slice(5).trimStart());
        }
      }

      if (dataLines.length === 0) return;

      try {
        const parsed = JSON.parse(dataLines.join('\n'));
        if (typeof onEventRef.current === 'function') {
          onEventRef.current(eventName, parsed);
        }
      } catch (err) {
        console.warn('[SSE] Ignored malformed event payload:', err.message);
      }
    };

    const scheduleReconnect = () => {
      if (isDisposed) return;
      const delay = Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * 2 ** attempt);
      attempt += 1;
      setConnectionState('reconnecting');
      reconnectTimer = setTimeout(() => {
        connect();
      }, delay);
    };

    const connect = async () => {
      if (isDisposed) return;

      activeController = new AbortController();
      setConnectionState((prev) => (prev === 'reconnecting' ? 'reconnecting' : 'connecting'));

      try {
        const response = await fetch(getStreamUrl(), {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'text/event-stream',
            'Cache-Control': 'no-cache'
          },
          signal: activeController.signal
        });

        if (response.status === 401 || response.status === 403) {
          isDisposed = true;
          setConnectionState('disconnected');
          if (typeof onAuthErrorRef.current === 'function') {
            onAuthErrorRef.current();
          }
          return;
        }

        if (!response.ok || !response.body) {
          scheduleReconnect();
          return;
        }

        attempt = 0;
        setConnectionState('connected');

        const reader = response.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = '';

        while (!isDisposed) {
          const { value, done } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          // Normalize CRLF proxies so frame boundary detection is consistent
          buffer = buffer.replace(/\r\n/g, '\n');

          const parts = buffer.split('\n\n');
          buffer = parts.pop() || '';

          for (const frame of parts) {
            if (frame.trim()) {
              processFrame(frame);
            }
          }
        }

        if (!isDisposed) {
          scheduleReconnect();
        }
      } catch (err) {
        if (isDisposed || err?.name === 'AbortError') return;
        scheduleReconnect();
      }
    };

    connect();

    return () => {
      isDisposed = true;
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
      }
      if (activeController) {
        activeController.abort();
      }
    };
  }, [enabled, token]);

  return enabled && token ? connectionState : 'idle';
}
