/**
 * Zero-dependency TypeScript SDK for the Document AI Warehouse API
 * (`apisguru-apis-googleapis.com-contentwarehouse-v1-openapi`).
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
  { method: "GET", path: "/v1/{location}:getStatus", operationId: "contentwarehouse.projects.locations.getStatus" },
  { method: "POST", path: "/v1/{location}:initialize", operationId: "contentwarehouse.projects.locations.initialize" },
  { method: "DELETE", path: "/v1/{name}", operationId: "contentwarehouse.projects.locations.synonymSets.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "contentwarehouse.projects.locations.synonymSets.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "contentwarehouse.projects.locations.synonymSets.patch" },
  { method: "POST", path: "/v1/{name}:delete", operationId: "contentwarehouse.projects.locations.documents.referenceId.delete" },
  { method: "POST", path: "/v1/{name}:get", operationId: "contentwarehouse.projects.locations.documents.referenceId.get" },
  { method: "POST", path: "/v1/{name}:lock", operationId: "contentwarehouse.projects.locations.documents.lock" },
  { method: "POST", path: "/v1/{name}:runPipeline", operationId: "contentwarehouse.projects.locations.runPipeline" },
  { method: "POST", path: "/v1/{parent}/documentLinks", operationId: "contentwarehouse.projects.locations.documents.documentLinks.create" },
  { method: "GET", path: "/v1/{parent}/documentSchemas", operationId: "contentwarehouse.projects.locations.documentSchemas.list" },
  { method: "POST", path: "/v1/{parent}/documentSchemas", operationId: "contentwarehouse.projects.locations.documentSchemas.create" },
  { method: "POST", path: "/v1/{parent}/documents", operationId: "contentwarehouse.projects.locations.documents.create" },
  { method: "POST", path: "/v1/{parent}/documents:search", operationId: "contentwarehouse.projects.locations.documents.search" },
  { method: "POST", path: "/v1/{parent}/linkedSources", operationId: "contentwarehouse.projects.locations.documents.linkedSources" },
  { method: "POST", path: "/v1/{parent}/linkedTargets", operationId: "contentwarehouse.projects.locations.documents.linkedTargets" },
  { method: "GET", path: "/v1/{parent}/ruleSets", operationId: "contentwarehouse.projects.locations.ruleSets.list" },
  { method: "POST", path: "/v1/{parent}/ruleSets", operationId: "contentwarehouse.projects.locations.ruleSets.create" },
  { method: "GET", path: "/v1/{parent}/synonymSets", operationId: "contentwarehouse.projects.locations.synonymSets.list" },
  { method: "POST", path: "/v1/{parent}/synonymSets", operationId: "contentwarehouse.projects.locations.synonymSets.create" },
  { method: "POST", path: "/v1/{resource}:fetchAcl", operationId: "contentwarehouse.projects.locations.documents.fetchAcl" },
  { method: "POST", path: "/v1/{resource}:setAcl", operationId: "contentwarehouse.projects.locations.documents.setAcl" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Free-form JSON object returned by Google APIs. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Status of a Document AI Warehouse project location. */
export interface ProjectStatus extends JsonObject {
  readonly name?: string;
  readonly state?: string;
}

/** A long running operation handle. */
export interface LongRunningOperation extends JsonObject {
  readonly name?: string;
  readonly done?: boolean;
}

/** A synonym set stored for one context. */
export interface SynonymSet extends JsonObject {
  readonly name?: string;
  readonly context?: string;
}

/** A warehouse document. */
export interface Document extends JsonObject {
  readonly name?: string;
  readonly referenceId?: string;
  readonly displayName?: string;
  readonly title?: string;
}

/** A link between two documents. */
export interface DocumentLink extends JsonObject {
  readonly name?: string;
  readonly sourceDocument?: string;
  readonly targetDocument?: string;
}

/** A document schema definition. */
export interface DocumentSchema extends JsonObject {
  readonly name?: string;
  readonly displayName?: string;
}

/** A rule set definition. */
export interface RuleSet extends JsonObject {
  readonly name?: string;
  readonly displayName?: string;
  readonly source?: string;
}

/** Result of a document creation. */
export interface CreateDocumentResponse extends JsonObject {
  readonly document?: Document;
}

