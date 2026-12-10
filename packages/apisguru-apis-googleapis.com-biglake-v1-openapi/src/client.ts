/**
 * Zero-dependency TypeScript SDK for the BigLake API
 * (`apisguru-apis-googleapis.com-biglake-v1-openapi`).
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
  {
    method: "DELETE",
    path: "/v1/{name}",
    operationId: "biglake.projects.locations.catalogs.databases.tables.delete",
  },
  {
    method: "GET",
    path: "/v1/{name}",
    operationId: "biglake.projects.locations.catalogs.databases.tables.get",
  },
  {
    method: "PATCH",
    path: "/v1/{name}",
    operationId: "biglake.projects.locations.catalogs.databases.tables.patch",
  },
  {
    method: "POST",
    path: "/v1/{name}:rename",
    operationId: "biglake.projects.locations.catalogs.databases.tables.rename",
  },
  {
    method: "GET",
    path: "/v1/{parent}/catalogs",
    operationId: "biglake.projects.locations.catalogs.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/catalogs",
    operationId: "biglake.projects.locations.catalogs.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/databases",
    operationId: "biglake.projects.locations.catalogs.databases.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/databases",
    operationId: "biglake.projects.locations.catalogs.databases.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/tables",
    operationId: "biglake.projects.locations.catalogs.databases.tables.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/tables",
    operationId: "biglake.projects.locations.catalogs.databases.tables.create",
  },
];

/** A catalog is the container of databases. */
export interface Catalog {
  readonly name?: string;
  readonly createTime?: string;
  readonly updateTime?: string;
  readonly deleteTime?: string;
  readonly expireTime?: string;
}

/** Options of a Hive database. */
export interface HiveDatabaseOptions {
  readonly locationUri?: string;
  readonly parameters?: Record<string, string>;
}

/** Serializer and deserializer information. */
export interface SerDeInfo {
  readonly serializationLib?: string;
}

/** Physical storage information of the data. */
export interface StorageDescriptor {
  readonly inputFormat?: string;
  readonly outputFormat?: string;
  readonly locationUri?: string;
  readonly serdeInfo?: SerDeInfo;
}

/** Options of a Hive table. */
export interface HiveTableOptions {
  readonly parameters?: Record<string, string>;
  readonly storageDescriptor?: StorageDescriptor;
  readonly tableType?: string;
}

/** A database is the container of tables. */
export interface Database {
  readonly name?: string;
  readonly createTime?: string;
  readonly updateTime?: string;
  readonly deleteTime?: string;
  readonly expireTime?: string;
  readonly type?: string;
  readonly hiveOptions?: HiveDatabaseOptions;
}

/** Represents a table. */
export interface Table {
  readonly name?: string;
  readonly createTime?: string;
  readonly updateTime?: string;
  readonly deleteTime?: string;
  readonly expireTime?: string;
  readonly type?: string;
  readonly hiveOptions?: HiveTableOptions;
  readonly etag?: string;
}

/** Response message for the ListCatalogs method. */
export interface ListCatalogsResponse {
  readonly catalogs?: Catalog[];
  readonly nextPageToken?: string;
}

/** Response message for the ListDatabases method. */
export interface ListDatabasesResponse {
  readonly databases?: Database[];
  readonly nextPageToken?: string;
}

/** Response message for the ListTables method. */
export interface ListTablesResponse {
  readonly tables?: Table[];
  readonly nextPageToken?: string;
}

/** Request message for the RenameTable method. */
export interface RenameTableRequest {
  readonly newName?: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Google system query parameters accepted by every operation. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly alt?: string;
  readonly fields?: string;
  readonly prettyPrint?: boolean;
  readonly quotaUser?: string;
  readonly callback?: string;
  readonly uploadType?: string;
  readonly uploadProtocol?: string;
  readonly xgafv?: "1" | "2";
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 access token sent as `Authorization: Bearer`. */
  accessToken?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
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

/** Pagination parameters shared by every list operation. */
export interface PageParams {
  readonly pageSize?: number;
  readonly pageToken?: string;
}

/** Parameters of `GET /v1/{parent}/tables`. */
export interface ListTablesParams extends PageParams {
  /** The view for the returned tables. */
  readonly view?: "TABLE_VIEW_UNSPECIFIED" | "BASIC" | "FULL";
}

/** Parameters of `PATCH /v1/{name}`. */
export interface PatchTableParams {
  /** Fields to update; defaults to every field allowed to update. */
  readonly updateMask?: string;
}

/** Parameters of `POST /v1/{parent}/catalogs`. */
export interface CreateCatalogParams {
  /** The ID to use for the catalog. */
  readonly catalogId?: string;
}

/** Parameters of `POST /v1/{parent}/databases`. */
export interface CreateDatabaseParams {
  /** The ID to use for the database. */
  readonly databaseId?: string;
}

/** Parameters of `POST /v1/{parent}/tables`. */
export interface CreateTableParams {
  /** The ID to use for the table. */
  readonly tableId?: string;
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

const DEFAULT_BASE_URL = "https://biglake.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  const segments = value.split("/");
  const encoded: string[] = [];
  for (const segment of segments) {
    if (segment === "" || segment === "." || segment === "..") {
      throw new Error(`Invalid path segment in parameter: ${JSON.stringify(value)}`);
    }
    encoded.push(encodeURIComponent(segment));
  }
  return encoded.join("/");
}

function buildPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^{}]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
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

