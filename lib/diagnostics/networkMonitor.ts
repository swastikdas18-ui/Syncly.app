/**
 * Lightweight development-only network diagnostic utility.
 * Records request metadata (endpoint pathname, method, status, duration, trigger)
 * without logging credentials, tokens, message bodies, or PII.
 * Disabled in production by default.
 */

export type RequestTrigger =
  | 'initial'
  | 'user_action'
  | 'realtime'
  | 'polling'
  | 'auth'
  | 'unknown';

export interface NetworkDiagnosticEntry {
  endpoint: string;
  method: string;
  timestamp: number;
  durationMs: number;
  status: number;
  trigger: RequestTrigger;
  source?: string;
}

interface NetworkDiagnosticsAPI {
  getRecent: () => NetworkDiagnosticEntry[];
  getCountsByEndpoint: () => Record<string, number>;
  getSummary: () => {
    totalRequests: number;
    byEndpoint: Record<string, number>;
    byStatus: Record<string, number>;
  };
  reset: () => void;
}

const MAX_ENTRIES = 250;
const entries: NetworkDiagnosticEntry[] = [];
let installed = false;

function sanitizeEndpoint(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl, typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
    // Keep only pathname (plus safe non-PII query key names, no values)
    const keys = Array.from(parsed.searchParams.keys());
    return keys.length > 0 ? `${parsed.pathname}?keys=${keys.join(',')}` : parsed.pathname;
  } catch {
    return rawUrl.split('?')[0] || 'unknown';
  }
}

export function recordNetworkRequest(entry: NetworkDiagnosticEntry): void {
  if (process.env.NODE_ENV !== 'development') return;
  entries.push(entry);
  if (entries.length > MAX_ENTRIES) {
    entries.shift();
  }
}

export function installDevNetworkMonitor(): void {
  if (typeof window === 'undefined') return;
  if (process.env.NODE_ENV !== 'development') return;
  if (installed) return;
  installed = true;

  const originalFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const start = performance.now();
    const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const method = (init?.method || (typeof input !== 'string' && !(input instanceof URL) ? input.method : 'GET') || 'GET').toUpperCase();
    const endpoint = sanitizeEndpoint(rawUrl);

    try {
      const response = await originalFetch(input, init);
      recordNetworkRequest({
        endpoint,
        method,
        timestamp: Date.now(),
        durationMs: Math.round(performance.now() - start),
        status: response.status,
        trigger: endpoint.includes('/auth') ? 'auth' : 'unknown',
      });
      return response;
    } catch (err) {
      recordNetworkRequest({
        endpoint,
        method,
        timestamp: Date.now(),
        durationMs: Math.round(performance.now() - start),
        status: 0,
        trigger: endpoint.includes('/auth') ? 'auth' : 'unknown',
      });
      throw err;
    }
  };

  const api: NetworkDiagnosticsAPI = {
    getRecent: () => [...entries],
    getCountsByEndpoint: () => {
      const counts: Record<string, number> = {};
      for (const e of entries) {
        const key = `${e.method} ${e.endpoint}`;
        counts[key] = (counts[key] || 0) + 1;
      }
      return counts;
    },
    getSummary: () => {
      const byEndpoint: Record<string, number> = {};
      const byStatus: Record<string, number> = {};
      for (const e of entries) {
        const key = `${e.method} ${e.endpoint}`;
        byEndpoint[key] = (byEndpoint[key] || 0) + 1;
        const st = String(e.status);
        byStatus[st] = (byStatus[st] || 0) + 1;
      }
      return {
        totalRequests: entries.length,
        byEndpoint,
        byStatus,
      };
    },
    reset: () => {
      entries.length = 0;
    },
  };

  (window as any).__synclyNetworkDiagnostics = api;
}
