// ==============================================================================
// Project ARGUS-INT - Dashboard Page
// ==============================================================================

'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAppStore } from '@/lib/store';
import { api } from '@/lib/api';

function statusClass(status: string): string {
  if (status === 'DONE' || status === 'COMPLETED') return 'badge-success';
  if (status === 'RUNNING' || status === 'COLLECTING' || status === 'CORRELATING') {
    return 'badge-info badge-pulse';
  }
  if (status === 'PENDING') return 'badge-warning';
  return 'badge-danger';
}

export default function Dashboard() {
  const {
    nodes,
    edges,
    investigations,
    workers,
    setGraph,
    setInvestigations,
    setWorkers,
  } = useAppStore();
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    Promise.all([api.getGraph(), api.getInvestigations(), api.getWorkers()])
      .then(([graph, nextInvestigations, nextWorkers]) => {
        if (!active) return;
        setGraph(graph.nodes, graph.edges);
        setInvestigations(nextInvestigations);
        setWorkers(nextWorkers);
        setLoadError(null);
      })
      .catch(() => {
        if (active) setLoadError('Le backend est indisponible. Aucune donnée simulée n’est affichée.');
      });

    return () => {
      active = false;
    };
  }, [setGraph, setInvestigations, setWorkers]);

  const activeInvestigations = investigations.filter((investigation) =>
    ['RUNNING', 'COLLECTING', 'CORRELATING', 'PENDING'].includes(investigation.status)
  ).length;
  const onlineWorkers = workers.filter((worker) => worker.status !== 'offline').length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-lg)' }} className="animate-in">
      {loadError && (
        <div className="card" role="alert" style={{ color: 'var(--accent-danger)' }}>
          {loadError}
        </div>
      )}

      <div className="stats-grid">
        <div className="stat-card" data-accent="green">
          <div className="stat-value">{activeInvestigations}</div>
          <div className="stat-label">Investigations Actives</div>
        </div>
        <div className="stat-card" data-accent="cyan">
          <div className="stat-value">{nodes.length}</div>
          <div className="stat-label">Entités dans le Graphe</div>
        </div>
        <div className="stat-card" data-accent="purple">
          <div className="stat-value">{edges.length}</div>
          <div className="stat-label">Corrélations Trouvées</div>
        </div>
        <div className="stat-card" data-accent="orange">
          <div className="stat-value">{onlineWorkers} / {workers.length}</div>
          <div className="stat-label">Workers en ligne</div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: 'var(--space-lg)' }}>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', minHeight: '320px' }}>
          <div className="card-header">
            <h3 className="card-title">Investigations Récentes</h3>
            <Link href="/investigations" className="btn" style={{ fontSize: '11px', padding: '4px 8px' }}>
              Voir tout
            </Link>
          </div>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Cible</th>
                  <th>Type</th>
                  <th>Statut</th>
                  <th>Résultats</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {investigations.slice(0, 5).map((investigation) => (
                  <tr key={investigation.id}>
                    <td className="mono" style={{ fontWeight: 600 }}>
                      <Link href={`/investigations/${investigation.id}`}>{investigation.target}</Link>
                    </td>
                    <td className="mono" style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                      {investigation.target_type}
                    </td>
                    <td>
                      <span className={`badge ${statusClass(investigation.status)}`}>
                        <span className="badge-dot" /> {investigation.status}
                      </span>
                    </td>
                    <td className="mono">{investigation.result_count}</td>
                    <td className="mono" style={{ color: 'var(--text-muted)' }}>
                      {new Date(investigation.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
          <div className="card-header">
            <h3 className="card-title">Flux de Fusion Celery</h3>
          </div>
          <div className="worker-grid" style={{ gridTemplateColumns: '1fr' }}>
            {workers.map((worker) => (
              <div key={worker.name} className="worker-card">
                <span className={`worker-indicator ${worker.status === 'online' ? 'online' : worker.status === 'busy' ? 'online badge-pulse' : 'offline'}`} />
                <div style={{ flex: 1 }}>
                  <div className="worker-name">{worker.name}</div>
                  <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                    Queue: {worker.queue} | Success: {worker.tasks_completed}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