interface CallInit {
  readonly pathParams?: Record<string, string>;
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly options?: RequestOptions;
}

/**
 * Typed client for the BigLake API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.TOKEN });
 * const catalogs = await client.listCatalogs("projects/p/locations/l");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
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

  /** `DELETE /v1/{name}` - deletes an existing table. */
  async deleteTable(name: string, options: RequestOptions = {}): Promise<Table> {
    return this.call<Table>("DELETE", "/v1/{name}", { pathParams: { name }, options });
  }

  /** `GET /v1/{name}` - gets the table specified by the resource name. */
  async getTable(name: string, options: RequestOptions = {}): Promise<Table> {
    return this.call<Table>("GET", "/v1/{name}", { pathParams: { name }, options });
  }

  /** `PATCH /v1/{name}` - updates an existing table. */
  async patchTable(
    name: string,
    body: Table,
    params: PatchTableParams = {},
    options: RequestOptions = {}
  ): Promise<Table> {
    return this.call<Table>("PATCH", "/v1/{name}", {
      pathParams: { name },
      query: { updateMask: params.updateMask },
      body,
      options,
    });
  }

  /** `POST /v1/{name}:rename` - renames an existing table. */
  async renameTable(
    name: string,
    body: RenameTableRequest,
    options: RequestOptions = {}
  ): Promise<Table> {
    return this.call<Table>("POST", "/v1/{name}:rename", {
      pathParams: { name },
      body,
      options,
    });
  }

  /** `GET /v1/{parent}/catalogs` - lists all catalogs in a project. */
  async listCatalogs(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListCatalogsResponse> {
    return this.call<ListCatalogsResponse>("GET", "/v1/{parent}/catalogs", {
      pathParams: { parent },
      query: { pageSize: params.pageSize, pageToken: params.pageToken },
      options,
    });
  }

  /** `POST /v1/{parent}/catalogs` - creates a new catalog. */
  async createCatalog(
    parent: string,
    body: Catalog,
    params: CreateCatalogParams = {},
    options: RequestOptions = {}
  ): Promise<Catalog> {
    return this.call<Catalog>("POST", "/v1/{parent}/catalogs", {
      pathParams: { parent },
      query: { catalogId: params.catalogId },
      body,
      options,
    });
  }

  /** `GET /v1/{parent}/databases` - lists all databases in a catalog. */
  async listDatabases(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListDatabasesResponse> {
    return this.call<ListDatabasesResponse>("GET", "/v1/{parent}/databases", {
      pathParams: { parent },
      query: { pageSize: params.pageSize, pageToken: params.pageToken },
      options,
    });
  }

  /** `POST /v1/{parent}/databases` - creates a new database. */
  async createDatabase(
    parent: string,
    body: Database,
    params: CreateDatabaseParams = {},
    options: RequestOptions = {}
  ): Promise<Database> {
    return this.call<Database>("POST", "/v1/{parent}/databases", {
      pathParams: { parent },
      query: { databaseId: params.databaseId },
      body,
      options,
    });
  }

  /** `GET /v1/{parent}/tables` - lists all tables in a database. */
  async listTables(
    parent: string,
    params: ListTablesParams = {},
    options: RequestOptions = {}
  ): Promise<ListTablesResponse> {
    return this.call<ListTablesResponse>("GET", "/v1/{parent}/tables", {
      pathParams: { parent },
      query: { pageSize: params.pageSize, pageToken: params.pageToken, view: params.view },
      options,
    });
  }

  /** `POST /v1/{parent}/tables` - creates a new table. */
  async createTable(
    parent: string,
    body: Table,
    params: CreateTableParams = {},
    options: RequestOptions = {}
  ): Promise<Table> {
    return this.call<Table>("POST", "/v1/{parent}/tables", {
      pathParams: { parent },
      query: { tableId: params.tableId },
      body,
      options,
    });
  }

  private async call<T>(
    method: string,
    template: string,
    init: CallInit
  ): Promise<T> {
    const options = init.options ?? {};
    const path = buildPath(template, init.pathParams ?? {});
    const query: Record<string, QueryValue> = {
      ...init.query,
      key: this.apiKey,
      alt: options.alt,
      fields: options.fields,
      prettyPrint: options.prettyPrint,
      quotaUser: options.quotaUser,
      callback: options.callback,
      uploadType: options.uploadType,
      upload_protocol: options.uploadProtocol,
      "$.xgafv": options.xgafv,
    };
    const url = this.buildUrl(path, query);
    const payload = init.body === undefined ? undefined : JSON.stringify(init.body);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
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
