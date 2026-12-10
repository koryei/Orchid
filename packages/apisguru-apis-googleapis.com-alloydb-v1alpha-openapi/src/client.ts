/**
 * Zero-dependency TypeScript SDK for the AlloyDB API (`v1alpha`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the AlloyDB v1alpha OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "DELETE",
    path: "/v1alpha/{name}",
    operationId: "alloydb.projects.locations.operations.delete",
  },
  {
    method: "GET",
    path: "/v1alpha/{name}",
    operationId: "alloydb.projects.locations.operations.get",
  },
  {
    method: "PATCH",
    path: "/v1alpha/{name}",
    operationId: "alloydb.projects.locations.clusters.users.patch",
  },
  {
    method: "GET",
    path: "/v1alpha/{name}/locations",
    operationId: "alloydb.projects.locations.list",
  },
  {
    method: "GET",
    path: "/v1alpha/{name}/operations",
    operationId: "alloydb.projects.locations.operations.list",
  },
  {
    method: "POST",
    path: "/v1alpha/{name}:cancel",
    operationId: "alloydb.projects.locations.operations.cancel",
  },
  {
    method: "POST",
    path: "/v1alpha/{name}:failover",
    operationId: "alloydb.projects.locations.clusters.instances.failover",
  },
  {
    method: "POST",
    path: "/v1alpha/{name}:injectFault",
    operationId: "alloydb.projects.locations.clusters.instances.injectFault",
  },
  {
    method: "POST",
    path: "/v1alpha/{name}:promote",
    operationId: "alloydb.projects.locations.clusters.promote",
  },
  {
    method: "POST",
    path: "/v1alpha/{name}:restart",
    operationId: "alloydb.projects.locations.clusters.instances.restart",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/backups",
    operationId: "alloydb.projects.locations.backups.list",
  },
  {
    method: "POST",
    path: "/v1alpha/{parent}/backups",
    operationId: "alloydb.projects.locations.backups.create",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/clusters",
    operationId: "alloydb.projects.locations.clusters.list",
  },
  {
    method: "POST",
    path: "/v1alpha/{parent}/clusters",
    operationId: "alloydb.projects.locations.clusters.create",
  },
  {
    method: "POST",
    path: "/v1alpha/{parent}/clusters:createsecondary",
    operationId: "alloydb.projects.locations.clusters.createsecondary",
  },
  {
    method: "POST",
    path: "/v1alpha/{parent}/clusters:restore",
    operationId: "alloydb.projects.locations.clusters.restore",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/connectionInfo",
    operationId: "alloydb.projects.locations.clusters.instances.getConnectionInfo",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/instances",
    operationId: "alloydb.projects.locations.clusters.instances.list",
  },
  {
    method: "POST",
    path: "/v1alpha/{parent}/instances",
    operationId: "alloydb.projects.locations.clusters.instances.create",
  },
  {
    method: "POST",
    path: "/v1alpha/{parent}/instances:createsecondary",
    operationId: "alloydb.projects.locations.clusters.instances.createsecondary",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/supportedDatabaseFlags",
    operationId: "alloydb.projects.locations.supportedDatabaseFlags.list",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/users",
    operationId: "alloydb.projects.locations.clusters.users.list",
  },
  {
    method: "POST",
    path: "/v1alpha/{parent}/users",
    operationId: "alloydb.projects.locations.clusters.users.create",
  },
  {
    method: "POST",
    path: "/v1alpha/{parent}:generateClientCertificate",
    operationId: "alloydb.projects.locations.clusters.generateClientCertificate",
  },
];

/** JSON value returned by the AlloyDB REST API. */
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter (resource names may contain slashes). */
export type PathValue = string | number;

/** Constructor options for {@link AlloyDbClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 access token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Google API key sent as the `key` query parameter. */
  apiKey?: string;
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
}

/** Per-call options shared by every SDK method. */
export interface CallOptions {
  /** Query parameters appended to the request URL. */
  query?: Record<string, QueryValue>;
  /** Caller cancellation signal forwarded to the request. */
  signal?: AbortSignal;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: JsonValue;

