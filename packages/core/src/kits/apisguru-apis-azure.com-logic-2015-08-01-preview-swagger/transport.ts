/**
 * The Azure Logic Apps request pipeline: one generic `request` function drives
 * every operation of the endpoint table, with timeout, retry, abort forwarding,
 * payload hardening and hardened path/query/header interpolation.
 */
import { BY_ID, ROWS, type Row } from "./endpoints";
import {
  assertSafeBaseUrl,
  assertSafeHeaderName,
  assertSafeHeaderValue,
  assertSafeQueryValue,
  encodeSegment,
  redactSecrets,
  toSafeJson,
} from "./hardening";
import type {
  ClientOptions,
  FetchLike,
  QueryValue,
  RequestOptions,
} from "./types";

/** Default API root of the Azure resource manager. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Default `api-version` of the Logic Apps 2015-08-01-preview surface. */
export const DEFAULT_API_VERSION = "2015-08-01-preview";

const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);

/** Path and query bag accepted by the generic operation runner. */
export interface CallArgs {
  path?: Readonly<Record<string, string>>;
  query?: Readonly<Record<string, QueryValue>>;
  body?: unknown;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, redactSecrets(text.slice(0, 512)));
    }
    return text;
  }
}

/** Expands `{name}` placeholders with hardened, URL-encoded values. */
export function expandPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{(\w+)\}/g, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeSegment(value, name);
  });
}

/** Resource group scoped account path of the given parameters. */
export function accountPath(params: {
  subscriptionId: string;
  resourceGroupName: string;
  integrationAccountName: string;
}): string {
  return (
    `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
    `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
    `/providers/Microsoft.Logic/integrationAccounts/${encodeSegment(
      params.integrationAccountName,
      "integrationAccountName"
    )}`
  );
}

/** Collection (or single child) path below an integration account. */
export function childPath(
  params: { subscriptionId: string; resourceGroupName: string; integrationAccountName: string },
  collection: string,
  name?: string
): string {
  const base = `${accountPath(params)}/${collection}`;
  return name === undefined ? base : `${base}/${encodeSegment(name, `${collection} name`)}`;
}

/** Query bag of a list operation, with `$top` and optional `$filter`. */
export function listQuery(
  params: { top?: number; filter?: string },
  filter: boolean
): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = { $top: params.top };
  if (filter) {
    query["$filter"] = params.filter;
  }
  return query;
}

/** Table-driven client for the Azure Logic Apps Resource Provider. */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken =
      options.accessToken === undefined
        ? undefined
        : assertSafeHeaderValue(options.accessToken, "access token");
    const headers: Record<string, string> = {};
    for (const [name, value] of Object.entries(options.headers ?? {})) {
      headers[assertSafeHeaderName(name)] = assertSafeHeaderValue(value, `header ${name}`);
    }
    this.headers = headers;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const origin = assertSafeBaseUrl(this.baseUrl);
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, assertSafeQueryValue(String(value), key));
      }
    }
    return url;
  }

  /** Executes one operation of the endpoint table by `operationId`. */
  async call<T = unknown>(operationId: string, args: CallArgs = {}, options: RequestOptions = {}): Promise<T> {
    const row: Row | undefined = BY_ID.get(operationId);
    if (row === undefined) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    const query: Record<string, QueryValue> = { ...(args.query ?? {}), "api-version": this.apiVersion };
    return this.request<T>(row[0], expandPath(row[1], args.path ?? {}), query, args.body, options);
  }

  /** One row of the manifest resolved by operation id. */
  operation(operationId: string): Row {
    const row: Row | undefined = BY_ID.get(operationId);
    if (row === undefined) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return row;
  }

  /** Operation ids of the whole manifest, in table order. */
  operations(): readonly string[] {
    return ROWS.map((row) => row[2]);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(toSafeJson(body));
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, assertSafeHeaderValue(value, `header ${key}`));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${assertSafeHeaderValue(this.accessToken, "access token")}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
