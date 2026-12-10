/**
 * Zero-dependency TypeScript SDK for the Azure SQL Advisors API
 * (`apisguru-apis-azure.com-sql-advisors-2015-05-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVER_ADVISORS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/advisors";
const SERVER_ADVISOR = `${SERVER_ADVISORS}/{advisorName}`;
const DATABASE_ADVISORS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/advisors";
const DATABASE_ADVISOR = `${DATABASE_ADVISORS}/{advisorName}`;
const DATABASE_ACTIONS = `${DATABASE_ADVISOR}/recommendedActions`;
const DATABASE_ACTION = `${DATABASE_ACTIONS}/{recommendedActionName}`;

/** 100% of the operations defined in the SQL Advisors OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SERVER_ADVISORS, operationId: "ServerAdvisors_ListByServer" },
  { method: "GET", path: SERVER_ADVISOR, operationId: "ServerAdvisors_Get" },
  { method: "PATCH", path: SERVER_ADVISOR, operationId: "ServerAdvisors_Update" },
  { method: "GET", path: DATABASE_ADVISORS, operationId: "DatabaseAdvisors_ListByDatabase" },
  { method: "GET", path: DATABASE_ADVISOR, operationId: "DatabaseAdvisors_Get" },
  { method: "PATCH", path: DATABASE_ADVISOR, operationId: "DatabaseAdvisors_Update" },
  { method: "GET", path: DATABASE_ACTIONS, operationId: "DatabaseRecommendedActions_ListByDatabaseAdvisor" },
  { method: "GET", path: DATABASE_ACTION, operationId: "DatabaseRecommendedActions_Get" },
  { method: "PATCH", path: DATABASE_ACTION, operationId: "DatabaseRecommendedActions_Update" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Auto-execute status of an advisor. */
export type AutoExecuteStatus = "Enabled" | "Disabled" | "Default";

/** Level from which the auto-execute status is inherited. */
export type AutoExecuteStatusInheritedFrom =
  | "Default"
  | "Subscription"
  | "Server"
  | "ElasticPool"
  | "Database";

/** Status of an advisor recommendation. */
export interface RecommendedActionStateInfo {
  readonly actionInitiatedBy?: "User" | "System";
  readonly currentValue: string;
  readonly lastModified?: string;
}

/** Error details of a recommended action. */
export interface RecommendedActionErrorInfo {
  readonly errorCode?: string;
  readonly isRetryable?: "Yes" | "No";
}

/** Estimated or observed impact of a recommended action. */
export interface RecommendedActionImpactRecord {
  readonly absoluteValue?: number;
  readonly changeValueAbsolute?: number;
  readonly changeValueRelative?: number;
  readonly dimensionName?: string;
  readonly unit?: string;
}

/** Manual implementation details of a recommended action. */
export interface RecommendedActionImplementationInfo {
  readonly method?: "TSql" | "AzurePowerShell";
  readonly script?: string;
}

/** One metric sample of a recommended action time series. */
export interface RecommendedActionMetricInfo {
  readonly metricName?: string;
  readonly startTime?: string;
  readonly timeGrain?: string;
  readonly unit?: string;
  readonly value?: number;
}

/** Properties of a recommended action. */
export interface RecommendedActionProperties {
  readonly details?: Readonly<Record<string, unknown>>;
  readonly errorDetails?: RecommendedActionErrorInfo;
  readonly estimatedImpact?: readonly RecommendedActionImpactRecord[];
  readonly executeActionDuration?: string;
  readonly executeActionInitiatedBy?: "User" | "System";
  readonly executeActionInitiatedTime?: string;
  readonly executeActionStartTime?: string;
  readonly implementationDetails?: RecommendedActionImplementationInfo;
  readonly isArchivedAction?: boolean;
  readonly isExecutableAction?: boolean;
  readonly isRevertableAction?: boolean;
  readonly lastRefresh?: string;
  readonly linkedObjects?: readonly string[];
  readonly observedImpact?: readonly RecommendedActionImpactRecord[];
  readonly recommendationReason?: string;
  readonly revertActionDuration?: string;
  readonly revertActionInitiatedBy?: "User" | "System";
  readonly revertActionInitiatedTime?: string;
  readonly revertActionStartTime?: string;
  readonly score?: number;
  readonly state: RecommendedActionStateInfo;
  readonly timeSeries?: readonly RecommendedActionMetricInfo[];
  readonly validSince?: string;
}

/** Database, server or elastic pool recommended action. */
export interface RecommendedAction {
  readonly id?: string;
  readonly kind?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: RecommendedActionProperties;
  readonly type?: string;
}

/** Properties of a database, server or elastic pool advisor. */
export interface AdvisorProperties {
  readonly advisorStatus?: "GA" | "PublicPreview" | "LimitedPublicPreview" | "PrivatePreview";
  readonly autoExecuteStatus: AutoExecuteStatus;
  readonly autoExecuteStatusInheritedFrom?: AutoExecuteStatusInheritedFrom;
  readonly lastChecked?: string;
  readonly recommendationsStatus?: string;
  readonly recommendedActions?: readonly RecommendedAction[];
}

