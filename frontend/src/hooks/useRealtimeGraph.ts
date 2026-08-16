// ==============================================================================
// Project ARGUS-INT - Real-Time Graph Hook
// ==============================================================================

'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '@/lib/api';
import {
  asGraphEdgeApi,
  asGraphNodeApi,
  isGraphHandshakeMessage,
  isGraphUpdateMessage,
  normalizeGraphEdge,
  normalizeGraphNode,
  type GraphEdge,
  type GraphEdgeApi,
  type GraphNode,
  type GraphNodeApi,
} from '@/lib/contracts';
import { useWebSocket } from './useWebSocket';

function mergeNodes(current: GraphNode[], incoming: GraphNode[]): GraphNode[] {
  const nodes = new Map(current.map((node) => [node.id, node]));
  incoming.forEach((node) => nodes.set(node.id, node));
  return [...nodes.values()];
}

function mergeEdges(current: GraphEdge[], incoming: GraphEdge[]): GraphEdge[] {
  const edges = new Map(current.map((edge) => [`${edge.source}->${edge.target}->${edge.type}`, edge]));
  incoming.forEach((edge) => edges.set(`${edge.source}->${edge.target}->${edge.type}`, edge));
  return [...edges.values()];
}

export function useRealtimeGraph(investigationId: string) {
  const [nodes, setNodes] = useState<GraphNode[]>([]);
  const [edges, setEdges] = useState<GraphEdge[]>([]);
  const [loadedInvestigationId, setLoadedInvestigationId] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const lastSequence = useRef(0);
  const loading = loadedInvestigationId !== investigationId;

  useEffect(() => {
    let active = true;
    lastSequence.current = 0;

    api
      .getGraph(investigationId)
      .then((graph) => {
        if (!active) return;
        setNodes(graph.nodes);
        setEdges(graph.edges);
        setError(null);
      })
      .catch((reason: unknown) => {
        if (!active) return;
        setNodes([]);
        setEdges([]);
        setError(reason instanceof Error ? reason : new Error('Graph loading failed'));
      })
      .finally(() => {
        if (active) setLoadedInvestigationId(investigationId);
      });

    return () => {
      active = false;
    };
  }, [investigationId]);

  const handleMessage = useCallback(
    (message: unknown) => {
      if (isGraphHandshakeMessage(message)) return;
      if (
        !isGraphUpdateMessage(message) ||
        message.investigation_id !== investigationId ||
        message.sequence <= lastSequence.current
      ) {
        return;
      }

      lastSequence.current = message.sequence;
      const payload = message.payload;

      if (message.event_type === 'node_added') {
        const node = asGraphNodeApi(payload.node);
        if (node) setNodes((current) => mergeNodes(current, [normalizeGraphNode(node)]));
        return;
      }

      if (message.event_type === 'edge_added' || message.event_type === 'edge_updated') {
        const edge = asGraphEdgeApi(payload.edge);
        if (edge) setEdges((current) => mergeEdges(current, [normalizeGraphEdge(edge)]));
        return;
      }

      if (message.event_type === 'bulk_update') {
        const incomingNodes = Array.isArray(payload.nodes)
          ? payload.nodes
              .map(asGraphNodeApi)
              .filter((node): node is GraphNodeApi => node !== null)
              .map(normalizeGraphNode)
          : [];
        const incomingEdges = Array.isArray(payload.edges)
          ? payload.edges
              .map(asGraphEdgeApi)
              .filter((edge): edge is GraphEdgeApi => edge !== null)
              .map(normalizeGraphEdge)
          : [];
        if (incomingNodes.length > 0) setNodes((current) => mergeNodes(current, incomingNodes));
        if (incomingEdges.length > 0) setEdges((current) => mergeEdges(current, incomingEdges));
      }
    },
    [investigationId]
  );

  const wsUrl = useMemo(() => {
    const baseUrl = process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:8000';
    const token = api.getToken();
    const query = token ? `?${new URLSearchParams({ token }).toString()}` : '';
    return `${baseUrl}/ws/graph/${encodeURIComponent(investigationId)}${query}`;
  }, [investigationId]);

  const { status: wsStatus } = useWebSocket({
    url: wsUrl,
    enabled: Boolean(investigationId) && !api.isMockMode(),
    onMessage: handleMessage,
  });

  return { nodes, edges, loading, error, wsStatus };
}
