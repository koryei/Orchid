/**
 * Zero-dependency TypeScript SDK for the Google Cloud Healthcare API (v1beta1).
 *
 * Only Web Standards are used (`fetch`, `URL`, `Headers`, `AbortController`), so
 * the same code runs in browsers, Bun, Deno and Node 18+ without polyfills.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type JsonObject = { readonly [key: string]: Json };

/** A JSON request body as produced by the MCP Zod schemas. */
export type RequestBody = { readonly [key: string]: unknown };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type QueryValue = string | number | boolean | undefined | null | readonly (string | number)[];

export type QueryParams = { readonly [key: string]: QueryValue };

export type PathParams = { readonly [key: string]: string };

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

/** Query parameters that every Cloud Healthcare API operation accepts. */
export interface StandardQuery {
  readonly "$.xgafv"?: "1" | "2";
  readonly access_token?: string;
  readonly alt?: "json" | "media" | "proto";
  readonly callback?: string;
  readonly fields?: string;
  readonly key?: string;
  readonly oauth_token?: string;
  readonly prettyPrint?: boolean;
  readonly quotaUser?: string;
  readonly uploadType?: string;
  readonly upload_protocol?: string;
  readonly [key: string]: QueryValue;
}

/** Per-operation query parameters merged with the Cloud Healthcare standard query parameters. */
export type Opts<T> = T & StandardQuery;

export interface RequestOptions {
  readonly query?: QueryParams;
  readonly body?: unknown;
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
}

/** Context handed to a {@link TokenRefresher} when an access token is rejected. */
export interface RefreshContext {
  readonly token?: string;
  readonly status: number;
  readonly attempt: number;
}

/** Obtains a fresh OAuth access token, shared by all concurrent 401 responses. */
export type TokenRefresher = (context: RefreshContext) => Promise<string> | string;

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly apiKey?: string;
  readonly token?: string;
  readonly refreshToken?: TokenRefresher;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [key: string]: string };
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
  readonly maxDelayMs?: number;
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: Json;

  constructor(message: string, status: number, body: Json) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Envelope for a long-running operation. */
export type OperationResult = JsonObject & {
  readonly name?: string;
  readonly done?: boolean;
  readonly metadata?: JsonObject;
  readonly response?: JsonObject;
  readonly error?: Status;
};

/** Google RPC status. */
export type Status = JsonObject & {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly Json[];
};

/** Arbitrary HTTP payload used by FHIR and DICOMweb calls. */
export type HttpBody = JsonObject & {
  readonly contentType?: string;
  readonly data?: string;
};

/** An HL7v2 message. */
export type Message = JsonObject & {
  readonly name?: string;
  readonly data?: string;
  readonly messageType?: string;
  readonly sendFacility?: string;
  readonly createTime?: string;
  readonly labels?: JsonObject;
  readonly patientIds?: readonly Json[];
};

/** An IAM policy document. */
export type Policy = JsonObject & {
  readonly version?: number;
  readonly etag?: string;
  readonly bindings?: readonly Json[];
};

/** A consent resource revision. */
export type ConsentResource = JsonObject & {
  readonly name?: string;
  readonly state?: string;
  readonly userId?: string;
  readonly revisionId?: string;
  readonly expireTime?: string;
};

/** A paginated collection response. */
export type ListResponse = JsonObject & {
  readonly nextPageToken?: string;
};

/** Result of a consent data-access check. */
export type CheckDataAccessResult = JsonObject & {
  readonly consented?: boolean;
  readonly consentDetails?: JsonObject;
};

/** Storage information for a DICOM resource. */
export type StorageInfo = JsonObject & {
  readonly blobStorageInfo?: JsonObject;
  readonly structuredStorageInfo?: JsonObject;
};

const BASE = "https://healthcare.googleapis.com";
const V = "/v1beta1";

/** Every Cloud Healthcare operation id shares this prefix. */
const OP = "healthcare.projects.locations.";

const METHODS: readonly HttpMethod[] = ["GET", "POST", "PUT", "PATCH", "DELETE"];

/** `[method index, path after /v1beta1, operation id after OP]`. */
type Row = readonly [number, string, string];

