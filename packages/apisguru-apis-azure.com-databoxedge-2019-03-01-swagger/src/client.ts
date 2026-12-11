import { ENDPOINTS, type Endpoint, type HttpMethod } from "./endpoints";

export interface SdkEndpoint {
  method: string;
  path: string;
  operationId: string;
}

export interface RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export interface SdkResponse<T = unknown> {
  status: number;
  ok: boolean;
  data: T;
  headers: Headers;
}

export class OrchidApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "OrchidApiError";
    this.status = status;
    this.body = body;
  }
}

export interface OrchidClientConfig {
  baseUrl?: string;
  apiVersion?: string;
  token?: string;
  headers?: Record<string, string>;
  fetch?: typeof fetch;
  maxRetries?: number;
  timeoutMs?: number;
}

const PARAM_PATTERN = /\{([^{}]+)\}/g;
const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);

export const DEFAULT_BASE_URL = "https://management.azure.com";
export const DEFAULT_API_VERSION = "2019-03-01";

export function pathParameterNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(PARAM_PATTERN)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) names.push(name);
  }
  return names;
}

function buildUrl(baseUrl: string, path: string, opts: RequestOptions, apiVersion: string): string {
  const params = opts.pathParams ?? {};
  const filled = path.replace(PARAM_PATTERN, (_match, rawName: string) => {
    const value = params[rawName];
    if (value === undefined) {
      throw new Error(`missing path parameter "${rawName}" for ${path}`);
    }
    return encodeURIComponent(String(value));
  });
  const url = new URL(filled, baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`);
  if (apiVersion.length > 0 && !url.searchParams.has("api-version")) {
    url.searchParams.set("api-version", apiVersion);
  }
  for (const [key, value] of Object.entries(opts.query ?? {})) {
    if (value !== undefined) url.searchParams.set(key, String(value));
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function retryDelayMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.min(seconds * 1000, 30_000);
  return Math.min(25 * 2 ** attempt, 2000);
}

export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly maxRetries: number;
  readonly timeoutMs: number;
  private readonly token: string | undefined;
  private readonly baseHeaders: Record<string, string>;
  private readonly fetchImpl: typeof fetch;

  constructor(config: OrchidClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = config.apiVersion ?? DEFAULT_API_VERSION;
    this.token = config.token;
    this.baseHeaders = config.headers ?? {};
    this.maxRetries = config.maxRetries ?? 2;
    this.timeoutMs = config.timeoutMs ?? 30_000;
    this.fetchImpl = config.fetch ?? globalThis.fetch;
  }

  async request<T = unknown>(method: HttpMethod, path: string, opts: RequestOptions = {}): Promise<SdkResponse<T>> {
    const url = buildUrl(this.baseUrl, path, opts, this.apiVersion);
    const headers = new Headers({ accept: "application/json", ...this.baseHeaders, ...(opts.headers ?? {}) });
    if (this.token !== undefined && !headers.has("authorization")) {
      headers.set("authorization", `Bearer ${this.token}`);
    }
    let payload: string | undefined;
    if (opts.body !== undefined) {
      headers.set("content-type", "application/json");
      payload = JSON.stringify(opts.body);
    }

    for (let attempt = 0; ; attempt++) {
      const timeoutSignal = AbortSignal.timeout(this.timeoutMs);
      const signal = opts.signal === undefined ? timeoutSignal : AbortSignal.any([opts.signal, timeoutSignal]);
      const init: RequestInit = { method, headers, signal };
      if (payload !== undefined) init.body = payload;
      const response = await this.fetchImpl(url, init);
      const text = await response.text();
      if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
        await new Promise((resolve) => setTimeout(resolve, retryDelayMs(attempt, response.headers.get("retry-after"))));
        continue;
      }
      const data = parseBody(text) as T;
      if (!response.ok) {
        throw new OrchidApiError(`${method} ${path} failed with status ${response.status}`, response.status, data);
      }
      return { status: response.status, ok: response.ok, data, headers: response.headers };
    }
  }

  async call<T = unknown>(operationId: string, opts: RequestOptions = {}): Promise<SdkResponse<T>> {
    const endpoint = ENDPOINTS.find((item: Endpoint) => item.operationId === operationId);
    if (endpoint === undefined) {
      throw new Error(`unknown operationId "${operationId}"`);
    }
    return this.request<T>(endpoint.method, endpoint.path, opts);
  }
}

export function createClient(config: OrchidClientConfig = {}): OrchidClient {
  return new OrchidClient(config);
}

export const SDK_ENDPOINTS: SdkEndpoint[] = ENDPOINTS.map(({ method, path, operationId }) => ({
  method,
  path,
  operationId,
}));
