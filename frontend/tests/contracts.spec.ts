import { expect, test } from '@playwright/test';
import {
  asGraphEdgeApi,
  asGraphNodeApi,
  isGraphHandshakeMessage,
  isGraphUpdateMessage,
  normalizeGraphEdge,
  normalizeGraphNode,
  normalizeInvestigation,
} from '../src/lib/contracts';

test('normalise une réponse d’investigation backend complète', () => {
  const investigation = normalizeInvestigation({
    investigation_id: 'a3df4ea4-783f-4d2c-9fde-d086650c40c8',
    status: 'COLLECTING',
    result_count: 3,
    created_at: '2026-08-16T10:00:00Z',
    target: 'target@example.invalid',
    target_type: 'email',
    depth: 2,
  }, {
    target: 'target@example.invalid',
    target_type: 'email',
    depth: 2,
  });

  expect(investigation).toMatchObject({
    id: 'a3df4ea4-783f-4d2c-9fde-d086650c40c8',
    status: 'COLLECTING',
    target: 'target@example.invalid',
    target_type: 'email',
    depth: 2,
    result_count: 3,
  });
});

test('normalise les exports graphe backend avec des valeurs optionnelles sûres', () => {
  const node = asGraphNodeApi({
    id: 'email:test@example.invalid',
    label: 'Email',
    data: { type: 'email', first_seen: '2026-08-16T10:00:00Z', confidence: 0.8 },
  });
  const edge = asGraphEdgeApi({
    source: 'email:test@example.invalid',
    target: 'domain:example.invalid',
    type: 'RELATED_TO',
    data: { confidence: 1.5 },
  });

  expect(node).not.toBeNull();
  expect(edge).not.toBeNull();
  expect(normalizeGraphNode(node!)).toMatchObject({ type: 'email', first_seen: '2026-08-16T10:00:00Z' });
  expect(normalizeGraphEdge(edge!)).toMatchObject({ confidence: 1 });
});

test('distingue les poignées de main et les mises à jour WebSocket backend', () => {
  const handshake = {
    type: 'handshake',
    investigation_id: 'inv-1',
    heartbeat_interval: 30,
  };
  const update = {
    investigation_id: 'inv-1',
    timestamp: '2026-08-16T10:00:00Z',
    event_type: 'node_added',
    payload: { node: { id: 'domain:example.invalid', label: 'Domain' } },
    sequence: 4,
  };

  expect(isGraphHandshakeMessage(handshake)).toBeTruthy();
  expect(isGraphUpdateMessage(handshake)).toBeFalsy();
  expect(isGraphUpdateMessage(update)).toBeTruthy();
  expect(isGraphHandshakeMessage(update)).toBeFalsy();
});
