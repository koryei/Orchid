/**
 * Zero-dependency TypeScript SDK for the Azure SQL Database servers API
 * (`apisguru-apis-azure.com-sql-servers-2014-04-01-swagger`).
 *
 * Create, read, update and delete Azure SQL servers, using only Web Standards:
 * `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVERS = "/subscriptions/{subscriptionId}/providers/Microsoft.Sql/servers";
const SERVERS_BY_GROUP =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers";
const SERVER =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}";

/** 100% of the operations defined in the Azure SQL Database OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SERVERS, operationId: "Servers_List" },
  { method: "GET", path: SERVERS_BY_GROUP, operationId: "Servers_ListByResourceGroup" },
  { method: "DELETE", path: SERVER, operationId: "Servers_Delete" },
  { method: "GET", path: SERVER, operationId: "Servers_Get" },
  { method: "PATCH", path: SERVER, operationId: "Servers_Update" },
  { method: "PUT", path: SERVER, operationId: "Servers_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** ARM resource envelope shared by every SQL resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** ARM tracked top level resource. */
export interface TrackedResource extends Resource {
  readonly location: string;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Properties of a SQL server. */
export interface ServerProperties {
  readonly administratorLogin?: string;
  readonly administratorLoginPassword?: string;
  readonly externalAdministratorLogin?: string;
  readonly externalAdministratorSid?: string;
  readonly fullyQualifiedDomainName?: string;
  readonly state?: "Ready" | "Disabled" | string;
  readonly version?: "2.0" | "12.0" | string;
}

/** Represents a SQL server. */
export interface Server extends TrackedResource {
  readonly kind?: string;
  readonly properties?: ServerProperties;
}

/** Represents an update to a server. */
export interface ServerUpdate extends Resource {
  readonly properties?: ServerProperties;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Represents the response to a get server request. */
export interface ServerListResult {
  readonly value: readonly Server[];
}

/** Constructor options for {@link SqlServersClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2014-04-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2014-04-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const SUBSCRIPTION_PATTERN = /^[A-Za-z0-9][A-Za-z0-9-]*$/;
const NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const MAX_NAME_LENGTH = 128;

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
  readonly allowEmpty?: boolean;
}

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

function requireIdentifier(key: string, value: PathValue, pattern: RegExp): string {
  const raw = String(value).trim();
  if (raw.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  if (raw.length > MAX_NAME_LENGTH) {
    throw new Error(`Path parameter too long: ${key}`);
  }
  if (raw === "." || raw === ".." || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Path traversal segment rejected: ${raw}`);
  }
  if (!pattern.test(raw)) {
    throw new Error(`Invalid path parameter ${key}: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function fillPath(
  template: string,
  params: Readonly<Record<string, PathValue | undefined>>
): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    const pattern = key === "subscriptionId" ? SUBSCRIPTION_PATTERN : NAME_PATTERN;
    return requireIdentifier(key, value, pattern);
  });
}

function parseBody(text: string, ok: boolean, allowEmpty: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok && !allowEmpty) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure SQL Database servers API.
 *
 * @example
 * const client = new SqlServersClient({ token: process.env.AZURE_TOKEN });
 * const servers = await client.listServers();
 */
export class SqlServersClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Sql/servers` - returns a list of servers. */
  async listServers(subscriptionId: string, options: RequestOptions = {}): Promise<ServerListResult> {
    const path = fillPath(SERVERS, { subscriptionId });
    return this.send<ServerListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers` - returns a list of servers in a resource group. */
  async listServersByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ServerListResult> {
    const path = fillPath(SERVERS_BY_GROUP, { subscriptionId, resourceGroupName });
    return this.send<ServerListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}` - deletes a SQL server. */
  async deleteServer(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(SERVER, { subscriptionId, resourceGroupName, serverName });
    await this.sendRaw("DELETE", path, { signal: options.signal, allowEmpty: true });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}` - gets a server. */
  async getServer(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<Server> {
    const path = fillPath(SERVER, { subscriptionId, resourceGroupName, serverName });
    return this.send<Server>("GET", path, { signal: options.signal });
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}` - updates an existing server. */
  async updateServer(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    body: ServerUpdate,
    options: RequestOptions = {}
  ): Promise<Server> {
    const path = fillPath(SERVER, { subscriptionId, resourceGroupName, serverName });
    return this.send<Server>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}` - creates or updates a new server. */
  async createOrUpdateServer(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    body: Server,
    options: RequestOptions = {}
  ): Promise<Server> {
    if (typeof body.location !== "string" || body.location.trim().length === 0) {
      throw new Error("Server location is required");
    }
    const path = fillPath(SERVER, { subscriptionId, resourceGroupName, serverName });
    return this.send<Server>("PUT", path, { body, signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, options.allowEmpty === true);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new SqlServersClient(options)`. */
export function createClient(options: ClientOptions = {}): SqlServersClient {
  return new SqlServersClient(options);
}
