import { ENDPOINT_ROWS } from "./endpoints/rows";

export const DEFAULT_BASE_URL = "https://dialogflow.googleapis.com";

export const RETRYABLE_STATUS = [429, 502, 503, 504] as const;

export interface SDKEndpoint {
  method: string;
  path: string;
  operationId: string;
}

export interface SDKConfig {
  baseUrl?: string;
  apiKey?: string;
  accessToken?: string;
  headers?: Record<string, string>;
  fetch?: typeof fetch;
  maxRetries?: number;
  retryDelayMs?: number;
}

export type QueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | (string | number | boolean)[];

export type QueryParams = Record<string, QueryValue>;

export interface RequestOptions {
  params?: Record<string, string | number | boolean>;
  query?: QueryParams;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Error raised for transport-level or non-2xx API responses. */
export class OrchidApiError extends Error {
  readonly status: number;
  readonly body: string;

  constructor(status: number, body: string, message?: string) {
    super(message ?? `Orchid request failed with status ${status}`);
    this.name = "OrchidApiError";
    this.status = status;
    this.body = body;
  }
}

export const SDK_ENDPOINTS: SDKEndpoint[] = ENDPOINT_ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

export function findEndpoint(operationId: string): SDKEndpoint | undefined {
  return SDK_ENDPOINTS.find((endpoint) => endpoint.operationId === operationId);
}

/** Substitutes `{param}` placeholders with URL-encoded values. */
export function buildPath(
  template: string,
  params: Record<string, string | number | boolean> = {}
): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new OrchidApiError(0, "", `Missing path parameter "${key}" for ${template}`);
    }
    return encodeURIComponent(String(value));
  });
}

/** Serialises query parameters, skipping nullish values and repeating arrays. */
export function buildQuery(query: QueryParams = {}): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      for (const item of value) search.append(key, String(item));
    } else {
      search.append(key, String(value));
    }
  }
  const serialised = search.toString();
  return serialised.length > 0 ? `?${serialised}` : "";
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function retryDelay(header: string | null, baseMs: number, attempt: number): number {
  if (header) {
    const seconds = Number(header);
    if (Number.isFinite(seconds) && seconds >= 0) return Math.min(seconds * 1000, 60_000);
    const timestamp = Date.parse(header);
    if (!Number.isNaN(timestamp)) return Math.max(0, Math.min(timestamp - Date.now(), 60_000));
  }
  return Math.min(baseMs * 2 ** attempt + Math.random() * baseMs, 60_000);
}

/** Zero-dependency Dialogflow v3 client built on fetch/URL/Headers/AbortController. */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey?: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof fetch;
  private readonly maxRetries: number;
  private readonly retryDelayMs: number;

  constructor(config: SDKConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiKey = config.apiKey;
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    if (config.accessToken) {
      this.defaultHeaders.Authorization = `Bearer ${config.accessToken}`;
    }
    this.fetchImpl = config.fetch ?? fetch;
    this.maxRetries = config.maxRetries ?? 3;
    this.retryDelayMs = config.retryDelayMs ?? 100;
  }

  async request<T = unknown>(
    method: string,
    pathTemplate: string,
    options: RequestOptions = {}
  ): Promise<T> {
    const path = buildPath(pathTemplate, options.params);
    const query: QueryParams = { ...(options.query ?? {}) };
    if (this.apiKey !== undefined && query.key === undefined) query.key = this.apiKey;
    const url = `${this.baseUrl}${path}${buildQuery(query)}`;
    const headers: Record<string, string> = { ...this.defaultHeaders, ...options.headers };
    let payload: string | undefined;
    if (options.body !== undefined) {
      payload = JSON.stringify(options.body);
      headers["Content-Type"] = "application/json";
    }
    let attempt = 0;
    for (;;) {
      const init: RequestInit = { method: method.toUpperCase(), headers };
      if (payload !== undefined) init.body = payload;
      if (options.signal) init.signal = options.signal;
      const response = await this.fetchImpl(url, init);
      if (
        RETRYABLE_STATUS.includes(response.status as (typeof RETRYABLE_STATUS)[number]) &&
        attempt < this.maxRetries
      ) {
        await sleep(retryDelay(response.headers.get("retry-after"), this.retryDelayMs, attempt));
        attempt += 1;
        continue;
      }
      return await this.decode<T>(response);
    }
  }

  /** Calls an endpoint declared in SDK_ENDPOINTS by its operationId. */
  call<T = unknown>(operationId: string, options: RequestOptions = {}): Promise<T> {
    const endpoint = findEndpoint(operationId);
    if (!endpoint) {
      return Promise.reject(new OrchidApiError(0, "", `Unknown operationId "${operationId}"`));
    }
    return this.request<T>(endpoint.method, endpoint.path, options);
  }

  private async decode<T>(response: Response): Promise<T> {
    const text = await response.text();
    if (!response.ok) {
      throw new OrchidApiError(response.status, text);
    }
    if (text.length === 0) return undefined as unknown as T;
    const contentType = response.headers.get("content-type") ?? "";
    if (contentType.includes("json")) return JSON.parse(text) as T;
    try {
      return JSON.parse(text) as T;
    } catch {
      return text as unknown as T;
    }
  }
}

export function createClient(config: SDKConfig = {}): OrchidClient {
  return new OrchidClient(config);
}
