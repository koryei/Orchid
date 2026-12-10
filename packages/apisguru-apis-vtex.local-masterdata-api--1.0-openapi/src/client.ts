/** One operation of the VTEX MasterData API, as declared in the OpenAPI document. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Every (METHOD, path) pair published by the MasterData API v1 OpenAPI document. */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/api/dataentities", operationId: "Listdataentities" },
  { method: "GET", path: "/api/dataentities/{acronym}", operationId: "Getdataentitystructure" },
  { method: "PATCH", path: "/api/dataentities/{acronym}/documents", operationId: "Createorupdatepartialdocument" },
  { method: "POST", path: "/api/dataentities/{acronym}/documents", operationId: "Createnewdocument" },
  { method: "PUT", path: "/api/dataentities/{acronym}/documents", operationId: "Createorupdateentiredocument" },
  { method: "DELETE", path: "/api/dataentities/{acronym}/documents/{id}", operationId: "Deletedocument" },
  { method: "GET", path: "/api/dataentities/{acronym}/documents/{id}", operationId: "Getdocument" },
  { method: "PATCH", path: "/api/dataentities/{acronym}/documents/{id}", operationId: "Updatepartialdocument" },
  { method: "PUT", path: "/api/dataentities/{acronym}/documents/{id}", operationId: "Updateentiredocument" },
  { method: "POST", path: "/api/dataentities/{acronym}/documents/{id}/clusters", operationId: "ValidateDocumentbyClusters" },
  { method: "PUT", path: "/api/dataentities/{acronym}/documents/{id}/score", operationId: "Putscores" },
  { method: "DELETE", path: "/api/dataentities/{acronym}/documents/{id}/score/{field-name}", operationId: "Deletescorebyfield" },
  { method: "PUT", path: "/api/dataentities/{acronym}/documents/{id}/score/{field-name}", operationId: "Putscorebyfield" },
  { method: "GET", path: "/api/dataentities/{acronym}/documents/{id}/versions", operationId: "Listversions" },
  { method: "GET", path: "/api/dataentities/{acronym}/documents/{id}/versions/{versionId}", operationId: "Getversion" },
  { method: "PUT", path: "/api/dataentities/{acronym}/documents/{id}/versions/{versionId}", operationId: "Putversion" },
  { method: "POST", path: "/api/dataentities/{acronym}/documents/{id}/{field}/attachments", operationId: "Saveattachment" },
  { method: "GET", path: "/api/dataentities/{acronym}/documents/{id}/{field}/attachments/{file-name}", operationId: "Retrieveattachment" },
  { method: "GET", path: "/api/dataentities/{acronym}/scroll", operationId: "Scrolldocuments" },
  { method: "GET", path: "/api/dataentities/{acronym}/search", operationId: "Searchdocuments" },
] as const;

/** Default base URL, taken from the first `servers` entry of the OpenAPI document. */
export const DEFAULT_BASE_URL = "https://vtex.local";

/** Accepted header name for VTEX application keys. */
export const APP_KEY_HEADER = "X-VTEX-API-AppKey";
/** Accepted header name for VTEX application tokens. */
export const APP_TOKEN_HEADER = "X-VTEX-API-AppToken";

/** A single data entity summary returned by `GET /api/dataentities`. */
export interface DataEntitySummary {
  acronym: string;
  name: string;
  primaryKeyType: string;
  allowGetAll: boolean;
}

/** A field of a data entity structure. */
export interface DataEntityField {
  name: string;
  type: string;
  displayName: string;
  isNullable: boolean;
  isSearchable: boolean;
  isFilter: boolean;
  isInternal: boolean;
}

/** Structure of a data entity returned by `GET /api/dataentities/{acronym}`. */
export interface DataEntityStructure {
  acronym: string;
  name: string;
  primaryKeyType: string;
  allowGetAll: boolean;
  fields: DataEntityField[];
}

/** Document reference returned by the write endpoints. */
export interface DocumentReference {
  Id: string;
  Href: string;
}

/** Version summary returned by `GET .../versions`. */
export interface VersionSummary {
  id: string;
  date: string;
}

/** A single document version returned by `GET .../versions/{versionId}`. */
export interface VersionDetail {
  id: string;
  author: string;
  document: Record<string, unknown>;
}