/** Result of a document search. */
export interface SearchDocumentsResponse extends JsonObject {
  readonly nextPageToken?: string;
  readonly totalSize?: number;
  readonly matchingDocuments?: readonly JsonObject[];
}

/** Paged list of document schemas. */
export interface ListDocumentSchemasResponse extends JsonObject {
  readonly documentSchemas?: readonly DocumentSchema[];
  readonly nextPageToken?: string;
}

/** Paged list of rule sets. */
export interface ListRuleSetsResponse extends JsonObject {
  readonly ruleSets?: readonly RuleSet[];
  readonly nextPageToken?: string;
}

/** Paged list of synonym sets. */
export interface ListSynonymSetsResponse extends JsonObject {
  readonly synonymSets?: readonly SynonymSet[];
  readonly nextPageToken?: string;
}

/** Paged list of source document links. */
export interface ListLinkedSourcesResponse extends JsonObject {
  readonly documentLinks?: readonly DocumentLink[];
  readonly nextPageToken?: string;
}

/** Paged list of target document links. */
export interface ListLinkedTargetsResponse extends JsonObject {
  readonly documentLinks?: readonly DocumentLink[];
  readonly nextPageToken?: string;
}

/** Access control policy returned by the ACL endpoints. */
export interface AclResponse extends JsonObject {
  readonly policy?: JsonObject;
  readonly metadata?: JsonObject;
}

/** Empty response payload (`google.protobuf.Empty`). */
export type EmptyResponse = Record<string, never>;

/** Query parameters shared by every Google API operation. */
export interface CommonParams {
  readonly xgafv?: "1" | "2";
  readonly accessToken?: string;
  readonly alt?: "json" | "media" | "proto";
  readonly callback?: string;
  readonly fields?: string;
  readonly key?: string;
  readonly oauthToken?: string;
  readonly prettyPrint?: boolean;
  readonly quotaUser?: string;
  readonly uploadProtocol?: string;
  readonly uploadType?: string;
}

/** Pagination parameters used by the list operations. */
export interface PageParams {
  readonly pageSize?: number;
  readonly pageToken?: string;
}

/** Query parameters accepted by the list operations. */
export interface ListParams extends CommonParams, PageParams {}

/** Constructor options for {@link ContentWarehouseClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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

interface RequestConfig {
  readonly pathParams?: Record<string, PathValue>;
  readonly query?: Record<string, QueryValue>;
  readonly body?: JsonObject;
  readonly signal?: AbortSignal;
}

const DEFAULT_BASE_URL = "https://contentwarehouse.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeResourceName(value: PathValue, label: string): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Empty path parameter: ${label}`);
  }
  if (/[\u0000-\u001f\u007f]/.test(raw)) {
    throw new Error(`Control character in path parameter: ${label}`);
  }
  if (raw.includes("\\")) {
    throw new Error(`Backslash in path parameter: ${label}`);
  }
  if (raw.includes("?") || raw.includes("#")) {
    throw new Error(`Query or fragment marker in path parameter: ${label}`);
  }
  const segments = raw.split("/").filter((segment) => segment.length > 0);
  if (segments.length === 0) {
    throw new Error(`Empty path parameter: ${label}`);
  }
  for (const segment of segments) {
    let decoded = segment;
    try {
      decoded = decodeURIComponent(segment);
    } catch {
      decoded = segment;
    }
    if (decoded === "." || decoded === "..") {
      throw new Error(`Path traversal in path parameter: ${label}`);
    }
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
}

function toQuery(params: ListParams): Record<string, QueryValue> {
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
    pageSize: params.pageSize,
    pageToken: params.pageToken,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parsePayload(text: string): unknown {
  if (text.length === 0) {
    return {};
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function retryDelay(response: Response, attempt: number, baseDelayMs: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 2_000);
  }
  return baseDelayMs * attempt;
}

/**
 * Typed client for the Document AI Warehouse API.
 *
 * @example
 * const client = new ContentWarehouseClient({ accessToken: token });
 * const status = await client.getProjectStatus("projects/123/locations/us");
 */
