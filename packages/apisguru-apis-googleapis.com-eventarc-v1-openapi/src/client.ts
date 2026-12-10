/**
 * Zero-dependency TypeScript SDK for the Google Cloud Eventarc API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation is declared in {@link SDK_ENDPOINTS} with 100% parity against
 * `specs/valid/apisguru-apis-googleapis.com-eventarc-v1-openapi.json`.
 */
import type {
  Channel,
  ChannelConnection,
  Empty,
  GoogleLongrunningCancelOperationRequest,
  GoogleLongrunningListOperationsResponse,
  GoogleLongrunningOperation,
  ListChannelConnectionsResponse,
  ListChannelsResponse,
  ListLocationsResponse,
  ListProvidersResponse,
  ListTriggersResponse,
  Policy,
  SetIamPolicyRequest,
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

/** Any value accepted in a query string, `undefined` entries are dropped. */
export type QueryValue = string | number | boolean | undefined;

/**
 * Query parameters shared by every Eventarc v1 method (the `components.parameters`
 * set of the OpenAPI document).
 */
export interface CommonQueryParams {
  /** Any additional Eventarc query parameter. */
  [param: string]: QueryValue;
  /** V1 error format. */
  "$.xgafv"?: "1" | "2";
  /** OAuth access token. */
  access_token?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauth_token?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket for server-side applications. */
  quotaUser?: string;
  /** Upload protocol for media requests. */
  upload_protocol?: string;
  /** Legacy upload protocol for media requests. */
  uploadType?: string;
}

/** Query parameters accepted by `triggers.delete`. */
export interface DeleteTriggerParams extends CommonQueryParams {
  /** Succeeds even when the trigger is missing. */
  allowMissing?: boolean;
  /** Deletes only when the etag matches the current resource etag. */
  etag?: string;
  /** Validates the request without executing it. */
  validateOnly?: boolean;
}

/** Query parameters accepted by `triggers.patch`. */
export interface PatchTriggerParams extends CommonQueryParams {
  /** Creates the trigger when it is missing (`updateMask` is then ignored). */
  allowMissing?: boolean;
  /** Field mask of the fields to update, `"*"` for all of them. */
  updateMask?: string;
  /** Validates the request without executing it. */
  validateOnly?: boolean;
}

/** Query parameters accepted by `locations.list`. */
export interface ListLocationsParams extends CommonQueryParams {
  /** AIP-160 filter narrowing down the results. */
  filter?: string;
  /** Maximum number of results to return. */
  pageSize?: number;
  /** Page token from a previous response `nextPageToken`. */
  pageToken?: string;
}

/** Query parameters accepted by `operations.list`. */
export interface ListOperationsParams extends CommonQueryParams {
  /** The standard list filter. */
  filter?: string;
  /** The standard list page size. */
  pageSize?: number;
  /** The standard list page token. */
  pageToken?: string;
}

/** Query parameters accepted by `channelConnections.list`. */
export interface ListChannelConnectionsParams extends CommonQueryParams {
  /** Maximum number of channel connections to return per page. */
  pageSize?: number;
  /** Page token from a previous response `next_page_token`. */
  pageToken?: string;
}

/** Query parameters accepted by `channelConnections.create`. */
export interface CreateChannelConnectionParams extends CommonQueryParams {
  /** The user-provided ID assigned to the channel connection. */
  channelConnectionId?: string;
}

/** Query parameters accepted by `channels.list`. */
export interface ListChannelsParams extends CommonQueryParams {
  /** Comma-separated list of fields defining the sort order. */
  orderBy?: string;
  /** Maximum number of channels to return per page. */
  pageSize?: number;
  /** Page token from a previous response `next_page_token`. */
  pageToken?: string;
}

/** Query parameters accepted by `channels.create`. */
export interface CreateChannelParams extends CommonQueryParams {
  /** The user-provided ID assigned to the channel. */
  channelId?: string;
  /** Validates the request without executing it. */
  validateOnly?: boolean;
}

/** Query parameters accepted by `providers.list`. */
export interface ListProvidersParams extends CommonQueryParams {
  /** Filter applied to the list request. */
  filter?: string;
  /** Comma-separated list of fields defining the sort order. */
  orderBy?: string;
  /** Maximum number of providers to return per page. */
  pageSize?: number;
  /** Page token from a previous response `next_page_token`. */
  pageToken?: string;
}

/** Query parameters accepted by `triggers.list`. */
export interface ListTriggersParams extends CommonQueryParams {
  /** AIP-160 filter, for example `destination:gke`. */
  filter?: string;
  /** Comma-separated list of fields defining the sort order. */
  orderBy?: string;
  /** Maximum number of triggers to return per page. */
  pageSize?: number;
  /** Page token from a previous response `next_page_token`. */
  pageToken?: string;
}

/** Query parameters accepted by `triggers.create`. */
export interface CreateTriggerParams extends CommonQueryParams {
  /** The user-provided ID assigned to the trigger. */
  triggerId?: string;
  /** Validates the request without executing it. */
  validateOnly?: boolean;
}

/** Query parameters accepted by `triggers.getIamPolicy`. */
export interface GetIamPolicyParams extends CommonQueryParams {
  /** The maximum policy version used to format the policy. */
  "options.requestedPolicyVersion"?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  /** Values substituted into `{placeholder}` segments of the path template. */
  pathParams?: Record<string, string | number | boolean>;
  /** Query string parameters, `undefined` values are dropped. */
  query?: Record<string, QueryValue>;
  /** JSON-serialisable request body. */
  body?: unknown;
  /** Extra headers for this request only. */
  headers?: Record<string, string>;
}

/** Configuration for {@link EventarcClient}. */
export interface EventarcClientOptions {
  /** API root, defaults to `https://eventarc.googleapis.com`. */
  baseUrl?: string;
  /** Static OAuth 2.0 access token. */
  token?: string;
  /** Async access token supplier, invoked before each request that needs one. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** API key forwarded as the `key` query parameter. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation, defaults to `globalThis.fetch`. */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 30000. */
  timeoutMs?: number;
}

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

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Encodes one path parameter. Slashes are preserved because Google resource
 * names are hierarchical (`projects/p/locations/l/triggers/t`), but traversal
 * segments, backslashes and control characters are rejected outright.
 */
export function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n\u0000]/.test(raw)) {
    throw new Error("Path parameter must not contain control characters");
  }
  if (raw.includes("\\")) {
    throw new Error("Path parameter must not contain a backslash");
  }
  const segments = raw.split("/");
  const encoded: string[] = [];
  for (const segment of segments) {
    if (segment.length === 0 || segment === "." || segment === "..") {
      throw new Error(`Unsafe path parameter segment: ${JSON.stringify(segment)}`);
    }
    encoded.push(encodeURIComponent(segment));
  }
  return encoded.join("/");
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, QueryValue>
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
    return encodePathValue(String(value));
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
  return err instanceof Error && err.name !== "AbortError";
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Google Cloud Eventarc API v1. */
export class EventarcClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly apiKey?: string;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private inFlightToken?: Promise<string | undefined>;

  constructor(options: EventarcClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /**
   * Resolves the bearer token, coalescing concurrent refreshes so a single
   * token request is in flight at a time (OAuth refresh mutex).
   */
  private async resolveToken(): Promise<string | undefined> {
    if (this.token !== undefined) {
      return this.token;
    }
    if (!this.getToken) {
      return undefined;
    }
    if (this.inFlightToken) {
      return this.inFlightToken;
    }
    const pending = Promise.resolve(this.getToken()).finally(() => {
      this.inFlightToken = undefined;
    });
    this.inFlightToken = pending;
    return pending;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const query: Record<string, QueryValue> = { ...opts.query };
    if (this.apiKey !== undefined && query.key === undefined) {
      query.key = this.apiKey;
    }
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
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
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const bearer = await this.resolveToken();
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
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

  // ---- triggers -----------------------------------------------------------

  /** `DELETE /v1/{name}` - Deletes a single trigger. */
  deleteTrigger(name: string, params: DeleteTriggerParams = {}): Promise<GoogleLongrunningOperation> {
    return this.request<GoogleLongrunningOperation>("DELETE", "/v1/{name}", { pathParams: { name }, query: params });
  }

  /** `GET /v1/{name}` - Gets a single trigger. */
  getTrigger(name: string, params: CommonQueryParams = {}): Promise<Trigger> {
    return this.request<Trigger>("GET", "/v1/{name}", { pathParams: { name }, query: params });
  }

  /** `PATCH /v1/{name}` - Updates a single trigger. */
  patchTrigger(
    name: string,
    body: Trigger,
    params: PatchTriggerParams = {}
  ): Promise<GoogleLongrunningOperation> {
    return this.request<GoogleLongrunningOperation>("PATCH", "/v1/{name}", {
      pathParams: { name },
      query: params,
      body,
    });
  }

  // ---- locations & operations --------------------------------------------

  /** `GET /v1/{name}/locations` - Lists information about the supported locations. */
  listLocations(name: string, params: ListLocationsParams = {}): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>("GET", "/v1/{name}/locations", { pathParams: { name }, query: params });
  }

  /** `GET /v1/{name}/operations` - Lists operations matching a filter. */
  listOperations(name: string, params: ListOperationsParams = {}): Promise<GoogleLongrunningListOperationsResponse> {
    return this.request<GoogleLongrunningListOperationsResponse>("GET", "/v1/{name}/operations", {
      pathParams: { name },
      query: params,
    });
  }

  /** `POST /v1/{name}:cancel` - Starts asynchronous cancellation of an operation. */
  cancelOperation(
    name: string,
    body: GoogleLongrunningCancelOperationRequest = {},
    params: CommonQueryParams = {}
  ): Promise<Empty> {
    return this.request<Empty>("POST", "/v1/{name}:cancel", { pathParams: { name }, query: params, body });
  }

  // ---- channel connections ------------------------------------------------

  /** `GET /v1/{parent}/channelConnections` - Lists channel connections. */
  listChannelConnections(
    parent: string,
    params: ListChannelConnectionsParams = {}
  ): Promise<ListChannelConnectionsResponse> {
    return this.request<ListChannelConnectionsResponse>("GET", "/v1/{parent}/channelConnections", {
      pathParams: { parent },
      query: params,
    });
  }

  /** `POST /v1/{parent}/channelConnections` - Creates a channel connection. */
  createChannelConnection(
    parent: string,
    body: ChannelConnection,
    params: CreateChannelConnectionParams = {}
  ): Promise<GoogleLongrunningOperation> {
    return this.request<GoogleLongrunningOperation>("POST", "/v1/{parent}/channelConnections", {
      pathParams: { parent },
      query: params,
      body,
    });
  }

  // ---- channels -----------------------------------------------------------

  /** `GET /v1/{parent}/channels` - Lists channels. */
  listChannels(parent: string, params: ListChannelsParams = {}): Promise<ListChannelsResponse> {
    return this.request<ListChannelsResponse>("GET", "/v1/{parent}/channels", { pathParams: { parent }, query: params });
  }

  /** `POST /v1/{parent}/channels` - Creates a channel. */
  createChannel(
    parent: string,
    body: Channel,
    params: CreateChannelParams = {}
  ): Promise<GoogleLongrunningOperation> {
    return this.request<GoogleLongrunningOperation>("POST", "/v1/{parent}/channels", {
      pathParams: { parent },
      query: params,
      body,
    });
  }

  // ---- providers ----------------------------------------------------------

  /** `GET /v1/{parent}/providers` - Lists providers. */
  listProviders(parent: string, params: ListProvidersParams = {}): Promise<ListProvidersResponse> {
    return this.request<ListProvidersResponse>("GET", "/v1/{parent}/providers", {
      pathParams: { parent },
      query: params,
    });
  }

  // ---- triggers collection ------------------------------------------------

  /** `GET /v1/{parent}/triggers` - Lists triggers. */
  listTriggers(parent: string, params: ListTriggersParams = {}): Promise<ListTriggersResponse> {
    return this.request<ListTriggersResponse>("GET", "/v1/{parent}/triggers", {
      pathParams: { parent },
      query: params,
    });
  }

  /** `POST /v1/{parent}/triggers` - Creates a new trigger. */
  createTrigger(
    parent: string,
    body: Trigger,
    params: CreateTriggerParams = {}
  ): Promise<GoogleLongrunningOperation> {
    return this.request<GoogleLongrunningOperation>("POST", "/v1/{parent}/triggers", {
      pathParams: { parent },
      query: params,
      body,
    });
  }

  // ---- IAM ----------------------------------------------------------------

  /** `GET /v1/{resource}:getIamPolicy` - Gets the access control policy for a resource. */
  getIamPolicy(resource: string, params: GetIamPolicyParams = {}): Promise<Policy> {
    return this.request<Policy>("GET", "/v1/{resource}:getIamPolicy", { pathParams: { resource }, query: params });
  }

  /** `POST /v1/{resource}:setIamPolicy` - Sets the access control policy on a resource. */
  setIamPolicy(
    resource: string,
    body: SetIamPolicyRequest,
    params: CommonQueryParams = {}
  ): Promise<Policy> {
    return this.request<Policy>("POST", "/v1/{resource}:setIamPolicy", {
      pathParams: { resource },
      query: params,
      body,
    });
  }

  /** `POST /v1/{resource}:testIamPermissions` - Returns the caller's permissions on a resource. */
  testIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest,
    params: CommonQueryParams = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>("POST", "/v1/{resource}:testIamPermissions", {
      pathParams: { resource },
      query: params,
      body,
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "DELETE", path: "/v1/{name}", operationId: "eventarc.projects.locations.triggers.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "eventarc.projects.locations.triggers.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "eventarc.projects.locations.triggers.patch" },
  { method: "GET", path: "/v1/{name}/locations", operationId: "eventarc.projects.locations.list" },
  { method: "GET", path: "/v1/{name}/operations", operationId: "eventarc.projects.locations.operations.list" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "eventarc.projects.locations.operations.cancel" },
  {
    method: "GET",
    path: "/v1/{parent}/channelConnections",
    operationId: "eventarc.projects.locations.channelConnections.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/channelConnections",
    operationId: "eventarc.projects.locations.channelConnections.create",
  },
  { method: "GET", path: "/v1/{parent}/channels", operationId: "eventarc.projects.locations.channels.list" },
  { method: "POST", path: "/v1/{parent}/channels", operationId: "eventarc.projects.locations.channels.create" },
  { method: "GET", path: "/v1/{parent}/providers", operationId: "eventarc.projects.locations.providers.list" },
  { method: "GET", path: "/v1/{parent}/triggers", operationId: "eventarc.projects.locations.triggers.list" },
  { method: "POST", path: "/v1/{parent}/triggers", operationId: "eventarc.projects.locations.triggers.create" },
  {
    method: "GET",
    path: "/v1/{resource}:getIamPolicy",
    operationId: "eventarc.projects.locations.triggers.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    operationId: "eventarc.projects.locations.triggers.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    operationId: "eventarc.projects.locations.triggers.testIamPermissions",
  },
];
