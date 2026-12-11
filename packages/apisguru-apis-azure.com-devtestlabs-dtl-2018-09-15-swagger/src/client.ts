import { ENDPOINT_TABLE, fillPath } from "./endpoints/index";

/** API version of the DevTest Labs resource provider this SDK targets. */
export const API_VERSION = "2018-09-15";

/** Public Azure Resource Manager endpoint. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Minimal fetch signature the SDK depends on. */
export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

/** One row of the generated endpoint manifest. */
export interface SDKEndpoint {
  method: string;
  path: string;
  operationId: string;
}

/** Query string values accepted by the SDK (OData style parameters included). */
export type QueryValue = string | number | boolean | undefined;

/** Per-call options shared by every endpoint. */
export interface RequestOptions {
  /** Values for the `{placeholder}` segments of the path. */
  params?: Record<string, string>;
  /** Query string parameters, `$expand`, `$filter`, `$top`, `$orderby`, ... */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Extra request headers. */
  headers?: Record<string, string>;
  /** Cancellation signal. */
  signal?: AbortSignal;
  /** Override the `api-version` query parameter (pass `false` to omit it). */
  apiVersion?: string | false;
}

/** Constructor options. */
export interface ClientOptions {
  baseUrl?: string;
  apiVersion?: string;
  /** Bearer token, or a function returning one (called for every request). */
  token?: string | (() => string | Promise<string>);
  /** Default headers merged into every request. */
  headers?: Record<string, string>;
  /** Fetch implementation, defaults to the global one. */
  fetch?: FetchLike;
}

/** Parsed response returned by every SDK call. */
export interface ApiResponse<T> {
  status: number;
  ok: boolean;
  headers: Headers;
  data: T;
}

/** Bound method for a single operation. */
export type EndpointMethod = (options?: RequestOptions) => Promise<ApiResponse<unknown>>;

/** Every operation of the API, as `{ method, path, operationId }`. */
export const SDK_ENDPOINTS: SDKEndpoint[] = ENDPOINT_TABLE.map((row) => ({
  method: row[0],
  path: row[1],
  operationId: row[2],
}));

function buildQuery(query: Record<string, QueryValue> | undefined, apiVersion: string | false): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined) search.set(key, String(value));
  }
  if (apiVersion !== false) search.set("api-version", apiVersion);
  return search.toString();
}

/** Expand the path template and append the query string. */
export function buildUrl(
  baseUrl: string,
  path: string,
  params: Record<string, string> = {},
  query: Record<string, QueryValue> = {},
  apiVersion: string | false = API_VERSION,
): string {
  const url = new URL(fillPath(path, params), baseUrl);
  const search = buildQuery(query, apiVersion);
  if (search) url.search = search;
  return url.toString();
}

const globalFetch: FetchLike = (input, init) => globalThis.fetch(input, init);

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Zero-dependency DevTest Labs client built on `fetch`, `URL`, `Headers` and
 * `AbortController` only.
 */
export class DevTestLabsClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly methods: Record<string, EndpointMethod>;

  private readonly token: string | (() => string | Promise<string>) | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchImpl: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.fetchImpl = options.fetch ?? globalFetch;

    const methods: Record<string, EndpointMethod> = {};
    for (const row of ENDPOINT_TABLE) {
      const operationId = row[2];
      methods[operationId] = (callOptions: RequestOptions = {}) => this.call(operationId, callOptions);
    }
    this.methods = methods;
  }

  /** Look up the manifest row of an operation. */
  endpoint(operationId: string): SDKEndpoint {
    const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!found) throw new Error(`unknown operationId: ${operationId}`);
    return found;
  }

  /** Call an operation by its `operationId`. */
  async call<T = unknown>(operationId: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
    const endpoint = this.endpoint(operationId);
    return this.request<T>(endpoint.method, endpoint.path, options);
  }

  /** The single generic request implementation used by every endpoint. */
  async request<T = unknown>(method: string, path: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
    const apiVersion = options.apiVersion === undefined ? this.apiVersion : options.apiVersion;
    const url = buildUrl(this.baseUrl, path, options.params ?? {}, options.query ?? {}, apiVersion);
    const headers = new Headers({ accept: "application/json", ...this.headers, ...options.headers });

    const token = typeof this.token === "function" ? await this.token() : this.token;
    if (token) headers.set("authorization", `Bearer ${token}`);

    const init: RequestInit = { method, headers };
    if (options.signal) init.signal = options.signal;
    if (options.body !== undefined) {
      headers.set("content-type", "application/json");
      init.body = JSON.stringify(options.body);
    }

    const response = await this.fetchImpl(url, init);
    const data = await readBody(response);
    return { status: response.status, ok: response.ok, headers: response.headers, data: data as T };
  }
}
