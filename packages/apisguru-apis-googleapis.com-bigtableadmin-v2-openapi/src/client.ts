/**
 * Zero-dependency TypeScript SDK for the Cloud Bigtable Admin API v2
 * (`apisguru-apis-googleapis.com-bigtableadmin-v2-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the 27 operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "DELETE", path: "/v2/{name}", operationId: "bigtableadmin.projects.instances.tables.delete" },
  { method: "GET", path: "/v2/{name}", operationId: "bigtableadmin.projects.instances.tables.get" },
  { method: "PATCH", path: "/v2/{name}", operationId: "bigtableadmin.projects.instances.tables.patch" },
  { method: "PUT", path: "/v2/{name}", operationId: "bigtableadmin.projects.instances.clusters.update" },
  { method: "GET", path: "/v2/{name}/locations", operationId: "bigtableadmin.projects.locations.list" },
  { method: "GET", path: "/v2/{name}/operations", operationId: "bigtableadmin.operations.projects.operations.list" },
  {
    method: "POST",
    path: "/v2/{name}:checkConsistency",
    operationId: "bigtableadmin.projects.instances.tables.checkConsistency",
  },
  {
    method: "POST",
    path: "/v2/{name}:dropRowRange",
    operationId: "bigtableadmin.projects.instances.tables.dropRowRange",
  },
  {
    method: "POST",
    path: "/v2/{name}:generateConsistencyToken",
    operationId: "bigtableadmin.projects.instances.tables.generateConsistencyToken",
  },
  {
    method: "POST",
    path: "/v2/{name}:modifyColumnFamilies",
    operationId: "bigtableadmin.projects.instances.tables.modifyColumnFamilies",
  },
  { method: "POST", path: "/v2/{name}:undelete", operationId: "bigtableadmin.projects.instances.tables.undelete" },
  { method: "GET", path: "/v2/{parent}/appProfiles", operationId: "bigtableadmin.projects.instances.appProfiles.list" },
  {
    method: "POST",
    path: "/v2/{parent}/appProfiles",
    operationId: "bigtableadmin.projects.instances.appProfiles.create",
  },
  {
    method: "GET",
    path: "/v2/{parent}/backups",
    operationId: "bigtableadmin.projects.instances.clusters.backups.list",
  },
  {
    method: "POST",
    path: "/v2/{parent}/backups",
    operationId: "bigtableadmin.projects.instances.clusters.backups.create",
  },
  {
    method: "POST",
    path: "/v2/{parent}/backups:copy",
    operationId: "bigtableadmin.projects.instances.clusters.backups.copy",
  },
  { method: "GET", path: "/v2/{parent}/clusters", operationId: "bigtableadmin.projects.instances.clusters.list" },
  { method: "POST", path: "/v2/{parent}/clusters", operationId: "bigtableadmin.projects.instances.clusters.create" },
  {
    method: "GET",
    path: "/v2/{parent}/hotTablets",
    operationId: "bigtableadmin.projects.instances.clusters.hotTablets.list",
  },
  { method: "GET", path: "/v2/{parent}/instances", operationId: "bigtableadmin.projects.instances.list" },
  { method: "POST", path: "/v2/{parent}/instances", operationId: "bigtableadmin.projects.instances.create" },
  { method: "GET", path: "/v2/{parent}/tables", operationId: "bigtableadmin.projects.instances.tables.list" },
  { method: "POST", path: "/v2/{parent}/tables", operationId: "bigtableadmin.projects.instances.tables.create" },
  {
    method: "POST",
    path: "/v2/{parent}/tables:restore",
    operationId: "bigtableadmin.projects.instances.tables.restore",
  },
  {
    method: "POST",
    path: "/v2/{resource}:getIamPolicy",
    operationId: "bigtableadmin.projects.instances.tables.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v2/{resource}:setIamPolicy",
    operationId: "bigtableadmin.projects.instances.tables.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v2/{resource}:testIamPermissions",
    operationId: "bigtableadmin.projects.instances.tables.testIamPermissions",
  },
];

/** A decoded JSON object payload. */
export type JsonObject = Record<string, unknown>;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** View applied to returned table fields. */
export type TableView =
  | "VIEW_UNSPECIFIED"
  | "NAME_ONLY"
  | "SCHEMA_VIEW"
  | "REPLICATION_VIEW"
  | "ENCRYPTION_VIEW"
  | "STATS_VIEW"
  | "FULL";

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent in the `Authorization` header. */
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

