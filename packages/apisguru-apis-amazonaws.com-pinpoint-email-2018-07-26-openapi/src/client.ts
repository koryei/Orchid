/**
 * Zero-dependency TypeScript SDK for the Amazon Pinpoint Email API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface Endpoint {
  method: string;
  path: string;
  operationId: string;
}

export interface ClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof fetch;
  maxRetries?: number;
}

export interface RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, string | number | boolean | Array<string | number> | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export interface SDKResponse<T> {
  status: number;
  headers: Headers;
  data: T;
}

export const DEFAULT_BASE_URL = "https://email.us-east-1.amazonaws.com";
export const RETRYABLE_STATUS = [429, 500, 502, 503, 504];

export class OrchidApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(status: number, body: unknown, message?: string) {
    super(message ?? `Amazon Pinpoint Email request failed with status ${status}`);
    this.name = "OrchidApiError";
    this.status = status;
    this.body = body;
  }
}

function fillPath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

function parseBody(text: string, contentType: string): unknown {
  if (!text) return undefined;
  if (contentType.includes("json")) {
    try {
      return JSON.parse(text) as unknown;
    } catch {
      return text;
    }
  }
  return text;
}

function retryDelay(headers: Headers, attempt: number): number {
  const raw = headers.get("retry-after");
  if (raw) {
    const seconds = Number(raw);
    if (Number.isFinite(seconds) && seconds >= 0) return Math.min(seconds * 1000, 5000);
  }
  return Math.min(50 * 2 ** attempt, 2000);
}

export class PinpointEmailClient {
  readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof fetch;
  private readonly maxRetries: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.defaultHeaders = config.headers ?? {};
    this.fetchImpl = config.fetch ?? globalThis.fetch.bind(globalThis);
    this.maxRetries = config.maxRetries ?? 2;
  }

  buildUrl(path: string, options: RequestOptions = {}): URL {
    const [template] = path.split("#");
    const url = new URL(fillPath(template ?? "", options.pathParams ?? {}), this.baseUrl);
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value === undefined) continue;
      if (Array.isArray(value)) {
        for (const item of value) url.searchParams.append(key, String(item));
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  async request<T = unknown>(method: string, path: string, options: RequestOptions = {}): Promise<SDKResponse<T>> {
    const url = this.buildUrl(path, options);
    const headers = new Headers({ ...this.defaultHeaders, ...(options.headers ?? {}) });
    let payload: string | undefined;
    if (options.body !== undefined) {
      payload = typeof options.body === "string" ? options.body : JSON.stringify(options.body);
      if (!headers.has("content-type")) headers.set("content-type", "application/json");
    }

    let attempt = 0;
    for (;;) {
      const init: RequestInit = { method, headers };
      if (payload !== undefined) init.body = payload;
      if (options.signal) init.signal = options.signal;
      const response = await this.fetchImpl(url.toString(), init);
      const text = await response.text();
      const data = parseBody(text, response.headers.get("content-type") ?? "");

      if (response.ok) {
        return { status: response.status, headers: response.headers, data: data as T };
      }
      if (RETRYABLE_STATUS.includes(response.status) && attempt < this.maxRetries) {
        await new Promise((resolve) => setTimeout(resolve, retryDelay(response.headers, attempt)));
        attempt += 1;
        continue;
      }
      throw new OrchidApiError(response.status, data);
    }
  }

  async call<T = unknown>(operationId: string, options: RequestOptions = {}): Promise<SDKResponse<T>> {
    const endpoint = OPERATIONS.get(operationId);
    if (!endpoint) throw new Error(`unknown operation: ${operationId}`);
    return this.request<T>(endpoint.method, endpoint.path, options);
  }
}

import { ENDPOINTS } from "./endpoints";

export const SDK_ENDPOINTS: Endpoint[] = ENDPOINTS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

const OPERATIONS = new Map<string, Endpoint>(SDK_ENDPOINTS.map((e) => [e.operationId, e]));

export { ENDPOINTS };
