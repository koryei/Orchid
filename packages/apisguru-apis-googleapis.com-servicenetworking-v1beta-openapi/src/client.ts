/**
 * Zero-dependency TypeScript SDK for the Google Service Networking API (`v1beta`).
 *
 * Provides automatic management of network configurations necessary for certain
 * services. Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v1beta/{name}", operationId: "servicenetworking.operations.get" },
  {
    method: "PATCH",
    path: "/v1beta/{name}/connections",
    operationId: "servicenetworking.services.updateConnections",
  },
  {
    method: "GET",
    path: "/v1beta/{parent}/connections",
    operationId: "servicenetworking.services.connections.list",
  },
  {
    method: "POST",
    path: "/v1beta/{parent}/connections",
    operationId: "servicenetworking.services.connections.create",
  },
  {
    method: "POST",
    path: "/v1beta/{parent}:addSubnetwork",
    operationId: "servicenetworking.services.addSubnetwork",
  },
  {
    method: "POST",
    path: "/v1beta/{parent}:searchRange",
    operationId: "servicenetworking.services.searchRange",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** V1 error format selector. */
export type Xgafv = "1" | "2";

/** Data format for the response. */
export type Alt = "json" | "media" | "proto";

/** The `google.rpc.Status` error model returned inside failures. */
export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly Record<string, unknown>[];
}

/** A long-running operation returned by mutating calls. */
export interface Operation {
  readonly name?: string;
  readonly done?: boolean;
  readonly error?: Status;
  readonly metadata?: Record<string, unknown>;
  readonly response?: Record<string, unknown>;
}

/** A private connection implemented as VPC Network Peering. */
export interface Connection {
  readonly network?: string;
  readonly peering?: string;
  readonly reservedPeeringRanges?: readonly string[];
  readonly service?: string;
}

/** Response of the connections list call. */
export interface ListConnectionsResponse {
  readonly connections?: readonly Connection[];
}

/** Request to create a subnetwork in a previously peered service network. */
export interface AddSubnetworkRequest {
  readonly consumer?: string;
  readonly consumerNetwork?: string;
  readonly description?: string;
  readonly ipPrefixLength?: number;
  readonly region?: string;
  readonly requestedAddress?: string;
  readonly subnetwork?: string;
  readonly subnetworkUsers?: readonly string[];
}

/** Request to search for an unused range within allocated ranges. */
export interface SearchRangeRequest {
  readonly ipPrefixLength?: number;
  readonly network?: string;
}

/** A secondary IP range attached to a subnetwork. */
export interface SecondaryIpRange {
  readonly ipCidrRange?: string;
  readonly rangeName?: string;
}

/** A subnet created or discovered by the private access management service. */
export interface Subnetwork {
  readonly ipCidrRange?: string;
  readonly name?: string;
  readonly network?: string;
  readonly outsideAllocation?: boolean;
  readonly region?: string;
  readonly secondaryIpRanges?: readonly SecondaryIpRange[];
}

/** A found unused range. */
export interface Range {
  readonly ipCidrRange?: string;
  readonly network?: string;
}

/** Parameters shared by every operation (Google discovery global parameters). */
export interface GlobalParams {
  /** V1 error format. */
  xgafv?: Xgafv;
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for the response. */
  alt?: Alt;
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key for the calling project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns the response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary quota identifier for the caller (max 40 characters). */
  quotaUser?: string;
  /** Upload protocol for media (`raw`, `multipart`). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media (`media`, `multipart`). */
  uploadType?: string;
}

/** Parameters accepted by {@link OrchidClient.getOperation}. */
export interface GetOperationParams extends GlobalParams {}

/** Parameters accepted by {@link OrchidClient.updateConnections}. */
export interface UpdateConnectionsParams extends GlobalParams {
  /** Force the removal of a previously defined allocated range. */
  force?: boolean;
  /** The update mask; defaults to `*` when omitted. */
  updateMask?: string;
}

