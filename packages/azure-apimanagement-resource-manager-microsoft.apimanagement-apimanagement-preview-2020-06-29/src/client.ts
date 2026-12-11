import { API_ROOT } from "./endpoints/root";
import { ENDPOINT_PARTS } from "./endpoints/parts";
import type { EndpointRow } from "./types";

/** A single OpenAPI operation exposed by the SDK manifest. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call options accepted by every generated SDK method. */
export interface RequestOptions {
  readonly pathParams?: Record<string, string>;
  readonly query?: Record<string, string | number | boolean | undefined>;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Error raised for any non 2xx HTTP response. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(status: number, message: string, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Configuration for the zero-dependency SDK client. */
export interface ClientOptions {
  readonly baseUrl?: string;
  readonly apiVersion?: string;
  readonly token?: string;
  readonly fetchImpl?: typeof fetch;
  readonly maxRetries?: number;
  readonly retryDelayMs?: number;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2020-06-01-preview";
const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

/** Fill `{name}` placeholders from a parameter bag. */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (whole, name: string) => {
    const value = params[name];
    return value === undefined ? whole : encodeURIComponent(value);
  });
}

/** Every parameter name appearing in a path template. */
export function pathParamNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) names.push(name);
  }
  return names;
}

function buildQuery(base: string, query: Record<string, string | number | boolean | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    search.append(key, String(value));
  }
  const qs = search.toString();
  if (!qs) return base;
  return base.includes("?") ? `${base}&${qs}` : `${base}?${qs}`;
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Generic request executor shared by all endpoints: builds the URL, applies the
 * API version, retries transient failures with exponential backoff and parses
 * JSON, text or empty responses without throwing on 204.
 */
export async function request<T>(
  baseUrl: string,
  method: string,
  rawPath: string,
  apiVersion: string,
  token: string | undefined,
  fetchImpl: typeof fetch,
  maxRetries: number,
  retryDelayMs: number,
  options: RequestOptions = {}
): Promise<T> {
  const resolvedPath = fillPath(rawPath, options.pathParams ?? {});
  const version = options.apiVersion ?? apiVersion;
  const url = buildQuery(`${baseUrl}${resolvedPath}`, { "api-version": version, ...(options.query ?? {}) });
  const headers: Record<string, string> = { accept: "application/json", ...(options.headers ?? {}) };
  if (token) headers.authorization = `Bearer ${token}`;
  let payload: string | undefined;
  if (options.body !== undefined) {
    headers["content-type"] = "application/json";
    payload = JSON.stringify(options.body);
  }

  let attempt = 0;
  for (;;) {
    const init: RequestInit = { method, headers };
    if (payload !== undefined) init.body = payload;
    if (options.signal) init.signal = options.signal;
    const response = await fetchImpl(url, init);
    if (response.ok) {
      if (response.status === 204 || method === "HEAD") return undefined as unknown as T;
      const text = await response.text();
      if (!text) return undefined as unknown as T;
      const contentType = response.headers.get("content-type") ?? "";
      if (contentType.includes("json")) {
        return JSON.parse(text) as T;
      }
      return text as unknown as T;
    }
    if (RETRYABLE_STATUS.has(response.status) && attempt < maxRetries) {
      const retryAfter = Number(response.headers.get("retry-after") ?? "");
      const wait = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : retryDelayMs * 2 ** attempt;
      attempt += 1;
      await sleep(wait);
      continue;
    }
    const text = await response.text();
    let parsed: unknown = text;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
    throw new ApiError(response.status, `${method} ${resolvedPath} failed with ${response.status}`, parsed);
  }
}

/** A generated SDK method bound to one OpenAPI operation. */
export type SdkMethod = (options?: RequestOptions) => Promise<unknown>;

/** Zero-dependency ApiManagement SDK client. */
export class ApiManagementClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly token: string | undefined;
  private readonly fetchImpl: typeof fetch;
  private readonly maxRetries: number;
  private readonly retryDelayMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, "");
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.retryDelayMs = options.retryDelayMs ?? 5;
  }

  /** Invoke one endpoint row generically. */
  call(operationId: string, options: RequestOptions = {}): Promise<unknown> {
    const row = ENDPOINT_BY_OPERATION.get(operationId);
    if (!row) throw new Error(`Unknown operation: ${operationId}`);
    return request(
      this.baseUrl,
      row.method,
      row.path,
      this.apiVersion,
      this.token,
      this.fetchImpl,
      this.maxRetries,
      this.retryDelayMs,
      options
    );
  }
}

/** All operations of the ApiManagement preview specification. */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = Object.freeze(
  ENDPOINT_PARTS.flat().map((row: EndpointRow) => ({
    method: row.method,
    path: row.path,
    operationId: row.operationId,
  }))
);

const ENDPOINT_BY_OPERATION: ReadonlyMap<string, EndpointRow> = new Map(
  ENDPOINT_PARTS.flat().map((row: EndpointRow) => [row.operationId, row] as const)
);

/** Look up one endpoint row by operation id. */
export function getEndpoint(operationId: string): EndpointRow | undefined {
  return ENDPOINT_BY_OPERATION.get(operationId);
}

/** Every method generated for the client, keyed by operation id. */
export function createClientMethods(client: ApiManagementClient): Record<string, SdkMethod> {
  const methods: Record<string, SdkMethod> = {};
  for (const row of ENDPOINT_PARTS.flat()) {
    methods[row.operationId] = (options?: RequestOptions) => client.call(row.operationId, options);
  }
  return methods;
}

export { API_ROOT };

/** Flat list of every endpoint row, shared by the SDK manifest and the MCP server. */
export const ENDPOINT_ROWS: readonly EndpointRow[] = ENDPOINT_PARTS.flat();
