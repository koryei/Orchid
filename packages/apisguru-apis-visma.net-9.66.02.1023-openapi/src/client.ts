import { API_ENDPOINT_TABLE } from "./endpoints";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

function parseOperationTable(table: string): EndpointSpec[] {
  const operations: EndpointSpec[] = [];
  for (const line of table.split("\n")) {
    if (line.length === 0) {
      continue;
    }
    const parts = line.split(" ");
    const method = parts[0];
    const path = parts[1];
    const operationId = parts[2];
    if (!method || !path || !operationId) {
      throw new Error(`Malformed endpoint table entry: ${line}`);
    }
    operations.push({ method, path, operationId });
  }
  return operations;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = parseOperationTable(API_ENDPOINT_TABLE);

const OPERATIONS_BY_ID: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

/** Value accepted as a query-string parameter. */
export type QueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly (string | number | boolean)[];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root. Defaults to the Visma Net integration host with the `/API` prefix. */
  baseUrl?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-request timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options for {@link OrchidClient.request}. */
export interface RequestOptions {
  /** Values substituted into `{placeholder}` path segments. */
  pathParams?: Record<string, string | number>;
  /** Query-string parameters. Arrays are serialized as repeated keys. */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
  /** Caller-provided abort signal. */
  signal?: AbortSignal;
}

/** Error thrown for non-2xx responses. */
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

const DEFAULT_BASE_URL = "https://integration.visma.net/API";
const JSON_CONTENT_TYPE = "application/json";
const PATH_PARAM_PATTERN = /\{([^}]+)\}/g;

function setHeader(headers: Headers, key: string, value: string): void {
  if (/[\r\n]/.test(key) || /[\r\n]/.test(value)) {
    throw new Error("Invalid header value (CRLF injection blocked)");
  }
  headers.set(key, value);
}

function fillPath(template: string, params: Record<string, string | number>): string {
  return template.replace(PATH_PARAM_PATTERN, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

function parsePayload(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function appendQuery(url: URL, query: Record<string, QueryValue> | undefined): void {
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null) {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        url.searchParams.append(key, String(item));
      }
    } else {
      url.searchParams.set(key, String(value));
    }
  }
}

/**
 * Typed client for the Visma Net API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.VISMA_TOKEN });
 * const currencies = await client.call("Currency_GetAll");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Look up the endpoint descriptor of an operation. */
  operation(operationId: string): EndpointSpec | undefined {
    return OPERATIONS_BY_ID.get(operationId);
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    query?: Record<string, QueryValue>,
    pathParams?: Record<string, string | number>
  ): URL {
    const filled = fillPath(path, pathParams ?? {});
    const relative = filled.startsWith("/") ? filled : `/${filled}`;
    const base = new URL(`${this.baseUrl}/`);
    const url = new URL(`${this.baseUrl}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (request blocked)");
    }
    if (!url.pathname.startsWith(base.pathname)) {
      throw new Error("URL path escapes the API root (request blocked)");
    }
    appendQuery(url, query);
    return url;
  }

  /** Perform an arbitrary request against the API. */
  async request<T = unknown>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const url = this.buildUrl(path, options.query, options.pathParams);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const forwardAbort = (): void => controller.abort();
    options.signal?.addEventListener("abort", forwardAbort, { once: true });
    try {
      const headers = new Headers();
      setHeader(headers, "Accept", JSON_CONTENT_TYPE);
      if (this.accessToken) {
        setHeader(headers, "Authorization", `Bearer ${this.accessToken}`);
      }
      for (const [key, value] of Object.entries(this.headers)) {
        setHeader(headers, key, value);
      }
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        setHeader(headers, key, value);
      }
      const init: RequestInit = {
        method: method.toUpperCase(),
        headers,
        signal: controller.signal,
      };
      if (options.body !== undefined) {
        setHeader(headers, "Content-Type", JSON_CONTENT_TYPE);
        init.body = JSON.stringify(options.body);
      }
      const response = await this.fetchFn(url, init);
      const text = await response.text();
      const payload = parsePayload(text);
      if (!response.ok) {
        throw new ApiError(
          `HTTP ${response.status} for ${method.toUpperCase()} ${path}`,
          response.status,
          payload
        );
      }
      return payload as T;
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", forwardAbort);
    }
  }

  /** Invoke a known operation by its `operationId`. */
  async call<T = unknown>(operationId: string, options: RequestOptions = {}): Promise<T> {
    const endpoint = OPERATIONS_BY_ID.get(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request<T>(endpoint.method, endpoint.path, options);
  }

  /** Typed `GET` helper keyed by operation id. */
  async get<T = unknown>(operationId: string, options: RequestOptions = {}): Promise<T> {
    return this.call<T>(operationId, options);
  }

  /** Typed `POST` helper keyed by operation id. */
  async post<T = unknown>(operationId: string, options: RequestOptions = {}): Promise<T> {
    return this.call<T>(operationId, options);
  }

  /** Typed `PUT` helper keyed by operation id. */
  async put<T = unknown>(operationId: string, options: RequestOptions = {}): Promise<T> {
    return this.call<T>(operationId, options);
  }

  /** Typed `DELETE` helper keyed by operation id. */
  async del<T = unknown>(operationId: string, options: RequestOptions = {}): Promise<T> {
    return this.call<T>(operationId, options);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
