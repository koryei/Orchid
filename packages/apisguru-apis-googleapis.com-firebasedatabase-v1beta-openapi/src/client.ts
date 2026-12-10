/**
 * Zero-dependency TypeScript SDK for the Firebase Realtime Database API
 * (`apisguru-apis-googleapis.com-firebasedatabase-v1beta-openapi`).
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
  { method: "DELETE", path: "/v1beta/{name}", operationId: "firebasedatabase.projects.locations.instances.delete" },
  { method: "GET", path: "/v1beta/{name}", operationId: "firebasedatabase.projects.locations.instances.get" },
  { method: "POST", path: "/v1beta/{name}:disable", operationId: "firebasedatabase.projects.locations.instances.disable" },
  { method: "POST", path: "/v1beta/{name}:reenable", operationId: "firebasedatabase.projects.locations.instances.reenable" },
  { method: "POST", path: "/v1beta/{name}:undelete", operationId: "firebasedatabase.projects.locations.instances.undelete" },
  { method: "GET", path: "/v1beta/{parent}/instances", operationId: "firebasedatabase.projects.locations.instances.list" },
  { method: "POST", path: "/v1beta/{parent}/instances", operationId: "firebasedatabase.projects.locations.instances.create" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Lifecycle state of a Realtime Database instance. */
export type DatabaseInstanceState = "LIFECYCLE_STATE_UNSPECIFIED" | "ACTIVE" | "DISABLED" | "DELETED";

/** Instance flavour of a Realtime Database. */
export type DatabaseInstanceType =
  | "DATABASE_INSTANCE_TYPE_UNSPECIFIED"
  | "DEFAULT_DATABASE"
  | "USER_DATABASE";

/** Representation of a Realtime Database instance. */
export interface DatabaseInstance {
  /** The fully qualified resource name of the database instance. */
  name?: string;
  /** Output only. The globally unique hostname of the database. */
  databaseUrl?: string;
  /** Output only. The resource name of the project this instance belongs to. */
  project?: string;
  /** Output only. The database's lifecycle state. */
  state?: DatabaseInstanceState;
  /** Immutable. The database instance type. */
  type?: DatabaseInstanceType;
}

/** The response from the ListDatabaseInstances method. */
export interface ListDatabaseInstancesResponse {
  instances?: DatabaseInstance[];
  nextPageToken?: string;
}

/** The request sent to the DisableDatabaseInstance method. */
export type DisableDatabaseInstanceRequest = Record<string, never>;

/** The request sent to the ReenableDatabaseInstance method. */
export type ReenableDatabaseInstanceRequest = Record<string, never>;

/** The request sent to the UndeleteDatabaseInstance method. */
export type UndeleteDatabaseInstanceRequest = Record<string, never>;

/** Google API system query parameters shared by every operation. */
export interface GoogleQueryParams {
  "$.xgafv"?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
}

/** Per-call options. */
export interface RequestOptions extends GoogleQueryParams {
  signal?: AbortSignal;
}

/** Parameters accepted by {@link OrchidClient.listInstances}. */
export interface ListInstancesParams extends RequestOptions {
  pageSize?: number;
  pageToken?: string;
  showDeleted?: boolean;
}

/** Parameters accepted by {@link OrchidClient.createInstance}. */
export interface CreateInstanceParams extends RequestOptions {
  databaseId?: string;
  validateOnly?: boolean;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional OAuth 2.0 access token sent as a Bearer Authorization header. */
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

const DEFAULT_BASE_URL = "https://firebasedatabase.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Encode a resource name, keeping its `/` separators while blocking traversal. */
function encodeResourceName(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (value.includes("\\") || value.includes("..")) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return value
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeResourceName(value);
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

function appendQuery(url: URL, query: Record<string, unknown>): void {
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    url.searchParams.set(key, String(value));
  }
}

const SYSTEM_QUERY_KEYS: readonly (keyof GoogleQueryParams)[] = [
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
];

function systemQuery(options: GoogleQueryParams, apiKey: string | undefined): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of SYSTEM_QUERY_KEYS) {
    const value = options[key];
    if (value !== undefined) {
      out[key] = value;
    }
  }
  if (out.key === undefined && apiKey !== undefined && apiKey.length > 0) {
    out.key = apiKey;
  }
  return out;
}

