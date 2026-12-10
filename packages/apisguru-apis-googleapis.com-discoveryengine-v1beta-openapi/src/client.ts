/**
 * Zero-dependency TypeScript SDK for the Google Discovery Engine API (v1beta).
 *
 * Every request goes through Web Standards only: `fetch`, `URL`, `Headers` and
 * `AbortController`. No runtime npm dependency is used.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Discovery Engine v1beta document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v1beta/{dataStore}:completeQuery", operationId: "discoveryengine.projects.locations.dataStores.completeQuery" },
  { method: "DELETE", path: "/v1beta/{name}", operationId: "discoveryengine.projects.locations.dataStores.siteSearchEngine.targetSites.delete" },
  { method: "GET", path: "/v1beta/{name}", operationId: "discoveryengine.projects.operations.get" },
  { method: "PATCH", path: "/v1beta/{name}", operationId: "discoveryengine.projects.locations.dataStores.siteSearchEngine.targetSites.patch" },
  { method: "GET", path: "/v1beta/{name}/operations", operationId: "discoveryengine.projects.operations.list" },
  { method: "POST", path: "/v1beta/{name}:converse", operationId: "discoveryengine.projects.locations.dataStores.conversations.converse" },
  { method: "GET", path: "/v1beta/{parent}/conversations", operationId: "discoveryengine.projects.locations.dataStores.conversations.list" },
  { method: "POST", path: "/v1beta/{parent}/conversations", operationId: "discoveryengine.projects.locations.dataStores.conversations.create" },
  { method: "GET", path: "/v1beta/{parent}/dataStores", operationId: "discoveryengine.projects.locations.dataStores.list" },
  { method: "POST", path: "/v1beta/{parent}/dataStores", operationId: "discoveryengine.projects.locations.dataStores.create" },
  { method: "GET", path: "/v1beta/{parent}/documents", operationId: "discoveryengine.projects.locations.dataStores.branches.documents.list" },
  { method: "POST", path: "/v1beta/{parent}/documents", operationId: "discoveryengine.projects.locations.dataStores.branches.documents.create" },
  { method: "POST", path: "/v1beta/{parent}/documents:import", operationId: "discoveryengine.projects.locations.dataStores.branches.documents.import" },
  { method: "POST", path: "/v1beta/{parent}/documents:purge", operationId: "discoveryengine.projects.locations.dataStores.branches.documents.purge" },
  { method: "GET", path: "/v1beta/{parent}/engines", operationId: "discoveryengine.projects.locations.collections.engines.list" },
  { method: "POST", path: "/v1beta/{parent}/engines", operationId: "discoveryengine.projects.locations.collections.engines.create" },
  { method: "GET", path: "/v1beta/{parent}/schemas", operationId: "discoveryengine.projects.locations.dataStores.schemas.list" },
  { method: "POST", path: "/v1beta/{parent}/schemas", operationId: "discoveryengine.projects.locations.dataStores.schemas.create" },
  { method: "GET", path: "/v1beta/{parent}/servingConfigs", operationId: "discoveryengine.projects.locations.dataStores.servingConfigs.list" },
  { method: "POST", path: "/v1beta/{parent}/suggestionDenyListEntries:import", operationId: "discoveryengine.projects.locations.dataStores.suggestionDenyListEntries.import" },
  { method: "POST", path: "/v1beta/{parent}/suggestionDenyListEntries:purge", operationId: "discoveryengine.projects.locations.dataStores.suggestionDenyListEntries.purge" },
  { method: "GET", path: "/v1beta/{parent}/targetSites", operationId: "discoveryengine.projects.locations.dataStores.siteSearchEngine.targetSites.list" },
  { method: "POST", path: "/v1beta/{parent}/targetSites", operationId: "discoveryengine.projects.locations.dataStores.siteSearchEngine.targetSites.create" },
  { method: "POST", path: "/v1beta/{parent}/targetSites:batchCreate", operationId: "discoveryengine.projects.locations.dataStores.siteSearchEngine.targetSites.batchCreate" },
  { method: "GET", path: "/v1beta/{parent}/userEvents:collect", operationId: "discoveryengine.projects.locations.dataStores.userEvents.collect" },
  { method: "POST", path: "/v1beta/{parent}/userEvents:import", operationId: "discoveryengine.projects.locations.dataStores.userEvents.import" },
  { method: "POST", path: "/v1beta/{parent}/userEvents:write", operationId: "discoveryengine.projects.locations.dataStores.userEvents.write" },
  { method: "POST", path: "/v1beta/{parent}:batchVerifyTargetSites", operationId: "discoveryengine.projects.locations.collections.dataStores.siteSearchEngine.batchVerifyTargetSites" },
  { method: "POST", path: "/v1beta/{servingConfig}:recommend", operationId: "discoveryengine.projects.locations.dataStores.servingConfigs.recommend" },
  { method: "POST", path: "/v1beta/{servingConfig}:search", operationId: "discoveryengine.projects.locations.dataStores.servingConfigs.search" },
  { method: "POST", path: "/v1beta/{siteSearchEngine}:disableAdvancedSiteSearch", operationId: "discoveryengine.projects.locations.dataStores.siteSearchEngine.disableAdvancedSiteSearch" },
  { method: "POST", path: "/v1beta/{siteSearchEngine}:enableAdvancedSiteSearch", operationId: "discoveryengine.projects.locations.dataStores.siteSearchEngine.enableAdvancedSiteSearch" },
  { method: "GET", path: "/v1beta/{siteSearchEngine}:fetchDomainVerificationStatus", operationId: "discoveryengine.projects.locations.collections.dataStores.siteSearchEngine.fetchDomainVerificationStatus" },
  { method: "POST", path: "/v1beta/{siteSearchEngine}:recrawlUris", operationId: "discoveryengine.projects.locations.dataStores.siteSearchEngine.recrawlUris" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Decoded JSON object returned by the Discovery Engine API. */