/** Parameters accepted by {@link OrchidClient.listConnections}. */
export interface ListConnectionsParams extends GlobalParams {
  /** Consumer VPC network, `projects/{project}/global/networks/{network}`. */
  network?: string;
}

/** Parameters accepted by {@link OrchidClient.createConnection}. */
export interface CreateConnectionParams extends GlobalParams {}

/** Parameters accepted by {@link OrchidClient.addSubnetwork}. */
export interface AddSubnetworkParams extends GlobalParams {}

/** Parameters accepted by {@link OrchidClient.searchRange}. */
export interface SearchRangeParams extends GlobalParams {}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server declared by the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
  /** Bearer token sent as the `Authorization` header when set. */
  accessToken?: string;
  /** API key added to the query string when no explicit key is passed. */
  apiKey?: string;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://servicenetworking.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid control character in path parameter");
  }
  const segments = value.split("/").filter((segment) => segment.length > 0);
  if (segments.length === 0) {
    throw new Error("Empty path parameter");
  }
  return segments
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error("Path traversal segment rejected");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

function expandPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathValue(value);
  });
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
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Google Service Networking API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.TOKEN });
 * const op = await client.listConnections("services/servicenetworking.googleapis.com");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /v1beta/{name}` — latest state of a long-running operation. */
  async getOperation(
    name: string,
    params: GetOperationParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("GET", "/v1beta/{name}", { name }, this.globalQuery(params), options);
  }

  /** `PATCH /v1beta/{name}/connections` — update the allocated ranges of a connection. */
  async updateConnections(
    name: string,
    connection: Connection,
    params: UpdateConnectionsParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    const query = { ...this.globalQuery(params), force: params.force, updateMask: params.updateMask };
    return this.request<Operation>(
      "PATCH",
      "/v1beta/{name}/connections",
      { name },
      query,
      options,
      connection
    );
  }

  /** `GET /v1beta/{parent}/connections` — list private connections of a consumer VPC. */
  async listConnections(
    parent: string,
    params: ListConnectionsParams = {},
    options: RequestOptions = {}
  ): Promise<ListConnectionsResponse> {
    const query = { ...this.globalQuery(params), network: params.network };
    return this.request<ListConnectionsResponse>(
      "GET",
      "/v1beta/{parent}/connections",
      { parent },
      query,
      options
    );
  }

  /** `POST /v1beta/{parent}/connections` — create a private VPC peering connection. */
  async createConnection(
    parent: string,
    connection: Connection,
    params: CreateConnectionParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1beta/{parent}/connections",
      { parent },
      this.globalQuery(params),
      options,
      connection
    );
  }

  /** `POST /v1beta/{parent}:addSubnetwork` — provision a subnet in a peered network. */
  async addSubnetwork(
    parent: string,
    body: AddSubnetworkRequest,
    params: AddSubnetworkParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1beta/{parent}:addSubnetwork",
      { parent },
      this.globalQuery(params),
      options,
      body
    );
  }

  /** `POST /v1beta/{parent}:searchRange` — find an unused range inside allocated ranges. */
  async searchRange(
    parent: string,
    body: SearchRangeRequest,
    params: SearchRangeParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1beta/{parent}:searchRange",
      { parent },
      this.globalQuery(params),
      options,
      body
    );
  }

  private globalQuery(params: GlobalParams): Record<string, QueryValue> {
    return {
      "$.xgafv": params.xgafv,
      access_token: params.accessToken,
      alt: params.alt,
      callback: params.callback,
      fields: params.fields,
      key: params.key ?? this.apiKey,
      oauth_token: params.oauthToken,
      prettyPrint: params.prettyPrint,
      quotaUser: params.quotaUser,
      upload_protocol: params.uploadProtocol,
      uploadType: params.uploadType,
    };
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const path = expandPath(template, pathParams);
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined && this.accessToken.length > 0) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const payload = body === undefined ? undefined : JSON.stringify(body);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: payload,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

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
