/**
 * Zero-dependency TypeScript SDK for the VTEX Master Data API v2
 * (`apisguru-apis-vtex.local-master-data-api--1.0-openapi`).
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
  { method: "POST", path: "/api/dataentities/Address/documents", operationId: "CreateNewCustomerAddress" },
  { method: "DELETE", path: "/api/dataentities/Address/documents/{id}", operationId: "DeleteCustomerAddress" },
  { method: "PATCH", path: "/api/dataentities/Address/documents/{id}", operationId: "UpdateCustomerAddress" },
  { method: "POST", path: "/api/dataentities/Client/documents", operationId: "CreateNewCustomerProfilev2" },
  { method: "DELETE", path: "/api/dataentities/Client/documents/{id}", operationId: "DeleteCustomerProfile" },
  { method: "PATCH", path: "/api/dataentities/Client/documents/{id}", operationId: "UpdateCustomerProfile" },
  { method: "PATCH", path: "/api/dataentities/{dataEntityName}/documents", operationId: "Createorupdatepartialdocument" },
  { method: "POST", path: "/api/dataentities/{dataEntityName}/documents", operationId: "Createnewdocument" },
  { method: "DELETE", path: "/api/dataentities/{dataEntityName}/documents/{id}", operationId: "Deletedocument" },
  { method: "GET", path: "/api/dataentities/{dataEntityName}/documents/{id}", operationId: "Getdocument" },
  { method: "PATCH", path: "/api/dataentities/{dataEntityName}/documents/{id}", operationId: "Updatepartialdocument" },
  { method: "PUT", path: "/api/dataentities/{dataEntityName}/documents/{id}", operationId: "Updateentiredocument" },
  { method: "POST", path: "/api/dataentities/{dataEntityName}/documents/{id}/clusters", operationId: "Validatedocumentbyclusters" },
  { method: "GET", path: "/api/dataentities/{dataEntityName}/documents/{id}/versions", operationId: "Listversions" },
  { method: "GET", path: "/api/dataentities/{dataEntityName}/documents/{id}/versions/{versionId}", operationId: "Getversion" },
  { method: "PUT", path: "/api/dataentities/{dataEntityName}/documents/{id}/versions/{versionId}", operationId: "Putversion" },
  { method: "GET", path: "/api/dataentities/{dataEntityName}/indices", operationId: "Getindices" },
  { method: "PUT", path: "/api/dataentities/{dataEntityName}/indices", operationId: "Putindices" },
  { method: "DELETE", path: "/api/dataentities/{dataEntityName}/indices/{index_name}", operationId: "Deleteindexbyname" },
  { method: "GET", path: "/api/dataentities/{dataEntityName}/indices/{index_name}", operationId: "Getindexbyname" },
  { method: "GET", path: "/api/dataentities/{dataEntityName}/schemas", operationId: "Getschemas" },
  { method: "DELETE", path: "/api/dataentities/{dataEntityName}/schemas/{schemaName}", operationId: "Deleteschemabyname" },
  { method: "GET", path: "/api/dataentities/{dataEntityName}/schemas/{schemaName}", operationId: "Getschemabyname" },
  { method: "PUT", path: "/api/dataentities/{dataEntityName}/schemas/{schemaName}", operationId: "Saveschemabyname" },
  { method: "GET", path: "/api/dataentities/{dataEntityName}/scroll", operationId: "Scrolldocuments" },
  { method: "GET", path: "/api/dataentities/{dataEntityName}/search", operationId: "Searchdocuments" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A pure JSON document mapping field names to values. */
export type DocumentPayload = Record<string, unknown>;

/** Response envelope returned when a document is created or updated. */
export interface DocumentResponse {
  readonly Id?: string;
  readonly Href?: string;
}

/** A cluster rule used to check whether a document belongs to a cluster. */
export interface ClusterRule {
  readonly name: string;
  readonly rule: string;
}

/** Index definition accepted by `putIndices`. */
export interface IndexDefinition {
  readonly name: string;
  readonly multiple: boolean;
  readonly fields: string;
}

/** Query parameters shared by document write operations. */
export interface SchemaQuery {
  /** Name of the schema the document must be compliant with. */
  readonly schema?: string;
}

/** Query parameters shared by the partial/entire document update operations. */
export interface UpdateQuery extends SchemaQuery {
  /** Filter clause applied before the update. */
  readonly where?: string;
}

