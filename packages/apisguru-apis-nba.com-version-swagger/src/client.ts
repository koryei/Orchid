import { ENDPOINT_ROWS, operationIdFor, pathParamNames } from "./endpoints";
import type { Method } from "./endpoints";

export type { Method };

export interface SDKEndpoint {
  method: string;
  path: string;
  operationId: string;
}

export interface SDKOptions {
  baseUrl?: string;
  fetch?: typeof fetch;
  headers?: Record<string, string>;
  timeoutMs?: number;
}

export interface RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export interface SDKResponse<T = unknown> {
  status: number;
  ok: boolean;
  headers: Headers;
  data: T;
}

export class SDKError extends Error {
  readonly status: number;
  readonly body: string;

  constructor(status: number, body: string, message?: string) {
    super(message ?? `request failed with status ${status}`);
    this.name = "SDKError";
    this.status = status;
    this.body = body;
  }
}

export const SDK_ENDPOINTS: SDKEndpoint[] = ENDPOINT_ROWS.map(([method, path]) => ({
  method,
  path,
  operationId: operationIdFor(method, path),
}));

export const SDK_OPERATIONS: Record<string, SDKEndpoint> = Object.fromEntries(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

const DEFAULT_BASE_URL = "https://stats.nba.com/stats";

function fillPath(path: string, params: Record<string, string | number> | undefined): string {
  const names = pathParamNames(path);
  if (names.length === 0) return path;
  if (!params) {
    throw new SDKError(0, "", `missing path parameters: ${names.join(", ")}`);
  }
  let out = path;
  for (const name of names) {
    const value = params[name];
    if (value === undefined) {
      throw new SDKError(0, "", `missing path parameter: ${name}`);
    }
    out = out.split(`{${name}}`).join(encodeURIComponent(String(value)));
  }
  return out;
}

function buildQuery(query: Record<string, string | number | boolean | undefined> | undefined): string {
  if (!query) return "";
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    search.append(key, String(value));
  }
  const text = search.toString();
  return text.length > 0 ? `?${text}` : "";
}

export class NBAStatsClient {
  readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private readonly defaultHeaders: Record<string, string>;
  private readonly timeoutMs: number | undefined;

  constructor(options: SDKOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.fetchImpl = options.fetch ?? globalThis.fetch;
    this.defaultHeaders = { Accept: "application/json", ...(options.headers ?? {}) };
    this.timeoutMs = options.timeoutMs;
  }

  async request<T = unknown>(
    method: Method,
    path: string,
    options: RequestOptions = {}
  ): Promise<SDKResponse<T>> {
    const url = `${this.baseUrl}${fillPath(path, options.pathParams)}${buildQuery(options.query)}`;
    const headers = new Headers(this.defaultHeaders);
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      headers.set(key, value);
    }

    let body: string | undefined;
    if (options.body !== undefined) {
      body = typeof options.body === "string" ? options.body : JSON.stringify(options.body);
      if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
    }

    const controller = new AbortController();
    const timeout = this.timeoutMs;
    const timer = timeout !== undefined ? setTimeout(() => controller.abort(), timeout) : undefined;
    if (options.signal) {
      if (options.signal.aborted) controller.abort();
      else options.signal.addEventListener("abort", () => controller.abort(), { once: true });
    }

    try {
      const response = await this.fetchImpl(url, {
        method,
        headers,
        body,
        signal: controller.signal,
      });
      const text = await response.text();
      let data: unknown = text;
      if (text.length > 0) {
        try {
          data = JSON.parse(text);
        } catch {
          data = text;
        }
      }
      if (!response.ok) {
        throw new SDKError(response.status, text);
      }
      return {
        status: response.status,
        ok: response.ok,
        headers: response.headers,
        data: data as T,
      };
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
  }

  async call<T = unknown>(operationId: string, options: RequestOptions = {}): Promise<SDKResponse<T>> {
    const endpoint = SDK_OPERATIONS[operationId];
    if (!endpoint) {
      throw new SDKError(0, "", `unknown operation: ${operationId}`);
    }
    return this.request<T>(endpoint.method as Method, endpoint.path, options);
  }
}

export function createClient(options: SDKOptions = {}): NBAStatsClient {
  return new NBAStatsClient(options);
}
