/**
 * Zero-dependency TypeScript SDK for the Apicurio Registry API
 * (`apisguru-apis-apicurio.local-registry-1.3.2.final-openapi`).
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
  { method: "GET", path: "/artifacts", operationId: "listArtifacts" },
  { method: "POST", path: "/artifacts", operationId: "createArtifact" },
  { method: "DELETE", path: "/artifacts/{artifactId}", operationId: "deleteArtifact" },
  { method: "GET", path: "/artifacts/{artifactId}", operationId: "getLatestArtifact" },
  { method: "PUT", path: "/artifacts/{artifactId}", operationId: "updateArtifact" },
  { method: "GET", path: "/artifacts/{artifactId}/meta", operationId: "getArtifactMetaData" },
  { method: "POST", path: "/artifacts/{artifactId}/meta", operationId: "getArtifactMetaDataByContent" },
  { method: "PUT", path: "/artifacts/{artifactId}/meta", operationId: "updateArtifactMetaData" },
  { method: "DELETE", path: "/artifacts/{artifactId}/rules", operationId: "deleteArtifactRules" },
  { method: "GET", path: "/artifacts/{artifactId}/rules", operationId: "listArtifactRules" },
  { method: "POST", path: "/artifacts/{artifactId}/rules", operationId: "createArtifactRule" },
  { method: "DELETE", path: "/artifacts/{artifactId}/rules/{rule}", operationId: "deleteArtifactRule" },
  { method: "GET", path: "/artifacts/{artifactId}/rules/{rule}", operationId: "getArtifactRuleConfig" },
  { method: "PUT", path: "/artifacts/{artifactId}/rules/{rule}", operationId: "updateArtifactRuleConfig" },
  { method: "PUT", path: "/artifacts/{artifactId}/state", operationId: "updateArtifactState" },
  { method: "PUT", path: "/artifacts/{artifactId}/test", operationId: "testUpdateArtifact" },
  { method: "GET", path: "/artifacts/{artifactId}/versions", operationId: "listArtifactVersions" },
  { method: "POST", path: "/artifacts/{artifactId}/versions", operationId: "createArtifactVersion" },
  { method: "GET", path: "/artifacts/{artifactId}/versions/{version}", operationId: "getArtifactVersion" },
  {
    method: "DELETE",
    path: "/artifacts/{artifactId}/versions/{version}/meta",
    operationId: "deleteArtifactVersionMetaData",
  },
  {
    method: "GET",
    path: "/artifacts/{artifactId}/versions/{version}/meta",
    operationId: "getArtifactVersionMetaData",
  },
  {
    method: "PUT",
    path: "/artifacts/{artifactId}/versions/{version}/meta",
    operationId: "updateArtifactVersionMetaData",
  },
  { method: "PUT", path: "/artifacts/{artifactId}/versions/{version}/state", operationId: "updateArtifactVersionState" },
  { method: "GET", path: "/ids/{globalId}", operationId: "getArtifactByGlobalId" },
  { method: "GET", path: "/ids/{globalId}/meta", operationId: "getArtifactMetaDataByGlobalId" },
  { method: "DELETE", path: "/rules", operationId: "deleteAllGlobalRules" },
  { method: "GET", path: "/rules", operationId: "listGlobalRules" },
  { method: "POST", path: "/rules", operationId: "createGlobalRule" },
  { method: "DELETE", path: "/rules/{rule}", operationId: "deleteGlobalRule" },
  { method: "GET", path: "/rules/{rule}", operationId: "getGlobalRuleConfig" },
  { method: "PUT", path: "/rules/{rule}", operationId: "updateGlobalRuleConfig" },
  { method: "GET", path: "/search/artifacts", operationId: "searchArtifacts" },
  { method: "GET", path: "/search/artifacts/{artifactId}/versions", operationId: "searchVersions" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Supported artifact content types. */
export type ArtifactType =
  | "AVRO"
  | "PROTOBUF"
  | "PROTOBUF_FD"
  | "JSON"
  | "OPENAPI"
  | "ASYNCAPI"
  | "GRAPHQL"
  | "KCONNECT"
  | "WSDL"
  | "XSD"
  | "XML";

/** Lifecycle state of an artifact or artifact version. */
export type ArtifactState = "ENABLED" | "DISABLED" | "DEPRECATED" | "DELETED";

/** Names of the rules the registry can enforce. */
export type RuleType = "VALIDITY" | "COMPATIBILITY";

