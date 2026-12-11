/**
 * Zero-dependency TypeScript SDK for the Semantria Text & Sentiment Analysis API
 * (`apisguru-apis-semantria.com-4.0-swagger`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "DELETE", path: "/blacklist.{content_type}", operationId: "deleteBlacklistItems" },
  { method: "GET", path: "/blacklist.{content_type}", operationId: "getBlacklist" },
  { method: "POST", path: "/blacklist.{content_type}", operationId: "addBlacklist" },
  { method: "PUT", path: "/blacklist.{content_type}", operationId: "updateBlacklist" },
  { method: "DELETE", path: "/categories.{content_type}", operationId: "deleteCategories" },
  { method: "GET", path: "/categories.{content_type}", operationId: "getCategories" },
  { method: "POST", path: "/categories.{content_type}", operationId: "addCategories" },
  { method: "PUT", path: "/categories.{content_type}", operationId: "updateCategories" },
  { method: "POST", path: "/collection.{content_type}", operationId: "queueCollection" },
  { method: "GET", path: "/collection/processed.{content_type}", operationId: "retrieveProcessedCollections" },
  { method: "DELETE", path: "/collection/{collection_id}.{content_type}", operationId: "cancelCollection" },
  { method: "GET", path: "/collection/{collection_id}.{content_type}", operationId: "receiveCollectionAnalyticData" },
  { method: "DELETE", path: "/configurations.{content_type}", operationId: "deleteConfigurations" },
  { method: "GET", path: "/configurations.{content_type}", operationId: "getConfigurations" },
  { method: "POST", path: "/configurations.{content_type}", operationId: "addConfigurations" },
  { method: "PUT", path: "/configurations.{content_type}", operationId: "updateConfigurations" },
  { method: "POST", path: "/document.{content_type}", operationId: "queueDocument" },
  { method: "POST", path: "/document/batch.{content_type}", operationId: "queueBatchOfDocuments" },
  { method: "GET", path: "/document/processed.{content_type}", operationId: "retrieveProcessedDocuments" },
  { method: "DELETE", path: "/document/{document_id}.{content_type}", operationId: "cancelDocument" },
  { method: "GET", path: "/document/{document_id}.{content_type}", operationId: "receiveDocumentAnalyticData" },
  { method: "DELETE", path: "/entities.{content_type}", operationId: "deleteEntities" },
  { method: "GET", path: "/entities.{content_type}", operationId: "getEntities" },
  { method: "POST", path: "/entities.{content_type}", operationId: "addEntities" },
  { method: "PUT", path: "/entities.{content_type}", operationId: "updateEntities" },
  { method: "GET", path: "/features.{content_type}", operationId: "getFeatures" },
  { method: "DELETE", path: "/phrases.{content_type}", operationId: "deletePhrases" },
  { method: "GET", path: "/phrases.{content_type}", operationId: "getPhrases" },
  { method: "POST", path: "/phrases.{content_type}", operationId: "addPhrases" },
  { method: "PUT", path: "/phrases.{content_type}", operationId: "updatePhrases" },
  { method: "DELETE", path: "/queries.{content_type}", operationId: "deleteQueries" },
  { method: "GET", path: "/queries.{content_type}", operationId: "getQueries" },
  { method: "POST", path: "/queries.{content_type}", operationId: "addQueries" },
  { method: "PUT", path: "/queries.{content_type}", operationId: "updateQueries" },
  { method: "GET", path: "/statistics.{content_type}", operationId: "getStatistic" },
  { method: "GET", path: "/status.{content_type}", operationId: "getStatus" },
  { method: "GET", path: "/subscription.{content_type}", operationId: "getSubscription" },
  { method: "DELETE", path: "/taxonomy.{content_type}", operationId: "deleteTaxonomy" },
  { method: "GET", path: "/taxonomy.{content_type}", operationId: "getTaxonomy" },
  { method: "POST", path: "/taxonomy.{content_type}", operationId: "addTaxonomy" },
  { method: "PUT", path: "/taxonomy.{content_type}", operationId: "updateTaxonomy" },
];

/** Any JSON object returned by the API. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Any JSON value accepted as a request payload. */
export type JsonValue = string | number | boolean | null | JsonObject | readonly JsonValue[];

/** Fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Blacklisted item managed by `/blacklist.{content_type}`. */
export interface BlacklistItem extends JsonObject {
  readonly id?: string;
  readonly name?: string;
  readonly modified?: string;
}

/** User category managed by `/categories.{content_type}`. */
export interface Category extends JsonObject {
  readonly id?: string;
  readonly name?: string;
  readonly samples?: readonly string[];
  readonly weight?: number;
  readonly modified?: string;
}

/** User entity managed by `/entities.{content_type}`. */
export interface EntityItem extends JsonObject {
  readonly id?: string;
  readonly name?: string;
  readonly normalized?: string;
  readonly label?: string;
  readonly type?: string;
  readonly modified?: string;
}

/** Sentiment-bearing phrase managed by `/phrases.{content_type}`. */
export interface PhraseItem extends JsonObject {
  readonly id?: string;
  readonly name?: string;
  readonly weight?: number;
  readonly modified?: string;
}

/** Query managed by `/queries.{content_type}`. */
export interface QueryItem extends JsonObject {
  readonly id?: string;
  readonly name?: string;
  readonly query?: string;
  readonly modified?: string;
}

/** Taxonomy node managed by `/taxonomy.{content_type}`. */
export interface TaxonomyNode extends JsonObject {
  readonly id?: string;
  readonly name?: string;
  readonly modified?: string;
  readonly enforce_parent_matching?: boolean;
}

/** User configuration managed by `/configurations.{content_type}`. */
export interface Configuration extends JsonObject {
  readonly config_id?: string;
  readonly name?: string;
  readonly language?: string;
  readonly is_primary?: boolean;
  readonly modified?: string;
}

/** Document queued for analysis. */
export interface DocumentInput {
  readonly id: string;
  readonly text: string;
  readonly tag?: string;
  readonly job_id?: string;
}

/** Document analysis result (or its queue status). */
export interface DocumentAnalyticData extends JsonObject {
  readonly id?: string;
  readonly config_id?: string;
  readonly status?: string;
  readonly sentiment_score?: number;
  readonly sentiment_polarity?: string;
  readonly summary?: string;
}

/** Collection queued for analysis. */
export interface CollectionInput {
  readonly id: string;
  readonly documents: readonly string[];
  readonly tag?: string;
  readonly job_id?: string;
}

/** Collection analysis result (or its queue status). */
export interface CollectionAnalyticData extends JsonObject {
  readonly id?: string;
  readonly config_id?: string;
  readonly status?: string;
}

/** Usage statistics returned by `/statistics.{content_type}`. */
export interface Statistic extends JsonObject {
  readonly name?: string;
  readonly status?: string;
  readonly overall_calls?: number;
  readonly overall_docs?: number;
  readonly overall_texts?: number;
}

/** API status returned by `/status.{content_type}`. */
export interface Status extends JsonObject {
  readonly api_version?: string;
  readonly service_version?: string;
  readonly service_status?: string;
  readonly supported_languages?: readonly string[];
}

/** Subscription details returned by `/subscription.{content_type}`. */
export interface Subscription extends JsonObject {
  readonly name?: string;
  readonly status?: string;
}

/** Language capability returned by `/features.{content_type}`. */
export interface Feature extends JsonObject {
  readonly id?: string;
  readonly language?: string;
}

/** Constructor options for {@link SemantriaClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Access key sent as the `key` query parameter. */
  apiKey?: string;
  /** Access secret sent as the `secret` query parameter. */
  apiSecret?: string;
  /** Default `content_type` path parameter (json or xml), defaults to `json`. */
  contentType?: string;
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
export interface CallOptions {
  signal?: AbortSignal;
}