/** Query parameters shared by the Google API discovery surface. */
export interface QueryOptions {
  /** V1 error format (`1` or `2`). */
  xgafv?: string;
  /** Data format for the response (`json`, `media`, `proto`). */
  alt?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota user for server-side quota accounting. */
  quotaUser?: string;
  /** Upload protocol for media requests. */
  uploadProtocol?: string;
  /** Legacy upload protocol for media requests. */
  uploadType?: string;
  /** JSONP callback. */
  callback?: string;
  /** OAuth access token. */
  accessToken?: string;
  /** Maximum number of results on a page. */
  pageSize?: number;
  /** Page token from a previous response. */
  pageToken?: string;
  /** Filter expression. */
  filter?: string;
  /** Sort order for list results. */
  orderBy?: string;
  /** Field mask for update operations. */
  updateMask?: string;
  /** View applied to returned resources. */
  view?: TableView;
  /** Ignore safety checks. */
  ignoreWarnings?: boolean;
  /** App profile identifier. */
  appProfileId?: string;
  /** Backup identifier. */
  backupId?: string;
  /** Cluster identifier. */
  clusterId?: string;
  /** Start of a time range (RFC 3339). */
  startTime?: string;
  /** End of a time range (RFC 3339). */
  endTime?: string;
}

/** Per-call options. */
export interface CallOptions {
  signal?: AbortSignal;
}

/** Request addressed by a `{name}` path template value. */
export interface NameRequest extends QueryOptions, CallOptions {
  name: string;
}

/** Request addressed by a `{parent}` path template value. */
export interface ParentRequest extends QueryOptions, CallOptions {
  parent: string;
}

/** Request addressed by a `{resource}` path template value. */
export interface ResourceRequest extends QueryOptions, CallOptions {
  resource: string;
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

const DEFAULT_BASE_URL = "https://bigtableadmin.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Encode each segment of a resource name, preserving `/` separators. */
function pathParam(value: string): string {
  return value
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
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

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return {};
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

function toQuery(source: QueryOptions): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {
    "$.xgafv": source.xgafv,
    alt: source.alt,
    fields: source.fields,
    key: source.key,
    oauth_token: source.oauthToken,
    prettyPrint: source.prettyPrint,
    quotaUser: source.quotaUser,
    upload_protocol: source.uploadProtocol,
    uploadType: source.uploadType,
    callback: source.callback,
    access_token: source.accessToken,
    pageSize: source.pageSize,
    pageToken: source.pageToken,
    filter: source.filter,
    orderBy: source.orderBy,
    updateMask: source.updateMask,
    view: source.view,
    ignoreWarnings: source.ignoreWarnings,
    appProfileId: source.appProfileId,
    backupId: source.backupId,
    clusterId: source.clusterId,
    startTime: source.startTime,
    endTime: source.endTime,
  };
  return query;
}

interface RequestInitParts {
  query?: Record<string, QueryValue>;
  body?: JsonObject;
  signal?: AbortSignal;
}

/**
 * Typed client for the Cloud Bigtable Admin API v2.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const instances = await client.instancesList({ parent: "projects/my-project" });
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
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const origin = new URL(base).origin;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private call(method: string, path: string, parts: RequestInitParts): Promise<JsonObject> {
    const query = { ...(parts.query ?? {}) };
    if (this.apiKey !== undefined) {
      query.key = query.key ?? this.apiKey;
    }
    return this.request(method, path, query, parts);
  }

  /** `DELETE /v2/{name}` — permanently deletes a table and all of its data. */
  tablesDelete(request: NameRequest): Promise<JsonObject> {
    return this.call("DELETE", `/v2/${pathParam(request.name)}`, {
      query: toQuery(request),
      signal: request.signal,
    });
  }

  /** `GET /v2/{name}` — gets metadata information about a table. */
  tablesGet(request: NameRequest): Promise<JsonObject> {
    return this.call("GET", `/v2/${pathParam(request.name)}`, {
      query: toQuery(request),
      signal: request.signal,
    });
  }

