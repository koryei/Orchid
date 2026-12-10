/**
 * Zero-dependency TypeScript SDK for the Google Cloud Eventarc API v1beta1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * {@link SDK_ENDPOINTS} is a machine-readable manifest with 100% parity against
 * `specs/valid/apisguru-apis-googleapis.com-eventarc-v1beta1-openapi.json`.
 */
import type {
  CallOptions,
  CancelOperationRequest,
  Empty,
  ListLocationsResponse,
  ListOperationsResponse,
  ListOptions,
  ListTriggersResponse,
  Operation,
  Policy,
  SetIamPolicyRequest,
  StandardQueryParams,
  TestIamPermissionsRequest,
  TestIamPermissionsResponse,
  Trigger,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link EventarcClient}. */
export interface EventarcClientOptions {
  /** API root, defaults to `https://eventarc.googleapis.com`. */
  baseUrl?: string;
  /** Static OAuth 2.0 access token. */
  token?: string;
  /** Async token supplier, invoked before every request (supports refresh). */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Query bag accepted by the low-level transport. */
export type QueryBag = Record<string, string | number | boolean | undefined>;

/** Error thrown for any non-2xx response or transport failure. */
export class EventarcApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "EventarcApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://eventarc.googleapis.com";

const STANDARD_QUERY_KEYS = [
  "$.xgafv",
  "access_token",
  "alt",
  "callback",
  "fields",
  "key",
  "oauth_token",
  "prettyPrint",
  "quotaUser",
  "upload_protocol",
  "uploadType",
] as const satisfies readonly (keyof StandardQueryParams)[];

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Encodes one path parameter. Google resource names legitimately contain `/`
 * separators, so each segment is encoded individually while traversal,
 * backslashes and control characters are rejected.
 */
function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => {
      const lower = segment.toLowerCase();
      if (segment === "." || segment === ".." || lower.includes("%2e") || lower.includes("%2f")) {
        throw new Error(`Unsafe path parameter: ${raw}`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

/** Flattens the Google-standard query parameters of an operation into a query bag. */
export function toQuery(options?: CallOptions): QueryBag {
  const query: QueryBag = {};
  if (!options) {
    return query;
  }
  const source = options as Record<string, string | number | boolean | undefined>;
  for (const key of STANDARD_QUERY_KEYS) {
    query[key] = source[key];
  }
  return query;
}

/** Adds the paginated list parameters (`filter`, `pageSize`, `pageToken`) when present. */
function toListQuery(options?: ListOptions): QueryBag {
  const query = toQuery(options);
  if (options?.filter !== undefined) {
    query["filter"] = options.filter;
  }
  if (options?.pageSize !== undefined) {
    query["pageSize"] = options.pageSize;
  }
  if (options?.pageToken !== undefined) {
    query["pageToken"] = options.pageToken;
  }
  return query;
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string>,
  query?: QueryBag
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(value);
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof EventarcApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface AttemptOptions {
  pathParams?: Record<string, string>;
  query?: QueryBag;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Typed client for the Google Cloud Eventarc API v1beta1. */
export class EventarcClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: EventarcClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: AttemptOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    let lastError: unknown;
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        lastError = err;
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof EventarcApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
    throw lastError;
  }

  private async attempt<T>(method: string, url: string, opts: AttemptOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: string | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const signal = opts.signal ?? controller.signal;
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new EventarcApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  /** `GET /v1beta1/{name}/locations` - Lists supported locations for this service. */
  listLocations(name: string, options?: ListOptions): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>("GET", "/v1beta1/{name}/locations", {
      pathParams: { name },
      query: toListQuery(options),
      signal: options?.signal,
      headers: options?.headers,
    });
  }

  /** `GET /v1beta1/{name}/operations` - Lists operations matching the filter. */
  listOperations(name: string, options?: ListOptions): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>("GET", "/v1beta1/{name}/operations", {
      pathParams: { name },
      query: toListQuery(options),
      signal: options?.signal,
      headers: options?.headers,
    });
  }

  /** `POST /v1beta1/{name}:cancel` - Starts asynchronous cancellation of an operation. */
  cancelOperation(name: string, body?: CancelOperationRequest, options?: CallOptions): Promise<Empty> {
    return this.request<Empty>("POST", "/v1beta1/{name}:cancel", {
      pathParams: { name },
      query: toQuery(options),
      body: body ?? {},
      signal: options?.signal,
      headers: options?.headers,
    });
  }

  /** `GET /v1beta1/{name}` - Gets a single trigger. */
  getTrigger(name: string, options?: CallOptions): Promise<Trigger> {
    return this.request<Trigger>("GET", "/v1beta1/{name}", {
      pathParams: { name },
      query: toQuery(options),
      signal: options?.signal,
      headers: options?.headers,
    });
  }

  /** `DELETE /v1beta1/{name}` - Deletes a single trigger. */
  deleteTrigger(
    name: string,
    options?: CallOptions & { allowMissing?: boolean; etag?: string; validateOnly?: boolean }
  ): Promise<Operation> {
    const query = toQuery(options);
    if (options?.allowMissing !== undefined) {
      query["allowMissing"] = options.allowMissing;
    }
    if (options?.etag !== undefined) {
      query["etag"] = options.etag;
    }
    if (options?.validateOnly !== undefined) {
      query["validateOnly"] = options.validateOnly;
    }
    return this.request<Operation>("DELETE", "/v1beta1/{name}", {
      pathParams: { name },
      query,
      signal: options?.signal,
      headers: options?.headers,
    });
  }

  /** `PATCH /v1beta1/{name}` - Updates a single trigger. */
  updateTrigger(
    name: string,
    body: Trigger,
    options?: CallOptions & { allowMissing?: boolean; updateMask?: string; validateOnly?: boolean }
  ): Promise<Operation> {
    const query = toQuery(options);
    if (options?.allowMissing !== undefined) {
      query["allowMissing"] = options.allowMissing;
    }
    if (options?.updateMask !== undefined) {
      query["updateMask"] = options.updateMask;
    }
    if (options?.validateOnly !== undefined) {
      query["validateOnly"] = options.validateOnly;
    }
    return this.request<Operation>("PATCH", "/v1beta1/{name}", {
      pathParams: { name },
      query,
      body,
      signal: options?.signal,
      headers: options?.headers,
    });
  }

  /** `GET /v1beta1/{parent}/triggers` - Lists triggers. */
  listTriggers(
    parent: string,
    options?: CallOptions & { orderBy?: string; pageSize?: number; pageToken?: string }
  ): Promise<ListTriggersResponse> {
    const query = toQuery(options);
    if (options?.orderBy !== undefined) {
      query["orderBy"] = options.orderBy;
    }
    if (options?.pageSize !== undefined) {
      query["pageSize"] = options.pageSize;
    }
    if (options?.pageToken !== undefined) {
      query["pageToken"] = options.pageToken;
    }
    return this.request<ListTriggersResponse>("GET", "/v1beta1/{parent}/triggers", {
      pathParams: { parent },
      query,
      signal: options?.signal,
      headers: options?.headers,
    });
  }

  /** `POST /v1beta1/{parent}/triggers` - Creates a new trigger. */
  createTrigger(
    parent: string,
    body: Trigger,
    options?: CallOptions & { triggerId?: string; validateOnly?: boolean }
  ): Promise<Operation> {
    const query = toQuery(options);
    if (options?.triggerId !== undefined) {
      query["triggerId"] = options.triggerId;
    }
    if (options?.validateOnly !== undefined) {
      query["validateOnly"] = options.validateOnly;
    }
    return this.request<Operation>("POST", "/v1beta1/{parent}/triggers", {
      pathParams: { parent },
      query,
      body,
      signal: options?.signal,
      headers: options?.headers,
    });
  }

  /** `GET /v1beta1/{resource}:getIamPolicy` - Gets the access control policy. */
  getIamPolicy(resource: string, options?: CallOptions & { requestedPolicyVersion?: number }): Promise<Policy> {
    const query = toQuery(options);
    if (options?.requestedPolicyVersion !== undefined) {
      query["options.requestedPolicyVersion"] = options.requestedPolicyVersion;
    }
    return this.request<Policy>("GET", "/v1beta1/{resource}:getIamPolicy", {
      pathParams: { resource },
      query,
      signal: options?.signal,
      headers: options?.headers,
    });
  }

  /** `POST /v1beta1/{resource}:setIamPolicy` - Sets the access control policy. */
  setIamPolicy(resource: string, body: SetIamPolicyRequest, options?: CallOptions): Promise<Policy> {
    return this.request<Policy>("POST", "/v1beta1/{resource}:setIamPolicy", {
      pathParams: { resource },
      query: toQuery(options),
      body,
      signal: options?.signal,
      headers: options?.headers,
    });
  }

  /** `POST /v1beta1/{resource}:testIamPermissions` - Returns caller permissions. */
  testIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest,
    options?: CallOptions
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>("POST", "/v1beta1/{resource}:testIamPermissions", {
      pathParams: { resource },
      query: toQuery(options),
      body,
      signal: options?.signal,
      headers: options?.headers,
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "DELETE", path: "/v1beta1/{name}", operationId: "eventarc.projects.locations.triggers.delete" },
  { method: "GET", path: "/v1beta1/{name}", operationId: "eventarc.projects.locations.triggers.get" },
  { method: "PATCH", path: "/v1beta1/{name}", operationId: "eventarc.projects.locations.triggers.patch" },
  { method: "GET", path: "/v1beta1/{name}/locations", operationId: "eventarc.projects.locations.list" },
  { method: "GET", path: "/v1beta1/{name}/operations", operationId: "eventarc.projects.locations.operations.list" },
  { method: "POST", path: "/v1beta1/{name}:cancel", operationId: "eventarc.projects.locations.operations.cancel" },
  { method: "GET", path: "/v1beta1/{parent}/triggers", operationId: "eventarc.projects.locations.triggers.list" },
  { method: "POST", path: "/v1beta1/{parent}/triggers", operationId: "eventarc.projects.locations.triggers.create" },
  {
    method: "GET",
    path: "/v1beta1/{resource}:getIamPolicy",
    operationId: "eventarc.projects.locations.triggers.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v1beta1/{resource}:setIamPolicy",
    operationId: "eventarc.projects.locations.triggers.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1beta1/{resource}:testIamPermissions",
    operationId: "eventarc.projects.locations.triggers.testIamPermissions",
  },
];