const ROWS: readonly Row[] = [
  [1, "/{consentStore}:checkDataAccess", "datasets.consentStores.checkDataAccess"],
  [1, "/{consentStore}:evaluateUserConsents", "datasets.consentStores.evaluateUserConsents"],
  [1, "/{consentStore}:queryAccessibleData", "datasets.consentStores.queryAccessibleData"],
  [4, "/{name}", "datasets.hl7V2Stores.messages.delete"],
  [0, "/{name}", "datasets.operations.get"],
  [3, "/{name}", "datasets.hl7V2Stores.messages.patch"],
  [2, "/{name}", "datasets.fhirStores.fhir.update"],
  [0, "/{name}/$consent-enforcement-status", "datasets.fhirStores.fhir.Patient-consent-enforcement-status"],
  [0, "/{name}/$everything", "datasets.fhirStores.fhir.Patient-everything"],
  [4, "/{name}/$purge", "datasets.fhirStores.fhir.Resource-purge"],
  [0, "/{name}/$translate", "datasets.fhirStores.fhir.ConceptMap-translate"],
  [0, "/{name}/_history", "datasets.fhirStores.fhir.history"],
  [0, "/{name}/fhir/metadata", "datasets.fhirStores.fhir.capabilities"],
  [0, "/{name}/locations", "list"],
  [0, "/{name}/operations", "datasets.operations.list"],
  [1, "/{name}:activate", "datasets.consentStores.consents.activate"],
  [1, "/{name}:applyAdminConsents", "datasets.fhirStores.applyAdminConsents"],
  [1, "/{name}:applyConsents", "datasets.fhirStores.applyConsents"],
  [1, "/{name}:archive", "datasets.consentStores.userDataMappings.archive"],
  [1, "/{name}:cancel", "datasets.operations.cancel"],
  [1, "/{name}:configureSearch", "datasets.fhirStores.configureSearch"],
  [4, "/{name}:deleteRevision", "datasets.consentStores.consents.deleteRevision"],
  [1, "/{name}:evaluate", "datasets.annotationStores.evaluate"],
  [0, "/{name}:explainDataAccess", "datasets.fhirStores.explainDataAccess"],
  [1, "/{name}:export", "datasets.hl7V2Stores.export"],
  [0, "/{name}:getDICOMStoreMetrics", "datasets.dicomStores.getDICOMStoreMetrics"],
  [0, "/{name}:getFHIRStoreMetrics", "datasets.fhirStores.getFHIRStoreMetrics"],
  [0, "/{name}:getHL7v2StoreMetrics", "datasets.hl7V2Stores.getHL7v2StoreMetrics"],
  [1, "/{name}:import", "datasets.hl7V2Stores.import"],
  [0, "/{name}:listRevisions", "datasets.consentStores.consents.listRevisions"],
  [1, "/{name}:reject", "datasets.consentStores.consents.reject"],
  [1, "/{name}:revoke", "datasets.consentStores.consents.revoke"],
  [1, "/{name}:rollback", "datasets.fhirStores.rollback"],
  [1, "/{nlpService}:analyzeEntities", "services.nlp.analyzeEntities"],
  [0, "/{parent}/annotationStores", "datasets.annotationStores.list"],
  [1, "/{parent}/annotationStores", "datasets.annotationStores.create"],
  [0, "/{parent}/annotations", "datasets.annotationStores.annotations.list"],
  [1, "/{parent}/annotations", "datasets.annotationStores.annotations.create"],
  [0, "/{parent}/attributeDefinitions", "datasets.consentStores.attributeDefinitions.list"],
  [1, "/{parent}/attributeDefinitions", "datasets.consentStores.attributeDefinitions.create"],
  [0, "/{parent}/consentArtifacts", "datasets.consentStores.consentArtifacts.list"],
  [1, "/{parent}/consentArtifacts", "datasets.consentStores.consentArtifacts.create"],
  [0, "/{parent}/consentStores", "datasets.consentStores.list"],
  [1, "/{parent}/consentStores", "datasets.consentStores.create"],
  [0, "/{parent}/consents", "datasets.consentStores.consents.list"],
  [1, "/{parent}/consents", "datasets.consentStores.consents.create"],
  [0, "/{parent}/datasets", "datasets.list"],
  [1, "/{parent}/datasets", "datasets.create"],
  [0, "/{parent}/dicomStores", "datasets.dicomStores.list"],
  [1, "/{parent}/dicomStores", "datasets.dicomStores.create"],
  [4, "/{parent}/dicomWeb/{dicomWebPath}", "datasets.dicomStores.studies.series.instances.delete"],
  [0, "/{parent}/dicomWeb/{dicomWebPath}", "datasets.dicomStores.studies.series.instances.frames.retrieveRendered"],
  [1, "/{parent}/dicomWeb/{dicomWebPath}", "datasets.dicomStores.dicomWeb.storeInstances"],
  [1, "/{parent}/fhir", "datasets.fhirStores.fhir.executeBundle"],
  [0, "/{parent}/fhir/$references", "datasets.fhirStores.fhir.Resource-incoming-references"],
  [0, "/{parent}/fhir/ConceptMap/$translate", "datasets.fhirStores.fhir.ConceptMap-search-translate"],
  [0, "/{parent}/fhir/Observation/$lastn", "datasets.fhirStores.fhir.Observation-lastn"],
  [1, "/{parent}/fhir/_search", "datasets.fhirStores.fhir.search"],
  [1, "/{parent}/fhir/{resourceType}/_search", "datasets.fhirStores.fhir.search-type"],
  [4, "/{parent}/fhir/{type}", "datasets.fhirStores.fhir.conditionalDelete"],
  [3, "/{parent}/fhir/{type}", "datasets.fhirStores.fhir.conditionalPatch"],
  [1, "/{parent}/fhir/{type}", "datasets.fhirStores.fhir.create"],
  [2, "/{parent}/fhir/{type}", "datasets.fhirStores.fhir.conditionalUpdate"],
  [1, "/{parent}/fhir/{type}/$validate", "datasets.fhirStores.fhir.Resource-validate"],
  [0, "/{parent}/fhirStores", "datasets.fhirStores.list"],
  [1, "/{parent}/fhirStores", "datasets.fhirStores.create"],
  [0, "/{parent}/hl7V2Stores", "datasets.hl7V2Stores.list"],
  [1, "/{parent}/hl7V2Stores", "datasets.hl7V2Stores.create"],
  [0, "/{parent}/messages", "datasets.hl7V2Stores.messages.list"],
  [1, "/{parent}/messages", "datasets.hl7V2Stores.messages.create"],
  [0, "/{parent}/messages:batchGet", "datasets.hl7V2Stores.messages.batchGet"],
  [1, "/{parent}/messages:ingest", "datasets.hl7V2Stores.messages.ingest"],
  [0, "/{parent}/userDataMappings", "datasets.consentStores.userDataMappings.list"],
  [1, "/{parent}/userDataMappings", "datasets.consentStores.userDataMappings.create"],
  [0, "/{resource}:getIamPolicy", "datasets.hl7V2Stores.getIamPolicy"],
  [0, "/{resource}:getStorageInfo", "datasets.dicomStores.dicomWeb.studies.series.instances.getStorageInfo"],
  [1, "/{resource}:setBlobStorageSettings", "datasets.dicomStores.dicomWeb.studies.setBlobStorageSettings"],
  [1, "/{resource}:setIamPolicy", "datasets.hl7V2Stores.setIamPolicy"],
  [1, "/{resource}:testIamPermissions", "datasets.hl7V2Stores.testIamPermissions"],
  [0, "/{series}:getSeriesMetrics", "datasets.dicomStores.dicomWeb.studies.series.getSeriesMetrics"],
  [1, "/{sourceDataset}:deidentify", "datasets.deidentify"],
  [1, "/{sourceStore}:deidentify", "datasets.fhirStores.deidentify"],
  [0, "/{study}:getStudyMetrics", "datasets.dicomStores.dicomWeb.studies.getStudyMetrics"],
];

