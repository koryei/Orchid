import { ENDPOINT_TABLE } from "./endpoints/index.js";

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

export interface EndpointRow {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

export interface EndpointSummary {
  method: string;
  path: string;
  operationId: string;
}

export type ParamValue = string | number | boolean;

export interface RequestOptions {
  params?: Record<string, ParamValue>;
  query?: Record<string, ParamValue | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  timeoutMs?: number;
}

export interface ClientConfig {
  baseUrl: string;
  token?: string;
  headers?: Record<string, string>;
  fetch?: typeof fetch;
  timeoutMs?: number;
}

export class OrchidHttpError extends Error {
  readonly status: number;
  readonly url: string;
  readonly bodyText: string;

  constructor(status: number, url: string, bodyText: string) {
    super(`HTTP ${status} for ${url}`);
    this.name = "OrchidHttpError";
    this.status = status;
    this.url = url;
    this.bodyText = bodyText;
  }
}

const PATH_PARAM = /\{([^}]+)\}/g;

export function pathParams(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(PATH_PARAM)) {
    const name = match[1];
    if (name !== undefined) names.push(name);
  }
  return names;
}

export function fillPath(path: string, params: Record<string, ParamValue> | undefined): string {
  return path.replace(PATH_PARAM, (whole, name: string) => {
    const value = params?.[name];
    if (value === undefined) return whole;
    return encodeURIComponent(String(value));
  });
}

const TABLE: readonly EndpointRow[] = ENDPOINT_TABLE as readonly EndpointRow[];

export const SDK_ENDPOINTS: EndpointSummary[] = TABLE.map((row) => ({
  method: row.method,
  path: row.path,
  operationId: row.operationId,
}));

const BY_KEY = new Map<string, EndpointRow>();
for (const row of TABLE) {
  BY_KEY.set(`${row.method} ${row.path}`, row);
}

export function findEndpoint(method: string, path: string): EndpointRow | undefined {
  return BY_KEY.get(`${method.toUpperCase()} ${path}`);
}

export function findEndpointByOperationId(operationId: string): EndpointRow | undefined {
  for (const row of TABLE) {
    if (row.operationId === operationId) return row;
  }
  return undefined;
}

function buildQuery(query: Record<string, ParamValue | undefined> | undefined): string {
  if (!query) return "";
  const search = new URLSearchParams();
  for (const key of Object.keys(query).sort()) {
    const value = query[key];
    if (value === undefined) continue;
    search.append(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

export class KubernetesClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number | undefined;

  constructor(config: ClientConfig) {
    this.baseUrl = config.baseUrl.replace(/\/+$/, "");
    this.token = config.token;
    this.headers = config.headers ?? {};
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs;
  }

  url(method: string, path: string, options: RequestOptions = {}): string {
    const filled = fillPath(path, options.params);
    const query: Record<string, ParamValue | undefined> = { ...(options.query ?? {}) };
    if (options.params) {
      const used = new Set(pathParams(path));
      for (const key of Object.keys(options.params)) {
        if (!used.has(key)) query[key] = options.params[key];
      }
    }
    void method;
    return `${this.baseUrl}${filled}${buildQuery(query)}`;
  }

  async send(method: string, path: string, options: RequestOptions = {}): Promise<Response> {
    const url = this.url(method, path, options);
    const headers: Record<string, string> = { Accept: "application/json", ...this.headers, ...(options.headers ?? {}) };
    if (this.token) headers.Authorization = `Bearer ${this.token}`;
    const init: RequestInit = { method, headers };
    if (options.body !== undefined) {
      headers["Content-Type"] = headers["Content-Type"] ?? "application/json";
      init.body = JSON.stringify(options.body);
    }
    if (options.signal) init.signal = options.signal;
    const timeoutMs = options.timeoutMs ?? this.timeoutMs;
    if (timeoutMs !== undefined && !options.signal) {
      init.signal = AbortSignal.timeout(timeoutMs);
    }
    return this.fetchImpl(url, init);
  }

  async request(method: string, path: string, options: RequestOptions = {}): Promise<Response> {
    const response = await this.send(method, path, options);
    if (!response.ok) {
      const text = await response.text().catch(() => "");
      throw new OrchidHttpError(response.status, this.url(method, path, options), text);
    }
    return response;
  }

  async json<T = unknown>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const response = await this.request(method, path, options);
    if (response.status === 204) return undefined as T;
    const text = await response.text();
    if (!text) return undefined as T;
    return JSON.parse(text) as T;
  }

  async text(method: string, path: string, options: RequestOptions = {}): Promise<string> {
    const response = await this.request(method, path, options);
    return response.text();
  }

  call<T = unknown>(operationId: string, options: RequestOptions = {}): Promise<T> {
    const row = findEndpointByOperationId(operationId);
    if (!row) return Promise.reject(new Error(`unknown operationId: ${operationId}`));
    return this.json<T>(row.method, row.path, options);
  }
}

export function createClient(config: ClientConfig): KubernetesClient {
  return new KubernetesClient(config);
}