/** Parameters shared by every `{content_type}` scoped operation. */
export interface TypeParams {
  /** Response content type: `json` or `xml`. */
  contentType?: string;
}

/** Parameters shared by configuration scoped operations. */
export interface ScopedParams extends TypeParams {
  /** Identifier of the configuration the resource is linked to. */
  configId?: string;
}

/** Parameters of `/statistics.{content_type}`. */
export interface StatisticParams extends ScopedParams {
  /** hour, day, week, month or year. */
  interval?: string;
}

/** Parameters of `/features.{content_type}`. */
export interface FeatureParams extends TypeParams {
  /** Filter features by language. */
  language?: string;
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

const DEFAULT_BASE_URL = "https://api.semantria.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const MAX_PATH_SEGMENT = 512;
const MAX_PAYLOAD_DEPTH = 32;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const CREDENTIAL_PARAM = /([?&](?:key|secret)=)[^&\s"']+/gi;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const REDACT_MIN_LENGTH = 4;

function decodeOnce(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function pathSegment(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${name}`);
  }
  if (value.length > MAX_PATH_SEGMENT) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid path parameter: ${name}`);
  }
  const once = decodeOnce(value);
  const twice = decodeOnce(once);
  for (const probe of [value, once, twice]) {
    if (probe === "." || probe === ".." || probe.includes("/") || probe.includes("\\") || probe.includes("..")) {
      throw new Error(`Invalid path parameter: ${name}`);
    }
  }
  return encodeURIComponent(value);
}

function normalizeBaseUrl(baseUrl: string): string {
  const trimmed = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  if (parsed.search !== "" || parsed.hash !== "") {
    throw new Error("Base URL must not contain a query or fragment");
  }
  return trimmed;
}

function queryEntries(query: Readonly<Record<string, QueryValue>>): [string, string][] {
  const entries: [string, string][] = [];
  for (const [key, value] of Object.entries(query)) {
    if (DANGEROUS_KEYS.has(key)) {
      throw new Error(`Forbidden query parameter: ${key}`);
    }
    if (value === undefined || value === null || value === "") {
      continue;
    }
    const text = String(value);
    if (/[\u0000\r\n]/.test(text)) {
      throw new Error(`Invalid query parameter: ${key}`);
    }
    entries.push([key, text]);
  }
  return entries;
}

function sanitizeHeaderName(name: string): string {
  if (name.length === 0 || name.length > 128 || !HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name}`);
  }
  return name;
}

function sanitizeHeaderValue(name: string, value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in header value: ${name}`);
  }
  return value;
}

function sanitizePayload(value: unknown, depth = 0): unknown {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizePayload(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = Object.create(null);
    for (const [key, entry] of Object.entries(value)) {
      if (DANGEROUS_KEYS.has(key)) {
        throw new Error(`Forbidden payload key: ${key}`);
      }
      out[key] = sanitizePayload(entry, depth + 1);
    }
    return out;
  }
  return value;
}