/** Fields the artifact search can be restricted to. */
export type SearchOver = "everything" | "name" | "description" | "labels";

/** Sort direction for search results. */
export type SortOrder = "asc" | "desc";

/** Behaviour when an artifact is created with an already existing ID. */
export type IfExists = "FAIL" | "UPDATE" | "RETURN" | "RETURN_OR_UPDATE";

/** User-defined name/value pairs attached to an artifact. */
export type Properties = Record<string, string>;

/** Metadata describing an artifact. */
export interface ArtifactMetaData {
  readonly id: string;
  readonly createdBy: string;
  readonly createdOn: string;
  readonly modifiedBy: string;
  readonly modifiedOn: string;
  readonly version: number;
  readonly type: ArtifactType;
  readonly globalId: number;
  readonly state: ArtifactState;
  readonly name?: string;
  readonly description?: string;
  readonly labels?: readonly string[];
  readonly properties?: Properties;
}

/** Metadata describing a single artifact version. */
export interface VersionMetaData {
  readonly id: string;
  readonly createdBy: string;
  readonly createdOn: string;
  readonly version: number;
  readonly type: ArtifactType;
  readonly globalId: number;
  readonly state?: ArtifactState;
  readonly name?: string;
  readonly description?: string;
  readonly labels?: readonly string[];
  readonly properties?: Properties;
}

/** The user-editable portion of artifact or version metadata. */
export interface EditableMetaData {
  name?: string;
  description?: string;
  labels?: readonly string[];
  properties?: Properties;
}

/** Rule configuration payload. */
export interface Rule {
  type?: RuleType;
  config: string;
}

/** Request body used to change an artifact or version state. */
export interface UpdateState {
  state: ArtifactState;
}

/** An artifact entry returned by the search API. */
export interface SearchedArtifact {
  readonly id: string;
  readonly createdBy: string;
  readonly createdOn: string;
  readonly type: ArtifactType;
  readonly state: ArtifactState;
  readonly name?: string;
  readonly description?: string;
  readonly labels?: readonly string[];
}

/** A version entry returned by the search API. */
export interface SearchedVersion {
  readonly createdBy: string;
  readonly createdOn: string;
  readonly type: ArtifactType;
  readonly state: ArtifactState;
  readonly globalId: number;
  readonly version: number;
  readonly name?: string;
  readonly description?: string;
  readonly labels?: readonly string[];
}

/** Paginated artifact search response. */
export interface ArtifactSearchResults {
  readonly count: number;
  readonly artifacts: readonly SearchedArtifact[];
}

/** Paginated version search response. */
export interface VersionSearchResults {
  readonly count: number;
  readonly versions: readonly SearchedVersion[];
}

/** Error payload returned by the registry for 4xx/5xx responses. */
export interface RegistryError {
  readonly error_code?: number;
  readonly message?: string;
  readonly detail?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the Apicurio Registry `/api` root. */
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
  signal?: AbortSignal;
}

/** Parameters accepted by {@link OrchidClient.createArtifact}. */
export interface CreateArtifactParams {
  artifactType?: ArtifactType;
  artifactId?: string;
  ifExists?: IfExists;
}

/** Parameters accepted by {@link OrchidClient.searchArtifacts}. */
export interface SearchArtifactsParams {
  offset: number;
  limit: number;
  search?: string;
  over?: SearchOver;
  order?: SortOrder;
}

/** Pagination accepted by {@link OrchidClient.searchVersions}. */
export interface SearchVersionsParams {
  offset: number;
  limit: number;
}

