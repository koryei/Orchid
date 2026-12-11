/**
 * Zero-dependency TypeScript client for the Zoom REST API (2.0.0).
 * Built only on Web Standards: fetch, URL, Headers and AbortController.
 */
import { ENDPOINT_TABLE } from "./endpoints/index";

export interface Endpoint {
  method: string;
  path: string;
  operationId: string;
}

export function parseTable(raw: string): Endpoint[] {
  const out: Endpoint[] = [];
  for (const line of raw.split("\n")) {
    const row = line.trim();
    if (!row) continue;
    const first = row.indexOf(" ");
    if (first < 0) continue;
    const rest = row.slice(first + 1);
    const last = rest.lastIndexOf(" ");
    const method = row.slice(0, first).toUpperCase();
    const path = last < 0 ? rest : rest.slice(0, last);
    const operationId = last < 0 ? "" : rest.slice(last + 1);
    out.push({ method, path, operationId });
  }
  return out;
}

/** Full manifest of every (method, path) operation defined by the Zoom OpenAPI document. */
export const SDK_ENDPOINTS: Endpoint[] = parseTable(ENDPOINT_TABLE);

const BY_OPERATION = new Map<string, Endpoint>();
for (const endpoint of SDK_ENDPOINTS) {
  if (!BY_OPERATION.has(endpoint.operationId)) BY_OPERATION.set(endpoint.operationId, endpoint);
}

export const DEFAULT_BASE_URL = "https://api.zoom.us/v2";

export interface SDKConfig {
  baseUrl?: string;
  fetch?: typeof fetch;
  headers?: Record<string, string>;
  timeoutMs?: number;
}

export interface RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, string | number | boolean | undefined>;
  headers?: Record<string, string>;
  body?: string;
  signal?: AbortSignal;
}

export interface SDKResponse {
  operationId: string;
  method: string;
  path: string;
  url: string;
  status: number;
  ok: boolean;
  headers: Record<string, string>;
  body: string;
}

export class ZoomError extends Error {
  readonly status: number;
  readonly body: string;
  readonly operationId: string;

  constructor(status: number, body: string, operationId: string) {
    super(`Zoom request ${operationId} failed with status ${status}`);
    this.name = "ZoomError";
    this.status = status;
    this.body = body;
    this.operationId = operationId;
  }
}

export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name) names.push(name);
  }
  return names;
}

export function camel(name: string): string {
  const parts = name.split(/[^a-zA-Z0-9]+/).filter(Boolean);
  return parts
    .map((part, index) =>
      index === 0 ? part.toLowerCase() : part.charAt(0).toUpperCase() + part.slice(1).toLowerCase()
    )
    .join("");
}

function encodePathValue(value: string): string {
  return value
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, pathParams: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams[name];
    if (value === undefined) throw new Error(`Missing path parameter: ${name}`);
    return encodePathValue(String(value));
  });
}

export function buildUrl(baseUrl: string, endpoint: Endpoint, options: RequestOptions = {}): URL {
  const filled = buildPath(endpoint.path, options.pathParams ?? {});
  const base = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
  const url = new URL(filled.startsWith("/") ? filled.slice(1) : filled, base);
  const parts: string[] = [];
  for (const [name, value] of Object.entries(options.query ?? {})) {
    if (value === undefined) continue;
    parts.push(`${encodeURIComponent(name)}=${encodeURIComponent(String(value))}`);
  }
  url.search = parts.length > 0 ? parts.join("&") : "";
  return url;
}

export class ZoomClient {
  readonly baseUrl: string;
  readonly headers: Record<string, string>;
  readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(config: SDKConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = config.headers ?? {};
    this.timeoutMs = config.timeoutMs ?? 0;
    this.fetchImpl = config.fetch ?? fetch;
  }

  endpoint(operationId: string): Endpoint {
    const found = BY_OPERATION.get(operationId);
    if (!found) throw new Error(`Unknown operation: ${operationId}`);
    return found;
  }

  url(operationId: string, options: RequestOptions = {}): URL {
    return buildUrl(this.baseUrl, this.endpoint(operationId), options);
  }

  async requestEndpoint(endpoint: Endpoint, options: RequestOptions = {}): Promise<Response> {
    const url = buildUrl(this.baseUrl, endpoint, options);
    const headers = new Headers({ ...this.headers, ...(options.headers ?? {}) });
    const init: RequestInit = { method: endpoint.method, headers };
    if (options.body !== undefined) init.body = options.body;
    const signal = options.signal ?? (this.timeoutMs > 0 ? AbortSignal.timeout(this.timeoutMs) : undefined);
    if (signal) init.signal = signal;
    return this.fetchImpl(url, init);
  }

  async callEndpoint(endpoint: Endpoint, options: RequestOptions = {}): Promise<SDKResponse> {
    const url = buildUrl(this.baseUrl, endpoint, options);
    const response = await this.requestEndpoint(endpoint, options);
    const body = await response.text();
    return {
      operationId: endpoint.operationId,
      method: endpoint.method,
      path: endpoint.path,
      url: url.toString(),
      status: response.status,
      ok: response.ok,
      headers: Object.fromEntries(response.headers),
      body,
    };
  }

  request(operationId: string, options: RequestOptions = {}): Promise<Response> {
    return this.requestEndpoint(this.endpoint(operationId), options);
  }

  call(operationId: string, options: RequestOptions = {}): Promise<SDKResponse> {
    return this.callEndpoint(this.endpoint(operationId), options);
  }

  async callOrThrow(operationId: string, options: RequestOptions = {}): Promise<SDKResponse> {
    const result = await this.call(operationId, options);
    if (!result.ok) throw new ZoomError(result.status, result.body, operationId);
    return result;
  }
}

export function createClient(config: SDKConfig = {}): ZoomClient {
  return new ZoomClient(config);
}
