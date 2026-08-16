// ==============================================================================
// Project ARGUS-INT - Node Inspector Panel
// ==============================================================================

'use client';

import { useEffect, useState } from 'react';
import { useAppStore } from '@/lib/store';
import { api } from '@/lib/api';
import type { PivotSuggestion } from '@/lib/contracts';

interface PivotState {
  nodeId: string | null;
  pivots: PivotSuggestion[];
}

export function NodeInspector() {
  const selectedNodeId = useAppStore((state) => state.selectedNodeId);
  const nodes = useAppStore((state) => state.nodes);
  const inspectorOpen = useAppStore((state) => state.inspectorOpen);
  const setInspectorOpen = useAppStore((state) => state.setInspectorOpen);
  const [pivotState, setPivotState] = useState<PivotState>({ nodeId: null, pivots: [] });

  const selectedNode = nodes.find((node) => node.id === selectedNodeId);
  const loading = Boolean(selectedNode) && pivotState.nodeId !== selectedNode?.id;
  const pivots = pivotState.nodeId === selectedNode?.id ? pivotState.pivots : [];

  useEffect(() => {
    if (!selectedNode) return;
    let active = true;

    api
      .getPivotSuggestions(selectedNode.id)
      .then((nextPivots) => {
        if (active) setPivotState({ nodeId: selectedNode.id, pivots: nextPivots });
      })
      .catch(() => {
        if (active) setPivotState({ nodeId: selectedNode.id, pivots: [] });
      });

    return () => {
      active = false;
    };
  }, [selectedNode]);

  if (!selectedNode) return null;

  return (
    <div className={`node-inspector ${inspectorOpen ? 'open' : ''}`}>
      <div className="node-inspector-header">
        <h3 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--accent-secondary)' }}>
          INSPECTEUR D&apos;ENTITÉ
        </h3>
        <button className="btn-icon" onClick={() => setInspectorOpen(false)} aria-label="Fermer l’inspecteur">
          <svg fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" width="18" height="18">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <div style={{ marginBottom: 'var(--space-lg)' }}>
        <div style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '2px' }}>
          Type : {selectedNode.type}
        </div>
        <div className="mono" style={{ fontSize: '14px', fontWeight: 700, wordBreak: 'break-all', color: 'var(--accent-primary)' }}>
          {selectedNode.label}
        </div>
      </div>

      <div style={{ marginBottom: 'var(--space-lg)' }}>
        <h4 style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: 'var(--space-sm)', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '4px' }}>
          Propriétés
        </h4>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {Object.entries(selectedNode.data).map(([key, value]) => (
            <div key={key} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
              <span style={{ color: 'var(--text-secondary)', textTransform: 'capitalize' }}>{key}</span>
              <span className="mono" style={{ color: 'var(--text-primary)' }}>{String(value)}</span>
            </div>
          ))}
          {selectedNode.first_seen && (
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
              <span style={{ color: 'var(--text-secondary)' }}>First Seen</span>
              <span className="mono" style={{ color: 'var(--text-muted)' }}>
                {new Date(selectedNode.first_seen).toLocaleString()}
              </span>
            </div>
          )}
        </div>
      </div>

      <div>
        <h4 style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: 'var(--space-sm)', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '4px' }}>
          Pivots Suggérés (Auto-OSINT)
        </h4>

        {loading ? (
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Calcul des corrélations...</div>
        ) : pivots.length === 0 ? (
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Aucun pivot évident identifié</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-xs)' }}>
            {pivots.map((pivot) => (
              <div key={pivot.uid} style={{
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-subtle)',
                padding: 'var(--space-sm)',
                borderRadius: 'var(--radius-md)',
                fontSize: '12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}>
                <div>
                  <span className="mono" style={{ color: 'var(--accent-primary)', display: 'block', wordBreak: 'break-all' }}>
                    {String(pivot.properties.ip ?? pivot.properties.email ?? pivot.uid)}
                  </span>
                  <span style={{ fontSize: '10px', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                    Score: {pivot.pivot_score} | {pivot.entity_type}
                  </span>
                </div>
                <button className="btn-icon" title="Préparer une investigation sur cette cible" style={{ color: 'var(--accent-secondary)' }}>
                  <svg fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" width="16" height="16">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12.75 15l3-3m0 0l-3-3m3 3h-7.5M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default NodeInspector;