/** Query parameters accepted by `searchDocuments` and `scrollDocuments`. */
export interface SearchQuery {
  /** Comma separated list of fields to return, or `_all`. */
  readonly fields?: string;
  /** Filter specification, e.g. `firstName is not null`. */
  readonly where?: string;
  /** Name of the schema used to filter documents. */
  readonly schema?: string;
  /** Free text search term. */
  readonly keyword?: string;
  /** Sort mode, e.g. `firstName ASC`. */
  readonly sort?: string;
  /** Value of the `REST-Range` header, e.g. `resources=0-10`. */
  readonly range?: string;
}

/** Query parameters accepted by `scrollDocuments`. */
export interface ScrollQuery extends SearchQuery {
  /** Scroll token returned in the `X-VTEX-MD-TOKEN` header of the previous call. */
  readonly token?: string;
}

/** Query parameters accepted by `listVersions`. */
export interface VersionsQuery {
  /** When true, each version is returned with its full document. */
  readonly load?: boolean;
  /** Comma separated fields returned for each version when `load` is true. */
  readonly fields?: string;
}

/** Constructor options for {@link MasterDataClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Value of the `X-VTEX-API-AppKey` header. */
  appKey?: string;
  /** Value of the `X-VTEX-API-AppToken` header. */
  appToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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

