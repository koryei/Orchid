/**
 * Zero-dependency TypeScript SDK for the Semantria Text & Sentiment Analysis API
 * (`apisguru-apis-semantria.com-4.0-swagger`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is described once in the `ROWS` table below and the request
 * methods are generated from it, which keeps the minified bundle tiny.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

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

/**
 * Operation table: `METHOD path operationId`, where a trailing `!` marks an
 * operation that takes a request body as its first argument.
 */
const ROWS: readonly string[] = [
  "DELETE /blacklist.{content_type} deleteBlacklistItems!",
  "GET /blacklist.{content_type} getBlacklist",
  "POST /blacklist.{content_type} addBlacklist!",
  "PUT /blacklist.{content_type} updateBlacklist!",
  "DELETE /categories.{content_type} deleteCategories!",
  "GET /categories.{content_type} getCategories",
  "POST /categories.{content_type} addCategories!",
  "PUT /categories.{content_type} updateCategories!",
  "POST /collection.{content_type} queueCollection!",
  "GET /collection/processed.{content_type} retrieveProcessedCollections",
  "DELETE /collection/{collection_id}.{content_type} cancelCollection",
  "GET /collection/{collection_id}.{content_type} receiveCollectionAnalyticData",
  "DELETE /configurations.{content_type} deleteConfigurations!",
  "GET /configurations.{content_type} getConfigurations",
  "POST /configurations.{content_type} addConfigurations!",
  "PUT /configurations.{content_type} updateConfigurations!",
  "POST /document.{content_type} queueDocument!",
  "POST /document/batch.{content_type} queueBatchOfDocuments!",
  "GET /document/processed.{content_type} retrieveProcessedDocuments",
  "DELETE /document/{document_id}.{content_type} cancelDocument",
  "GET /document/{document_id}.{content_type} receiveDocumentAnalyticData",
  "DELETE /entities.{content_type} deleteEntities",
  "GET /entities.{content_type} getEntities",
  "POST /entities.{content_type} addEntities!",
  "PUT /entities.{content_type} updateEntities!",
  "GET /features.{content_type} getFeatures",
  "DELETE /phrases.{content_type} deletePhrases!",
  "GET /phrases.{content_type} getPhrases",
  "POST /phrases.{content_type} addPhrases!",
  "PUT /phrases.{content_type} updatePhrases!",
  "DELETE /queries.{content_type} deleteQueries!",
  "GET /queries.{content_type} getQueries",
  "POST /queries.{content_type} addQueries!",
  "PUT /queries.{content_type} updateQueries!",
  "GET /statistics.{content_type} getStatistic",
  "GET /status.{content_type} getStatus",
  "GET /subscription.{content_type} getSubscription",
  "DELETE /taxonomy.{content_type} deleteTaxonomy!",
  "GET /taxonomy.{content_type} getTaxonomy",
  "POST /taxonomy.{content_type} addTaxonomy!",
  "PUT /taxonomy.{content_type} updateTaxonomy!",
];

const PLACEHOLDER = /\{(\w+)\}/g;
const TYPE_PARAM = "{content_type}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map((row) => {
  const [method = "", path = "", marker = ""] = row.split(" ");
  return { method, path, operationId: marker.replace("!", "") };
});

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
const MAX_RETRY_AFTER_MS = 2_000;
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

/** True when the caller's signal has already fired. Not narrowed by the compiler. */
function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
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

