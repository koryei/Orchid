/**
 * Zero-dependency TypeScript SDK for the Azure SQL managed database
 * sensitivity labels API
 * (`apisguru-apis-azure.com-sql-manageddatabasesensitivitylabels-2018-06-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const DATABASE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}";

const COLUMN_PATH = `${DATABASE_PATH}/schemas/{schemaName}/tables/{tableName}/columns/{columnName}/sensitivityLabels/{sensitivityLabelSource}`;

/** 100% of the operations defined in the sensitivity labels OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: `${DATABASE_PATH}/currentSensitivityLabels`,
    operationId: "ManagedDatabaseSensitivityLabels_ListCurrentByDatabase",
  },
  {
    method: "GET",
    path: `${DATABASE_PATH}/recommendedSensitivityLabels`,
    operationId: "ManagedDatabaseSensitivityLabels_ListRecommendedByDatabase",
  },
  { method: "DELETE", path: COLUMN_PATH, operationId: "ManagedDatabaseSensitivityLabels_Delete" },
  { method: "GET", path: COLUMN_PATH, operationId: "ManagedDatabaseSensitivityLabels_Get" },
  { method: "PUT", path: COLUMN_PATH, operationId: "ManagedDatabaseSensitivityLabels_CreateOrUpdate" },
  {
    method: "POST",
    path: `${COLUMN_PATH}/disable`,
    operationId: "ManagedDatabaseSensitivityLabels_DisableRecommendation",
  },
  {
    method: "POST",
    path: `${COLUMN_PATH}/enable`,
    operationId: "ManagedDatabaseSensitivityLabels_EnableRecommendation",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The rank of a sensitivity label. */
export type SensitivityLabelRank = "None" | "Low" | "Medium" | "High" | "Critical";

/** Label source accepted when reading a column label. */
export type SensitivityLabelSource = "current" | "recommended";

/** Label source accepted when writing or deleting a column label. */
export type WritableSensitivityLabelSource = "current";

/** An ARM proxy resource. */
export interface ArmResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Properties of a sensitivity label. */
export interface SensitivityLabelProperties {
  readonly informationType?: string;
  readonly informationTypeId?: string;
  readonly isDisabled?: boolean;
  readonly labelId?: string;
  readonly labelName?: string;
  readonly rank?: SensitivityLabelRank;
}

/** A sensitivity label. */
export interface SensitivityLabel extends ArmResource {
  readonly properties?: SensitivityLabelProperties;
}

/** A list of sensitivity labels. */
export interface SensitivityLabelListResult {
  readonly nextLink?: string;
  readonly value?: readonly SensitivityLabel[];
}

/** Constructor options for {@link ManagedDatabaseSensitivityLabelsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-06-01-preview`. */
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

/** Query filters accepted by the sensitivity label list operations. */
export interface ListLabelsParams {
  /** OData filter expression applied to the collection. */
  readonly filter?: string;
  /** Continuation token for the recommended labels collection. */
  readonly skipToken?: string;
  /** Whether disabled recommendations are included (recommended labels only). */
  readonly includeDisabledRecommendations?: boolean;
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
const DEFAULT_API_VERSION = "2018-06-01-preview";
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
    throw new Error(`Path traversal segment rejected: ${key}`);
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
  });
  return filled.replace(/\/{2,}/g, "/");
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
 * Typed client for the Azure SQL managed database sensitivity labels API.
 *
 * @example
 * const client = new ManagedDatabaseSensitivityLabelsClient({ token: process.env.AZURE_TOKEN });
 * const current = await client.listCurrentByDatabase("sub", "rg", "instance", "db");
 */
export class ManagedDatabaseSensitivityLabelsClient {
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

  /** `GET .../databases/{databaseName}/currentSensitivityLabels` - gets the current sensitivity labels of a database. */
  async listCurrentByDatabase(
    subscriptionId: string,
    resourceGroupName: string,
    managedInstanceName: string,
    databaseName: string,
    params: ListLabelsParams = {},
    options: RequestOptions = {}
  ): Promise<SensitivityLabelListResult> {
    const path = fillPath(`${DATABASE_PATH}/currentSensitivityLabels`, {
      subscriptionId,
      resourceGroupName,
      managedInstanceName,
      databaseName,
    });
    return this.send<SensitivityLabelListResult>("GET", path, {
      query: { $filter: params.filter },
      signal: options.signal,
    });
  }