export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, id]) => ({
  method: METHODS[method] as HttpMethod,
  path: V + path,
  operationId: OP + id,
}));

export function findEndpoint(method: string, path: string): EndpointSpec | undefined {
  return SDK_ENDPOINTS.find(
    (endpoint) => endpoint.method === method.toUpperCase() && endpoint.path === path
  );
}

/**
 * Parses an HTTP `Retry-After` header (delta-seconds or HTTP-date) into
 * milliseconds. Returns `null` when the header is absent or unparseable.
 */
export function parseRetryAfter(value: string | null): number | null {
  if (value === null) return null;
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.round(seconds * 1000);
  const timestamp = Date.parse(trimmed);
  if (!Number.isNaN(timestamp)) return Math.max(0, timestamp - Date.now());
  return null;
}

const RETRYABLE = [429, 500, 502, 503, 504];
const UNSAFE_HEADER = /[\r\n\0]/;
const UNSAFE_PATH = /[\r\n\0\\]/;
const MAX_DELAY = 2_000;

/** Deepest JSON document accepted; deeper payloads are rejected (stack safety). */
const MAX_DEPTH = 64;

/** Keys that would pollute an object prototype if copied into a plain object. */
const UNSAFE_KEY = new Set(["__proto__", "constructor", "prototype"]);