function redactSecrets(message: string, secrets: readonly (string | undefined)[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= REDACT_MIN_LENGTH) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  return out.replace(CREDENTIAL_PARAM, "$1[REDACTED]");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Single-flight backoff gate: concurrent retries share one timer so a burst of
 * 429/503 responses cannot stampede the API or race a credential refresh.
 */
class BackoffGate {
  private pending: Promise<void> | null = null;

  wait(ms: number): Promise<void> {
    if (this.pending === null) {
      this.pending = sleep(ms).finally(() => {
        this.pending = null;
      });
    }
    return this.pending;
  }
}

function parseBody(text: string, ok: boolean, contentType: string | null): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (contentType !== null && !contentType.includes("json")) {
    return text;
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
 * Typed client for the Semantria API.
 *
 * @example
 * const client = new SemantriaClient({ apiKey: "key", apiSecret: "secret" });
 * const status = await client.getStatus();
 */
export class SemantriaClient {
  readonly baseUrl: string;
  readonly contentType: string;
  private readonly apiKey: string | undefined;
  private readonly apiSecret: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly backoff = new BackoffGate();

  constructor(options: ClientOptions = {}) {
    this.baseUrl = normalizeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.contentType = options.contentType ?? "json";
    this.apiKey = options.apiKey;
    this.apiSecret = options.apiSecret;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for an endpoint template such as `/status.{content_type}`. */
  buildUrl(
    template: string,
    pathParams: Readonly<Record<string, string>> = {},
    query: Readonly<Record<string, QueryValue>> = {}
  ): URL {
    const base = this.baseUrl;
    if (!template.startsWith("/")) {
      throw new Error(`Invalid endpoint template: ${template}`);
    }
    const path = template.replace(/\{(\w+)\}/g, (_match: string, key: string) =>
      pathSegment(key, pathParams[key] ?? "")
    );
    const url = new URL(`${base}${path}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const baseUrl = new URL(base);
    if (url.origin !== baseUrl.origin || url.hostname !== baseUrl.hostname) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("URL must not embed credentials");
    }
    for (const [key, value] of queryEntries(query)) {
      url.searchParams.set(key, value);
    }
    if (this.apiKey !== undefined && this.apiKey !== "") {
      url.searchParams.set("key", this.apiKey);
    }
    if (this.apiSecret !== undefined && this.apiSecret !== "") {
      url.searchParams.set("secret", this.apiSecret);
    }
    return url;
  }

  private pathOf(params: TypeParams, extra: Readonly<Record<string, string>> = {}): Record<string, string> {
    return { content_type: params.contentType ?? this.contentType, ...extra };
  }

  /** `DELETE /blacklist.{content_type}` - remove blacklisted items by value. */
  async deleteBlacklistItems(
    items: readonly string[],
    params: ScopedParams = {},
    options: CallOptions = {}
  ): Promise<BlacklistItem[]> {
    return this.send<BlacklistItem[]>(
      "DELETE",
      "/blacklist.{content_type}",
      this.pathOf(params),
      { config_id: params.configId },
      items,
      options
    );
  }

  /** `GET /blacklist.{content_type}` - retrieve blacklisted items. */
  async getBlacklist(params: ScopedParams = {}, options: CallOptions = {}): Promise<BlacklistItem[]> {
    return this.send<BlacklistItem[]>(
      "GET",
      "/blacklist.{content_type}",
      this.pathOf(params),
      { config_id: params.configId },
      undefined,
      options
    );
  }

  /** `POST /blacklist.{content_type}` - add blacklisted items. */
  async addBlacklist(
    items: readonly JsonObject[],
    params: ScopedParams = {},
    options: CallOptions = {}
  ): Promise<BlacklistItem[]> {
    return this.send<BlacklistItem[]>(
      "POST",
      "/blacklist.{content_type}",
      this.pathOf(params),
      { config_id: params.configId },
      items,
      options
    );
  }

  /** `PUT /blacklist.{content_type}` - update blacklisted items by id. */
  async updateBlacklist(
    items: readonly JsonObject[],
    params: ScopedParams = {},
    options: CallOptions = {}
  ): Promise<BlacklistItem[]> {
    return this.send<BlacklistItem[]>(
      "PUT",
      "/blacklist.{content_type}",
      this.pathOf(params),
      { config_id: params.configId },
      items,
      options
    );
  }

  /** `DELETE /categories.{content_type}` - remove user categories by id. */
  async deleteCategories(
    items: readonly string[],
    params: ScopedParams = {},
    options: CallOptions = {}
  ): Promise<Category[]> {
    return this.send<Category[]>(
      "DELETE",
      "/categories.{content_type}",
      this.pathOf(params),
      { config_id: params.configId },
      items,
      options
    );
  }

  /** `GET /categories.{content_type}` - retrieve user categories. */
  async getCategories(params: ScopedParams = {}, options: CallOptions = {}): Promise<Category[]> {
    return this.send<Category[]>(
      "GET",
      "/categories.{content_type}",
      this.pathOf(params),
      { config_id: params.configId },
      undefined,
      options
    );
  }

  /** `POST /categories.{content_type}` - add user categories. */
  async addCategories(
    items: readonly JsonObject[],
    params: ScopedParams = {},
    options: CallOptions = {}
  ): Promise<Category[]> {
    return this.send<Category[]>(
      "POST",
      "/categories.{content_type}",
      this.pathOf(params),
      { config_id: params.configId },
      items,
      options
    );
  }

  /** `PUT /categories.{content_type}` - update user categories by id. */
  async updateCategories(
    items: readonly JsonObject[],
    params: ScopedParams = {},
    options: CallOptions = {}
  ): Promise<Category[]> {
    return this.send<Category[]>(
      "PUT",
      "/categories.{content_type}",
      this.pathOf(params),
      { config_id: params.configId },
      items,
      options
    );
  }

  /** `POST /collection.{content_type}` - queue a collection for analysis. */
  async queueCollection(
    collection: CollectionInput | readonly CollectionInput[],
    params: ScopedParams = {},
    options: CallOptions = {}
  ): Promise<CollectionAnalyticData> {
    return this.send<CollectionAnalyticData>(
      "POST",
      "/collection.{content_type}",
      this.pathOf(params),
      { config_id: params.configId },
      collection,
      options
    );
  }

  /** `GET /collection/processed.{content_type}` - retrieve processed collections. */
  async retrieveProcessedCollections(
    params: ScopedParams = {},
    options: CallOptions = {}
  ): Promise<CollectionAnalyticData[]> {
    return this.send<CollectionAnalyticData[]>(
      "GET",
      "/collection/processed.{content_type}",
      this.pathOf(params),
      { config_id: params.configId },
      undefined,
      options
    );
  }

  /** `DELETE /collection/{collection_id}.{content_type}` - cancel a queued collection. */
  async cancelCollection(
    collectionId: string,
    params: ScopedParams = {},
    options: CallOptions = {}
  ): Promise<CollectionAnalyticData> {
    return this.send<CollectionAnalyticData>(
      "DELETE",
      "/collection/{collection_id}.{content_type}",
      this.pathOf(params, { collection_id: collectionId }),
      { config_id: params.configId },
      undefined,
      options
    );
  }

  /** `GET /collection/{collection_id}.{content_type}` - collection results or queue status. */
  async receiveCollectionAnalyticData(
    collectionId: string,
    params: ScopedParams = {},
    options: CallOptions = {}
  ): Promise<CollectionAnalyticData> {
    return this.send<CollectionAnalyticData>(
      "GET",
      "/collection/{collection_id}.{content_type}",
      this.pathOf(params, { collection_id: collectionId }),
      { config_id: params.configId },
      undefined,
      options
    );
  }

  /** `DELETE /configurations.{content_type}` - remove user configurations. */
  async deleteConfigurations(
    items: readonly string[],
    params: TypeParams = {},
    options: CallOptions = {}
  ): Promise<Configuration[]> {
    return this.send<Configuration[]>(
      "DELETE",
      "/configurations.{content_type}",
      this.pathOf(params),
      {},
      items,
      options
    );
  }

  /** `GET /configurations.{content_type}` - retrieve user configurations. */
  async getConfigurations(params: TypeParams = {}, options: CallOptions = {}): Promise<Configuration[]> {
    return this.send<Configuration[]>(
      "GET",
      "/configurations.{content_type}",
      this.pathOf(params),
      {},
      undefined,
      options
    );
  }

  /** `POST /configurations.{content_type}` - create user configurations. */
  async addConfigurations(
    items: readonly JsonObject[],
    params: TypeParams = {},
    options: CallOptions = {}
  ): Promise<Configuration[]> {
    return this.send<Configuration[]>(
      "POST",
      "/configurations.{content_type}",
      this.pathOf(params),
      {},
      items,
      options
    );
  }

  /** `PUT /configurations.{content_type}` - update user configurations. */
  async updateConfigurations(
    items: readonly JsonObject[],
    params: TypeParams = {},
    options: CallOptions = {}
  ): Promise<Configuration[]> {
    return this.send<Configuration[]>(
      "PUT",
      "/configurations.{content_type}",
      this.pathOf(params),
      {},
      items,
      options
    );
  }

  /** `POST /document.{content_type}` - queue a document for analysis. */
  async queueDocument(
    document: DocumentInput | readonly DocumentInput[],
    params: ScopedParams = {},
    options: CallOptions = {}
  ): Promise<DocumentAnalyticData> {
    return this.send<DocumentAnalyticData>(
      "POST",
      "/document.{content_type}",
      this.pathOf(params),
      { config_id: params.configId },
      document,
      options
    );
  }

  /** `POST /document/batch.{content_type}` - queue a batch of documents. */
  async queueBatchOfDocuments(
    documents: readonly DocumentInput[],
    params: ScopedParams = {},
    options: CallOptions = {}
  ): Promise<DocumentAnalyticData> {
    return this.send<DocumentAnalyticData>(
      "POST",
      "/document/batch.{content_type}",
      this.pathOf(params),
      { config_id: params.configId },
      documents,
      options
    );
  }

  /** `GET /document/processed.{content_type}` - retrieve processed documents. */
  async retrieveProcessedDocuments(
    params: ScopedParams = {},
    options: CallOptions = {}
  ): Promise<DocumentAnalyticData[]> {
    return this.send<DocumentAnalyticData[]>(
      "GET",
      "/document/processed.{content_type}",
      this.pathOf(params),
      { config_id: params.configId },
      undefined,
      options
    );
  }

  /** `DELETE /document/{document_id}.{content_type}` - cancel a queued document. */
  async cancelDocument(
    documentId: string,
    params: ScopedParams = {},
    options: CallOptions = {}
  ): Promise<DocumentAnalyticData> {
    return this.send<DocumentAnalyticData>(
      "DELETE",
      "/document/{document_id}.{content_type}",
      this.pathOf(params, { document_id: documentId }),
      { config_id: params.configId },
      undefined,
      options
    );
  }

  /** `GET /document/{document_id}.{content_type}` - document results or queue status. */
  async receiveDocumentAnalyticData(
    documentId: string,
    params: ScopedParams = {},
    options: CallOptions = {}
  ): Promise<DocumentAnalyticData> {
    return this.send<DocumentAnalyticData>(
      "GET",
      "/document/{document_id}.{content_type}",
      this.pathOf(params, { document_id: documentId }),
      { config_id: params.configId },
      undefined,
      options
    );
  }

  /** `DELETE /entities.{content_type}` - remove user entities. */
  async deleteEntities(params: TypeParams = {}, options: CallOptions = {}): Promise<EntityItem[]> {
    return this.send<EntityItem[]>("DELETE", "/entities.{content_type}", this.pathOf(params), {}, undefined, options);
  }

  /** `GET /entities.{content_type}` - retrieve user entities. */
  async getEntities(params: ScopedParams = {}, options: CallOptions = {}): Promise<EntityItem[]> {
    return this.send<EntityItem[]>(
      "GET",
      "/entities.{content_type}",
      this.pathOf(params),
      { config_id: params.configId },
      undefined,
      options
    );
  }

  /** `POST /entities.{content_type}` - add user entities. */
  async addEntities(
    items: readonly JsonObject[],
    params: ScopedParams = {},
    options: CallOptions = {}
  ): Promise<EntityItem[]> {
    return this.send<EntityItem[]>(
      "POST",
      "/entities.{content_type}",
      this.pathOf(params),
      { config_id: params.configId },
      items,
      options
    );
  }

  /** `PUT /entities.{content_type}` - update user entities by id. */
  async updateEntities(
    items: readonly JsonObject[],
    params: ScopedParams = {},
    options: CallOptions = {}
  ): Promise<EntityItem[]> {
    return this.send<EntityItem[]>(
      "PUT",
      "/entities.{content_type}",
      this.pathOf(params),
      { config_id: params.configId },
      items,
      options
    );
  }

  /** `GET /features.{content_type}` - supported features per language. */
  async getFeatures(params: FeatureParams = {}, options: CallOptions = {}): Promise<Feature[]> {
    return this.send<Feature[]>(
      "GET",
      "/features.{content_type}",
      this.pathOf(params),
      { language: params.language },
      undefined,
      options
    );
  }

  /** `DELETE /phrases.{content_type}` - remove sentiment-bearing phrases. */
  async deletePhrases(
    items: readonly string[],
    params: ScopedParams = {},
    options: CallOptions = {}
  ): Promise<PhraseItem[]> {
    return this.send<PhraseItem[]>(
      "DELETE",
      "/phrases.{content_type}",
      this.pathOf(params),
      { config_id: params.configId },
      items,
      options
    );
  }

  /** `GET /phrases.{content_type}` - retrieve sentiment-bearing phrases. */
  async getPhrases(params: ScopedParams = {}, options: CallOptions = {}): Promise<PhraseItem[]> {
    return this.send<PhraseItem[]>(
      "GET",
      "/phrases.{content_type}",
      this.pathOf(params),
      { config_id: params.configId },
      undefined,
      options
    );
  }

  /** `POST /phrases.{content_type}` - add sentiment-bearing phrases. */
  async addPhrases(
    items: readonly JsonObject[],
    params: ScopedParams = {},
    options: CallOptions = {}
  ): Promise<PhraseItem[]> {
    return this.send<PhraseItem[]>(
      "POST",
      "/phrases.{content_type}",
      this.pathOf(params),
      { config_id: params.configId },
      items,
      options
    );
  }

  /** `PUT /phrases.{content_type}` - update sentiment-bearing phrases by id. */
  async updatePhrases(
    items: readonly JsonObject[],
    params: ScopedParams = {},
    options: CallOptions = {}
  ): Promise<PhraseItem[]> {
    return this.send<PhraseItem[]>(
      "PUT",
      "/phrases.{content_type}",
      this.pathOf(params),
      { config_id: params.configId },
      items,
      options
    );
  }

  /** `DELETE /queries.{content_type}` - remove queries by id. */
  async deleteQueries(
    items: readonly string[],
    params: ScopedParams = {},
    options: CallOptions = {}
  ): Promise<QueryItem[]> {
    return this.send<QueryItem[]>(
      "DELETE",
      "/queries.{content_type}",
      this.pathOf(params),
      { config_id: params.configId },
      items,
      options
    );
  }

  /** `GET /queries.{content_type}` - retrieve queries. */
  async getQueries(params: ScopedParams = {}, options: CallOptions = {}): Promise<QueryItem[]> {
    return this.send<QueryItem[]>(
      "GET",
      "/queries.{content_type}",
      this.pathOf(params),
      { config_id: params.configId },
      undefined,
      options
    );
  }

  /** `POST /queries.{content_type}` - add queries. */
  async addQueries(
    items: readonly JsonObject[],
    params: ScopedParams = {},
    options: CallOptions = {}
  ): Promise<QueryItem[]> {
    return this.send<QueryItem[]>(
      "POST",
      "/queries.{content_type}",
      this.pathOf(params),
      { config_id: params.configId },
      items,
      options
    );
  }

  /** `PUT /queries.{content_type}` - update queries by id. */
  async updateQueries(
    items: readonly JsonObject[],
    params: ScopedParams = {},
    options: CallOptions = {}
  ): Promise<QueryItem[]> {
    return this.send<QueryItem[]>(
      "PUT",
      "/queries.{content_type}",
      this.pathOf(params),
      { config_id: params.configId },
      items,
      options
    );
  }

  /** `GET /statistics.{content_type}` - usage statistics for a timeframe. */
  async getStatistic(params: StatisticParams = {}, options: CallOptions = {}): Promise<Statistic> {
    return this.send<Statistic>(
      "GET",
      "/statistics.{content_type}",
      this.pathOf(params),
      { config_id: params.configId, interval: params.interval },
      undefined,
      options
    );
  }

  /** `GET /status.{content_type}` - API status information. */
  async getStatus(params: TypeParams = {}, options: CallOptions = {}): Promise<Status> {
    return this.send<Status>("GET", "/status.{content_type}", this.pathOf(params), {}, undefined, options);
  }

  /** `GET /subscription.{content_type}` - subscription details. */
  async getSubscription(params: TypeParams = {}, options: CallOptions = {}): Promise<Subscription> {
    return this.send<Subscription>(
      "GET",
      "/subscription.{content_type}",
      this.pathOf(params),
      {},
      undefined,
      options
    );
  }

  /** `DELETE /taxonomy.{content_type}` - remove taxonomy nodes by id. */
  async deleteTaxonomy(
    items: readonly string[],
    params: ScopedParams = {},
    options: CallOptions = {}
  ): Promise<TaxonomyNode[]> {
    return this.send<TaxonomyNode[]>(
      "DELETE",
      "/taxonomy.{content_type}",
      this.pathOf(params),
      { config_id: params.configId },
      items,
      options
    );
  }

  /** `GET /taxonomy.{content_type}` - retrieve taxonomy. */
  async getTaxonomy(params: ScopedParams = {}, options: CallOptions = {}): Promise<TaxonomyNode[]> {
    return this.send<TaxonomyNode[]>(
      "GET",
      "/taxonomy.{content_type}",
      this.pathOf(params),
      { config_id: params.configId },
      undefined,
      options
    );
  }

  /** `POST /taxonomy.{content_type}` - add taxonomy nodes. */
  async addTaxonomy(
    items: readonly JsonObject[],
    params: ScopedParams = {},
    options: CallOptions = {}
  ): Promise<TaxonomyNode[]> {
    return this.send<TaxonomyNode[]>(
      "POST",
      "/taxonomy.{content_type}",
      this.pathOf(params),
      { config_id: params.configId },
      items,
      options
    );
  }

  /** `PUT /taxonomy.{content_type}` - update taxonomy nodes by id. */
  async updateTaxonomy(
    items: readonly JsonObject[],
    params: ScopedParams = {},
    options: CallOptions = {}
  ): Promise<TaxonomyNode[]> {
    return this.send<TaxonomyNode[]>(
      "PUT",
      "/taxonomy.{content_type}",
      this.pathOf(params),
      { config_id: params.configId },
      items,
      options
    );
  }

  private async send<T>(
    method: string,
    template: string,
    pathParams: Readonly<Record<string, string>>,
    query: Readonly<Record<string, QueryValue>>,
    body: unknown,
    options: CallOptions
  ): Promise<T> {
    const url = this.buildUrl(template, pathParams, query);
    const payload = body === undefined ? undefined : JSON.stringify(sanitizePayload(body));
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(key, value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.headers.get("Content-Type"));
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await this.backoff.wait(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await this.backoff.wait(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw this.sanitizeError(error, method, template);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError !== null) {
      throw this.sanitizeError(lastError, method, template);
    }
    throw new Error(`Request failed: ${method} ${template}`);
  }

  private sanitizeError(error: unknown, method: string, template: string): Error {
    const raw = error instanceof Error ? error.message : "";
    const message = redactSecrets(raw, [this.apiKey, this.apiSecret]);
    return new Error(redactSecrets(`Request failed: ${method} ${template} - ${message}`, [this.apiKey, this.apiSecret]));
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new SemantriaClient(options)`. */
export function createClient(options: ClientOptions = {}): SemantriaClient {
  return new SemantriaClient(options);
}
