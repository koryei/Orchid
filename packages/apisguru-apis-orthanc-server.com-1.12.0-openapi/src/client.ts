import { ENDPOINTS, findEndpoint } from "./endpoints";
import type { Endpoint } from "./endpoints";

export type { Endpoint };
export { ENDPOINTS, findEndpoint };

export const SDK_ENDPOINTS: readonly Endpoint[] = ENDPOINTS;

export type ParamValue = string | number | boolean | null | undefined;
export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;
export type RequestBody = BodyInit | Record<string, unknown> | unknown[] | undefined;

export interface RequestOptions {
  query?: Record<string, ParamValue>;
  headers?: Record<string, string>;
  body?: RequestBody;
  signal?: AbortSignal;
}

export interface OrthancClientOptions {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: FetchLike;
  retries?: number;
  retryDelayMs?: number;
  timeoutMs?: number;
}

const RETRYABLE = new Set([429, 502, 503, 504]);

export class OrthancError extends Error {
  readonly status: number;
  readonly body: string;
  readonly method: string;
  readonly path: string;

  constructor(status: number, body: string, method: string, path: string) {
    super(`${method} ${path} -> HTTP ${status}`);
    this.name = "OrthancError";
    this.status = status;
    this.body = body;
    this.method = method;
    this.path = path;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseRetryAfter(value: string | null, fallbackMs: number): number {
  if (!value) return fallbackMs;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000;
  const timestamp = Date.parse(value);
  return Number.isNaN(timestamp) ? fallbackMs : Math.max(0, timestamp - Date.now());
}

export class OrthancClient {
  readonly baseUrl: string;
  private readonly headers: Record<string, string>;
  private readonly fetchImpl: FetchLike;
  private readonly retries: number;
  private readonly retryDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: OrthancClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? "http://localhost:8042";
    this.headers = options.headers ?? {};
    this.fetchImpl = options.fetch ?? ((input, init) => fetch(input, init));
    this.retries = options.retries ?? 2;
    this.retryDelayMs = options.retryDelayMs ?? 250;
    this.timeoutMs = options.timeoutMs ?? 0;
  }

  buildPath(path: string, params: Record<string, ParamValue> = {}): string {
    return path.replace(/\{([^{}]+)\}/g, (_match, name: string) => {
      const value = params[name];
      if (value === undefined || value === null) {
        throw new Error(`Missing path parameter "${name}" for ${path}`);
      }
      return encodeURIComponent(String(value));
    });
  }

  private async send(url: string, init: RequestInit): Promise<Response> {
    if (this.timeoutMs <= 0) return this.fetchImpl(url, init);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      return await this.fetchImpl(url, { ...init, signal: init.signal ?? controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  async request(
    method: string,
    path: string,
    params: Record<string, ParamValue> = {},
    options: RequestOptions = {}
  ): Promise<Response> {
    const url = new URL(this.buildPath(path, params), this.baseUrl);
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value !== undefined && value !== null) url.searchParams.append(key, String(value));
    }
    const headers = new Headers(this.headers);
    for (const [key, value] of Object.entries(options.headers ?? {})) headers.set(key, value);
    let body: BodyInit | undefined;
    const raw = options.body;
    if (raw !== undefined) {
      if (
        typeof raw === "string" ||
        raw instanceof URLSearchParams ||
        raw instanceof FormData ||
        raw instanceof Blob ||
        raw instanceof ArrayBuffer ||
        ArrayBuffer.isView(raw)
      ) {
        body = raw as BodyInit;
      } else {
        body = JSON.stringify(raw);
        if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
      }
    }
    let attempt = 0;
    for (;;) {
      const response = await this.send(url.toString(), { method, headers, body, signal: options.signal });
      if (attempt < this.retries && RETRYABLE.has(response.status)) {
        const delay = parseRetryAfter(response.headers.get("Retry-After"), this.retryDelayMs * (attempt + 1));
        await response.body?.cancel();
        await sleep(delay);
        attempt += 1;
        continue;
      }
      return response;
    }
  }

  async requestText(
    method: string,
    path: string,
    params: Record<string, ParamValue> = {},
    options: RequestOptions = {}
  ): Promise<string> {
    const response = await this.request(method, path, params, options);
    const text = await response.text();
    if (!response.ok) throw new OrthancError(response.status, text, method, path);
    return text;
  }

  async requestJson<T>(
    method: string,
    path: string,
    params: Record<string, ParamValue> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const text = await this.requestText(method, path, params, options);
    return (text.length > 0 ? JSON.parse(text) : undefined) as T;
  }

  async requestBytes(
    method: string,
    path: string,
    params: Record<string, ParamValue> = {},
    options: RequestOptions = {}
  ): Promise<Uint8Array> {
    const response = await this.request(method, path, params, options);
    if (!response.ok) throw new OrthancError(response.status, await response.text(), method, path);
    return new Uint8Array(await response.arrayBuffer());
  }

  async call(
    operationId: string,
    params: Record<string, ParamValue> = {},
    options: RequestOptions = {}
  ): Promise<Response> {
    const endpoint = findEndpoint(operationId);
    if (!endpoint) throw new Error(`Unknown operation "${operationId}"`);
    return this.request(endpoint.method, endpoint.path, params, options);
  }
}

export function createClient(options: OrthancClientOptions = {}): OrthancClient {
  return new OrthancClient(options);
}
