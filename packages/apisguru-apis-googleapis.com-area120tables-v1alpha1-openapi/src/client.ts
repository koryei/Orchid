/**
 * Zero-dependency TypeScript SDK for the Area 120 Tables API v1alpha1
 * (`apisguru-apis-googleapis.com-area120tables-v1alpha1-openapi`).
 *
 * Built only on Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v1alpha1/tables", operationId: "area120tables.tables.list" },
  { method: "GET", path: "/v1alpha1/workspaces", operationId: "area120tables.workspaces.list" },
  { method: "DELETE", path: "/v1alpha1/{name}", operationId: "area120tables.tables.rows.delete" },
  { method: "GET", path: "/v1alpha1/{name}", operationId: "area120tables.workspaces.get" },
  { method: "PATCH", path: "/v1alpha1/{name}", operationId: "area120tables.tables.rows.patch" },
  { method: "GET", path: "/v1alpha1/{parent}/rows", operationId: "area120tables.tables.rows.list" },
  { method: "POST", path: "/v1alpha1/{parent}/rows", operationId: "area120tables.tables.rows.create" },
  { method: "POST", path: "/v1alpha1/{parent}/rows:batchCreate", operationId: "area120tables.tables.rows.batchCreate" },
  { method: "POST", path: "/v1alpha1/{parent}/rows:batchDelete", operationId: "area120tables.tables.rows.batchDelete" },
  { method: "POST", path: "/v1alpha1/{parent}/rows:batchUpdate", operationId: "area120tables.tables.rows.batchUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Column key view selector. */
export type View = "VIEW_UNSPECIFIED" | "COLUMN_ID_VIEW";

/** V1 error format selector. */
export type Xgafv = "1" | "2";

/** Data format for the response. */
export type Alt = "json" | "media" | "proto";

/** Standard Google API system parameters accepted by every operation. */
export interface GoogleParams {
  /** V1 error format (`$.xgafv`). */
  xgafv?: Xgafv;
  /** OAuth access token (`access_token`). */
  accessToken?: string;
  /** Data format for the response (`alt`). */
  alt?: Alt;
  /** JSON-P callback name (`callback`). */
  callback?: string;
  /** Selector specifying which fields to include in a partial response (`fields`). */
  fields?: string;
  /** API key (`key`). */
  key?: string;
  /** OAuth 2.0 token for the current user (`oauth_token`). */
  oauthToken?: string;
  /** Returns the response with indentations and line breaks (`prettyPrint`). */
  prettyPrint?: boolean;
  /** Quota bucket for the request (`quotaUser`). */
  quotaUser?: string;
  /** Upload protocol for media requests (`upload_protocol`). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media requests (`uploadType`). */
  uploadType?: string;
}

/** Details about a date column. */
export interface DateDetails {
  /** Whether the date column includes time. */
  readonly hasTime?: boolean;
}

/** A single item in a labeled column. */
export interface LabeledItem {
  /** Internal id associated with the item. */
  readonly id?: string;
  /** Display string as entered by user. */
  readonly name?: string;
}

/** Details about a lookup column whose value comes from the associated relationship. */
export interface LookupDetails {
  /** The name of the relationship column associated with the lookup. */
  readonly relationshipColumn?: string;
  /** The id of the relationship column. */
  readonly relationshipColumnId?: string;
}

/** Details about a relationship column. */
export interface RelationshipDetails {
  /** The name of the table this relationship is linked to. */
  readonly linkedTable?: string;
}

/** Details on a column in the table. */
export interface ColumnDescription {
  /** Data type of the column (text, number, date, relationship, ...). */
  readonly dataType?: string;
  /** Additional details about a date column. */
  readonly dateDetails?: DateDetails;
  /** Internal id for a column. */
  readonly id?: string;
  /** Range of labeled values for the column. */
  readonly labels?: readonly LabeledItem[];
  /** Set when this is a lookup column derived from a relationship column. */
  readonly lookupDetails?: LookupDetails;
  /** Whether multiple values are disallowed for array types. */
  readonly multipleValuesDisallowed?: boolean;
  /** Column name. */
  readonly name?: string;
  /** Whether values for the column cannot be set by the user. */
  readonly readonly?: boolean;
  /** Additional details about a relationship column. */
  readonly relationshipDetails?: RelationshipDetails;
}

