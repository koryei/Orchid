/**
 * Zero-dependency TypeScript SDK for the Contact Center AI Platform API
 * (`apisguru-apis-googleapis.com-contactcenteraiplatform-v1alpha1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "DELETE", path: "/v1alpha1/{name}", operationId: "contactcenteraiplatform.projects.locations.operations.delete" },
  { method: "GET", path: "/v1alpha1/{name}", operationId: "contactcenteraiplatform.projects.locations.operations.get" },
  { method: "PATCH", path: "/v1alpha1/{name}", operationId: "contactcenteraiplatform.projects.locations.contactCenters.patch" },
  { method: "GET", path: "/v1alpha1/{name}/locations", operationId: "contactcenteraiplatform.projects.locations.list" },
  { method: "GET", path: "/v1alpha1/{name}/operations", operationId: "contactcenteraiplatform.projects.locations.operations.list" },
  { method: "POST", path: "/v1alpha1/{name}:cancel", operationId: "contactcenteraiplatform.projects.locations.operations.cancel" },
  { method: "GET", path: "/v1alpha1/{parent}/contactCenters", operationId: "contactcenteraiplatform.projects.locations.contactCenters.list" },
  { method: "POST", path: "/v1alpha1/{parent}/contactCenters", operationId: "contactcenteraiplatform.projects.locations.contactCenters.create" },
  { method: "GET", path: "/v1alpha1/{parent}:queryContactCenterQuota", operationId: "contactcenteraiplatform.projects.locations.queryContactCenterQuota" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Generic JSON object with unknown leaves. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** A long-running operation returned by the API. */
export interface Operation {
  readonly name?: string;
  readonly done?: boolean;
  readonly error?: Status;
  readonly metadata?: { readonly [key: string]: JsonValue };
  readonly response?: { readonly [key: string]: JsonValue };
}

/** Logical error model used by the API. */
export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly { readonly [key: string]: JsonValue }[];
}

/** A generic empty message. */
export interface Empty {
  readonly [key: string]: never;
}

/** The request message for `Operations.cancel`. */
export interface CancelOperationRequest {
  readonly [key: string]: never;
}

/** Info about the first admin user of a contact center. */
export interface AdminUser {
  readonly familyName?: string;
  readonly givenName?: string;
}

/** Instance configuration of a contact center. */
export interface InstanceConfig {
  readonly instanceSize?: string;
}

/** SAML parameters enabling Google as identity provider. */
export interface SAMLParams {
  readonly certificate?: string;
  readonly emailMapping?: string;
  readonly entityId?: string;
  readonly ssoUri?: string;
  readonly userEmail?: string;
}

/** URIs used to access a deployed contact center. */
export interface URIs {
  readonly chatBotUri?: string;
  readonly mediaUri?: string;
  readonly rootUri?: string;
  readonly virtualAgentStreamingServiceUri?: string;
}

/** Message describing a ContactCenter resource. */
export interface ContactCenter {
  readonly adminUser?: AdminUser;
  readonly ccaipManagedUsers?: boolean;
  readonly createTime?: string;
  readonly customerDomainPrefix?: string;
  readonly displayName?: string;
  readonly instanceConfig?: InstanceConfig;
  readonly kmsKey?: string;
  readonly labels?: { readonly [key: string]: string };
  readonly name?: string;
  readonly privateComponents?: readonly string[];
  readonly samlParams?: SAMLParams;
  readonly state?: string;
  readonly updateTime?: string;
  readonly uris?: URIs;
  readonly userEmail?: string;
}

/** A resource representing a Google Cloud location. */
export interface Location {
  readonly displayName?: string;
  readonly labels?: { readonly [key: string]: string };
  readonly locationId?: string;
  readonly metadata?: { readonly [key: string]: JsonValue };
  readonly name?: string;
}

/** Response message for `Locations.ListLocations`. */
export interface ListLocationsResponse {
  readonly locations?: readonly Location[];
  readonly nextPageToken?: string;
}

/** Response message for `Operations.ListOperations`. */
export interface ListOperationsResponse {
  readonly nextPageToken?: string;
  readonly operations?: readonly Operation[];
}