  /** `PATCH /v2/{name}` — updates a table. */
  tablesPatch(request: NameRequest, body?: JsonObject): Promise<JsonObject> {
    return this.call("PATCH", `/v2/${pathParam(request.name)}`, {
      query: toQuery(request),
      body,
      signal: request.signal,
    });
  }

  /** `PUT /v2/{name}` — updates a cluster within an instance. */
  clustersUpdate(request: NameRequest, body?: JsonObject): Promise<JsonObject> {
    return this.call("PUT", `/v2/${pathParam(request.name)}`, {
      query: toQuery(request),
      body,
      signal: request.signal,
    });
  }

  /** `GET /v2/{name}/locations` — lists supported locations for this service. */
  locationsList(request: NameRequest): Promise<JsonObject> {
    return this.call("GET", `/v2/${pathParam(request.name)}/locations`, {
      query: toQuery(request),
      signal: request.signal,
    });
  }

  /** `GET /v2/{name}/operations` — lists operations matching a filter. */
  operationsList(request: NameRequest): Promise<JsonObject> {
    return this.call("GET", `/v2/${pathParam(request.name)}/operations`, {
      query: toQuery(request),
      signal: request.signal,
    });
  }

  /** `POST /v2/{name}:checkConsistency` — checks replication consistency. */
  tablesCheckConsistency(request: NameRequest, body?: JsonObject): Promise<JsonObject> {
    return this.call("POST", `/v2/${pathParam(request.name)}:checkConsistency`, {
      query: toQuery(request),
      body,
      signal: request.signal,
    });
  }

  /** `POST /v2/{name}:dropRowRange` — permanently drops a row range. */
  tablesDropRowRange(request: NameRequest, body?: JsonObject): Promise<JsonObject> {
    return this.call("POST", `/v2/${pathParam(request.name)}:dropRowRange`, {
      query: toQuery(request),
      body,
      signal: request.signal,
    });
  }

  /** `POST /v2/{name}:generateConsistencyToken` — creates a consistency token. */
  tablesGenerateConsistencyToken(request: NameRequest, body?: JsonObject): Promise<JsonObject> {
    return this.call("POST", `/v2/${pathParam(request.name)}:generateConsistencyToken`, {
      query: toQuery(request),
      body,
      signal: request.signal,
    });
  }

  /** `POST /v2/{name}:modifyColumnFamilies` — applies column family modifications. */
  tablesModifyColumnFamilies(request: NameRequest, body?: JsonObject): Promise<JsonObject> {
    return this.call("POST", `/v2/${pathParam(request.name)}:modifyColumnFamilies`, {
      query: toQuery(request),
      body,
      signal: request.signal,
    });
  }

  /** `POST /v2/{name}:undelete` — restores an accidentally deleted table. */
  tablesUndelete(request: NameRequest, body?: JsonObject): Promise<JsonObject> {
    return this.call("POST", `/v2/${pathParam(request.name)}:undelete`, {
      query: toQuery(request),
      body,
      signal: request.signal,
    });
  }

  /** `GET /v2/{parent}/appProfiles` — lists app profiles in an instance. */
  appProfilesList(request: ParentRequest): Promise<JsonObject> {
    return this.call("GET", `/v2/${pathParam(request.parent)}/appProfiles`, {
      query: toQuery(request),
      signal: request.signal,
    });
  }

  /** `POST /v2/{parent}/appProfiles` — creates an app profile within an instance. */
  appProfilesCreate(request: ParentRequest, body?: JsonObject): Promise<JsonObject> {
    return this.call("POST", `/v2/${pathParam(request.parent)}/appProfiles`, {
      query: toQuery(request),
      body,
      signal: request.signal,
    });
  }

  /** `GET /v2/{parent}/backups` — lists Cloud Bigtable backups. */
  backupsList(request: ParentRequest): Promise<JsonObject> {
    return this.call("GET", `/v2/${pathParam(request.parent)}/backups`, {
      query: toQuery(request),
      signal: request.signal,
    });
  }

  /** `POST /v2/{parent}/backups` — starts creating a backup. */
  backupsCreate(request: ParentRequest, body?: JsonObject): Promise<JsonObject> {
    return this.call("POST", `/v2/${pathParam(request.parent)}/backups`, {
      query: toQuery(request),
      body,
      signal: request.signal,
    });
  }