function splitOptions<T extends RequestOptions>(
  params: T
): { signal: AbortSignal | undefined; query: Record<string, unknown> } {
  const { signal, ...rest } = params;
  const query: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(rest)) {
    if (value !== undefined) {
      query[key] = value;
    }
  }
  return { signal, query };
}

/**
 * Typed client for the Firebase Realtime Database API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const instance = await client.getInstance("projects/1/locations/us-central1/instances/db");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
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
    pathParams: Record<string, string> = {},
    query: Record<string, unknown> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base).origin;
    const resolved = fillPath(path, pathParams);
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query);
    return url;
  }

  /** `GET /v1beta/{name}` — gets the DatabaseInstance identified by the resource name. */
  async getInstance(name: string, options: RequestOptions = {}): Promise<DatabaseInstance> {
    return this.request<DatabaseInstance>("GET", "/v1beta/{name}", { name }, undefined, options);
  }

  /** `DELETE /v1beta/{name}` — marks a DatabaseInstance to be deleted. */
  async deleteInstance(name: string, options: RequestOptions = {}): Promise<DatabaseInstance> {
    return this.request<DatabaseInstance>("DELETE", "/v1beta/{name}", { name }, undefined, options);
  }

  /** `POST /v1beta/{name}:disable` — disables a DatabaseInstance. */
  async disableInstance(
    name: string,
    body: DisableDatabaseInstanceRequest = {},
    options: RequestOptions = {}
  ): Promise<DatabaseInstance> {
    return this.request<DatabaseInstance>("POST", "/v1beta/{name}:disable", { name }, body, options);
  }

  /** `POST /v1beta/{name}:reenable` — re-enables a disabled DatabaseInstance. */
  async reenableInstance(
    name: string,
    body: ReenableDatabaseInstanceRequest = {},
    options: RequestOptions = {}
  ): Promise<DatabaseInstance> {
    return this.request<DatabaseInstance>("POST", "/v1beta/{name}:reenable", { name }, body, options);
  }

  /** `POST /v1beta/{name}:undelete` — restores a DatabaseInstance in the DELETED state. */
  async undeleteInstance(
    name: string,
    body: UndeleteDatabaseInstanceRequest = {},
    options: RequestOptions = {}
  ): Promise<DatabaseInstance> {
    return this.request<DatabaseInstance>("POST", "/v1beta/{name}:undelete", { name }, body, options);
  }

  /** `GET /v1beta/{parent}/instances` — lists each DatabaseInstance of the parent project. */
  async listInstances(
    parent: string,
    params: ListInstancesParams = {}
  ): Promise<ListDatabaseInstancesResponse> {
    const { signal, query } = splitOptions(params);
    return this.request<ListDatabaseInstancesResponse>(
      "GET",
      "/v1beta/{parent}/instances",
      { parent },
      undefined,
      { signal },
      query
    );
  }

  /** `POST /v1beta/{parent}/instances` — requests creation of a new DatabaseInstance. */
  async createInstance(
    parent: string,
    body: DatabaseInstance,
    params: CreateInstanceParams = {}
  ): Promise<DatabaseInstance> {
    const { signal, query } = splitOptions(params);
    return this.request<DatabaseInstance>(
      "POST",
      "/v1beta/{parent}/instances",
      { parent },
      body,
      { signal },
      query
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, string>,
    body: unknown,
    options: RequestOptions,
    extraQuery: Record<string, unknown> = {}
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, {
      ...systemQuery(options, this.apiKey),
      ...extraQuery,
    });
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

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
