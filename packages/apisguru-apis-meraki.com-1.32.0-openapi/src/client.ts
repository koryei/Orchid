/**
 * Zero-dependency Meraki Dashboard SDK client.
 *
 * Every operation goes through one generic `request` function; the endpoint
 * catalogue is table-driven so 100% OpenAPI parity costs almost no bundle.
 */
import { ENDPOINTS } from "./endpoints/index";
import type { Endpoint } from "./endpoints/types";

export type { Endpoint } from "./endpoints/types";

export interface MerakiClientOptions {
  apiKey?: string;
  baseUrl?: string;
  fetch?: typeof fetch;
  headers?: Record<string, string>;
  timeoutMs?: number;
}

export interface RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, string | number | boolean | undefined | null>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export interface MerakiResponse<T = unknown> {
  status: number;
  ok: boolean;
  headers: Headers;
  data: T;
}

export interface SDKEndpoint {
  method: string;
  path: string;
  operationId: string;
}

export const SDK_ENDPOINTS: SDKEndpoint[] = ENDPOINTS.map((e: Endpoint) => ({
  method: e.method,
  path: e.path,
  operationId: e.operationId,
}));

const DEFAULT_BASE_URL = "https://api.meraki.com/api/v1";

export class MerakiApiError extends Error {
  readonly status: number;
  readonly payload: unknown;

  constructor(status: number, payload: unknown) {
    super(`Meraki API request failed with status ${status}`);
    this.name = "MerakiApiError";
    this.status = status;
    this.payload = payload;
  }
}

export function fillPath(template: string, params: Record<string, string | number> = {}): string {
  return template.replace(/\{([^{}]+)\}/g, (_whole: string, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter "${name}" for ${template}`);
    }
    return encodeURIComponent(String(value));
  });
}

export function buildQuery(query: Record<string, string | number | boolean | undefined | null> = {}): string {
  const search = new URLSearchParams();
  for (const key of Object.keys(query)) {
    const value = query[key];
    if (value === undefined || value === null) continue;
    search.append(key, String(value));
  }
  const serialized = search.toString();
  return serialized ? `?${serialized}` : "";
}

export class MerakiClient {
  readonly baseUrl: string;
  readonly apiKey: string | undefined;
  private readonly fetchImpl: typeof fetch;
  private readonly defaultHeaders: Record<string, string>;
  private readonly timeoutMs: number | undefined;

  constructor(options: MerakiClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiKey = options.apiKey;
    this.fetchImpl = options.fetch ?? globalThis.fetch;
    this.defaultHeaders = options.headers ?? {};
    this.timeoutMs = options.timeoutMs;
  }

  async request<T = unknown>(
    method: string,
    path: string,
    options: RequestOptions = {},
  ): Promise<MerakiResponse<T>> {
    const url = `${this.baseUrl}${fillPath(path, options.pathParams)}${buildQuery(options.query)}`;
    const headers = new Headers({ Accept: "application/json", ...this.defaultHeaders });
    if (this.apiKey) headers.set("Authorization", `Bearer ${this.apiKey}`);
    if (options.body !== undefined) headers.set("Content-Type", "application/json");
    for (const key of Object.keys(options.headers ?? {})) {
      headers.set(key, (options.headers ?? {})[key] as string);
    }
    const controller = new AbortController();
    const signal = options.signal ?? controller.signal;
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (this.timeoutMs !== undefined && options.signal === undefined) {
      timer = setTimeout(() => controller.abort(), this.timeoutMs);
    }
    try {
      const init: RequestInit = { method, headers, signal };
      if (options.body !== undefined) init.body = JSON.stringify(options.body);
      const response = await this.fetchImpl(url, init);
      const text = await response.text();
      let data: unknown = text;
      if (text.length > 0) {
        try {
          data = JSON.parse(text);
        } catch {
          data = text;
        }
      } else {
        data = undefined;
      }
      if (!response.ok) throw new MerakiApiError(response.status, data);
      return { status: response.status, ok: response.ok, headers: response.headers, data: data as T };
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
  }

  async get<T = unknown>(path: string, options: RequestOptions = {}): Promise<MerakiResponse<T>> {
    return this.request<T>("GET", path, options);
  }

  async post<T = unknown>(path: string, options: RequestOptions = {}): Promise<MerakiResponse<T>> {
    return this.request<T>("POST", path, options);
  }

  async put<T = unknown>(path: string, options: RequestOptions = {}): Promise<MerakiResponse<T>> {
    return this.request<T>("PUT", path, options);
  }

  async delete<T = unknown>(path: string, options: RequestOptions = {}): Promise<MerakiResponse<T>> {
    return this.request<T>("DELETE", path, options);
  }

  /** Invoke an operation by its OpenAPI operationId. */
  async call<T = unknown>(
    operationId: string,
    options: RequestOptions = {},
  ): Promise<MerakiResponse<T>> {
    const endpoint = ENDPOINTS.find((e: Endpoint) => e.operationId === operationId);
    if (!endpoint) throw new Error(`Unknown operationId "${operationId}"`);
    return this.request<T>(endpoint.method, endpoint.path, options);
  }
}