/** A saved view of a table. */
export interface SavedView {
  /** Internal id associated with the saved view. */
  readonly id?: string;
  /** Display name of the saved view. */
  readonly name?: string;
}

/** A single table. */
export interface Table {
  /** List of columns in this table, in display order. */
  readonly columns?: readonly ColumnDescription[];
  /** Time when the table was created. */
  readonly createTime?: string;
  /** The human readable title of the table. */
  readonly displayName?: string;
  /** The resource name of the table: `tables/{table}`. */
  readonly name?: string;
  /** Saved views for this table. */
  readonly savedViews?: readonly SavedView[];
  /** IANA time zone of the table, e.g. "America/New_York". */
  readonly timeZone?: string;
  /** Time when the table was last updated excluding row updates. */
  readonly updateTime?: string;
}

/** A single workspace. */
export interface Workspace {
  /** Time when the workspace was created. */
  readonly createTime?: string;
  /** The human readable title of the workspace. */
  readonly displayName?: string;
  /** The resource name of the workspace: `workspaces/{workspace}`. */
  readonly name?: string;
  /** The list of tables in the workspace. */
  readonly tables?: readonly Table[];
  /** Time when the workspace was last updated. */
  readonly updateTime?: string;
}

/** A single row in a table. */
export interface Row {
  /** Time when the row was created. */
  readonly createTime?: string;
  /** The resource name of the row: `tables/{table}/rows/{row}`. */
  readonly name?: string;
  /** Time when the row was last updated. */
  readonly updateTime?: string;
  /** Map of column key to value. */
  readonly values?: Readonly<Record<string, unknown>>;
}

/** Response message for `tables.list`. */
export interface ListTablesResponse {
  /** Token for the next page, empty when there are no more pages. */
  readonly nextPageToken?: string;
  /** The list of tables. */
  readonly tables?: readonly Table[];
}

/** Response message for `rows.list`. */
export interface ListRowsResponse {
  /** Token for the next page, empty when there are no more pages. */
  readonly nextPageToken?: string;
  /** The rows from the specified table. */
  readonly rows?: readonly Row[];
}

/** Response message for `workspaces.list`. */
export interface ListWorkspacesResponse {
  /** Token for the next page, empty when there are no more pages. */
  readonly nextPageToken?: string;
  /** The list of workspaces. */
  readonly workspaces?: readonly Workspace[];
}

/** Request message for `rows.create`. */
export interface CreateRowRequest {
  /** Required. The parent table: `tables/{table}`. */
  readonly parent?: string;
  /** Required. The row to create. */
  readonly row?: Row;
  /** Column key to use for values in the row. */
  readonly view?: View;
}

/** Request message for `rows.update`. */
export interface UpdateRowRequest {
  /** Required. The row to update. */
  readonly row?: Row;
  /** The list of fields to update (google-fieldmask). */
  readonly updateMask?: string;
  /** Column key to use for values in the row. */
  readonly view?: View;
}

/** Request message for `rows.batchCreate`. */
export interface BatchCreateRowsRequest {
  /** Required. The request messages specifying the rows to create. */
  readonly requests?: readonly CreateRowRequest[];
}

/** Response message for `rows.batchCreate`. */
export interface BatchCreateRowsResponse {
  /** The created rows. */
  readonly rows?: readonly Row[];
}

/** Request message for `rows.batchDelete`. */
export interface BatchDeleteRowsRequest {
  /** Required. The names of the rows to delete. */
  readonly names?: readonly string[];
}

/** Request message for `rows.batchUpdate`. */
export interface BatchUpdateRowsRequest {
  /** Required. The request messages specifying the rows to update. */
  readonly requests?: readonly UpdateRowRequest[];
}