/** Internal request description shared by every SDK method. */
interface RequestConfig {
  method: string;
  path: string;
  pathParams?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  headers?: Record<string, string>;
  body?: unknown;
  options?: RequestOptions;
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

const DEFAULT_BASE_URL = "https://registry.apicurio.io/api";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function fillPath(template: string, params: Record<string, string | number> | undefined): string {
  if (!params) {
    return template;
  }
  return template.replace(/\{([^}]+)\}/g, (match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      return match;
    }
    return encodeURIComponent(String(value));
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

function serializeBody(body: unknown): { payload: string; contentType: string } {
  if (typeof body === "string") {
    return { payload: body, contentType: "application/json" };
  }
  return { payload: JSON.stringify(body), contentType: "application/json" };
}

/**
 * Typed client for the Apicurio Registry API.
 *
 * @example
 * const client = new OrchidClient();
 * const artifactIds = await client.listArtifacts();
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
  buildUrl(
    path: string,
    pathParams?: Record<string, string | number>,
    query?: Record<string, QueryValue>
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = fillPath(path, pathParams);
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /artifacts` — list all artifact IDs. */
  async listArtifacts(options: RequestOptions = {}): Promise<string[]> {
    return this.send<string[]>({ method: "GET", path: "/artifacts", options });
  }

  /** `POST /artifacts` — create a new artifact from raw content. */
  async createArtifact(
    body: unknown,
    params: CreateArtifactParams = {},
    options: RequestOptions = {}
  ): Promise<ArtifactMetaData> {
    return this.send<ArtifactMetaData>({
      method: "POST",
      path: "/artifacts",
      query: { ifExists: params.ifExists },
      headers: this.artifactHeaders(params.artifactType, params.artifactId),
      body,
      options,
    });
  }

  /** `DELETE /artifacts/{artifactId}` — delete an artifact and all its versions. */
  async deleteArtifact(artifactId: string, options: RequestOptions = {}): Promise<void> {
    return this.send<void>({
      method: "DELETE",
      path: "/artifacts/{artifactId}",
      pathParams: { artifactId },
      options,
    });
  }

  /** `GET /artifacts/{artifactId}` — latest version content of an artifact. */
  async getLatestArtifact(artifactId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>({
      method: "GET",
      path: "/artifacts/{artifactId}",
      pathParams: { artifactId },
      options,
    });
  }

  /** `PUT /artifacts/{artifactId}` — update an artifact with new content. */
  async updateArtifact(
    artifactId: string,
    body: unknown,
    params: { artifactType?: ArtifactType } = {},
    options: RequestOptions = {}
  ): Promise<ArtifactMetaData> {
    return this.send<ArtifactMetaData>({
      method: "PUT",
      path: "/artifacts/{artifactId}",
      pathParams: { artifactId },
      headers: this.artifactHeaders(params.artifactType, undefined),
      body,
      options,
    });
  }

  /** `GET /artifacts/{artifactId}/meta` — metadata of an artifact. */
  async getArtifactMetaData(artifactId: string, options: RequestOptions = {}): Promise<ArtifactMetaData> {
    return this.send<ArtifactMetaData>({
      method: "GET",
      path: "/artifacts/{artifactId}/meta",
      pathParams: { artifactId },
      options,
    });
  }

  /** `POST /artifacts/{artifactId}/meta` — metadata matching raw content. */
  async getArtifactMetaDataByContent(
    artifactId: string,
    body: unknown,
    options: RequestOptions = {}
  ): Promise<ArtifactMetaData> {
    return this.send<ArtifactMetaData>({
      method: "POST",
      path: "/artifacts/{artifactId}/meta",
      pathParams: { artifactId },
      body,
      options,
    });
  }

  /** `PUT /artifacts/{artifactId}/meta` — update editable artifact metadata. */
  async updateArtifactMetaData(
    artifactId: string,
    body: EditableMetaData,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>({
      method: "PUT",
      path: "/artifacts/{artifactId}/meta",
      pathParams: { artifactId },
      body,
      options,
    });
  }

  /** `DELETE /artifacts/{artifactId}/rules` — delete all artifact rules. */
  async deleteArtifactRules(artifactId: string, options: RequestOptions = {}): Promise<void> {
    return this.send<void>({
      method: "DELETE",
      path: "/artifacts/{artifactId}/rules",
      pathParams: { artifactId },
      options,
    });
  }

  /** `GET /artifacts/{artifactId}/rules` — list rules configured for an artifact. */
  async listArtifactRules(artifactId: string, options: RequestOptions = {}): Promise<RuleType[]> {
    return this.send<RuleType[]>({
      method: "GET",
      path: "/artifacts/{artifactId}/rules",
      pathParams: { artifactId },
      options,
    });
  }

  /** `POST /artifacts/{artifactId}/rules` — add a rule to an artifact. */
  async createArtifactRule(artifactId: string, body: Rule, options: RequestOptions = {}): Promise<void> {
    return this.send<void>({
      method: "POST",
      path: "/artifacts/{artifactId}/rules",
      pathParams: { artifactId },
      body,
      options,
    });
  }

  /** `DELETE /artifacts/{artifactId}/rules/{rule}` — delete one artifact rule. */
  async deleteArtifactRule(artifactId: string, rule: RuleType, options: RequestOptions = {}): Promise<void> {
    return this.send<void>({
      method: "DELETE",
      path: "/artifacts/{artifactId}/rules/{rule}",
      pathParams: { artifactId, rule },
      options,
    });
  }

  /** `GET /artifacts/{artifactId}/rules/{rule}` — configuration of one artifact rule. */
  async getArtifactRuleConfig(artifactId: string, rule: RuleType, options: RequestOptions = {}): Promise<Rule> {
    return this.send<Rule>({
      method: "GET",
      path: "/artifacts/{artifactId}/rules/{rule}",
      pathParams: { artifactId, rule },
      options,
    });
  }

  /** `PUT /artifacts/{artifactId}/rules/{rule}` — update one artifact rule configuration. */
  async updateArtifactRuleConfig(
    artifactId: string,
    rule: RuleType,
    body: Rule,
    options: RequestOptions = {}
  ): Promise<Rule> {
    return this.send<Rule>({
      method: "PUT",
      path: "/artifacts/{artifactId}/rules/{rule}",
      pathParams: { artifactId, rule },
      body,
      options,
    });
  }

  /** `PUT /artifacts/{artifactId}/state` — change the state of an artifact. */
  async updateArtifactState(artifactId: string, body: UpdateState, options: RequestOptions = {}): Promise<void> {
    return this.send<void>({
      method: "PUT",
      path: "/artifacts/{artifactId}/state",
      pathParams: { artifactId },
      body,
      options,
    });
  }

  /** `PUT /artifacts/{artifactId}/test` — test content against artifact rules. */
  async testUpdateArtifact(
    artifactId: string,
    body: unknown,
    params: { artifactType?: ArtifactType } = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>({
      method: "PUT",
      path: "/artifacts/{artifactId}/test",
      pathParams: { artifactId },
      headers: this.artifactHeaders(params.artifactType, undefined),
      body,
      options,
    });
  }

  /** `GET /artifacts/{artifactId}/versions` — list version numbers of an artifact. */
  async listArtifactVersions(artifactId: string, options: RequestOptions = {}): Promise<number[]> {
    return this.send<number[]>({
      method: "GET",
      path: "/artifacts/{artifactId}/versions",
      pathParams: { artifactId },
      options,
    });
  }

  /** `POST /artifacts/{artifactId}/versions` — create a new artifact version. */
  async createArtifactVersion(
    artifactId: string,
    body: unknown,
    params: { artifactType?: ArtifactType } = {},
    options: RequestOptions = {}
  ): Promise<VersionMetaData> {
    return this.send<VersionMetaData>({
      method: "POST",
      path: "/artifacts/{artifactId}/versions",
      pathParams: { artifactId },
      headers: this.artifactHeaders(params.artifactType, undefined),
      body,
      options,
    });
  }

  /** `GET /artifacts/{artifactId}/versions/{version}` — content of one version. */
  async getArtifactVersion(artifactId: string, version: number, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>({
      method: "GET",
      path: "/artifacts/{artifactId}/versions/{version}",
      pathParams: { artifactId, version },
      options,
    });
  }

  /** `DELETE /artifacts/{artifactId}/versions/{version}/meta` — clear editable version metadata. */
  async deleteArtifactVersionMetaData(
    artifactId: string,
    version: number,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>({
      method: "DELETE",
      path: "/artifacts/{artifactId}/versions/{version}/meta",
      pathParams: { artifactId, version },
      options,
    });
  }

  /** `GET /artifacts/{artifactId}/versions/{version}/meta` — metadata of one version. */
  async getArtifactVersionMetaData(
    artifactId: string,
    version: number,
    options: RequestOptions = {}
  ): Promise<VersionMetaData> {
    return this.send<VersionMetaData>({
      method: "GET",
      path: "/artifacts/{artifactId}/versions/{version}/meta",
      pathParams: { artifactId, version },
      options,
    });
  }

  /** `PUT /artifacts/{artifactId}/versions/{version}/meta` — update editable version metadata. */
  async updateArtifactVersionMetaData(
    artifactId: string,
    version: number,
    body: EditableMetaData,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>({
      method: "PUT",
      path: "/artifacts/{artifactId}/versions/{version}/meta",
      pathParams: { artifactId, version },
      body,
      options,
    });
  }

  /** `PUT /artifacts/{artifactId}/versions/{version}/state` — change the state of one version. */
  async updateArtifactVersionState(
    artifactId: string,
    version: number,
    body: UpdateState,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>({
      method: "PUT",
      path: "/artifacts/{artifactId}/versions/{version}/state",
      pathParams: { artifactId, version },
      body,
      options,
    });
  }

  /** `GET /ids/{globalId}` — artifact version content by global ID. */
  async getArtifactByGlobalId(globalId: number, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>({
      method: "GET",
      path: "/ids/{globalId}",
      pathParams: { globalId },
      options,
    });
  }

  /** `GET /ids/{globalId}/meta` — artifact metadata by global ID. */
  async getArtifactMetaDataByGlobalId(globalId: number, options: RequestOptions = {}): Promise<ArtifactMetaData> {
    return this.send<ArtifactMetaData>({
      method: "GET",
      path: "/ids/{globalId}/meta",
      pathParams: { globalId },
      options,
    });
  }

  /** `DELETE /rules` — delete every global rule. */
  async deleteAllGlobalRules(options: RequestOptions = {}): Promise<void> {
    return this.send<void>({ method: "DELETE", path: "/rules", options });
  }

  /** `GET /rules` — list the globally configured rules. */
  async listGlobalRules(options: RequestOptions = {}): Promise<RuleType[]> {
    return this.send<RuleType[]>({ method: "GET", path: "/rules", options });
  }

  /** `POST /rules` — add a global rule. */
  async createGlobalRule(body: Rule, options: RequestOptions = {}): Promise<void> {
    return this.send<void>({ method: "POST", path: "/rules", body, options });
  }

  /** `DELETE /rules/{rule}` — delete one global rule. */
  async deleteGlobalRule(rule: RuleType, options: RequestOptions = {}): Promise<void> {
    return this.send<void>({ method: "DELETE", path: "/rules/{rule}", pathParams: { rule }, options });
  }

  /** `GET /rules/{rule}` — configuration of one global rule. */
  async getGlobalRuleConfig(rule: RuleType, options: RequestOptions = {}): Promise<Rule> {
    return this.send<Rule>({ method: "GET", path: "/rules/{rule}", pathParams: { rule }, options });
  }

  /** `PUT /rules/{rule}` — update one global rule configuration. */
  async updateGlobalRuleConfig(rule: RuleType, body: Rule, options: RequestOptions = {}): Promise<Rule> {
    return this.send<Rule>({
      method: "PUT",
      path: "/rules/{rule}",
      pathParams: { rule },
      body,
      options,
    });
  }

  /** `GET /search/artifacts` — search artifacts by text and metadata. */
  async searchArtifacts(params: SearchArtifactsParams, options: RequestOptions = {}): Promise<ArtifactSearchResults> {
    return this.send<ArtifactSearchResults>({
      method: "GET",
      path: "/search/artifacts",
      query: {
        search: params.search,
        offset: params.offset,
        limit: params.limit,
        over: params.over,
        order: params.order,
      },
      options,
    });
  }

  /** `GET /search/artifacts/{artifactId}/versions` — search versions of an artifact. */
  async searchVersions(
    artifactId: string,
    params: SearchVersionsParams,
    options: RequestOptions = {}
  ): Promise<VersionSearchResults> {
    return this.send<VersionSearchResults>({
      method: "GET",
      path: "/search/artifacts/{artifactId}/versions",
      pathParams: { artifactId },
      query: { offset: params.offset, limit: params.limit },
      options,
    });
  }

  private artifactHeaders(artifactType?: ArtifactType, artifactId?: string): Record<string, string> {
    const headers: Record<string, string> = {};
    if (artifactType !== undefined) {
      headers["X-Registry-ArtifactType"] = artifactType;
    }
    if (artifactId !== undefined) {
      headers["X-Registry-ArtifactId"] = artifactId;
    }
    return headers;
  }

  private async send<T>(cfg: RequestConfig): Promise<T> {
    const url = this.buildUrl(cfg.path, cfg.pathParams, cfg.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      cfg.options?.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(cfg.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");

        let payload: string | undefined;
        if (cfg.body !== undefined) {
          const serialized = serializeBody(cfg.body);
          payload = serialized.payload;
          headers.set("Content-Type", serialized.contentType);
        }

        const response = await this.fetchFn(url, {
          method: cfg.method,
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
        throw new ApiError(`HTTP ${response.status} for ${cfg.method} ${cfg.path}`, response.status, parsed);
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
        cfg.options?.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${cfg.method} ${cfg.path}`);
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
