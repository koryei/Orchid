import type { EndpointRow, QueryParam } from "./endpoints/types.ts";
import { pathParamsOf, queryParamsOf } from "./endpoints/types.ts";
import { PART_1 } from "./endpoints/part-1.ts";
import { PART_2 } from "./endpoints/part-2.ts";
import { PART_3 } from "./endpoints/part-3.ts";
import { PART_4 } from "./endpoints/part-4.ts";

export interface SDKEndpoint {
  method: string;
  path: string;
  operationId: string;
}

export interface RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, string | number | boolean | (string | number)[] | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export interface ApiResponse<T = unknown> {
  status: number;
  ok: boolean;
  headers: Headers;
  data: T;
}

export interface ClientConfig {
  baseUrl?: string;
  token?: string;
  fetcher?: typeof fetch;
  retries?: number;
  retryDelayMs?: number;
}

export const DEFAULT_BASE_URL = "https://api.probely.com";

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(status: number, body: unknown) {
    super(`Probely API request failed with status ${status}`);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const TABLE: EndpointRow[] = [...PART_1, ...PART_2, ...PART_3, ...PART_4];

export const SDK_ENDPOINTS: SDKEndpoint[] = TABLE.map((row) => ({
  method: row[0],
  path: row[1],
  operationId: row[2],
}));

const ENDPOINT_BY_OPERATION = new Map<string, SDKEndpoint>(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

export function endpointByOperationId(operationId: string): SDKEndpoint | undefined {
  return ENDPOINT_BY_OPERATION.get(operationId);
}

export function buildPath(template: string, params: Record<string, string | number> = {}): string {
  return template.replace(/\{([^}]+)\}/g, (whole, name: string) => {
    const value = params[name];
    if (value === undefined || value === null || value === "") {
      throw new Error(`missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

export function buildQuery(
  params: QueryParam[],
  values: RequestOptions["query"] = {}
): string {
  const search = new URLSearchParams();
  for (const param of params) {
    const value = values?.[param.name];
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) {
      for (const item of value) search.append(param.name, String(item));
    } else {
      search.append(param.name, String(value));
    }
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

const RETRY_STATUS = new Set([429, 502, 503, 504]);

function retryAfterMs(headers: Headers, fallback: number): number {
  const raw = headers.get("retry-after");
  if (!raw) return fallback;
  const seconds = Number(raw);
  if (Number.isFinite(seconds) && seconds > 0) return seconds * 1000;
  const at = Date.parse(raw);
  if (Number.isFinite(at)) return Math.max(0, at - Date.now());
  return fallback;
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

async function parseBody(response: Response): Promise<unknown> {
  const type = response.headers.get("content-type") || "";
  if (response.status === 204 || response.status === 205) return undefined;
  if (type.includes("json")) {
    const text = await response.text();
    if (!text) return undefined;
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }
  return response.text();
}

export class ProbelyClient {
  readonly baseUrl: string;
  readonly token: string | undefined;
  private readonly fetcher: typeof fetch;
  private readonly retries: number;
  private readonly retryDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.token = config.token;
    this.fetcher = config.fetcher ?? fetch;
    this.retries = config.retries ?? 2;
    this.retryDelayMs = config.retryDelayMs ?? 50;
  }

  withToken(token: string): ProbelyClient {
    return new ProbelyClient({
      baseUrl: this.baseUrl,
      token,
      fetcher: this.fetcher,
      retries: this.retries,
      retryDelayMs: this.retryDelayMs,
    });
  }

  async request<T = unknown>(method: string, path: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
    const url = `${this.baseUrl}${buildPath(path, options.pathParams)}${buildQuery(
      queryParamsOf(method, path),
      options.query
    )}`;
    const headers = new Headers({ Accept: "application/json" });
    if (this.token) headers.set("Authorization", `JWT ${this.token}`);
    for (const [key, value] of Object.entries(options.headers ?? {})) headers.set(key, value);
    let payload: string | undefined;
    if (options.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(options.body);
    }

    let attempt = 0;
    for (;;) {
      const init: RequestInit = { method, headers };
      if (payload !== undefined) init.body = payload;
      if (options.signal) init.signal = options.signal;
      const response = await this.fetcher(url, init);
      if (RETRY_STATUS.has(response.status) && attempt < this.retries) {
        const wait = retryAfterMs(response.headers, this.retryDelayMs * 2 ** attempt);
        await response.text();
        attempt += 1;
        await sleep(wait);
        continue;
      }
      const data = (await parseBody(response)) as T;
      return { status: response.status, ok: response.ok, headers: response.headers, data };
    }
  }

  async call<T = unknown>(operationId: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
    const endpoint = ENDPOINT_BY_OPERATION.get(operationId);
    if (!endpoint) throw new Error(`unknown operationId: ${operationId}`);
    return this.request<T>(endpoint.method, endpoint.path, options);
  }

  async requestAll(): Promise<Record<string, (options?: RequestOptions) => Promise<ApiResponse<unknown>>>> {
    const bound: Record<string, (options?: RequestOptions) => Promise<ApiResponse<unknown>>> = {};
    for (const endpoint of SDK_ENDPOINTS) {
      bound[endpoint.operationId] = (options: RequestOptions = {}) =>
        this.request(endpoint.method, endpoint.path, options);
    }
    return bound;
  }
}

const REQUIRED_PATH_PARAMS: Map<string, string[]> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, pathParamsOf(endpoint.path)])
);

export function requiredPathParams(operationId: string): string[] {
  return REQUIRED_PATH_PARAMS.get(operationId) ?? [];
}

export function createClient(config: ClientConfig = {}): ProbelyClient {
  return new ProbelyClient(config);
}