/** Response message for `rows.batchUpdate`. */
export interface BatchUpdateRowsResponse {
  /** The updated rows. */
  readonly rows?: readonly Row[];
}

/** A generic empty message. */
export type Empty = Readonly<Record<string, never>>;

/** Parameters accepted by {@link OrchidClient.listTables}. */
export interface ListTablesParams extends GoogleParams {
  /** Sorting order for the list of tables on createTime/updateTime. */
  orderBy?: string;
  /** Maximum number of tables to return (at most 100 after coercion). */
  pageSize?: number;
  /** Page token from a previous `ListTables` call. */
  pageToken?: string;
}

/** Parameters accepted by {@link OrchidClient.listWorkspaces}. */
export interface ListWorkspacesParams extends GoogleParams {
  /** Maximum number of workspaces to return (at most 25 after coercion). */
  pageSize?: number;
  /** Page token from a previous `ListWorkspaces` call. */
  pageToken?: string;
}

/** Parameters accepted by {@link OrchidClient.getWorkspace}. */
export interface GetWorkspaceParams extends GoogleParams {
  /** Column key to use for values in the row. */
  view?: View;
}

/** Parameters accepted by {@link OrchidClient.deleteRow}. */
export interface DeleteRowParams extends GoogleParams {}

/** Parameters accepted by {@link OrchidClient.updateRow}. */
export interface UpdateRowParams extends GoogleParams {
  /** The list of fields to update. */
  updateMask?: string;
  /** Column key to use for values in the row. */
  view?: View;
}

/** Parameters accepted by {@link OrchidClient.listRows}. */
export interface ListRowsParams extends GoogleParams {
  /** Filter expression for the returned rows. */
  filter?: string;
  /** Sorting order for the list of rows on createTime/updateTime. */
  orderBy?: string;
  /** Maximum number of rows to return (at most 1000 after coercion). */
  pageSize?: number;
  /** Page token from a previous `ListRows` call. */
  pageToken?: string;
  /** Column key to use for values in the row. */
  view?: View;
}

/** Parameters accepted by {@link OrchidClient.createRow}. */
export interface CreateRowParams extends GoogleParams {
  /** Column key to use for values in the row. */
  view?: View;
}

/** Parameters accepted by {@link OrchidClient.batchCreateRows}. */
export interface BatchCreateRowsParams extends GoogleParams {}

/** Parameters accepted by {@link OrchidClient.batchDeleteRows}. */
export interface BatchDeleteRowsParams extends GoogleParams {}

/** Parameters accepted by {@link OrchidClient.batchUpdateRows}. */
export interface BatchUpdateRowsParams extends GoogleParams {}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root; defaults to the server of the OpenAPI document. */
  baseUrl?: string;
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
  /** Caller abort signal, forwarded to the request. */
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

const DEFAULT_BASE_URL = "https://area120tables.googleapis.com";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Encode a Google resource name (`tables/{table}/rows/{row}`) into a safe path,
 * rejecting traversal segments while preserving the `/` separators.
 */
