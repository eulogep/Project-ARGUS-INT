// ==============================================================================
// Project ARGUS-INT - Typed API Client
// ==============================================================================

import {
  type GraphExportResponse,
  type GraphEdge,
  type GraphNode,
  type Investigation,
  type InvestigationResponse,
  type PivotSuggestion,
  type WorkerInfo,
  normalizeGraphEdge,
  normalizeGraphNode,
  normalizeInvestigation,
} from './contracts';
import { mockEdges, mockInvestigations, mockNodes, mockWorkers } from './mock-data';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
const MOCK_MODE_ENABLED = process.env.NEXT_PUBLIC_API_MODE === 'mock';

interface WorkerMetricResponse {
  name: string;
  status: string;
  queue: string;
  tasks_completed: number;
  avg_time_ms: number;
}

interface CreateInvestigationInput {
  target: string;
  targetType: string;
  depth: number;
}

function normalizeWorker(metric: WorkerMetricResponse): WorkerInfo {
  const status = ['online', 'offline', 'busy'].includes(metric.status)
    ? (metric.status as WorkerInfo['status'])
    : 'offline';

  return {
    ...metric,
    status,
    tasks_failed: 0,
  };
}

class ApiClient {
  private useMock = MOCK_MODE_ENABLED;
  private token: string | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      const mode = localStorage.getItem('argus-api-mode');
      this.useMock = mode === 'mock' || (mode === null && MOCK_MODE_ENABLED);
      this.token = localStorage.getItem('argus-jwt-token');
    }
  }

  setApiMode(mode: 'live' | 'mock') {
    this.useMock = mode === 'mock';
    if (typeof window !== 'undefined') {
      localStorage.setItem('argus-api-mode', mode);
    }
  }

  isMockMode() {
    return this.useMock;
  }

  setToken(token: string | null) {
    this.token = token;
    if (typeof window !== 'undefined') {
      if (token) {
        localStorage.setItem('argus-jwt-token', token);
      } else {
        localStorage.removeItem('argus-jwt-token');
      }
    }
  }

  getToken() {
    return this.token;
  }

  private async request<T>(
    path: string,
    options: RequestInit = {},
    retries = 3,
    delay = 1_000
  ): Promise<T> {
    const headers = new Headers(options.headers || {});

    if (this.token) {
      headers.set('Authorization', `Bearer ${this.token}`);
    }

    headers.set('Accept', 'application/json');
    if (options.body) headers.set('Content-Type', 'application/json');

    const url = `${API_BASE_URL}${path}`;

    try {
      const response = await fetch(url, { ...options, headers });
      if (!response.ok) {
        throw new Error(`HTTP Error ${response.status}: ${response.statusText}`);
      }
      return (await response.json()) as T;
    } catch (error) {
      if (retries > 0) {
        await new Promise((resolve) => setTimeout(resolve, delay));
        return this.request<T>(path, options, retries - 1, delay * 2);
      }
      throw error;
    }
  }

  async getInvestigations(): Promise<Investigation[]> {
    if (this.useMock) return mockInvestigations;

    const responses = await this.request<InvestigationResponse[]>('/api/v1/investigations');
    return responses.map((response) => normalizeInvestigation(response));
  }

  async createInvestigation({ target, targetType, depth }: CreateInvestigationInput): Promise<Investigation> {
    if (this.useMock) {
      const investigation: Investigation = {
        id: `inv-${Math.random().toString(36).slice(2, 8)}`,
        target,
        target_type: targetType,
        depth,
        status: 'PENDING',
        created_at: new Date().toISOString(),
        result_count: 0,
        modules_used: [],
      };
      mockInvestigations.unshift(investigation);
      return investigation;
    }

    const response = await this.request<InvestigationResponse>('/api/v1/investigations', {
      method: 'POST',
      body: JSON.stringify({ target, target_type: targetType, depth }),
    });

    return normalizeInvestigation(response, { target, target_type: targetType, depth });
  }

  async getGraph(investigationId?: string): Promise<{ nodes: GraphNode[]; edges: GraphEdge[] }> {
    if (this.useMock) return { nodes: mockNodes, edges: mockEdges };

    const path = investigationId
      ? `/api/v1/graph/export?investigation_id=${encodeURIComponent(investigationId)}`
      : '/api/v1/graph/export';
    const data = await this.request<GraphExportResponse>(path);

    return {
      nodes: data.nodes.map(normalizeGraphNode),
      edges: data.edges.map(normalizeGraphEdge),
    };
  }

  async getPivotSuggestions(nodeUid: string): Promise<PivotSuggestion[]> {
    if (this.useMock) {
      return [
        {
          uid: `pivot-${Math.random().toString(36).slice(2, 7)}`,
          entity_type: 'ip',
          pivot_score: 4.8,
          properties: { ip: '185.220.101.50', country: 'DE' },
        },
      ];
    }

    return this.request<PivotSuggestion[]>(
      `/api/v1/graph/pivots?uid=${encodeURIComponent(nodeUid)}`
    );
  }

  async getWorkers(): Promise<WorkerInfo[]> {
    if (this.useMock) return mockWorkers;

    const workers = await this.request<WorkerMetricResponse[]>('/api/v1/modules/workers');
    return workers.map(normalizeWorker);
  }
}

export const api = new ApiClient();