const DEFAULT_BASE_URL = "https://vtex.local";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function pathSegment(name: string, value: string): string {
  if (
    value.length === 0 ||
    value === "." ||
    value.includes("..") ||
    /[/\\?#\u0000-\u001f]/.test(value)
  ) {
    throw new Error(`Invalid path parameter: ${name}`);
  }
  return encodeURIComponent(value);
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

/**
 * Typed client for the VTEX Master Data API v2.
 *
 * @example
 * const client = new MasterDataClient({ appKey, appToken });
 * const doc = await client.getDocument("Client", "Client-b818cbda");
 */
export class MasterDataClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    const headers: Record<string, string> = { ...(options.headers ?? {}) };
    if (options.appKey !== undefined) {
      headers["X-VTEX-API-AppKey"] = options.appKey;
    }
    if (options.appToken !== undefined) {
      headers["X-VTEX-API-AppToken"] = options.appToken;
    }
    this.headers = headers;
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build an absolute URL for a known endpoint path. */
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

  /** `POST /api/dataentities/Address/documents` — create a customer address. */
  createNewCustomerAddress(
    body: DocumentPayload,
    query: SchemaQuery = {},
    options: RequestOptions = {}
  ): Promise<DocumentResponse> {
    return this.request("POST", "/api/dataentities/Address/documents", { _schema: query.schema }, body, options);
  }

  /** `DELETE /api/dataentities/Address/documents/{id}` — delete a customer address. */
  deleteCustomerAddress(id: string, options: RequestOptions = {}): Promise<DocumentResponse> {
    return this.request("DELETE", `/api/dataentities/Address/documents/${pathSegment("id", id)}`, {}, undefined, options);
  }

  /** `PATCH /api/dataentities/Address/documents/{id}` — update a customer address. */
  updateCustomerAddress(
    id: string,
    body: DocumentPayload,
    query: SchemaQuery = {},
    options: RequestOptions = {}
  ): Promise<DocumentResponse> {
    return this.request("PATCH", `/api/dataentities/Address/documents/${pathSegment("id", id)}`, { _schema: query.schema }, body, options);
  }

  /** `POST /api/dataentities/Client/documents` — create a customer profile. */
  createNewCustomerProfile(
    body: DocumentPayload,
    query: SchemaQuery = {},
    options: RequestOptions = {}
  ): Promise<DocumentResponse> {
    return this.request("POST", "/api/dataentities/Client/documents", { _schema: query.schema }, body, options);
  }

  /** `DELETE /api/dataentities/Client/documents/{id}` — delete a customer profile. */
  deleteCustomerProfile(id: string, options: RequestOptions = {}): Promise<DocumentResponse> {
    return this.request("DELETE", `/api/dataentities/Client/documents/${pathSegment("id", id)}`, {}, undefined, options);
  }

  /** `PATCH /api/dataentities/Client/documents/{id}` — update a customer profile. */
  updateCustomerProfile(
    id: string,
    body: DocumentPayload,
    query: SchemaQuery = {},
    options: RequestOptions = {}
  ): Promise<DocumentResponse> {
    return this.request("PATCH", `/api/dataentities/Client/documents/${pathSegment("id", id)}`, { _schema: query.schema }, body, options);
  }

  /** `PATCH /api/dataentities/{dataEntityName}/documents` — create a partial document. */
  createOrUpdatePartialDocument(
    dataEntityName: string,
    body: DocumentPayload,
    query: SchemaQuery = {},
    options: RequestOptions = {}
  ): Promise<DocumentResponse> {
    return this.request(
      "PATCH",
      `/api/dataentities/${pathSegment("dataEntityName", dataEntityName)}/documents`,
      { _schema: query.schema },
      body,
      options
    );
  }

  /** `POST /api/dataentities/{dataEntityName}/documents` — create a new document. */
  createNewDocument(
    dataEntityName: string,
    body: DocumentPayload,
    query: SchemaQuery = {},
    options: RequestOptions = {}
  ): Promise<DocumentResponse> {
    return this.request(
      "POST",
      `/api/dataentities/${pathSegment("dataEntityName", dataEntityName)}/documents`,
      { _schema: query.schema },
      body,
      options
    );
  }

  /** `DELETE /api/dataentities/{dataEntityName}/documents/{id}` — delete a document. */
  deleteDocument(dataEntityName: string, id: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request(
      "DELETE",
      `/api/dataentities/${pathSegment("dataEntityName", dataEntityName)}/documents/${pathSegment("id", id)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /api/dataentities/{dataEntityName}/documents/{id}` — get a document by id. */
  getDocument(
    dataEntityName: string,
    id: string,
    query: { fields?: string } = {},
    options: RequestOptions = {}
  ): Promise<Record<string, unknown>> {
    return this.request(
      "GET",
      `/api/dataentities/${pathSegment("dataEntityName", dataEntityName)}/documents/${pathSegment("id", id)}`,
      { _fields: query.fields },
      undefined,
      options
    );
  }

  /** `PATCH /api/dataentities/{dataEntityName}/documents/{id}` — update part of a document. */
  updatePartialDocument(
    dataEntityName: string,
    id: string,
    body: DocumentPayload,
    query: UpdateQuery = {},
    options: RequestOptions = {}
  ): Promise<DocumentResponse> {
    return this.request(
      "PATCH",
      `/api/dataentities/${pathSegment("dataEntityName", dataEntityName)}/documents/${pathSegment("id", id)}`,
      { _where: query.where, _schema: query.schema },
      body,
      options
    );
  }

  /** `PUT /api/dataentities/{dataEntityName}/documents/{id}` — replace a document. */
  updateEntireDocument(
    dataEntityName: string,
    id: string,
    body: DocumentPayload,
    query: UpdateQuery = {},
    options: RequestOptions = {}
  ): Promise<DocumentResponse> {
    return this.request(
      "PUT",
      `/api/dataentities/${pathSegment("dataEntityName", dataEntityName)}/documents/${pathSegment("id", id)}`,
      { _where: query.where, _schema: query.schema },
      body,
      options
    );
  }

  /** `POST /api/dataentities/{dataEntityName}/documents/{id}/clusters` — check cluster membership. */
  validateDocumentByClusters(
    dataEntityName: string,
    id: string,
    rules: readonly ClusterRule[],
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "POST",
      `/api/dataentities/${pathSegment("dataEntityName", dataEntityName)}/documents/${pathSegment("id", id)}/clusters`,
      {},
      JSON.stringify(rules),
      options
    );
  }

  /** `GET /api/dataentities/{dataEntityName}/documents/{id}/versions` — list document versions. */
  listVersions(
    dataEntityName: string,
    id: string,
    query: VersionsQuery = {},
    options: RequestOptions = {}
  ): Promise<readonly Record<string, unknown>[]> {
    return this.request(
      "GET",
      `/api/dataentities/${pathSegment("dataEntityName", dataEntityName)}/documents/${pathSegment("id", id)}/versions`,
      { load: query.load, fields: query.fields },
      undefined,
      options
    );
  }

  /** `GET /api/dataentities/{dataEntityName}/documents/{id}/versions/{versionId}` — get one version. */
  getVersion(
    dataEntityName: string,
    id: string,
    versionId: string,
    options: RequestOptions = {}
  ): Promise<Record<string, unknown>> {
    return this.request("GET", this.versionPath(dataEntityName, id, versionId), {}, undefined, options);
  }

  /** `PUT /api/dataentities/{dataEntityName}/documents/{id}/versions/{versionId}` — restore a version. */
  putVersion(
    dataEntityName: string,
    id: string,
    versionId: string,
    options: RequestOptions = {}
  ): Promise<DocumentResponse> {
    return this.request("PUT", this.versionPath(dataEntityName, id, versionId), {}, undefined, options);
  }

  /** `GET /api/dataentities/{dataEntityName}/indices` — list indices of a data entity. */
  getIndices(dataEntityName: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", `/api/dataentities/${pathSegment("dataEntityName", dataEntityName)}/indices`, {}, undefined, options);
  }

  /** `PUT /api/dataentities/{dataEntityName}/indices` — create an index. */
  putIndices(dataEntityName: string, index: IndexDefinition, options: RequestOptions = {}): Promise<unknown> {
    return this.request(
      "PUT",
      `/api/dataentities/${pathSegment("dataEntityName", dataEntityName)}/indices`,
      {},
      { name: index.name, multiple: index.multiple, fields: index.fields },
      options
    );
  }

  /** `DELETE /api/dataentities/{dataEntityName}/indices/{index_name}` — delete an index. */
  deleteIndexByName(dataEntityName: string, indexName: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request(
      "DELETE",
      `/api/dataentities/${pathSegment("dataEntityName", dataEntityName)}/indices/${pathSegment("index_name", indexName)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /api/dataentities/{dataEntityName}/indices/{index_name}` — get an index. */
  getIndexByName(dataEntityName: string, indexName: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request(
      "GET",
      `/api/dataentities/${pathSegment("dataEntityName", dataEntityName)}/indices/${pathSegment("index_name", indexName)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /api/dataentities/{dataEntityName}/schemas` — list saved schemas. */
  getSchemas(dataEntityName: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", `/api/dataentities/${pathSegment("dataEntityName", dataEntityName)}/schemas`, {}, undefined, options);
  }

  /** `DELETE /api/dataentities/{dataEntityName}/schemas/{schemaName}` — delete a schema. */
  deleteSchemaByName(dataEntityName: string, schemaName: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("DELETE", this.schemaPath(dataEntityName, schemaName), {}, undefined, options);
  }

  /** `GET /api/dataentities/{dataEntityName}/schemas/{schemaName}` — get a schema. */
  getSchemaByName(dataEntityName: string, schemaName: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", this.schemaPath(dataEntityName, schemaName), {}, undefined, options);
  }

  /** `PUT /api/dataentities/{dataEntityName}/schemas/{schemaName}` — create or edit a schema. */
  saveSchemaByName(
    dataEntityName: string,
    schemaName: string,
    body: DocumentPayload,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("PUT", this.schemaPath(dataEntityName, schemaName), {}, body, options);
  }

  /** `GET /api/dataentities/{dataEntityName}/scroll` — scroll through all documents. */
  scrollDocuments(
    dataEntityName: string,
    query: ScrollQuery = {},
    options: RequestOptions = {}
  ): Promise<readonly Record<string, unknown>[]> {
    return this.request(
      "GET",
      `/api/dataentities/${pathSegment("dataEntityName", dataEntityName)}/scroll`,
      this.searchQuery(query, query.token),
      undefined,
      options,
      query.range === undefined ? {} : { "REST-Range": query.range }
    );
  }

  /** `GET /api/dataentities/{dataEntityName}/search` — search documents. */
  searchDocuments(
    dataEntityName: string,
    query: SearchQuery = {},
    options: RequestOptions = {}
  ): Promise<readonly Record<string, unknown>[]> {
    return this.request(
      "GET",
      `/api/dataentities/${pathSegment("dataEntityName", dataEntityName)}/search`,
      this.searchQuery(query),
      undefined,
      options,
      query.range === undefined ? {} : { "REST-Range": query.range }
    );
  }

  private searchQuery(query: SearchQuery, token?: string): Record<string, QueryValue> {
    return {
      _fields: query.fields,
      _where: query.where,
      _schema: query.schema,
      _keyword: query.keyword,
      _sort: query.sort,
      _token: token,
    };
  }

  private versionPath(dataEntityName: string, id: string, versionId: string): string {
    return `/api/dataentities/${pathSegment("dataEntityName", dataEntityName)}/documents/${pathSegment("id", id)}/versions/${pathSegment("versionId", versionId)}`;
  }

  private schemaPath(dataEntityName: string, schemaName: string): string {
    return `/api/dataentities/${pathSegment("dataEntityName", dataEntityName)}/schemas/${pathSegment("schemaName", schemaName)}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    extraHeaders: Record<string, string> = {}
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
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = typeof body === "string" ? body : JSON.stringify(body);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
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

/** Convenience factory mirroring `new MasterDataClient(options)`. */
export function createClient(options: ClientOptions = {}): MasterDataClient {
  return new MasterDataClient(options);
}