function encodeResourceName(value: string): string {
  const segments = value.split("/");
  return segments
    .map((segment) => {
      if (segment === "" || segment === "." || segment === "..") {
        throw new Error(`Unsafe resource name segment: ${JSON.stringify(segment)}`);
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

function systemQuery(params: GoogleParams): Record<string, QueryValue> {
  return {
    "$.xgafv": params.xgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

/**
 * Typed client for the Area 120 Tables API.
 *
 * @example
 * const client = new OrchidClient();
 * const tables = await client.listTables({ pageSize: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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

  /** `GET /v1alpha1/tables` — lists tables for the user. */
  async listTables(params: ListTablesParams = {}, options: RequestOptions = {}): Promise<ListTablesResponse> {
    return this.request<ListTablesResponse>("GET", "/v1alpha1/tables", {
      ...systemQuery(params),
      orderBy: params.orderBy,
      pageSize: params.pageSize,
      pageToken: params.pageToken,
    }, options);
  }

  /** `GET /v1alpha1/workspaces` — lists workspaces for the user. */
  async listWorkspaces(
    params: ListWorkspacesParams = {},
    options: RequestOptions = {}
  ): Promise<ListWorkspacesResponse> {
    return this.request<ListWorkspacesResponse>("GET", "/v1alpha1/workspaces", {
      ...systemQuery(params),
      pageSize: params.pageSize,
      pageToken: params.pageToken,
    }, options);
  }

  /** `DELETE /v1alpha1/{name}` — deletes a row. */
  async deleteRow(name: string, params: DeleteRowParams = {}, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>("DELETE", `/v1alpha1/${encodeResourceName(name)}`, systemQuery(params), options);
  }

  /** `GET /v1alpha1/{name}` — gets a workspace. */
  async getWorkspace(name: string, params: GetWorkspaceParams = {}, options: RequestOptions = {}): Promise<Workspace> {
    return this.request<Workspace>("GET", `/v1alpha1/${encodeResourceName(name)}`, {
      ...systemQuery(params),
      view: params.view,
    }, options);
  }

  /** `PATCH /v1alpha1/{name}` — updates a row. */
  async updateRow(
    name: string,
    body: Row,
    params: UpdateRowParams = {},
    options: RequestOptions = {}
  ): Promise<Row> {
    return this.request<Row>("PATCH", `/v1alpha1/${encodeResourceName(name)}`, {
      ...systemQuery(params),
      updateMask: params.updateMask,
      view: params.view,
    }, { ...options, body });
  }

  /** `GET /v1alpha1/{parent}/rows` — lists rows in a table. */
  async listRows(
    parent: string,
    params: ListRowsParams = {},
    options: RequestOptions = {}
  ): Promise<ListRowsResponse> {
    return this.request<ListRowsResponse>("GET", `/v1alpha1/${encodeResourceName(parent)}/rows`, {
      ...systemQuery(params),
      filter: params.filter,
      orderBy: params.orderBy,
      pageSize: params.pageSize,
      pageToken: params.pageToken,
      view: params.view,
    }, options);
  }

  /** `POST /v1alpha1/{parent}/rows` — creates a row. */
  async createRow(
    parent: string,
    body: Row,
    params: CreateRowParams = {},
    options: RequestOptions = {}
  ): Promise<Row> {
    return this.request<Row>("POST", `/v1alpha1/${encodeResourceName(parent)}/rows`, {
      ...systemQuery(params),
      view: params.view,
    }, { ...options, body });
  }

  /** `POST /v1alpha1/{parent}/rows:batchCreate` — creates multiple rows. */
  async batchCreateRows(
    parent: string,
    body: BatchCreateRowsRequest,
    params: BatchCreateRowsParams = {},
    options: RequestOptions = {}
  ): Promise<BatchCreateRowsResponse> {
    return this.request<BatchCreateRowsResponse>(
      "POST",
      `/v1alpha1/${encodeResourceName(parent)}/rows:batchCreate`,
      systemQuery(params),
      { ...options, body }
    );
  }

  /** `POST /v1alpha1/{parent}/rows:batchDelete` — deletes multiple rows. */
  async batchDeleteRows(
    parent: string,
    body: BatchDeleteRowsRequest,
    params: BatchDeleteRowsParams = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>(
      "POST",
      `/v1alpha1/${encodeResourceName(parent)}/rows:batchDelete`,
      systemQuery(params),
      { ...options, body }
    );
  }

  /** `POST /v1alpha1/{parent}/rows:batchUpdate` — updates multiple rows. */
  async batchUpdateRows(
    parent: string,
    body: BatchUpdateRowsRequest,
    params: BatchUpdateRowsParams = {},
    options: RequestOptions = {}
  ): Promise<BatchUpdateRowsResponse> {
    return this.request<BatchUpdateRowsResponse>(
      "POST",
      `/v1alpha1/${encodeResourceName(parent)}/rows:batchUpdate`,
      systemQuery(params),
      { ...options, body }
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions & { body?: unknown }
  ): Promise<T> {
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
        let payload: string | undefined;
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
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
