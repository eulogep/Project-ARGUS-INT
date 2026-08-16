// ==============================================================================
// Project ARGUS-INT - Graph Explorer Page (Full Screen)
// ==============================================================================

'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { useAppStore } from '@/lib/store';
import { NodeInspector } from '@/components/graph/NodeInspector';
import { GraphControls } from '@/components/graph/GraphControls';
import { TemporalSlider } from '@/components/graph/TemporalSlider';
import { api } from '@/lib/api';

const HybridGraph = dynamic(() => import('@/components/graph/HybridGraph').then((module) => module.HybridGraph), { ssr: false });

export default function GraphExplorerPage() {
  const { setGraph, getFilteredGraph, nodes } = useAppStore();
  const [requestCompleted, setRequestCompleted] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const loading = nodes.length === 0 && !requestCompleted;

  useEffect(() => {
    if (nodes.length > 0 || requestCompleted) return;
    let active = true;

    api
      .getGraph()
      .then((graph) => {
        if (active) {
          setGraph(graph.nodes, graph.edges);
          setLoadError(null);
        }
      })
      .catch(() => {
        if (active) setLoadError('Le graphe live est indisponible.');
      })
      .finally(() => {
        if (active) setRequestCompleted(true);
      });

    return () => {
      active = false;
    };
  }, [nodes.length, requestCompleted, setGraph]);

  const { nodes: filteredNodes, edges: filteredEdges } = getFilteredGraph();

  return (
    <div style={{ position: 'relative', width: '100%', height: 'calc(100vh - var(--topbar-height) - 32px - 2 * var(--space-lg))', overflow: 'hidden', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-lg)' }} className="animate-in">
      {loading ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-secondary)' }}>
          <span>Extraction topologique de la base de données...</span>
        </div>
      ) : loadError ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--accent-danger)' }}>
          <span>{loadError}</span>
        </div>
      ) : (
        <>
          <HybridGraph nodes={filteredNodes} edges={filteredEdges} />
          <GraphControls />
          <NodeInspector />
          <TemporalSlider />
        </>
      )}
    </div>
  );
}