  /** `GET .../databases/{databaseName}/recommendedSensitivityLabels` - gets the recommended sensitivity labels of a database. */
  async listRecommendedByDatabase(
    subscriptionId: string,
    resourceGroupName: string,
    managedInstanceName: string,
    databaseName: string,
    params: ListLabelsParams = {},
    options: RequestOptions = {}
  ): Promise<SensitivityLabelListResult> {
    const path = fillPath(`${DATABASE_PATH}/recommendedSensitivityLabels`, {
      subscriptionId,
      resourceGroupName,
      managedInstanceName,
      databaseName,
    });
    return this.send<SensitivityLabelListResult>("GET", path, {
      query: {
        includeDisabledRecommendations: params.includeDisabledRecommendations,
        $skipToken: params.skipToken,
        $filter: params.filter,
      },
      signal: options.signal,
    });
  }

  /** `GET .../columns/{columnName}/sensitivityLabels/{sensitivityLabelSource}` - gets the label of a given column. */
  async get(
    subscriptionId: string,
    resourceGroupName: string,
    managedInstanceName: string,
    databaseName: string,
    schemaName: string,
    tableName: string,
    columnName: string,
    sensitivityLabelSource: SensitivityLabelSource,
    options: RequestOptions = {}
  ): Promise<SensitivityLabel> {
    const path = this.columnPath({
      subscriptionId,
      resourceGroupName,
      managedInstanceName,
      databaseName,
      schemaName,
      tableName,
      columnName,
      sensitivityLabelSource,
    });
    return this.send<SensitivityLabel>("GET", path, { signal: options.signal });
  }

  /** `PUT .../columns/{columnName}/sensitivityLabels/{sensitivityLabelSource}` - creates or updates the label of a given column. */
  async createOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    managedInstanceName: string,
    databaseName: string,
    schemaName: string,
    tableName: string,
    columnName: string,
    sensitivityLabelSource: WritableSensitivityLabelSource,
    body: SensitivityLabel,
    options: RequestOptions = {}
  ): Promise<SensitivityLabel> {
    const path = this.columnPath({
      subscriptionId,
      resourceGroupName,
      managedInstanceName,
      databaseName,
      schemaName,
      tableName,
      columnName,
      sensitivityLabelSource,
    });
    return this.send<SensitivityLabel>("PUT", path, { body, signal: options.signal });
  }

  /** `DELETE .../columns/{columnName}/sensitivityLabels/{sensitivityLabelSource}` - deletes the label of a given column. */
  async delete(
    subscriptionId: string,
    resourceGroupName: string,
    managedInstanceName: string,
    databaseName: string,
    schemaName: string,
    tableName: string,
    columnName: string,
    sensitivityLabelSource: WritableSensitivityLabelSource,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = this.columnPath({
      subscriptionId,
      resourceGroupName,
      managedInstanceName,
      databaseName,
      schemaName,
      tableName,
      columnName,
      sensitivityLabelSource,
    });
    await this.send<undefined>("DELETE", path, { signal: options.signal });
  }

  /** `POST .../sensitivityLabels/{sensitivityLabelSource}/disable` - disables sensitivity recommendations on a column. */
  async disableRecommendation(
    subscriptionId: string,
    resourceGroupName: string,
    managedInstanceName: string,
    databaseName: string,
    schemaName: string,
    tableName: string,
    columnName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = `${this.columnPath({
      subscriptionId,
      resourceGroupName,
      managedInstanceName,
      databaseName,
      schemaName,
      tableName,
      columnName,
      sensitivityLabelSource: "recommended",
    })}/disable`;
    await this.send<undefined>("POST", path, { signal: options.signal });
  }

  /** `POST .../sensitivityLabels/{sensitivityLabelSource}/enable` - enables sensitivity recommendations on a column. */
  async enableRecommendation(
    subscriptionId: string,
    resourceGroupName: string,
    managedInstanceName: string,
    databaseName: string,
    schemaName: string,
    tableName: string,
    columnName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = `${this.columnPath({
      subscriptionId,
      resourceGroupName,
      managedInstanceName,
      databaseName,
      schemaName,
      tableName,
      columnName,
      sensitivityLabelSource: "recommended",
    })}/enable`;
    await this.send<undefined>("POST", path, { signal: options.signal });
  }

  private columnPath(params: {
    subscriptionId: string;
    resourceGroupName: string;
    managedInstanceName: string;
    databaseName: string;
    schemaName: string;
    tableName: string;
    columnName: string;
    sensitivityLabelSource: string;
  }): string {
    return fillPath(COLUMN_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      managedInstanceName: params.managedInstanceName,
      databaseName: params.databaseName,
      schemaName: params.schemaName,
      tableName: params.tableName,
      columnName: params.columnName,
      sensitivityLabelSource: params.sensitivityLabelSource,
    });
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

/** Convenience factory mirroring `new ManagedDatabaseSensitivityLabelsClient(options)`. */
export function createClient(options: ClientOptions = {}): ManagedDatabaseSensitivityLabelsClient {
  return new ManagedDatabaseSensitivityLabelsClient(options);
}