/** Score entry accepted by `PUT .../score` and `PUT .../score/{field-name}`. */
export interface ScoreEntry {
  field?: string;
  key: string;
  point: number;
  until: string;
}

/** Cluster rule accepted by `POST .../clusters`. */
export interface ClusterRule {
  name: string;
  rule: string;
}

/** Query string values supported by the search and scroll endpoints. */
export type QueryValue = string | number | boolean | undefined | null;
/** Free-form query string map. */
export type QueryParams = Record<string, QueryValue>;

/** Optional filters of the search endpoint. */
export interface SearchParams {
  _fields?: string;
  _where?: string;
  _schema?: string;
  _keyword?: string;
  _sort?: string;
  /** Value of the required `REST-Range` header, e.g. `resources=0-10`. */
  range?: string;
}

/** Optional parameters of the scroll endpoint. */
export interface ScrollParams {
  isCluster?: boolean;
  size?: number;
  fields?: string;
  token?: string;
}

/** Binary attachment payload returned by the retrieval endpoint. */
export interface AttachmentResult {
  contentType: string;
  bytes: ArrayBuffer;
}

/** Configuration accepted by {@link MasterDataClient}. */
export interface MasterDataClientConfig {
  /** Base URL, defaults to the `servers` entry of the OpenAPI document. */
  baseUrl?: string;
  /** VTEX application key sent as `X-VTEX-API-AppKey`. */
  appKey?: string;
  /** VTEX application token sent as `X-VTEX-API-AppToken`. */
  appToken?: string;
  /** Extra headers applied to every request. */
  headers?: Record<string, string>;
  /** Request timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
  /** Number of retries for retryable failures (429, 502, 503, 504), defaults to 2. */
  maxRetries?: number;
  /** Base backoff delay in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Custom fetch implementation, defaults to the global fetch. */
  fetch?: typeof fetch;
}

/** Error thrown for non successful HTTP responses. */
export class MasterDataApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "MasterDataApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Header value must not contain CR or LF characters");
  }
  return value;
}

function sanitizePathParam(value: string | number): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%2e") || raw.includes("%2E")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number>,
  query?: QueryParams
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${basePath}/${resolved.replace(/^\/+/, "")}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL origin does not match the configured base URL");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

interface RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: QueryParams;
  body?: unknown;
  form?: FormData;
  headers?: Record<string, string>;
  responseType?: "json" | "text" | "binary";
}

/**
 * Zero-dependency TypeScript client for the VTEX MasterData API v1.
 * Uses only Web Standards: fetch, URL, Headers, FormData and AbortController.
 */
