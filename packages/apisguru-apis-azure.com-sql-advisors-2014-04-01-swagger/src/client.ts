/**
 * Zero-dependency TypeScript SDK for the Azure SQL Database Advisors API
 * (`apisguru-apis-azure.com-sql-advisors-2014-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVER_ADVISORS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/advisors";
const SERVER_ADVISOR_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/advisors/{advisorName}";
const DATABASE_ADVISORS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/advisors";
const DATABASE_ADVISOR_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/advisors/{advisorName}";

/** 100% of the operations defined in the SQL advisors OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SERVER_ADVISORS_PATH, operationId: "ServerAdvisors_ListByServer" },
  { method: "GET", path: SERVER_ADVISOR_PATH, operationId: "ServerAdvisors_Get" },
  { method: "PATCH", path: SERVER_ADVISOR_PATH, operationId: "ServerAdvisors_Update" },
  { method: "PUT", path: SERVER_ADVISOR_PATH, operationId: "ServerAdvisors_CreateOrUpdate" },
  { method: "GET", path: DATABASE_ADVISORS_PATH, operationId: "DatabaseAdvisors_ListByDatabase" },
  { method: "GET", path: DATABASE_ADVISOR_PATH, operationId: "DatabaseAdvisors_Get" },
  { method: "PUT", path: DATABASE_ADVISOR_PATH, operationId: "DatabaseAdvisors_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Availability of an advisor to customers. */
export type AdvisorStatus = "GA" | "PublicPreview" | "LimitedPublicPreview" | "PrivatePreview";

/** Auto-execute status of an advisor. */
export type AutoExecuteStatus = "Enabled" | "Disabled" | "Default";

/** Properties for a database, server or elastic pool advisor. */
export interface AdvisorProperties {
  readonly advisorStatus?: AdvisorStatus;
  readonly autoExecuteValue: AutoExecuteStatus;
  readonly lastChecked?: string;
  readonly recommendationsStatus?: string;
}

/** ARM proxy resource fields shared by every advisor resource. */
export interface ArmResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Database or server advisor. */
export interface Advisor extends ArmResource {
  readonly kind?: string;
  readonly location?: string;
  readonly properties?: AdvisorProperties;
}

/** Response of a list advisors request. */
export interface AdvisorListResult {
  readonly value?: readonly Advisor[];
}

/** Error payload returned by the management API on failure. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link SqlAdvisorsClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription identifier used to expand `{subscriptionId}`. */
  subscriptionId?: string;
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
  readonly subscriptionId?: string;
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

/** Extra settings used by the internal transport. */
interface SendOptions {
  readonly pathParams: Readonly<Record<string, string | undefined>>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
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

function encodeSegment(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  if (value === "." || value === ".." || value.includes("/") || value.includes("\\")) {
    throw new Error("Path traversal segment rejected");
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    return encodeSegment(key, params[key] ?? "");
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
 * Typed client for the Azure SQL Database advisors management API.
 *
 * @example
 * const client = new SqlAdvisorsClient({ subscriptionId, token });
 * const advisors = await client.listServerAdvisors("rg1", "srv1");
 */
export class SqlAdvisorsClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../servers/{serverName}/advisors` - gets a list of server advisors. */
  async listServerAdvisors(
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<AdvisorListResult> {
    return this.send<AdvisorListResult>("GET", SERVER_ADVISORS_PATH, {
      pathParams: { ...this.baseParams(resourceGroupName, options), serverName },
      signal: options.signal,
    });
  }

  /** `GET .../servers/{serverName}/advisors/{advisorName}` - gets a server advisor. */
  async getServerAdvisor(
    resourceGroupName: string,
    serverName: string,
    advisorName: string,
    options: RequestOptions = {}
  ): Promise<Advisor> {
    return this.send<Advisor>("GET", SERVER_ADVISOR_PATH, {
      pathParams: { ...this.baseParams(resourceGroupName, options), serverName, advisorName },
      signal: options.signal,
    });
  }

  /** `PATCH .../servers/{serverName}/advisors/{advisorName}` - updates a server advisor. */
  async updateServerAdvisor(
    resourceGroupName: string,
    serverName: string,
    advisorName: string,
    body: Advisor,
    options: RequestOptions = {}
  ): Promise<Advisor> {
    return this.send<Advisor>("PATCH", SERVER_ADVISOR_PATH, {
      pathParams: { ...this.baseParams(resourceGroupName, options), serverName, advisorName },
      body,
      signal: options.signal,
    });
  }

  /** `PUT .../servers/{serverName}/advisors/{advisorName}` - creates or updates a server advisor. */
  async createOrUpdateServerAdvisor(
    resourceGroupName: string,
    serverName: string,
    advisorName: string,
    body: Advisor,
    options: RequestOptions = {}
  ): Promise<Advisor> {
    return this.send<Advisor>("PUT", SERVER_ADVISOR_PATH, {
      pathParams: { ...this.baseParams(resourceGroupName, options), serverName, advisorName },
      body,
      signal: options.signal,
    });
  }

  /** `GET .../databases/{databaseName}/advisors` - returns a list of database advisors. */
  async listDatabaseAdvisors(
    resourceGroupName: string,
    serverName: string,
    databaseName: string,
    options: RequestOptions = {}
  ): Promise<AdvisorListResult> {
    return this.send<AdvisorListResult>("GET", DATABASE_ADVISORS_PATH, {
      pathParams: { ...this.baseParams(resourceGroupName, options), serverName, databaseName },
      signal: options.signal,
    });
  }

  /** `GET .../databases/{databaseName}/advisors/{advisorName}` - returns details of a database advisor. */
  async getDatabaseAdvisor(
    resourceGroupName: string,
    serverName: string,
    databaseName: string,
    advisorName: string,
    options: RequestOptions = {}
  ): Promise<Advisor> {
    return this.send<Advisor>("GET", DATABASE_ADVISOR_PATH, {
      pathParams: {
        ...this.baseParams(resourceGroupName, options),
        serverName,
        databaseName,
        advisorName,
      },
      signal: options.signal,
    });
  }

  /** `PUT .../databases/{databaseName}/advisors/{advisorName}` - creates or updates a database advisor. */
  async createOrUpdateDatabaseAdvisor(
    resourceGroupName: string,
    serverName: string,
    databaseName: string,
    advisorName: string,
    body: Advisor,
    options: RequestOptions = {}
  ): Promise<Advisor> {
    return this.send<Advisor>("PUT", DATABASE_ADVISOR_PATH, {
      pathParams: {
        ...this.baseParams(resourceGroupName, options),
        serverName,
        databaseName,
        advisorName,
      },
      body,
      signal: options.signal,
    });
  }

  private baseParams(
    resourceGroupName: string,
    options: RequestOptions
  ): Record<string, string | undefined> {
    const subscriptionId = options.subscriptionId ?? this.subscriptionId;
    if (subscriptionId === undefined) {
      throw new Error("Missing path parameter: subscriptionId");
    }
    return { subscriptionId, resourceGroupName };
  }

  private async send<T>(method: string, template: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, template, options);
    return result.data as T;
  }

  private async sendRaw(method: string, template: string, options: SendOptions): Promise<RawResult> {
    const path = fillPath(template, options.pathParams);
    const url = this.buildUrl(path, { "api-version": this.apiVersion });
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
        const parsed = parseBody(text, response.ok);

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
    throw new Error(`Request failed: ${method} ${template}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new SqlAdvisorsClient(options)`. */
export function createClient(options: ClientOptions = {}): SqlAdvisorsClient {
  return new SqlAdvisorsClient(options);
}