/** Database, server or elastic pool advisor. */
export interface Advisor {
  readonly id?: string;
  readonly kind?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: AdvisorProperties;
  readonly type?: string;
}

/** Constructor options for {@link SqlAdvisorsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2015-05-01-preview`. */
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
const DEFAULT_API_VERSION = "2015-05-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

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
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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
 * Typed client for the Azure SQL Advisors management API.
 *
 * @example
 * const client = new SqlAdvisorsClient({ token: process.env.AZURE_TOKEN });
 * const advisors = await client.listServerAdvisors("sub", "rg", "server");
 */
export class SqlAdvisorsClient {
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

  /** `GET .../servers/{serverName}/advisors` - list server advisors. */
  async listServerAdvisors(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<readonly Advisor[]> {
    return this.send<readonly Advisor[]>("GET", SERVER_ADVISORS, {
      path: { subscriptionId, resourceGroupName, serverName },
      signal: options.signal,
    });
  }

  /** `GET .../servers/{serverName}/advisors/{advisorName}` - get a server advisor. */
  async getServerAdvisor(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    advisorName: string,
    options: RequestOptions = {}
  ): Promise<Advisor> {
    return this.send<Advisor>("GET", SERVER_ADVISOR, {
      path: { subscriptionId, resourceGroupName, serverName, advisorName },
      signal: options.signal,
    });
  }

  /** `PATCH .../servers/{serverName}/advisors/{advisorName}` - update a server advisor. */
  async updateServerAdvisor(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    advisorName: string,
    body: Advisor,
    options: RequestOptions = {}
  ): Promise<Advisor> {
    return this.send<Advisor>("PATCH", SERVER_ADVISOR, {
      path: { subscriptionId, resourceGroupName, serverName, advisorName },
      body,
      signal: options.signal,
    });
  }

  /** `GET .../databases/{databaseName}/advisors` - list database advisors. */
  async listDatabaseAdvisors(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    databaseName: string,
    options: RequestOptions = {}
  ): Promise<readonly Advisor[]> {
    return this.send<readonly Advisor[]>("GET", DATABASE_ADVISORS, {
      path: { subscriptionId, resourceGroupName, serverName, databaseName },
      signal: options.signal,
    });
  }

  /** `GET .../databases/{databaseName}/advisors/{advisorName}` - get a database advisor. */
  async getDatabaseAdvisor(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    databaseName: string,
    advisorName: string,
    options: RequestOptions = {}
  ): Promise<Advisor> {
    return this.send<Advisor>("GET", DATABASE_ADVISOR, {
      path: { subscriptionId, resourceGroupName, serverName, databaseName, advisorName },
      signal: options.signal,
    });
  }

  /** `PATCH .../databases/{databaseName}/advisors/{advisorName}` - update a database advisor. */
  async updateDatabaseAdvisor(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    databaseName: string,
    advisorName: string,
    body: Advisor,
    options: RequestOptions = {}
  ): Promise<Advisor> {
    return this.send<Advisor>("PATCH", DATABASE_ADVISOR, {
      path: { subscriptionId, resourceGroupName, serverName, databaseName, advisorName },
      body,
      signal: options.signal,
    });
  }

  /** `GET .../databases/{databaseName}/advisors/{advisorName}/recommendedActions`. */
  async listDatabaseRecommendedActions(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    databaseName: string,
    advisorName: string,
    options: RequestOptions = {}
  ): Promise<readonly RecommendedAction[]> {
    return this.send<readonly RecommendedAction[]>("GET", DATABASE_ACTIONS, {
      path: { subscriptionId, resourceGroupName, serverName, databaseName, advisorName },
      signal: options.signal,
    });
  }

  /** `GET .../advisors/{advisorName}/recommendedActions/{recommendedActionName}`. */
  async getDatabaseRecommendedAction(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    databaseName: string,
    advisorName: string,
    recommendedActionName: string,
    options: RequestOptions = {}
  ): Promise<RecommendedAction> {
    return this.send<RecommendedAction>("GET", DATABASE_ACTION, {
      path: { subscriptionId, resourceGroupName, serverName, databaseName, advisorName, recommendedActionName },
      signal: options.signal,
    });
  }

  /** `PATCH .../advisors/{advisorName}/recommendedActions/{recommendedActionName}`. */
  async updateDatabaseRecommendedAction(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    databaseName: string,
    advisorName: string,
    recommendedActionName: string,
    body: RecommendedAction,
    options: RequestOptions = {}
  ): Promise<RecommendedAction> {
    return this.send<RecommendedAction>("PATCH", DATABASE_ACTION, {
      path: { subscriptionId, resourceGroupName, serverName, databaseName, advisorName, recommendedActionName },
      body,
      signal: options.signal,
    });
  }

  private async send<T>(
    method: string,
    template: string,
    options: SendOptions & { readonly path: Readonly<Record<string, string | undefined>> }
  ): Promise<T> {
    const path = fillPath(template, options.path);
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

/** Convenience factory mirroring `new SqlAdvisorsClient(options)`. */
export function createClient(options: ClientOptions = {}): SqlAdvisorsClient {
  return new SqlAdvisorsClient(options);
}
