export const INVESTIGATION_STATUSES = [
  'PENDING',
  'RUNNING',
  'COLLECTING',
  'CORRELATING',
  'COMPLETED',
  'DONE',
  'FAILED',
] as const;

export type InvestigationStatus = (typeof INVESTIGATION_STATUSES)[number];

export interface InvestigationResponse {
  investigation_id: string;
  status: InvestigationStatus;
  message?: string | null;
  result_count: number;
  created_at?: string | null;
  target?: string | null;
  target_type?: string | null;
  depth?: number | null;
}

export interface Investigation {
  id: string;
  target: string;
  target_type: string;
  depth: number;
  status: InvestigationStatus;
  created_at: string;
  completed_at?: string;
  result_count: number;
  modules_used: string[];
}

export type GraphNodeType =
  | 'email'
  | 'username'
  | 'ip'
  | 'domain'
  | 'wallet'
  | 'person'
  | 'service'
  | 'phone';

export type GraphPropertyValue = string | number | boolean | null;
export type GraphProperties = Record<string, GraphPropertyValue>;

export interface GraphNodeApi {
  id: string;
  label: string;
  data?: Record<string, unknown>;
}

export interface GraphEdgeApi {
  source: string;
  target: string;
  type: string;
  data?: Record<string, unknown>;
}

export interface GraphNode {
  id: string;
  label: string;
  type: GraphNodeType;
  data: GraphProperties;
  investigation_id?: string;
  first_seen?: string;
  last_seen?: string;
}

export interface GraphEdge {
  source: string;
  target: string;
  type: string;
  confidence: number;
  data?: GraphProperties;
  first_seen?: string;
}

export interface GraphExportResponse {
  nodes: GraphNodeApi[];
  edges: GraphEdgeApi[];
}

export interface PivotSuggestion {
  uid: string;
  entity_type: string;
  pivot_score: number;
  properties: GraphProperties;
}

export interface WorkerInfo {
  name: string;
  queue: string;
  status: 'online' | 'offline' | 'busy';
  tasks_completed: number;
  tasks_failed: number;
  avg_time_ms: number;
}

export interface GraphHandshakeMessage {
  type: 'handshake' | 'subscribed';
  investigation_id: string;
  connection_id?: string;
  heartbeat_interval?: number;
}

export interface GraphUpdateMessage {
  investigation_id: string;
  timestamp: string;
  event_type: 'node_added' | 'edge_added' | 'edge_updated' | 'bulk_update' | 'pivot_suggested';
  payload: Record<string, unknown>;
  sequence: number;
}

export type GraphSocketMessage = GraphHandshakeMessage | GraphUpdateMessage;

const graphNodeTypes = new Set<GraphNodeType>([
  'email',
  'username',
  'ip',
  'domain',
  'wallet',
  'person',
  'service',
  'phone',
]);

function asString(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

function asFiniteNumber(value: unknown, fallback = 0): number {
  const numeric = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(numeric) ? numeric : fallback;
}

function normalizeProperties(value: Record<string, unknown> | undefined): GraphProperties {
  if (!value) return {};

  return Object.fromEntries(
    Object.entries(value).filter(([, property]) =>
      property === null || ['string', 'number', 'boolean'].includes(typeof property)
    )
  ) as GraphProperties;
}

function normalizeNodeType(value: unknown, fallback: string): GraphNodeType {
  const candidate = asString(value)?.toLowerCase() ?? fallback.toLowerCase();
  return graphNodeTypes.has(candidate as GraphNodeType) ? (candidate as GraphNodeType) : 'service';
}

function parseTargetFromMessage(message: string | null | undefined): string | undefined {
  if (!message) return undefined;
  const match = /^Target:\s*(.+)$/i.exec(message.trim());
  return match?.[1];
}

export function normalizeInvestigation(
  response: InvestigationResponse,
  fallback: Pick<Investigation, 'target' | 'target_type' | 'depth'> = {
    target: parseTargetFromMessage(response.message) ?? response.investigation_id,
    target_type: 'unknown',
    depth: 1,
  }
): Investigation {
  return {
    id: response.investigation_id,
    target: response.target ?? fallback.target,
    target_type: response.target_type ?? fallback.target_type,
    depth: response.depth ?? fallback.depth,
    status: response.status,
    created_at: response.created_at ?? new Date(0).toISOString(),
    result_count: response.result_count,
    modules_used: [],
  };
}

export function normalizeGraphNode(node: GraphNodeApi): GraphNode {
  const properties = normalizeProperties(node.data);
  const type = normalizeNodeType(properties.type, node.label);

  return {
    id: node.id,
    label: asString(properties.label) ?? node.label,
    type,
    data: properties,
    investigation_id: asString(properties.investigation_id),
    first_seen: asString(properties.first_seen),
    last_seen: asString(properties.last_seen),
  };
}

export function normalizeGraphEdge(edge: GraphEdgeApi): GraphEdge {
  const properties = normalizeProperties(edge.data);
  const confidence = Math.min(1, Math.max(0, asFiniteNumber(properties.confidence, 0.5)));

  return {
    source: edge.source,
    target: edge.target,
    type: edge.type,
    confidence,
    data: properties,
    first_seen: asString(properties.first_seen),
  };
}

export function isGraphUpdateMessage(value: unknown): value is GraphUpdateMessage {
  if (!value || typeof value !== 'object') return false;
  const message = value as Record<string, unknown>;
  return (
    typeof message.investigation_id === 'string' &&
    typeof message.event_type === 'string' &&
    typeof message.payload === 'object' &&
    message.payload !== null &&
    typeof message.sequence === 'number'
  );
}

export function isGraphHandshakeMessage(value: unknown): value is GraphHandshakeMessage {
  if (!value || typeof value !== 'object') return false;
  const message = value as Record<string, unknown>;
  return (
    (message.type === 'handshake' || message.type === 'subscribed') &&
    typeof message.investigation_id === 'string'
  );
}

export function asGraphNodeApi(value: unknown): GraphNodeApi | null {
  if (!value || typeof value !== 'object') return null;
  const node = value as Record<string, unknown>;
  return typeof node.id === 'string' && typeof node.label === 'string'
    ? { id: node.id, label: node.label, data: node.data as Record<string, unknown> | undefined }
    : null;
}

export function asGraphEdgeApi(value: unknown): GraphEdgeApi | null {
  if (!value || typeof value !== 'object') return null;
  const edge = value as Record<string, unknown>;
  return (
    typeof edge.source === 'string' &&
    typeof edge.target === 'string' &&
    typeof edge.type === 'string'
  )
    ? {
        source: edge.source,
        target: edge.target,
        type: edge.type,
        data: edge.data as Record<string, unknown> | undefined,
      }
    : null;
}