/** Secret-looking query pairs are redacted from error messages. */
const SECRET_QUERY = /\b(access_token|oauth_token|id_token|refresh_token|api_key|key)=[^&\s"']+/gi;

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_HEADER.test(value)) throw new Error(`Unsafe characters in header ${name}`);
  return value;
}

function assertSafeKey(key: string): string {
  if (UNSAFE_KEY.has(key)) throw new Error(`Unsafe object key: ${key}`);
  if (UNSAFE_HEADER.test(key)) throw new Error("Unsafe characters in object key");
  return key;
}

function scanJson(value: unknown, depth: number, path: WeakSet<object>): void {
  if (depth > MAX_DEPTH) throw new Error(`JSON nesting exceeds ${MAX_DEPTH} levels`);
  if (typeof value === "number" && !Number.isFinite(value)) {
    throw new Error("JSON contains a non-finite number");
  }
  if (value === null || typeof value !== "object") return;
  const record = value as Record<string, unknown>;
  if (path.has(record)) throw new Error("JSON contains a cycle");
  if (!Array.isArray(value)) {
    for (const key of Object.keys(record)) assertSafeKey(key);
  }
  path.add(record);
  for (const item of Object.values(record)) scanJson(item, depth + 1, path);
  path.delete(record);
}

/**
 * Rejects cyclic, over-deep or prototype-polluting JSON before it is
 * serialised, so hostile bodies cannot exhaust the stack or the heap.
 */
export function assertSafeJson(value: unknown): void {
  scanJson(value, 0, new WeakSet<object>());
}

function mergeHeaders(
  ...sources: ReadonlyArray<{ readonly [key: string]: string }>
): { [key: string]: string } {
  const merged: { [key: string]: string } = {};
  for (const source of sources) {
    for (const [key, value] of Object.entries(source)) {
      assertSafeKey(key);
      merged[key] = assertSafeHeader(key, value);
    }
  }
  return merged;
}

function safeQueryValue(value: string | number | boolean): string {
  const text = String(value);
  if (UNSAFE_HEADER.test(text)) throw new Error("Unsafe characters in query parameter");
  return text;
}

function redact(message: string, secrets: readonly (string | undefined)[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length > 0) out = out.split(secret).join("[redacted]");
  }
  return out.replace(SECRET_QUERY, "$1=[redacted]");
}

function encodePathValue(value: string): string {
  if (value.length === 0) throw new Error("Empty path parameter");
  if (UNSAFE_PATH.test(value)) throw new Error("Unsafe characters in path parameter");
  const encoded: string[] = [];
  for (const segment of value.split("/")) {
    if (segment.length === 0) throw new Error("Empty path segment");
    if (segment === "." || segment === "..") throw new Error("Path traversal in path parameter");
    encoded.push(encodeURIComponent(segment));
  }
  return encoded.join("/");
}

function parseBody(text: string): Json {
  if (text.length === 0) return null;
  try {
    return JSON.parse(text) as Json;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function abortError(): Error {
  const error = new Error("The operation was aborted");
  error.name = "AbortError";
  return error;
}

export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams: PathParams = {},
  query?: QueryParams
): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return encodePathValue(value);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${prefix}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
  if (url.origin !== base.origin) throw new Error("Resolved URL escaped the configured origin");
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      assertSafeKey(key);
      if (value === undefined || value === null) continue;
      if (typeof value === "object") {
        for (const item of value) url.searchParams.append(key, safeQueryValue(item));
      } else {
        url.searchParams.set(key, safeQueryValue(value));
      }
    }
  }
  return url;
}

interface Attempt {
  readonly ok: boolean;
  readonly status: number;
  readonly text: string;
  readonly retryAfter: string | null;
  readonly error?: Error;
}