  constructor(message: string, status: number, body: JsonValue) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://alloydb.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  return raw
    .split("/")
    .map((segment) => {
      if (segment.length === 0 || segment === "." || segment === "..") {
        throw new Error(`Unsafe path parameter: ${raw}`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string): JsonValue {
  if (text.length === 0) {
    return null;
  }
  return JSON.parse(text) as JsonValue;
}

/**
 * Typed client for the AlloyDB v1alpha REST API.
 *
 * @example
 * const client = new AlloyDbClient({ token: process.env.GOOGLE_TOKEN });
 * const clusters = await client.listClusters("projects/p/locations/us-central1");
 */
export class AlloyDbClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const merged: Record<string, QueryValue> = { ...(query ?? {}) };
    if (this.apiKey !== undefined && merged["key"] === undefined) {
      merged["key"] = this.apiKey;
    }
    for (const [key, value] of Object.entries(merged)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Escape hatch: call any endpoint in the manifest by method and path. */
  async call(
    method: string,
    path: string,
    options: CallOptions & { pathParams?: Record<string, PathValue>; body?: JsonValue } = {}
  ): Promise<JsonValue> {
    return this.send(method, path, options.pathParams ?? {}, options.body, options);
  }

  /** `DELETE /v1alpha/{name}` - delete a long-running operation. */
  async deleteOperation(name: string, options: CallOptions = {}): Promise<JsonValue> {
    return this.send("DELETE", "/v1alpha/{name}", { name }, undefined, options);
  }

  /** `GET /v1alpha/{name}` - get the latest state of a long-running operation. */
  async getOperation(name: string, options: CallOptions = {}): Promise<JsonValue> {
    return this.send("GET", "/v1alpha/{name}", { name }, undefined, options);
  }

  /** `PATCH /v1alpha/{name}` - update a database user. */
  async updateUser(name: string, body: JsonValue, options: CallOptions = {}): Promise<JsonValue> {
    return this.send("PATCH", "/v1alpha/{name}", { name }, body, options);
  }

  /** `GET /v1alpha/{name}/locations` - list supported locations. */
  async listLocations(name: string, options: CallOptions = {}): Promise<JsonValue> {
    return this.send("GET", "/v1alpha/{name}/locations", { name }, undefined, options);
  }

  /** `GET /v1alpha/{name}/operations` - list operations for a parent resource. */
  async listOperations(name: string, options: CallOptions = {}): Promise<JsonValue> {
    return this.send("GET", "/v1alpha/{name}/operations", { name }, undefined, options);
  }

  /** `POST /v1alpha/{name}:cancel` - cancel a long-running operation. */
  async cancelOperation(name: string, body: JsonValue, options: CallOptions = {}): Promise<JsonValue> {
    return this.send("POST", "/v1alpha/{name}:cancel", { name }, body, options);
  }

  /** `POST /v1alpha/{name}:failover` - force a failover of a highly available instance. */
  async failoverInstance(name: string, body: JsonValue, options: CallOptions = {}): Promise<JsonValue> {
    return this.send("POST", "/v1alpha/{name}:failover", { name }, body, options);
  }

  /** `POST /v1alpha/{name}:injectFault` - inject a fault into an instance. */
  async injectFault(name: string, body: JsonValue, options: CallOptions = {}): Promise<JsonValue> {
    return this.send("POST", "/v1alpha/{name}:injectFault", { name }, body, options);
  }

  /** `POST /v1alpha/{name}:promote` - promote a secondary cluster. */
  async promoteCluster(name: string, body: JsonValue, options: CallOptions = {}): Promise<JsonValue> {
    return this.send("POST", "/v1alpha/{name}:promote", { name }, body, options);
  }

  /** `POST /v1alpha/{name}:restart` - restart an instance. */
  async restartInstance(name: string, body: JsonValue, options: CallOptions = {}): Promise<JsonValue> {
    return this.send("POST", "/v1alpha/{name}:restart", { name }, body, options);
  }

  /** `GET /v1alpha/{parent}/backups` - list backups. */
  async listBackups(parent: string, options: CallOptions = {}): Promise<JsonValue> {
    return this.send("GET", "/v1alpha/{parent}/backups", { parent }, undefined, options);
  }

  /** `POST /v1alpha/{parent}/backups` - create a backup. */
  async createBackup(parent: string, body: JsonValue, options: CallOptions = {}): Promise<JsonValue> {
    return this.send("POST", "/v1alpha/{parent}/backups", { parent }, body, options);
  }

  /** `GET /v1alpha/{parent}/clusters` - list clusters. */
  async listClusters(parent: string, options: CallOptions = {}): Promise<JsonValue> {
    return this.send("GET", "/v1alpha/{parent}/clusters", { parent }, undefined, options);
  }

  /** `POST /v1alpha/{parent}/clusters` - create a cluster. */
  async createCluster(parent: string, body: JsonValue, options: CallOptions = {}): Promise<JsonValue> {
    return this.send("POST", "/v1alpha/{parent}/clusters", { parent }, body, options);
  }

  /** `POST /v1alpha/{parent}/clusters:createsecondary` - create a secondary cluster. */
  async createSecondaryCluster(
    parent: string,
    body: JsonValue,
    options: CallOptions = {}
  ): Promise<JsonValue> {
    return this.send("POST", "/v1alpha/{parent}/clusters:createsecondary", { parent }, body, options);
  }

  /** `POST /v1alpha/{parent}/clusters:restore` - restore a cluster from a backup or point in time. */
  async restoreCluster(parent: string, body: JsonValue, options: CallOptions = {}): Promise<JsonValue> {
    return this.send("POST", "/v1alpha/{parent}/clusters:restore", { parent }, body, options);
  }

  /** `GET /v1alpha/{parent}/connectionInfo` - get instance connection metadata. */
  async getConnectionInfo(parent: string, options: CallOptions = {}): Promise<JsonValue> {
    return this.send("GET", "/v1alpha/{parent}/connectionInfo", { parent }, undefined, options);
  }

  /** `GET /v1alpha/{parent}/instances` - list instances. */
  async listInstances(parent: string, options: CallOptions = {}): Promise<JsonValue> {
    return this.send("GET", "/v1alpha/{parent}/instances", { parent }, undefined, options);
  }

  /** `POST /v1alpha/{parent}/instances` - create an instance. */
  async createInstance(parent: string, body: JsonValue, options: CallOptions = {}): Promise<JsonValue> {
    return this.send("POST", "/v1alpha/{parent}/instances", { parent }, body, options);
  }

  /** `POST /v1alpha/{parent}/instances:createsecondary` - create a secondary instance. */
  async createSecondaryInstance(
    parent: string,
    body: JsonValue,
    options: CallOptions = {}
  ): Promise<JsonValue> {
    return this.send("POST", "/v1alpha/{parent}/instances:createsecondary", { parent }, body, options);
  }

  /** `GET /v1alpha/{parent}/supportedDatabaseFlags` - list supported database flags. */
  async listSupportedDatabaseFlags(parent: string, options: CallOptions = {}): Promise<JsonValue> {
    return this.send("GET", "/v1alpha/{parent}/supportedDatabaseFlags", { parent }, undefined, options);
  }

  /** `GET /v1alpha/{parent}/users` - list users. */
  async listUsers(parent: string, options: CallOptions = {}): Promise<JsonValue> {
    return this.send("GET", "/v1alpha/{parent}/users", { parent }, undefined, options);
  }

  /** `POST /v1alpha/{parent}/users` - create a user. */
  async createUser(parent: string, body: JsonValue, options: CallOptions = {}): Promise<JsonValue> {
    return this.send("POST", "/v1alpha/{parent}/users", { parent }, body, options);
  }

  /** `POST /v1alpha/{parent}:generateClientCertificate` - generate a client certificate. */
  async generateClientCertificate(
    parent: string,
    body: JsonValue,
    options: CallOptions = {}
  ): Promise<JsonValue> {
    return this.send("POST", "/v1alpha/{parent}:generateClientCertificate", { parent }, body, options);
  }

  private async send(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    body: JsonValue | undefined,
    options: CallOptions
  ): Promise<JsonValue> {
    const url = this.buildUrl(path, pathParams, options.query);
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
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
        const parsed = parseBody(text);

        if (response.ok) {
          return parsed;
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

/** Convenience factory mirroring `new AlloyDbClient(options)`. */
export function createClient(options: ClientOptions = {}): AlloyDbClient {
  return new AlloyDbClient(options);
}
