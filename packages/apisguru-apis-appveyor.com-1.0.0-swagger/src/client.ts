import { ENDPOINTS } from "./endpoints/index";
import type { EndpointDescriptor, HttpMethod } from "./endpoints/index";
import { OrchidApiError } from "./types";
import type { ApiResult, HeaderMap, OrchidClientOptions, RequestOptions } from "./types";

export { OrchidApiError } from "./types";
export type { ApiResult, HeaderMap, OrchidClientOptions, QueryValue, RequestOptions } from "./types";

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const MAX_ATTEMPTS = 3;
const MAX_BACKOFF_MS = 2000;

function joinUrl(baseUrl: string, path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const base = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
  const suffix = path.startsWith("/") ? path : `/${path}`;
  return `${base}${suffix}`;
}

function fillPath(path: string, pathParams: Record<string, string | number>): string {
  return path.replace(/\{([^{}]+)\}/g, (whole, name: string) => {
    const value = pathParams[name];
    if (value === undefined) return whole;
    return encodeURIComponent(String(value));
  });
}

function applyQuery(url: URL, query: Record<string, string | number | boolean | undefined>): void {
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    url.searchParams.set(key, String(value));
  }
}

function retryDelayMs(response: Response | null, attempt: number): number {
  const header = response?.headers.get("retry-after");
  if (header) {
    const seconds = Number(header);
    if (Number.isFinite(seconds) && seconds >= 0) {
      return Math.min(seconds * 1000, MAX_BACKOFF_MS);
    }
  }
  return Math.min(100 * 2 ** (attempt - 1), MAX_BACKOFF_MS);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function parseBody(response: Response): Promise<unknown> {
  if (response.status === 204 || response.status === 205) return undefined;
  const contentType = response.headers.get("content-type") ?? "";
  const text = await response.text();
  if (text.length === 0) return undefined;
  if (contentType.includes("json")) {
    try {
      return JSON.parse(text) as unknown;
    } catch {
      return text;
    }
  }
  return text;
}

export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly defaultHeaders: HeaderMap;
  private readonly fetchImpl: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

  constructor(options: OrchidClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? "https://ci.appveyor.com/api";
    this.token = options.token;
    this.defaultHeaders = options.headers ?? {};
    this.fetchImpl =
      options.fetch ?? ((input: RequestInfo | URL, init?: RequestInit) => globalThis.fetch(input, init));
  }

  private buildHeaders(extra: HeaderMap | undefined, body: unknown, method: HttpMethod): HeaderMap {
    const headers: HeaderMap = { accept: "application/json, text/plain, */*", ...this.defaultHeaders };
    if (body !== undefined && method !== "GET" && method !== "HEAD") {
      headers["content-type"] = typeof body === "string" ? "text/plain" : "application/json";
    }
    if (this.token) headers["authorization"] = `Bearer ${this.token}`;
    for (const [key, value] of Object.entries(extra ?? {})) headers[key.toLowerCase()] = value;
    return headers;
  }

  async request<T = unknown>(method: HttpMethod, path: string, options: RequestOptions = {}): Promise<ApiResult<T>> {
    const url = new URL(joinUrl(this.baseUrl, fillPath(path, options.pathParams ?? {})));
    applyQuery(url, options.query ?? {});
    const body = options.body;
    const headers = this.buildHeaders(options.headers, body, method);

    let attempt = 0;
    for (;;) {
      attempt += 1;
      const init: RequestInit = { method, headers };
      if (body !== undefined) init.body = typeof body === "string" ? body : JSON.stringify(body);
      if (options.signal) init.signal = options.signal;

      let response: Response | null = null;
      try {
        response = await this.fetchImpl(url.toString(), init);
      } catch (error) {
        const aborted = error instanceof Error && error.name === "AbortError";
        if (aborted || attempt >= MAX_ATTEMPTS) throw error;
        await sleep(retryDelayMs(null, attempt));
        continue;
      }

      if (RETRYABLE_STATUS.has(response.status) && attempt < MAX_ATTEMPTS) {
        await sleep(retryDelayMs(response, attempt));
        continue;
      }

      const data = (await parseBody(response)) as T;
      if (!response.ok) {
        const detail = typeof data === "string" ? data : JSON.stringify(data ?? {});
        throw new OrchidApiError(`${method} ${path} failed with ${response.status}: ${detail}`, response.status, data);
      }
      return { status: response.status, ok: response.ok, headers: response.headers, data };
    }
  }

  invoke<T = unknown>(descriptor: EndpointDescriptor, options: RequestOptions = {}): Promise<ApiResult<T>> {
    return this.request<T>(descriptor.method, descriptor.path, options);
  }
}

export const SDK_ENDPOINTS: Array<{ method: string; path: string; operationId: string }> = ENDPOINTS.map((row) => ({
  method: row.method,
  path: row.path,
  operationId: row.operationId,
}));

export type OperationOptions = RequestOptions;

export type OperationFn = (options?: OperationOptions) => Promise<ApiResult<unknown>>;

export interface OrchidOperations {
  readonly [operationId: string]: OperationFn;
}

function bindOperation(target: OrchidClient, row: EndpointDescriptor): OperationFn {
  return (options: OperationOptions = {}) => target.invoke(row, options);
}

export function createClient(options: OrchidClientOptions = {}): OrchidClient & OrchidOperations {
  const instance = new OrchidClient(options);
  const operations: Record<string, OperationFn> = {};
  for (const row of ENDPOINTS) {
    operations[row.operationId] = bindOperation(instance, row);
  }
  return Object.assign(instance, operations) as OrchidClient & OrchidOperations;
}

export const client: OrchidClient & OrchidOperations = createClient();

export function operation(operationId: string, options: OperationOptions = {}): Promise<ApiResult<unknown>> {
  const descriptor = ENDPOINTS.find((row) => row.operationId === operationId);
  if (!descriptor) {
    return Promise.reject(new OrchidApiError(`unknown operationId: ${operationId}`, 404, undefined));
  }
  return client.invoke(descriptor, options);
}