export class ContentWarehouseClient {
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
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeResourceName(value, key);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /v1/{location}:getStatus` — get the project status. */
  getProjectStatus(location: string, params: CommonParams = {}): Promise<ProjectStatus> {
    return this.request<ProjectStatus>("GET", "/v1/{location}:getStatus", {
      pathParams: { location },
      query: toQuery(params),
    });
  }

  /** `POST /v1/{location}:initialize` — provision resources for a tenant project. */
  initializeProject(
    location: string,
    body: JsonObject = {},
    params: CommonParams = {}
  ): Promise<LongRunningOperation> {
    return this.request<LongRunningOperation>("POST", "/v1/{location}:initialize", {
      pathParams: { location },
      query: toQuery(params),
      body,
    });
  }

  /** `DELETE /v1/{name}` — delete a synonym set. */
  deleteSynonymSet(name: string, params: CommonParams = {}): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("DELETE", "/v1/{name}", {
      pathParams: { name },
      query: toQuery(params),
    });
  }

  /** `GET /v1/{name}` — get a synonym set for a context. */
  getSynonymSet(name: string, params: CommonParams = {}): Promise<SynonymSet> {
    return this.request<SynonymSet>("GET", "/v1/{name}", {
      pathParams: { name },
      query: toQuery(params),
    });
  }

  /** `PATCH /v1/{name}` — replace a synonym set for a context. */
  updateSynonymSet(name: string, body: JsonObject = {}, params: CommonParams = {}): Promise<SynonymSet> {
    return this.request<SynonymSet>("PATCH", "/v1/{name}", {
      pathParams: { name },
      query: toQuery(params),
      body,
    });
  }

  /** `POST /v1/{name}:delete` — delete a document by reference id. */
  deleteDocumentByReferenceId(
    name: string,
    body: JsonObject = {},
    params: CommonParams = {}
  ): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("POST", "/v1/{name}:delete", {
      pathParams: { name },
      query: toQuery(params),
      body,
    });
  }

  /** `POST /v1/{name}:get` — get a document by reference id. */
  getDocumentByReferenceId(
    name: string,
    body: JsonObject = {},
    params: CommonParams = {}
  ): Promise<Document> {
    return this.request<Document>("POST", "/v1/{name}:get", {
      pathParams: { name },
      query: toQuery(params),
      body,
    });
  }

  /** `POST /v1/{name}:lock` — lock a document against concurrent updates. */
  lockDocument(name: string, body: JsonObject = {}, params: CommonParams = {}): Promise<Document> {
    return this.request<Document>("POST", "/v1/{name}:lock", {
      pathParams: { name },
      query: toQuery(params),
      body,
    });
  }

  /** `POST /v1/{name}:runPipeline` — run a predefined pipeline. */
  runPipeline(
    name: string,
    body: JsonObject = {},
    params: CommonParams = {}
  ): Promise<LongRunningOperation> {
    return this.request<LongRunningOperation>("POST", "/v1/{name}:runPipeline", {
      pathParams: { name },
      query: toQuery(params),
      body,
    });
  }

  /** `POST /v1/{parent}/documentLinks` — link a source document to a target document. */
  createDocumentLink(parent: string, body: JsonObject = {}, params: CommonParams = {}): Promise<DocumentLink> {
    return this.request<DocumentLink>("POST", "/v1/{parent}/documentLinks", {
      pathParams: { parent },
      query: toQuery(params),
      body,
    });
  }

  /** `GET /v1/{parent}/documentSchemas` — list document schemas. */
  listDocumentSchemas(parent: string, params: ListParams = {}): Promise<ListDocumentSchemasResponse> {
    return this.request<ListDocumentSchemasResponse>("GET", "/v1/{parent}/documentSchemas", {
      pathParams: { parent },
      query: toQuery(params),
    });
  }

  /** `POST /v1/{parent}/documentSchemas` — create a document schema. */
  createDocumentSchema(
    parent: string,
    body: JsonObject = {},
    params: CommonParams = {}
  ): Promise<DocumentSchema> {
    return this.request<DocumentSchema>("POST", "/v1/{parent}/documentSchemas", {
      pathParams: { parent },
      query: toQuery(params),
      body,
    });
  }

  /** `POST /v1/{parent}/documents` — create a document. */
  createDocument(
    parent: string,
    body: JsonObject = {},
    params: CommonParams = {}
  ): Promise<CreateDocumentResponse> {
    return this.request<CreateDocumentResponse>("POST", "/v1/{parent}/documents", {
      pathParams: { parent },
      query: toQuery(params),
      body,
    });
  }

  /** `POST /v1/{parent}/documents:search` — search documents. */
  searchDocuments(
    parent: string,
    body: JsonObject = {},
    params: CommonParams = {}
  ): Promise<SearchDocumentsResponse> {
    return this.request<SearchDocumentsResponse>("POST", "/v1/{parent}/documents:search", {
      pathParams: { parent },
      query: toQuery(params),
      body,
    });
  }

  /** `POST /v1/{parent}/linkedSources` — list source document links. */
  listLinkedSources(
    parent: string,
    body: JsonObject = {},
    params: CommonParams = {}
  ): Promise<ListLinkedSourcesResponse> {
    return this.request<ListLinkedSourcesResponse>("POST", "/v1/{parent}/linkedSources", {
      pathParams: { parent },
      query: toQuery(params),
      body,
    });
  }

  /** `POST /v1/{parent}/linkedTargets` — list target document links. */
  listLinkedTargets(
    parent: string,
    body: JsonObject = {},
    params: CommonParams = {}
  ): Promise<ListLinkedTargetsResponse> {
    return this.request<ListLinkedTargetsResponse>("POST", "/v1/{parent}/linkedTargets", {
      pathParams: { parent },
      query: toQuery(params),
      body,
    });
  }

  /** `GET /v1/{parent}/ruleSets` — list rule sets. */
  listRuleSets(parent: string, params: ListParams = {}): Promise<ListRuleSetsResponse> {
    return this.request<ListRuleSetsResponse>("GET", "/v1/{parent}/ruleSets", {
      pathParams: { parent },
      query: toQuery(params),
    });
  }

  /** `POST /v1/{parent}/ruleSets` — create a rule set. */
  createRuleSet(parent: string, body: JsonObject = {}, params: CommonParams = {}): Promise<RuleSet> {
    return this.request<RuleSet>("POST", "/v1/{parent}/ruleSets", {
      pathParams: { parent },
      query: toQuery(params),
      body,
    });
  }

  /** `GET /v1/{parent}/synonymSets` — list synonym sets of a location. */
  listSynonymSets(parent: string, params: ListParams = {}): Promise<ListSynonymSetsResponse> {
    return this.request<ListSynonymSetsResponse>("GET", "/v1/{parent}/synonymSets", {
      pathParams: { parent },
      query: toQuery(params),
    });
  }

  /** `POST /v1/{parent}/synonymSets` — create a synonym set for a context. */
  createSynonymSet(parent: string, body: JsonObject = {}, params: CommonParams = {}): Promise<SynonymSet> {
    return this.request<SynonymSet>("POST", "/v1/{parent}/synonymSets", {
      pathParams: { parent },
      query: toQuery(params),
      body,
    });
  }

  /** `POST /v1/{resource}:fetchAcl` — read the access control policy of a resource. */
  fetchAcl(resource: string, body: JsonObject = {}, params: CommonParams = {}): Promise<AclResponse> {
    return this.request<AclResponse>("POST", "/v1/{resource}:fetchAcl", {
      pathParams: { resource },
      query: toQuery(params),
      body,
    });
  }

  /** `POST /v1/{resource}:setAcl` — replace the access control policy of a resource. */
  setAcl(resource: string, body: JsonObject = {}, params: CommonParams = {}): Promise<AclResponse> {
    return this.request<AclResponse>("POST", "/v1/{resource}:setAcl", {
      pathParams: { resource },
      query: toQuery(params),
      body,
    });
  }

  private async request<T>(method: string, path: string, config: RequestConfig = {}): Promise<T> {
    const query: Record<string, QueryValue> = { ...config.query };
    if (this.apiKey !== undefined && query.key === undefined) {
      query.key = this.apiKey;
    }
    const url = this.buildUrl(path, config.pathParams, query);
    let attempt = 0;

    for (;;) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      config.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        headers.set("Accept", "application/json");
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (config.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(config.body);
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const payload = parsePayload(text);
        if (response.ok) {
          return payload as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          attempt += 1;
          await sleep(retryDelay(response, attempt, this.baseDelayMs));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, payload);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          attempt += 1;
          await sleep(this.baseDelayMs * attempt);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        config.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}

/** Convenience factory mirroring `new ContentWarehouseClient(options)`. */
export function createClient(options: ClientOptions = {}): ContentWarehouseClient {
  return new ContentWarehouseClient(options);
}
