import { endpointTable } from "./endpoints";
import type { EndpointRow } from "./endpoints";

export type { EndpointRow };

export interface SDKEndpoint {
  method: string;
  path: string;
  operationId: string;
}

export interface RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, string | number | boolean | null | undefined>;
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

export interface ClientConfig {
  baseUrl?: string;
  accessToken?: string;
  fetch?: typeof fetch;
  timeoutMs?: number;
}

export class OrchidApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  constructor(status: number, body: unknown, message?: string) {
    super(message ?? `HTTP ${status}`);
    this.name = "OrchidApiError";
    this.status = status;
    this.body = body;
  }
}

export const SDK_ENDPOINTS: readonly SDKEndpoint[] = endpointTable.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

const DEFAULT_BASE_URL = "https://enterpriseapi.unicourt.com";

function encodePath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value === null) {
      throw new Error(`missing path parameter "${name}" for ${template}`);
    }
    return encodeURIComponent(String(value));
  });
}

function buildQuery(query: Record<string, string | number | boolean | null | undefined>): string {
  const search = new URLSearchParams();
  for (const key of Object.keys(query)) {
    const value = query[key];
    if (value === undefined || value === null) continue;
    search.append(key, String(value));
  }
  const serialized = search.toString();
  return serialized.length > 0 ? `?${serialized}` : "";
}

export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.accessToken = config.accessToken;
    this.fetchImpl = config.fetch ?? globalThis.fetch.bind(globalThis) as typeof fetch;
    this.timeoutMs = config.timeoutMs ?? 30_000;
  }

  async request<T = unknown>(method: string, path: string, options: RequestOptions = {}): Promise<SDKResponse<T>> {
    const resolvedPath = encodePath(path, options.pathParams ?? {});
    const url = `${this.baseUrl}${resolvedPath}${buildQuery(options.query ?? {})}`;
    const headers = new Headers({ Accept: "application/json" });
    if (this.accessToken) headers.set("Authorization", `Bearer ${this.accessToken}`);
    for (const [key, value] of Object.entries(options.headers ?? {})) headers.set(key, value);
    let payload: string | undefined;
    if (options.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(options.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    if (options.signal) {
      options.signal.addEventListener("abort", () => controller.abort(), { once: true });
    }
    try {
      const init: RequestInit = { method, headers, signal: controller.signal };
      if (payload !== undefined) init.body = payload;
      const response = await this.fetchImpl(url, init);
      const text = await response.text();
      const data = (text.length > 0 ? JSON.parse(text) : null) as T;
      return { status: response.status, ok: response.ok, headers: response.headers, data };
    } finally {
      clearTimeout(timer);
    }
  }

  async call<T = unknown>(operationId: string, options: RequestOptions = {}): Promise<SDKResponse<T>> {
    const row = endpointTable.find((entry) => entry[2] === operationId);
    if (!row) throw new Error(`unknown operationId "${operationId}"`);
    return this.request<T>(row[0], row[1], options);
  }

  get<T = unknown>(path: string, options: RequestOptions = {}): Promise<SDKResponse<T>> {
    return this.request<T>("GET", path, options);
  }

  post<T = unknown>(path: string, options: RequestOptions = {}): Promise<SDKResponse<T>> {
    return this.request<T>("POST", path, options);
  }

  put<T = unknown>(path: string, options: RequestOptions = {}): Promise<SDKResponse<T>> {
    return this.request<T>("PUT", path, options);
  }

  delete<T = unknown>(path: string, options: RequestOptions = {}): Promise<SDKResponse<T>> {
    return this.request<T>("DELETE", path, options);
  }
}

export function createClient(config: ClientConfig = {}): OrchidClient {
  return new OrchidClient(config);
}

export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name && !names.includes(name)) names.push(name);
  }
  return names;
}
