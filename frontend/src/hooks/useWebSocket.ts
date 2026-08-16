// ==============================================================================
// ARGUS-INT — Resilient WebSocket Hook
// Exponential backoff + heartbeat + panic event listener
// ==============================================================================

'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

type WebSocketStatus = 'connecting' | 'open' | 'closed' | 'error';

interface UseWebSocketOptions {
  url: string;
  onMessage: (data: unknown) => void;
  onStatusChange?: (status: WebSocketStatus) => void;
  heartbeatIntervalMs?: number;
  maxReconnectDelayMs?: number;
  enabled?: boolean;
}

export function useWebSocket({
  url,
  onMessage,
  onStatusChange,
  heartbeatIntervalMs = 30_000,
  maxReconnectDelayMs = 30_000,
  enabled = true,
}: UseWebSocketOptions) {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectAttempt = useRef(0);
  const heartbeatTimer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const connectRef = useRef<() => void>(() => undefined);
  const [status, setStatus] = useState<WebSocketStatus>('closed');

  const updateStatus = useCallback(
    (nextStatus: WebSocketStatus) => {
      setStatus(nextStatus);
      onStatusChange?.(nextStatus);
    },
    [onStatusChange]
  );

  const disconnect = useCallback(() => {
    clearInterval(heartbeatTimer.current);
    clearTimeout(reconnectTimer.current);
    if (wsRef.current) {
      wsRef.current.onclose = null;
      wsRef.current.close();
      wsRef.current = null;
    }
    updateStatus('closed');
  }, [updateStatus]);

  const connect = useCallback(() => {
    if (!enabled) return;

    disconnect();
    updateStatus('connecting');

    try {
      const websocket = new WebSocket(url);
      wsRef.current = websocket;

      websocket.onopen = () => {
        reconnectAttempt.current = 0;
        updateStatus('open');
        heartbeatTimer.current = setInterval(() => {
          if (websocket.readyState === WebSocket.OPEN) websocket.send('ping');
        }, heartbeatIntervalMs);
      };

      websocket.onmessage = (event) => {
        try {
          onMessage(JSON.parse(event.data) as unknown);
        } catch {
          onMessage(event.data);
        }
      };

      websocket.onerror = () => updateStatus('error');
      websocket.onclose = () => {
        clearInterval(heartbeatTimer.current);
        updateStatus('closed');
        const delay = Math.min(1_000 * 2 ** reconnectAttempt.current, maxReconnectDelayMs);
        reconnectAttempt.current += 1;
        reconnectTimer.current = setTimeout(() => connectRef.current(), delay);
      };
    } catch {
      updateStatus('error');
    }
  }, [disconnect, enabled, heartbeatIntervalMs, maxReconnectDelayMs, onMessage, updateStatus, url]);

  useEffect(() => {
    connectRef.current = connect;
  }, [connect]);

  useEffect(() => {
    const startTimer = enabled ? setTimeout(connect, 0) : undefined;
    const handlePanic = () => disconnect();
    window.addEventListener('argus:panic', handlePanic);

    return () => {
      clearTimeout(startTimer);
      disconnect();
      window.removeEventListener('argus:panic', handlePanic);
    };
  }, [connect, disconnect, enabled]);

  const send = useCallback((data: unknown) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(data));
    }
  }, []);

  return { status, send, disconnect, reconnect: connect };
}
