import { ENDPOINT_TABLE } from "./endpoints/index";
import { parseParams, pathParamNames } from "./endpoints/types";
import type { EndpointRow } from "./endpoints/types";

export const DEFAULT_BASE_URL = "https://walletobjects.googleapis.com";

export interface SDKEndpoint {
  method: string;
  path: string;
  operationId: string;
  params?: string[];
}

export const SDK_ENDPOINTS: SDKEndpoint[] = ENDPOINT_TABLE.map(
  ([method, path, operationId]: EndpointRow) => ({ method, path, operationId })
);

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface SDKConfig {
  baseUrl?: string;
  apiKey?: string;
  accessToken?: string;
  fetch?: FetchLike;
  maxRetries?: number;
  timeoutMs?: number;
  headers?: Record<string, string>;
}

export type QueryValue = string | number | boolean | undefined | null;

export interface RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export interface SDKErrorOptions {
  status: number;
  operationId: string;
  body?: unknown;
  retryAfterMs?: number;
}

export class SDKError extends Error {
  readonly status: number;
  readonly operationId: string;
  readonly body: unknown;
  readonly retryAfterMs: number | undefined;

  constructor(message: string, options: SDKErrorOptions) {
    super(message);
    this.name = "SDKError";
    this.status = options.status;
    this.operationId = options.operationId;
    this.body = options.body;
    this.retryAfterMs = options.retryAfterMs;
  }
}

export const RETRYABLE_STATUS: readonly number[] = [429, 500, 502, 503, 504];

export function retryDelayMs(attempt: number, retryAfter: number | null): number {
  if (retryAfter !== null && Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter, 30_000);
  }
  return Math.min(250 * 2 ** attempt, 8_000);
}

export function parseRetryAfter(value: string | null): number | null {
  if (!value) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return seconds * 1000;
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, date - Date.now()) : null;
}

export function resolvePath(
  path: string,
  pathParams: Record<string, string | number> | undefined
): string {
  const names = pathParamNames(path);
  if (names.length === 0) return path;
  let resolved = path;
  for (const name of names) {
    const value = pathParams ? pathParams[name] : undefined;
    if (value === undefined || value === null || value === "") {
      throw new Error(`missing required path parameter "${name}" for ${path}`);
    }
    resolved = resolved.replace(`{${name}}`, encodeURIComponent(String(value)));
  }
  return resolved;
}

export function appendQuery(url: URL, query: Record<string, QueryValue> | undefined): URL {
  if (!query) return url;
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    url.searchParams.set(key, String(value));
  }
  return url;
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function readBody(response: Response): Promise<unknown> {
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("json")) {
    try {
      return await response.json();
    } catch {
      return null;
    }
  }
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export class WalletObjectsClient {
  readonly baseUrl: string;
  readonly apiKey: string | undefined;
  readonly accessToken: string | undefined;
  readonly maxRetries: number;
  readonly timeoutMs: number;
  readonly headers: Record<string, string>;
  readonly #fetch: FetchLike;

  constructor(config: SDKConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiKey = config.apiKey;
    this.accessToken = config.accessToken;
    this.maxRetries = config.maxRetries ?? 2;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.headers = config.headers ?? {};
    const globalFetch = (globalThis as { fetch?: FetchLike }).fetch;
    if (!config.fetch && !globalFetch) {
      throw new Error("no fetch implementation available; pass one via SDKConfig.fetch");
    }
    this.#fetch = config.fetch ?? (globalFetch as FetchLike);
  }

  authHeaders(): Record<string, string> {
    const headers: Record<string, string> = { ...this.headers };
    if (this.accessToken) headers.authorization = `Bearer ${this.accessToken}`;
    return headers;
  }

  buildUrl(path: string, options: RequestOptions): URL {
    const resolved = resolvePath(path, options.pathParams);
    const url = appendQuery(new URL(resolved, `${this.baseUrl}/`), options.query);
    if (this.apiKey) url.searchParams.set("key", this.apiKey);
    return url;
  }

  async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const operationId = `${method.toLowerCase()} ${path}`;
    const url = this.buildUrl(path, options);

    const headers: Record<string, string> = { ...this.authHeaders(), ...options.headers };
    const init: RequestInit = { method, headers };
    if (options.body !== undefined) {
      headers["content-type"] = headers["content-type"] ?? "application/json";
      init.body = typeof options.body === "string" ? options.body : JSON.stringify(options.body);
    }

    let attempt = 0;
    for (;;) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      if (options.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", forwardAbort, { once: true });
      }
      try {
        const response = await this.#fetch(url.toString(), { ...init, signal: controller.signal });
        if (!response.ok) {
          const body = await readBody(response);
          const retryAfterMs = parseRetryAfter(response.headers.get("retry-after"));
          if (RETRYABLE_STATUS.includes(response.status) && attempt < this.maxRetries) {
            await sleep(retryDelayMs(attempt, retryAfterMs));
            attempt += 1;
            continue;
          }
          throw new SDKError(`${method} ${path} failed with ${response.status}`, {
            status: response.status,
            operationId,
            body,
            retryAfterMs: retryAfterMs ?? undefined,
          });
        }
        return (await readBody(response)) as T;
      } catch (error) {
        if (error instanceof SDKError) throw error;
        if (attempt < this.maxRetries) {
          await sleep(retryDelayMs(attempt, null));
          attempt += 1;
          continue;
        }
        throw new SDKError(`${method} ${path} transport failure: ${String(error)}`, {
          status: 0,
          operationId,
        });
      } finally {
        clearTimeout(timer);
        if (options.signal) options.signal.removeEventListener("abort", forwardAbort);
      }
    }
  }

  call<T>(operationId: string, options: RequestOptions = {}): Promise<T> {
    const row = ENDPOINT_TABLE.find((entry) => entry[2] === operationId);
    if (!row) throw new Error(`unknown operationId: ${operationId}`);
    return this.request<T>(row[0], row[1], options);
  }

  describe(operationId: string): SDKEndpoint | undefined {
    const row = ENDPOINT_TABLE.find((entry) => entry[2] === operationId);
    if (!row) return undefined;
    return {
      method: row[0],
      path: row[1],
      operationId: row[2],
      params: parseParams(row[3]).map((param) => `${param.name}:${param.kind}`),
    };
  }
}