export type JsonObject = Record<string, unknown>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query string map passed to {@link DiscoveryEngineClient.buildUrl}. */
export type Query = Record<string, QueryValue>;

/** Value accepted as a path parameter (resource names may contain `/`). */
export type PathValue = string | number;

/** The `$.xgafv` system parameters shared by every Google API operation. */
export type CommonQuery = {
  "$.xgafv"?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
};

/** Constructor options for {@link DiscoveryEngineClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** OAuth 2.0 bearer token sent as `Authorization`. */
  accessToken?: string;
  /** API key sent as `X-Goog-Api-Key`. */
  apiKey?: string;
  /** System query parameters appended to every request. */
  query?: CommonQuery;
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

/** Arguments accepted by {@link DiscoveryEngineClient.request}. */
export interface RequestInitOptions extends RequestOptions {
  path?: Record<string, PathValue>;
  query?: Query;
  body?: JsonObject;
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

const DEFAULT_BASE_URL = "https://discoveryengine.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathValue(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (/[\r\n\t\\]/.test(raw) || raw.split("/").some((segment) => segment === ".." || segment === ".")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): JsonObject {
  if (text.length === 0) {
    return {};
  }
  try {
    const parsed: unknown = JSON.parse(text);
    if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as JsonObject;
    }
    return { data: parsed };
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return { error: text };
  }
}

/**
 * Typed client for the Discovery Engine v1beta API.
 *
 * @example
 * const client = new DiscoveryEngineClient({ accessToken: process.env.TOKEN });
 * const result = await client.search("projects/p/locations/global/collections/c/engines/e/servingConfigs/s", { query: "orchid" });
 */