export class HealthcareClient {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly refreshToken: TokenRefresher | undefined;
  private token: string | undefined;
  private pendingRefresh: Promise<string> | null = null;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? BASE;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 30_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;
    this.maxDelayMs = config.maxDelayMs ?? MAX_DELAY;
    this.refreshToken = config.refreshToken;
    this.token = config.token === undefined ? undefined : assertSafeHeader("Authorization", config.token);
    this.defaultHeaders = mergeHeaders(
      { Accept: "application/json" },
      config.headers ?? {},
      config.apiKey ? { "X-Goog-Api-Key": config.apiKey } : {}
    );
  }

  /** The access token currently used for requests, if any. */
  get accessToken(): string | undefined {
    return this.token;
  }

  /** Refreshes the access token at most once for all concurrent callers. */
  private startRefresh(context: RefreshContext): Promise<string> {
    if (this.pendingRefresh) return this.pendingRefresh;
    const refresher = this.refreshToken;
    if (!refresher) return Promise.reject(new Error("No token refresher configured"));
    let pending: Promise<string> | null = null;
    pending = Promise.resolve()
      .then(() => refresher(context))
      .then((next) => {
        if (typeof next !== "string" || next.length === 0) throw new Error("Token refresher returned an empty token");
        this.token = assertSafeHeader("Authorization", next);
        return next;
      })
      .finally(() => {
        if (this.pendingRefresh === pending) this.pendingRefresh = null;
      });
    this.pendingRefresh = pending;
    return pending;
  }

  private retryDelay(retryAfter: string | null, attempt: number): number {
    const parsed = parseRetryAfter(retryAfter);
    if (parsed !== null) return Math.min(parsed, this.maxDelayMs);
    return Math.min(this.baseDelayMs * 2 ** attempt, this.maxDelayMs);
  }

  private async attemptOnce(
    method: HttpMethod,
    url: string,
    options: RequestOptions | undefined,
    callerSignal: AbortSignal | undefined
  ): Promise<Attempt> {
    const headers = new Headers(this.defaultHeaders);
    if (this.token) headers.set("Authorization", `Bearer ${this.token}`);
    for (const [key, value] of Object.entries(mergeHeaders(options?.headers ?? {}))) {
      headers.set(key, value);
    }
    let body: string | undefined;
    if (options?.body !== undefined) {
      assertSafeJson(options.body);
      headers.set("Content-Type", "application/json");
      body = JSON.stringify(options.body);
    }
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, this.timeoutMs);
    const onAbort = (): void => controller.abort();
    if (callerSignal) {
      if (callerSignal.aborted) controller.abort();
      else callerSignal.addEventListener("abort", onAbort, { once: true });
    }
    try {
      const response = await this.fetchImpl(url, { method, headers, body, signal: controller.signal });
      const text = await response.text();
      return {
        ok: response.ok,
        status: response.status,
        text,
        retryAfter: response.headers.get("retry-after"),
      };
    } catch (error) {
      if (timedOut) {
        const timeout = new Error(`Request timed out after ${this.timeoutMs}ms`);
        timeout.name = "TimeoutError";
        return { ok: false, status: 0, text: "", retryAfter: null, error: timeout };
      }
      return {
        ok: false,
        status: 0,
        text: "",
        retryAfter: null,
        error: error instanceof Error ? error : new Error(String(error)),
      };
    } finally {
      clearTimeout(timer);
      callerSignal?.removeEventListener("abort", onAbort);
    }
  }

  private async send<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams: PathParams,
    options?: RequestOptions
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, options?.query).toString();
    const callerSignal = options?.signal;
    const tokenUsed = this.token;
    let refreshed = false;
    let attempt = 0;
    for (;;) {
      if (callerSignal?.aborted) throw abortError();
      const result = await this.attemptOnce(method, url, options, callerSignal);
      if (result.error === undefined) {
        if (result.ok) return parseBody(result.text) as T;
        if (result.status === 401 && this.refreshToken && !refreshed) {
          refreshed = true;
          if (this.token === tokenUsed || this.token === undefined) {
            await this.startRefresh({ token: tokenUsed, status: 401, attempt });
          }
          attempt += 1;
          continue;
        }
        if (RETRYABLE.includes(result.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(result.retryAfter, attempt));
          attempt += 1;
          continue;
        }
        const body = parseBody(result.text);
        const detail =
          typeof body === "object" && body !== null && "error" in body
            ? JSON.stringify((body as JsonObject).error).slice(0, 200)
            : "";
        throw new ApiError(
          redact(`HTTP ${result.status}${detail ? `: ${detail}` : ""}`, [tokenUsed, this.token]),
          result.status,
          body
        );
      }
      if (callerSignal?.aborted) throw abortError();
      if (attempt >= this.maxRetries) {
        const message = redact(result.error.message, [tokenUsed, this.token]);
        throw message === result.error.message ? result.error : new Error(message);
      }
      await sleep(this.retryDelay(null, attempt));
      attempt += 1;
    }
  }

  /**
   * Dispatches any declared endpoint by its `operationId` suffix, e.g.
   * `call("datasets.list", { parent }, { query: { pageSize: 5 } })`.
   */
  call<T = Json>(id: string, pathParams: PathParams = {}, options?: RequestOptions): Promise<T> {
    const endpoint = SDK_ENDPOINTS.find((candidate) => candidate.operationId === OP + id);
    if (!endpoint) return Promise.reject(new Error(`Unknown operation: ${id}`));
    return this.send<T>(endpoint.method, endpoint.path, pathParams, options);
  }

  datasetsList(parent: string, opts: Opts<{ pageSize?: number; pageToken?: string }> = {}): Promise<ListResponse> {
    return this.call("datasets.list", { parent }, { query: opts });
  }

  datasetsCreate(parent: string, body: RequestBody, opts: Opts<{ datasetId?: string }> = {}): Promise<OperationResult> {
    return this.call("datasets.create", { parent }, { body, query: opts });
  }

  locationsList(
    name: string,
    opts: Opts<{ filter?: string; pageSize?: number; pageToken?: string }> = {}
  ): Promise<ListResponse> {
    return this.call("list", { name }, { query: opts });
  }

  operationsGet(name: string, opts: Opts<{ view?: string }> = {}): Promise<OperationResult> {
    return this.call("datasets.operations.get", { name }, { query: opts });
  }

  messagesDelete(name: string, std: StandardQuery = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("datasets.hl7V2Stores.messages.delete", { name }, { ...options, query: { ...std, ...options.query } });
  }

  fhirExecuteBundle(parent: string, body: RequestBody, std: StandardQuery = {}): Promise<HttpBody> {
    return this.call("datasets.fhirStores.fhir.executeBundle", { parent }, { body, query: std });
  }

  fhirCapabilities(name: string, std: StandardQuery = {}): Promise<HttpBody> {
    return this.call("datasets.fhirStores.fhir.capabilities", { name }, { query: std });
  }

  fhirStoresCreate(parent: string, body: RequestBody, opts: Opts<{ fhirStoreId?: string }> = {}): Promise<JsonObject> {
    return this.call("datasets.fhirStores.create", { parent }, { body, query: opts });
  }

  hl7V2StoresGetMetrics(name: string, std: StandardQuery = {}): Promise<JsonObject> {
    return this.call("datasets.hl7V2Stores.getHL7v2StoreMetrics", { name }, { query: std });
  }

  dicomStoresGetMetrics(name: string, std: StandardQuery = {}): Promise<JsonObject> {
    return this.call("datasets.dicomStores.getDICOMStoreMetrics", { name }, { query: std });
  }

  dicomWebStoreInstances(
    parent: string,
    dicomWebPath: string,
    body: RequestBody,
    std: StandardQuery = {}
  ): Promise<HttpBody> {
    return this.call("datasets.dicomStores.dicomWeb.storeInstances", { parent, dicomWebPath }, { body, query: std });
  }

  messagesBatchGet(parent: string, opts: Opts<{ ids?: readonly string[]; view?: string }> = {}): Promise<JsonObject> {
    return this.call("datasets.hl7V2Stores.messages.batchGet", { parent }, { query: opts });
  }

  iamGetPolicy(resource: string, opts: Opts<{ "options.requestedPolicyVersion"?: number }> = {}): Promise<Policy> {
    return this.call("datasets.hl7V2Stores.getIamPolicy", { resource }, { query: opts });
  }

  consentsDeleteRevision(name: string, std: StandardQuery = {}): Promise<JsonObject> {
    return this.call("datasets.consentStores.consents.deleteRevision", { name }, { query: std });
  }

  consentsActivate(name: string, body: RequestBody, std: StandardQuery = {}): Promise<ConsentResource> {
    return this.call("datasets.consentStores.consents.activate", { name }, { body, query: std });
  }

  consentStoresCheckDataAccess(
    consentStore: string,
    body: RequestBody,
    std: StandardQuery = {}
  ): Promise<CheckDataAccessResult> {
    return this.call("datasets.consentStores.checkDataAccess", { consentStore }, { body, query: std });
  }
}

export function createClient(config: ClientConfig = {}): HealthcareClient {
  return new HealthcareClient(config);
}