  /** `POST /v2/{parent}/backups:copy` — copies a backup to another cluster. */
  backupsCopy(request: ParentRequest, body?: JsonObject): Promise<JsonObject> {
    return this.call("POST", `/v2/${pathParam(request.parent)}/backups:copy`, {
      query: toQuery(request),
      body,
      signal: request.signal,
    });
  }

  /** `GET /v2/{parent}/clusters` — lists clusters in an instance. */
  clustersList(request: ParentRequest): Promise<JsonObject> {
    return this.call("GET", `/v2/${pathParam(request.parent)}/clusters`, {
      query: toQuery(request),
      signal: request.signal,
    });
  }

  /** `POST /v2/{parent}/clusters` — creates a cluster within an instance. */
  clustersCreate(request: ParentRequest, body?: JsonObject): Promise<JsonObject> {
    return this.call("POST", `/v2/${pathParam(request.parent)}/clusters`, {
      query: toQuery(request),
      body,
      signal: request.signal,
    });
  }

  /** `GET /v2/{parent}/hotTablets` — lists hot tablets in a cluster. */
  hotTabletsList(request: ParentRequest): Promise<JsonObject> {
    return this.call("GET", `/v2/${pathParam(request.parent)}/hotTablets`, {
      query: toQuery(request),
      signal: request.signal,
    });
  }

  /** `GET /v2/{parent}/instances` — lists instances in a project. */
  instancesList(request: ParentRequest): Promise<JsonObject> {
    return this.call("GET", `/v2/${pathParam(request.parent)}/instances`, {
      query: toQuery(request),
      signal: request.signal,
    });
  }

  /** `POST /v2/{parent}/instances` — creates an instance within a project. */
  instancesCreate(request: ParentRequest, body?: JsonObject): Promise<JsonObject> {
    return this.call("POST", `/v2/${pathParam(request.parent)}/instances`, {
      query: toQuery(request),
      body,
      signal: request.signal,
    });
  }

  /** `GET /v2/{parent}/tables` — lists all tables served from an instance. */
  tablesList(request: ParentRequest): Promise<JsonObject> {
    return this.call("GET", `/v2/${pathParam(request.parent)}/tables`, {
      query: toQuery(request),
      signal: request.signal,
    });
  }

  /** `POST /v2/{parent}/tables` — creates a new table in an instance. */
  tablesCreate(request: ParentRequest, body?: JsonObject): Promise<JsonObject> {
    return this.call("POST", `/v2/${pathParam(request.parent)}/tables`, {
      query: toQuery(request),
      body,
      signal: request.signal,
    });
  }

  /** `POST /v2/{parent}/tables:restore` — restores a table from a backup. */
  tablesRestore(request: ParentRequest, body?: JsonObject): Promise<JsonObject> {
    return this.call("POST", `/v2/${pathParam(request.parent)}/tables:restore`, {
      query: toQuery(request),
      body,
      signal: request.signal,
    });
  }

  /** `POST /v2/{resource}:getIamPolicy` — gets the IAM policy for a table or backup. */
  tablesGetIamPolicy(request: ResourceRequest, body?: JsonObject): Promise<JsonObject> {
    return this.call("POST", `/v2/${pathParam(request.resource)}:getIamPolicy`, {
      query: toQuery(request),
      body,
      signal: request.signal,
    });
  }

  /** `POST /v2/{resource}:setIamPolicy` — sets the IAM policy for a table or backup. */
  tablesSetIamPolicy(request: ResourceRequest, body?: JsonObject): Promise<JsonObject> {
    return this.call("POST", `/v2/${pathParam(request.resource)}:setIamPolicy`, {
      query: toQuery(request),
      body,
      signal: request.signal,
    });
  }

  /** `POST /v2/{resource}:testIamPermissions` — returns the caller's permissions. */
  tablesTestIamPermissions(request: ResourceRequest, body?: JsonObject): Promise<JsonObject> {
    return this.call("POST", `/v2/${pathParam(request.resource)}:testIamPermissions`, {
      query: toQuery(request),
      body,
      signal: request.signal,
    });
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    parts: RequestInitParts
  ): Promise<JsonObject> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      parts.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (parts.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(parts.body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as JsonObject;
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
        parts.signal?.removeEventListener("abort", forwardAbort);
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