export class DiscoveryEngineClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly commonQuery: Readonly<CommonQuery>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.commonQuery = options.query ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Query
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathValue(value);
    });
    const prefix = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${prefix}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const merged: Query = { ...this.commonQuery, ...(query ?? {}) };
    for (const [key, value] of Object.entries(merged)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute one HTTP request against the API with retries and timeouts. */
  async request(method: string, path: string, init: RequestInitOptions = {}): Promise<JsonObject> {
    const url = this.buildUrl(path, init.path ?? {}, init.query);
    const payload = init.body === undefined ? undefined : JSON.stringify(init.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (this.apiKey !== undefined) {
          headers.set("X-Goog-Api-Key", sanitizeHeaderValue(this.apiKey));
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
          return parsed;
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
        init.signal?.removeEventListener("abort", forwardAbort);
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

  /** `GET /v1beta/{dataStore}:completeQuery` */
  completeQuery(
    dataStore: string,
    params: CompleteQueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("GET", "/v1beta/{dataStore}:completeQuery", {
      path: { dataStore },
      query: params,
      signal: options.signal,
    });
  }

  /** `DELETE /v1beta/{name}` */
  deleteTargetSite(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("DELETE", "/v1beta/{name}", { path: { name }, signal: options.signal });
  }

  /** `GET /v1beta/{name}` */
  getOperation(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/v1beta/{name}", { path: { name }, signal: options.signal });
  }

  /** `PATCH /v1beta/{name}` */
  updateTargetSite(
    name: string,
    params: UpdateTargetSiteParams = {},
    body: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("PATCH", "/v1beta/{name}", {
      path: { name },
      query: params,
      body,
      signal: options.signal,
    });
  }

  /** `GET /v1beta/{name}/operations` */
  listOperations(
    name: string,
    params: ListOperationsParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("GET", "/v1beta/{name}/operations", {
      path: { name },
      query: params,
      signal: options.signal,
    });
  }

  /** `POST /v1beta/{name}:converse` */
  converseConversation(
    name: string,
    body: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/v1beta/{name}:converse", {
      path: { name },
      body,
      signal: options.signal,
    });
  }

  /** `GET /v1beta/{parent}/conversations` */
  listConversations(
    parent: string,
    params: PageParams & { filter?: string; orderBy?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("GET", "/v1beta/{parent}/conversations", {
      path: { parent },
      query: params,
      signal: options.signal,
    });
  }

  /** `POST /v1beta/{parent}/conversations` */
  createConversation(
    parent: string,
    body: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/v1beta/{parent}/conversations", {
      path: { parent },
      body,
      signal: options.signal,
    });
  }

  /** `GET /v1beta/{parent}/dataStores` */
  listDataStores(
    parent: string,
    params: PageParams & { filter?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("GET", "/v1beta/{parent}/dataStores", {
      path: { parent },
      query: params,
      signal: options.signal,
    });
  }

  /** `POST /v1beta/{parent}/dataStores` */
  createDataStore(
    parent: string,
    params: CreateDataStoreParams = {},
    body: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/v1beta/{parent}/dataStores", {
      path: { parent },
      query: params,
      body,
      signal: options.signal,
    });
  }

  /** `GET /v1beta/{parent}/documents` */
  listDocuments(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("GET", "/v1beta/{parent}/documents", {
      path: { parent },
      query: params,
      signal: options.signal,
    });
  }

  /** `POST /v1beta/{parent}/documents` */
  createDocument(
    parent: string,
    params: { documentId?: string } = {},
    body: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/v1beta/{parent}/documents", {
      path: { parent },
      query: params,
      body,
      signal: options.signal,
    });
  }

  /** `POST /v1beta/{parent}/documents:import` */
  importDocuments(parent: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/v1beta/{parent}/documents:import", {
      path: { parent },
      body,
      signal: options.signal,
    });
  }

  /** `POST /v1beta/{parent}/documents:purge` */
  purgeDocuments(parent: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/v1beta/{parent}/documents:purge", {
      path: { parent },
      body,
      signal: options.signal,
    });
  }

  /** `GET /v1beta/{parent}/engines` */
  listEngines(
    parent: string,
    params: PageParams & { filter?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("GET", "/v1beta/{parent}/engines", {
      path: { parent },
      query: params,
      signal: options.signal,
    });
  }

  /** `POST /v1beta/{parent}/engines` */
  createEngine(
    parent: string,
    params: { engineId?: string } = {},
    body: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/v1beta/{parent}/engines", {
      path: { parent },
      query: params,
      body,
      signal: options.signal,
    });
  }

  /** `GET /v1beta/{parent}/schemas` */
  listSchemas(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("GET", "/v1beta/{parent}/schemas", {
      path: { parent },
      query: params,
      signal: options.signal,
    });
  }

  /** `POST /v1beta/{parent}/schemas` */
  createSchema(
    parent: string,
    params: { schemaId?: string } = {},
    body: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/v1beta/{parent}/schemas", {
      path: { parent },
      query: params,
      body,
      signal: options.signal,
    });
  }

  /** `GET /v1beta/{parent}/servingConfigs` */
  listServingConfigs(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("GET", "/v1beta/{parent}/servingConfigs", {
      path: { parent },
      query: params,
      signal: options.signal,
    });
  }

  /** `POST /v1beta/{parent}/suggestionDenyListEntries:import` */
  importSuggestionDenyListEntries(
    parent: string,
    body: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/v1beta/{parent}/suggestionDenyListEntries:import", {
      path: { parent },
      body,
      signal: options.signal,
    });
  }

  /** `POST /v1beta/{parent}/suggestionDenyListEntries:purge` */
  purgeSuggestionDenyListEntries(
    parent: string,
    body: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/v1beta/{parent}/suggestionDenyListEntries:purge", {
      path: { parent },
      body,
      signal: options.signal,
    });
  }

  /** `GET /v1beta/{parent}/targetSites` */
  listTargetSites(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("GET", "/v1beta/{parent}/targetSites", {
      path: { parent },
      query: params,
      signal: options.signal,
    });
  }

  /** `POST /v1beta/{parent}/targetSites` */
  createTargetSite(
    parent: string,
    body: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/v1beta/{parent}/targetSites", {
      path: { parent },
      body,
      signal: options.signal,
    });
  }

  /** `POST /v1beta/{parent}/targetSites:batchCreate` */
  batchCreateTargetSites(
    parent: string,
    body: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/v1beta/{parent}/targetSites:batchCreate", {
      path: { parent },
      body,
      signal: options.signal,
    });
  }

  /** `GET /v1beta/{parent}/userEvents:collect` */
  collectUserEvent(
    parent: string,
    params: CollectUserEventParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("GET", "/v1beta/{parent}/userEvents:collect", {
      path: { parent },
      query: params,
      signal: options.signal,
    });
  }

  /** `POST /v1beta/{parent}/userEvents:import` */
  importUserEvents(
    parent: string,
    body: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/v1beta/{parent}/userEvents:import", {
      path: { parent },
      body,
      signal: options.signal,
    });
  }

  /** `POST /v1beta/{parent}/userEvents:write` */
  writeUserEvent(
    parent: string,
    body: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/v1beta/{parent}/userEvents:write", {
      path: { parent },
      body,
      signal: options.signal,
    });
  }

  /** `POST /v1beta/{parent}:batchVerifyTargetSites` */
  batchVerifyTargetSites(
    parent: string,
    body: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/v1beta/{parent}:batchVerifyTargetSites", {
      path: { parent },
      body,
      signal: options.signal,
    });
  }

  /** `POST /v1beta/{servingConfig}:recommend` */
  recommend(
    servingConfig: string,
    body: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/v1beta/{servingConfig}:recommend", {
      path: { servingConfig },
      body,
      signal: options.signal,
    });
  }

  /** `POST /v1beta/{servingConfig}:search` */
  search(
    servingConfig: string,
    body: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/v1beta/{servingConfig}:search", {
      path: { servingConfig },
      body,
      signal: options.signal,
    });
  }

  /** `POST /v1beta/{siteSearchEngine}:disableAdvancedSiteSearch` */
  disableAdvancedSiteSearch(
    siteSearchEngine: string,
    body: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/v1beta/{siteSearchEngine}:disableAdvancedSiteSearch", {
      path: { siteSearchEngine },
      body,
      signal: options.signal,
    });
  }

  /** `POST /v1beta/{siteSearchEngine}:enableAdvancedSiteSearch` */
  enableAdvancedSiteSearch(
    siteSearchEngine: string,
    body: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/v1beta/{siteSearchEngine}:enableAdvancedSiteSearch", {
      path: { siteSearchEngine },
      body,
      signal: options.signal,
    });
  }

  /** `GET /v1beta/{siteSearchEngine}:fetchDomainVerificationStatus` */
  fetchDomainVerificationStatus(
    siteSearchEngine: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("GET", "/v1beta/{siteSearchEngine}:fetchDomainVerificationStatus", {
      path: { siteSearchEngine },
      query: params,
      signal: options.signal,
    });
  }

  /** `POST /v1beta/{siteSearchEngine}:recrawlUris` */
  recrawlUris(
    siteSearchEngine: string,
    body: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/v1beta/{siteSearchEngine}:recrawlUris", {
      path: { siteSearchEngine },
      body,
      signal: options.signal,
    });
  }
}

/** Pagination query parameters shared by every list operation. */
export type PageParams = {
  pageSize?: number;
  pageToken?: string;
};

/** Query parameters of `completeQuery`. */
export type CompleteQueryParams = {
  includeTailSuggestions?: boolean;
  query?: string;
  queryModel?: string;
  userPseudoId?: string;
};

/** Query parameters of the TargetSite patch operation. */
export type UpdateTargetSiteParams = {
  updateMask?: string;
};

/** Query parameters of the operations listing. */
export type ListOperationsParams = PageParams & {
  filter?: string;
};

/** Query parameters of `createDataStore`. */
export type CreateDataStoreParams = {
  createAdvancedSiteSearch?: boolean;
  dataStoreId?: string;
};

/** Query parameters of `collectUserEvent`. */
export type CollectUserEventParams = {
  userEvent: string;
  ets?: string;
  uri?: string;
};

/** Convenience factory mirroring `new DiscoveryEngineClient(options)`. */
export function createClient(options: ClientOptions = {}): DiscoveryEngineClient {
  return new DiscoveryEngineClient(options);
}