/** Response message for listing ContactCenters. */
export interface ListContactCentersResponse {
  readonly contactCenters?: readonly ContactCenter[];
  readonly nextPageToken?: string;
  readonly unreachable?: readonly string[];
}

/** Quota details for one contact center instance type. */
export interface Quota {
  readonly contactCenterCountLimit?: number;
  readonly contactCenterCountSum?: number;
  readonly contactCenterInstanceSize?: string;
}

/** Represents a quota for contact centers. */
export interface ContactCenterQuota {
  readonly contactCenterCountLimit?: number;
  readonly contactCenterCountSum?: number;
  readonly quotas?: readonly Quota[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 access token sent as an `Authorization: Bearer` header. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://contactcenteraiplatform.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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

/** Encode a resource name for a path segment, keeping `/` separators intact. */
export function encodePathValue(value: string): string {
  if (value.length === 0) {
    throw new Error("Empty path parameter");
  }
  return value
    .split("/")
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error("Path traversal blocked");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

/**
 * Typed client for the Contact Center AI Platform API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const centers = await client.listContactCenters("projects/p/locations/us-central1");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Readonly<Record<string, string>> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const filled = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodePathValue(value);
    });
    const relative = filled.startsWith("/") ? filled : `/${filled}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `DELETE /v1alpha1/{name}` — deletes a long-running operation. */
  async deleteOperation(
    name: string,
    params: { requestId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1alpha1/{name}", { name }, { requestId: params.requestId }, undefined, options);
  }

  /** `GET /v1alpha1/{name}` — gets the latest state of a long-running operation. */
  async getOperation(name: string, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>("GET", "/v1alpha1/{name}", { name }, {}, undefined, options);
  }

  /** `PATCH /v1alpha1/{name}` — updates the parameters of a single ContactCenter. */
  async patchContactCenter(
    name: string,
    body: ContactCenter,
    params: { requestId?: string; updateMask?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "PATCH",
      "/v1alpha1/{name}",
      { name },
      { requestId: params.requestId, updateMask: params.updateMask },
      body,
      options
    );
  }

  /** `GET /v1alpha1/{name}/locations` — lists supported locations. */
  async listLocations(
    name: string,
    params: { filter?: string; pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>("GET", "/v1alpha1/{name}/locations", { name }, { ...params }, undefined, options);
  }

  /** `GET /v1alpha1/{name}/operations` — lists operations matching a filter. */
  async listOperations(
    name: string,
    params: { filter?: string; pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>("GET", "/v1alpha1/{name}/operations", { name }, { ...params }, undefined, options);
  }

  /** `POST /v1alpha1/{name}:cancel` — starts asynchronous cancellation of an operation. */
  async cancelOperation(
    name: string,
    body: CancelOperationRequest = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>("POST", "/v1alpha1/{name}:cancel", { name }, {}, body, options);
  }

  /** `GET /v1alpha1/{parent}/contactCenters` — lists ContactCenters in a project and location. */
  async listContactCenters(
    parent: string,
    params: { filter?: string; orderBy?: string; pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<ListContactCentersResponse> {
    return this.request<ListContactCentersResponse>(
      "GET",
      "/v1alpha1/{parent}/contactCenters",
      { parent },
      { ...params },
      undefined,
      options
    );
  }

  /** `POST /v1alpha1/{parent}/contactCenters` — creates a ContactCenter. */
  async createContactCenter(
    parent: string,
    body: ContactCenter,
    params: { contactCenterId?: string; requestId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1alpha1/{parent}/contactCenters",
      { parent },
      { contactCenterId: params.contactCenterId, requestId: params.requestId },
      body,
      options
    );
  }

  /** `GET /v1alpha1/{parent}:queryContactCenterQuota` — queries the contact center quota. */
  async queryContactCenterQuota(parent: string, options: RequestOptions = {}): Promise<ContactCenterQuota> {
    return this.request<ContactCenterQuota>(
      "GET",
      "/v1alpha1/{parent}:queryContactCenterQuota",
      { parent },
      {},
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Readonly<Record<string, string>>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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
