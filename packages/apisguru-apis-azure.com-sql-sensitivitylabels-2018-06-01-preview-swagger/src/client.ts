/**
 * Zero-dependency TypeScript SDK for the Azure SQL Database sensitivity labels
 * management API (`apisguru-apis-azure.com-sql-sensitivitylabels-2018-06-01-preview-swagger`).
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
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}";
const COLUMN_LABEL_PATH = `${DATABASE_PATH}/schemas/{schemaName}/tables/{tableName}/columns/{columnName}/sensitivityLabels/{sensitivityLabelSource}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: `${DATABASE_PATH}/currentSensitivityLabels`,
    operationId: "SensitivityLabels_ListCurrentByDatabase",
  },
  {
    method: "GET",
    path: `${DATABASE_PATH}/recommendedSensitivityLabels`,
    operationId: "SensitivityLabels_ListRecommendedByDatabase",
  },
  { method: "DELETE", path: COLUMN_LABEL_PATH, operationId: "SensitivityLabels_Delete" },
  { method: "GET", path: COLUMN_LABEL_PATH, operationId: "SensitivityLabels_Get" },
  { method: "PUT", path: COLUMN_LABEL_PATH, operationId: "SensitivityLabels_CreateOrUpdate" },
  {
    method: "GET",
    path: `${DATABASE_PATH}/sensitivityLabels`,
    operationId: "SensitivityLabels_ListByDatabase",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The source of a sensitivity label. */
export type SensitivityLabelSource = "current" | "recommended";

/** The source of a writable sensitivity label. */
export type WritableSensitivityLabelSource = "current";

/** Properties of a sensitivity label. */
export interface SensitivityLabelProperties {
  /** The information type. */
  readonly informationType?: string;
  /** The label name. */
  readonly labelName?: string;
}

/** A sensitivity label (ARM proxy resource). */
export interface SensitivityLabel {
  /** Resource ID. */
  readonly id?: string;
  /** Resource name. */
  readonly name?: string;
  /** Resource type. */
  readonly type?: string;
  /** Properties of the sensitivity label. */
  readonly properties?: SensitivityLabelProperties;
}

/** A list of sensitivity labels. */
export interface SensitivityLabelListResult {
  /** Array of results. */
  readonly value?: readonly SensitivityLabel[];
  /** Link to retrieve next page of results. */
  readonly nextLink?: string;
}

/** Parameters identifying the database of every operation. */
export interface DatabaseParams {
  /** The subscription ID that identifies an Azure subscription. */
  subscriptionId: string;
  /** The name of the resource group that contains the resource. */
  resourceGroupName: string;
  /** The name of the server. */
  serverName: string;
  /** The name of the database. */
  databaseName: string;
  /** The API version to use for the request (defaults to the spec version). */
  apiVersion?: string;
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
}

/** Parameters shared by the paged list operations. */
export interface ListParams extends DatabaseParams {
  /** An OData filter expression that filters elements in the collection. */
  filter?: string;
}

/** Parameters of the single-column label read operation. */
export interface ColumnLabelParams extends DatabaseParams {
  /** The name of the schema. */
  schemaName: string;
  /** The name of the table. */
  tableName: string;
  /** The name of the column. */
  columnName: string;
  /** The source of the sensitivity label. */
  sensitivityLabelSource: SensitivityLabelSource;
}

/** Parameters of the writable column label operations. */
export interface WritableColumnLabelParams extends DatabaseParams {
  /** The name of the schema. */
  schemaName: string;
  /** The name of the table. */
  tableName: string;
  /** The name of the column. */
  columnName: string;
  /** The source of the sensitivity label. */
  sensitivityLabelSource: WritableSensitivityLabelSource;
}