/** Shape of a generated request method. */
type RowMethod = (this: SemantriaClient, ...args: unknown[]) => Promise<unknown>;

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
    const path = template.replace(PLACEHOLDER, (_match: string, key: string) =>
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

  static {
    const proto = SemantriaClient.prototype as unknown as Record<string, RowMethod>;
    for (const row of ROWS) {
      const [method = "", template = "", marker = ""] = row.split(" ");
      const hasBody = marker.endsWith("!");
      const idToken = (template.match(PLACEHOLDER) ?? []).find((token) => token !== TYPE_PARAM);
      proto[marker.replace("!", "")] = function (this: SemantriaClient, ...args: unknown[]): Promise<unknown> {
        let index = 0;
        const idValue = idToken === undefined ? undefined : String(args[index++] ?? "");
        const body = hasBody ? args[index++] : undefined;
        const params = (args[index] ?? {}) as ScopedParams & StatisticParams & FeatureParams;
        const options = (args[index + 1] ?? {}) as CallOptions;
        const pathParams: Record<string, string> = { content_type: params.contentType ?? this.contentType };
        if (idToken !== undefined) {
          pathParams[idToken.slice(1, -1)] = idValue ?? "";
        }
        return this.send(
          method,
          template,
          pathParams,
          { config_id: params.configId, interval: params.interval, language: params.language },
          body,
          options
        );
      };
    }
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
    const signal = options.signal;
    if (isAborted(signal)) {
      throw this.sanitizeError(new Error("aborted by caller"), method, template);
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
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
        if (isAborted(signal)) {
          throw this.sanitizeError(error, method, template);
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await this.backoff.wait(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw this.sanitizeError(error, method, template);
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError !== null) {
      throw this.sanitizeError(lastError, method, template);
    }
    throw new Error(`Request failed: ${method} ${template}`);
  }

  private sanitizeError(error: unknown, method: string, template: string): Error {
    const raw = error instanceof Error ? error.message : "";
    return new Error(redactSecrets(`Request failed: ${method} ${template} - ${raw}`, [this.apiKey, this.apiSecret]));
  }

  private retryDelay(response: Response, attempt: number): number {
    const header = response.headers.get("Retry-After");
    const seconds = Number(header ?? "0");
    if (header !== null && Number.isFinite(seconds) && seconds > 0) {
      return Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Request methods generated from the operation table (100% of the OpenAPI document). */
export interface SemantriaClient {
  deleteBlacklistItems(items: readonly string[], params?: ScopedParams, options?: CallOptions): Promise<BlacklistItem[]>;
  getBlacklist(params?: ScopedParams, options?: CallOptions): Promise<BlacklistItem[]>;
  addBlacklist(items: readonly JsonObject[], params?: ScopedParams, options?: CallOptions): Promise<BlacklistItem[]>;
  updateBlacklist(items: readonly JsonObject[], params?: ScopedParams, options?: CallOptions): Promise<BlacklistItem[]>;
  deleteCategories(items: readonly string[], params?: ScopedParams, options?: CallOptions): Promise<Category[]>;
  getCategories(params?: ScopedParams, options?: CallOptions): Promise<Category[]>;
  addCategories(items: readonly JsonObject[], params?: ScopedParams, options?: CallOptions): Promise<Category[]>;
  updateCategories(items: readonly JsonObject[], params?: ScopedParams, options?: CallOptions): Promise<Category[]>;
  queueCollection(
    collection: CollectionInput | readonly CollectionInput[],
    params?: ScopedParams,
    options?: CallOptions
  ): Promise<CollectionAnalyticData>;
  retrieveProcessedCollections(params?: ScopedParams, options?: CallOptions): Promise<CollectionAnalyticData[]>;
  cancelCollection(collectionId: string, params?: ScopedParams, options?: CallOptions): Promise<CollectionAnalyticData>;
  receiveCollectionAnalyticData(
    collectionId: string,
    params?: ScopedParams,
    options?: CallOptions
  ): Promise<CollectionAnalyticData>;
  deleteConfigurations(items: readonly string[], params?: TypeParams, options?: CallOptions): Promise<Configuration[]>;
  getConfigurations(params?: TypeParams, options?: CallOptions): Promise<Configuration[]>;
  addConfigurations(items: readonly JsonObject[], params?: TypeParams, options?: CallOptions): Promise<Configuration[]>;
  updateConfigurations(
    items: readonly JsonObject[],
    params?: TypeParams,
    options?: CallOptions
  ): Promise<Configuration[]>;
  queueDocument(
    document: DocumentInput | readonly DocumentInput[],
    params?: ScopedParams,
    options?: CallOptions
  ): Promise<DocumentAnalyticData>;
  queueBatchOfDocuments(
    documents: readonly DocumentInput[],
    params?: ScopedParams,
    options?: CallOptions
  ): Promise<DocumentAnalyticData>;
  retrieveProcessedDocuments(params?: ScopedParams, options?: CallOptions): Promise<DocumentAnalyticData[]>;
  cancelDocument(documentId: string, params?: ScopedParams, options?: CallOptions): Promise<DocumentAnalyticData>;
  receiveDocumentAnalyticData(
    documentId: string,
    params?: ScopedParams,
    options?: CallOptions
  ): Promise<DocumentAnalyticData>;
  deleteEntities(params?: TypeParams, options?: CallOptions): Promise<EntityItem[]>;
  getEntities(params?: ScopedParams, options?: CallOptions): Promise<EntityItem[]>;
  addEntities(items: readonly JsonObject[], params?: ScopedParams, options?: CallOptions): Promise<EntityItem[]>;
  updateEntities(items: readonly JsonObject[], params?: ScopedParams, options?: CallOptions): Promise<EntityItem[]>;
  getFeatures(params?: FeatureParams, options?: CallOptions): Promise<Feature[]>;
  deletePhrases(items: readonly string[], params?: ScopedParams, options?: CallOptions): Promise<PhraseItem[]>;
  getPhrases(params?: ScopedParams, options?: CallOptions): Promise<PhraseItem[]>;
  addPhrases(items: readonly JsonObject[], params?: ScopedParams, options?: CallOptions): Promise<PhraseItem[]>;
  updatePhrases(items: readonly JsonObject[], params?: ScopedParams, options?: CallOptions): Promise<PhraseItem[]>;
  deleteQueries(items: readonly string[], params?: ScopedParams, options?: CallOptions): Promise<QueryItem[]>;
  getQueries(params?: ScopedParams, options?: CallOptions): Promise<QueryItem[]>;
  addQueries(items: readonly JsonObject[], params?: ScopedParams, options?: CallOptions): Promise<QueryItem[]>;
  updateQueries(items: readonly JsonObject[], params?: ScopedParams, options?: CallOptions): Promise<QueryItem[]>;
  getStatistic(params?: StatisticParams, options?: CallOptions): Promise<Statistic>;
  getStatus(params?: TypeParams, options?: CallOptions): Promise<Status>;
  getSubscription(params?: TypeParams, options?: CallOptions): Promise<Subscription>;
  deleteTaxonomy(items: readonly string[], params?: ScopedParams, options?: CallOptions): Promise<TaxonomyNode[]>;
  getTaxonomy(params?: ScopedParams, options?: CallOptions): Promise<TaxonomyNode[]>;
  addTaxonomy(items: readonly JsonObject[], params?: ScopedParams, options?: CallOptions): Promise<TaxonomyNode[]>;
  updateTaxonomy(items: readonly JsonObject[], params?: ScopedParams, options?: CallOptions): Promise<TaxonomyNode[]>;
}

/** Convenience factory mirroring `new SemantriaClient(options)`. */
export function createClient(options: ClientOptions = {}): SemantriaClient {
  return new SemantriaClient(options);
}