export class MasterDataClient {
  private readonly baseUrl: string;
  private readonly headers: Headers;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(config: MasterDataClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = new Headers();
    this.headers.set("Accept", "application/vnd.vtex.ds.v10+json");
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      this.headers.set(key, sanitizeHeaderValue(value));
    }
    if (config.appKey !== undefined) {
      this.headers.set(APP_KEY_HEADER, sanitizeHeaderValue(config.appKey));
    }
    if (config.appToken !== undefined) {
      this.headers.set(APP_TOKEN_HEADER, sanitizeHeaderValue(config.appToken));
    }
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;
    this.fetchImpl = config.fetch ?? globalThis.fetch;
  }

  /** Low level request helper shared by every typed method. */
  async request<TResponse>(method: string, pathTemplate: string, options: RequestOptions = {}): Promise<TResponse> {
    const url = buildUrl(this.baseUrl, pathTemplate, options.pathParams, options.query);
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers(this.headers);
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      let payload: BodyInit | undefined;
      if (options.form) {
        payload = options.form;
      } else if (options.body !== undefined) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(options.body);
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        clearTimeout(timer);

        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * (attempt + 1);
          await sleep(delay);
          continue;
        }

        if (!response.ok) {
          const text = await response.text();
          throw new MasterDataApiError(
            `MasterData request failed with status ${response.status}`,
            response.status,
            parseBody(text)
          );
        }

        const responseType = options.responseType ?? "json";
        if (responseType === "binary") {
          return {
            contentType: response.headers.get("Content-Type") ?? "application/octet-stream",
            bytes: await response.arrayBuffer(),
          } as TResponse;
        }
        const text = await response.text();
        return (responseType === "text" ? text : parseBody(text)) as TResponse;
      } catch (error) {
        clearTimeout(timer);
        lastError = error;
        if (error instanceof MasterDataApiError && !RETRYABLE_STATUS.has(error.status)) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      }
    }
    throw lastError;
  }

  /** `GET /api/dataentities` (operationId `Listdataentities`). */
  listDataEntities(): Promise<DataEntitySummary[]> {
    return this.request<DataEntitySummary[]>("GET", "/api/dataentities");
  }

  /** `GET /api/dataentities/{acronym}` (operationId `Getdataentitystructure`). */
  getDataEntityStructure(acronym: string): Promise<DataEntityStructure> {
    return this.request<DataEntityStructure>("GET", "/api/dataentities/{acronym}", {
      pathParams: { acronym },
    });
  }

  /** `PATCH /api/dataentities/{acronym}/documents` (operationId `Createorupdatepartialdocument`). */
  createOrUpdatePartialDocument(acronym: string, document: Record<string, unknown>): Promise<void> {
    return this.request<void>("PATCH", "/api/dataentities/{acronym}/documents", {
      pathParams: { acronym },
      body: document,
    });
  }

  /** `POST /api/dataentities/{acronym}/documents` (operationId `Createnewdocument`). */
  createNewDocument(acronym: string, document: Record<string, unknown>): Promise<DocumentReference> {
    return this.request<DocumentReference>("POST", "/api/dataentities/{acronym}/documents", {
      pathParams: { acronym },
      body: document,
    });
  }

  /** `PUT /api/dataentities/{acronym}/documents` (operationId `Createorupdateentiredocument`). */
  createOrUpdateEntireDocument(acronym: string, document: Record<string, unknown>): Promise<void> {
    return this.request<void>("PUT", "/api/dataentities/{acronym}/documents", {
      pathParams: { acronym },
      body: document,
    });
  }

  /** `DELETE /api/dataentities/{acronym}/documents/{id}` (operationId `Deletedocument`). */
  deleteDocument(acronym: string, id: string): Promise<void> {
    return this.request<void>("DELETE", "/api/dataentities/{acronym}/documents/{id}", {
      pathParams: { acronym, id },
    });
  }

  /** `GET /api/dataentities/{acronym}/documents/{id}` (operationId `Getdocument`). */
  getDocument(acronym: string, id: string, fields?: string): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>("GET", "/api/dataentities/{acronym}/documents/{id}", {
      pathParams: { acronym, id },
      query: fields === undefined ? undefined : { _fields: fields },
    });
  }

  /** `PATCH /api/dataentities/{acronym}/documents/{id}` (operationId `Updatepartialdocument`). */
  updatePartialDocument(acronym: string, id: string, document: Record<string, unknown>): Promise<void> {
    return this.request<void>("PATCH", "/api/dataentities/{acronym}/documents/{id}", {
      pathParams: { acronym, id },
      body: document,
    });
  }

  /** `PUT /api/dataentities/{acronym}/documents/{id}` (operationId `Updateentiredocument`). */
  updateEntireDocument(acronym: string, id: string, document: Record<string, unknown>): Promise<void> {
    return this.request<void>("PUT", "/api/dataentities/{acronym}/documents/{id}", {
      pathParams: { acronym, id },
      body: document,
    });
  }

  /** `POST /api/dataentities/{acronym}/documents/{id}/clusters` (operationId `ValidateDocumentbyClusters`). */
  validateDocumentByClusters(acronym: string, id: string, clusters: ClusterRule[]): Promise<void> {
    return this.request<void>("POST", "/api/dataentities/{acronym}/documents/{id}/clusters", {
      pathParams: { acronym, id },
      body: clusters,
    });
  }

  /** `PUT /api/dataentities/{acronym}/documents/{id}/score` (operationId `Putscores`). */
  putScores(acronym: string, id: string, scores: ScoreEntry[]): Promise<void> {
    return this.request<void>("PUT", "/api/dataentities/{acronym}/documents/{id}/score", {
      pathParams: { acronym, id },
      body: scores,
    });
  }

  /** `DELETE /api/dataentities/{acronym}/documents/{id}/score/{field-name}` (operationId `Deletescorebyfield`). */
  deleteScoreByField(acronym: string, id: string, fieldName: string, key: string): Promise<void> {
    return this.request<void>("DELETE", "/api/dataentities/{acronym}/documents/{id}/score/{field-name}", {
      pathParams: { acronym, id, "field-name": fieldName },
      body: { key },
    });
  }

  /** `PUT /api/dataentities/{acronym}/documents/{id}/score/{field-name}` (operationId `Putscorebyfield`). */
  putScoreByField(acronym: string, id: string, fieldName: string, score: ScoreEntry): Promise<void> {
    return this.request<void>("PUT", "/api/dataentities/{acronym}/documents/{id}/score/{field-name}", {
      pathParams: { acronym, id, "field-name": fieldName },
      body: score,
    });
  }

  /** `GET /api/dataentities/{acronym}/documents/{id}/versions` (operationId `Listversions`). */
  listVersions(acronym: string, id: string): Promise<VersionSummary[]> {
    return this.request<VersionSummary[]>("GET", "/api/dataentities/{acronym}/documents/{id}/versions", {
      pathParams: { acronym, id },
    });
  }

  /** `GET /api/dataentities/{acronym}/documents/{id}/versions/{versionId}` (operationId `Getversion`). */
  getVersion(acronym: string, id: string, versionId: string): Promise<VersionDetail> {
    return this.request<VersionDetail>("GET", "/api/dataentities/{acronym}/documents/{id}/versions/{versionId}", {
      pathParams: { acronym, id, versionId },
    });
  }

  /** `PUT /api/dataentities/{acronym}/documents/{id}/versions/{versionId}` (operationId `Putversion`). */
  putVersion(acronym: string, id: string, versionId: string): Promise<DocumentReference> {
    return this.request<DocumentReference>("PUT", "/api/dataentities/{acronym}/documents/{id}/versions/{versionId}", {
      pathParams: { acronym, id, versionId },
    });
  }

  /** `POST /api/dataentities/{acronym}/documents/{id}/{field}/attachments` (operationId `Saveattachment`). */
  saveAttachment(acronym: string, id: string, field: string, file: Blob, fileName?: string): Promise<void> {
    const form = new FormData();
    form.append("file", file, fileName);
    return this.request<void>("POST", "/api/dataentities/{acronym}/documents/{id}/{field}/attachments", {
      pathParams: { acronym, id, field },
      form,
    });
  }

  /** `GET /api/dataentities/{acronym}/documents/{id}/{field}/attachments/{file-name}` (operationId `Retrieveattachment`). */
  retrieveAttachment(acronym: string, id: string, field: string, fileName: string): Promise<AttachmentResult> {
    return this.request<AttachmentResult>(
      "GET",
      "/api/dataentities/{acronym}/documents/{id}/{field}/attachments/{file-name}",
      { pathParams: { acronym, id, field, "file-name": fileName }, responseType: "binary" }
    );
  }

  /** `GET /api/dataentities/{acronym}/scroll` (operationId `Scrolldocuments`). */
  scrollDocuments(acronym: string, params: ScrollParams = {}): Promise<Record<string, unknown>[]> {
    return this.request<Record<string, unknown>[]>("GET", "/api/dataentities/{acronym}/scroll", {
      pathParams: { acronym },
      query: {
        isCluster: params.isCluster,
        _size: params.size,
        _fields: params.fields,
        _token: params.token,
      },
    });
  }

  /** `GET /api/dataentities/{acronym}/search` (operationId `Searchdocuments`). */
  searchDocuments(acronym: string, params: SearchParams = {}): Promise<Record<string, unknown>[]> {
    return this.request<Record<string, unknown>[]>("GET", "/api/dataentities/{acronym}/search", {
      pathParams: { acronym },
      query: {
        _fields: params._fields,
        _where: params._where,
        _schema: params._schema,
        _keyword: params._keyword,
        _sort: params._sort,
      },
      headers: { "REST-Range": params.range ?? "resources=0-10" },
    });
  }
}