/** Parameters of `SensitivityLabels_CreateOrUpdate`. */
export interface CreateOrUpdateLabelParams extends WritableColumnLabelParams {
  /** The column sensitivity label resource. */
  body: SensitivityLabel;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-06-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function decode<T>(text: string): T {
  if (text.length === 0) {
    return undefined as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

function databasePath(params: DatabaseParams): string {
  return [
    "/subscriptions",
    encodeSegment(params.subscriptionId, "subscriptionId"),
    "resourceGroups",
    encodeSegment(params.resourceGroupName, "resourceGroupName"),
    "providers/Microsoft.Sql/servers",
    encodeSegment(params.serverName, "serverName"),
    "databases",
    encodeSegment(params.databaseName, "databaseName"),
  ].join("/");
}

function columnLabelPath(params: ColumnLabelParams | WritableColumnLabelParams): string {
  return [
    databasePath(params),
    "schemas",
    encodeSegment(params.schemaName, "schemaName"),
    "tables",
    encodeSegment(params.tableName, "tableName"),
    "columns",
    encodeSegment(params.columnName, "columnName"),
    "sensitivityLabels",
    encodeSegment(params.sensitivityLabelSource, "sensitivityLabelSource"),
  ].join("/");
}

/**
 * Typed client for the Azure SQL sensitivity labels management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const labels = await client.listCurrentByDatabase({
 *   subscriptionId, resourceGroupName, serverName, databaseName,
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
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

  /** `GET .../currentSensitivityLabels` — gets the current sensitivity labels of a database. */
  async listCurrentByDatabase(params: ListParams): Promise<SensitivityLabelListResult> {
    return this.json<SensitivityLabelListResult>(
      "GET",
      `${databasePath(params)}/currentSensitivityLabels`,
      this.query(params, { $filter: params.filter }),
      params.signal
    );
  }

  /** `GET .../recommendedSensitivityLabels` — gets the recommended labels of a database. */
  async listRecommendedByDatabase(params: ListParams): Promise<SensitivityLabelListResult> {
    return this.json<SensitivityLabelListResult>(
      "GET",
      `${databasePath(params)}/recommendedSensitivityLabels`,
      this.query(params, { $filter: params.filter }),
      params.signal
    );
  }

  /** `GET .../sensitivityLabels` — gets the current and recommended labels of a database. */
  async listByDatabase(params: ListParams): Promise<SensitivityLabelListResult> {
    return this.json<SensitivityLabelListResult>(
      "GET",
      `${databasePath(params)}/sensitivityLabels`,
      this.query(params, { $filter: params.filter }),
      params.signal
    );
  }

  /** `GET .../sensitivityLabels/{sensitivityLabelSource}` — gets the label of a column. */
  async getLabel(params: ColumnLabelParams): Promise<SensitivityLabel> {
    return this.json<SensitivityLabel>(
      "GET",
      columnLabelPath(params),
      this.query(params),
      params.signal
    );
  }

  /** `PUT .../sensitivityLabels/{sensitivityLabelSource}` — creates or updates a column label. */
  async createOrUpdateLabel(params: CreateOrUpdateLabelParams): Promise<SensitivityLabel> {
    return this.json<SensitivityLabel>(
      "PUT",
      columnLabelPath(params),
      this.query(params),
      params.signal,
      params.body
    );
  }

  /** `DELETE .../sensitivityLabels/{sensitivityLabelSource}` — deletes a column label. */
  async deleteLabel(params: WritableColumnLabelParams): Promise<void> {
    await this.send(
      "DELETE",
      columnLabelPath(params),
      this.query(params),
      params.signal,
      undefined
    );
  }

  private query(
    params: DatabaseParams,
    extra: Record<string, QueryValue> = {}
  ): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion, ...extra };
  }

  private async json<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    signal: AbortSignal | undefined,
    body?: unknown
  ): Promise<T> {
    const response = await this.send(method, path, query, signal, body);
    return decode<T>(await response.text());
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    signal: AbortSignal | undefined,
    body: unknown
  ): Promise<Response> {
    const url = this.buildUrl(path, query);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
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
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        let parsed: unknown = text;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text) as unknown;
          } catch {
            parsed = text;
          }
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
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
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
