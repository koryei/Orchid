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

/**
 * Per-operation query parameters merged with the Cloud Healthcare standard
 * query parameters ({@link StandardQuery}).
 */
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

/**
 * Obtains a fresh OAuth access token. Called at most once per rejected request
 * and never concurrently: concurrent 401 responses share a single in-flight
 * refresh (single-flight), so a rotating refresh token is never redeemed twice.
 */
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

const DEFAULT_BASE_URL = "https://healthcare.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);
const UNSAFE_HEADER_CHARS = /[\r\n\0]/;
const UNSAFE_PATH_CHARS = /[\r\n\0\\]/;
const MAX_RETRY_DELAY_MS = 2_000;
const STANDARD_QUERY_NAMES: readonly string[] = [
  "$.xgafv",
  "access_token",
  "alt",
  "callback",
  "fields",
  "key",
  "oauth_token",
  "prettyPrint",
  "quotaUser",
  "uploadType",
  "upload_protocol",
];

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_HEADER_CHARS.test(value)) {
    throw new Error(`Unsafe characters in header ${name}`);
  }
  return value;
}

function encodePathValue(value: string): string {
  if (value.length === 0) throw new Error("Empty path parameter");
  if (UNSAFE_PATH_CHARS.test(value)) throw new Error("Unsafe characters in path parameter");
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

/**
 * Picks only the Cloud Healthcare standard query parameters out of a mixed
 * options bag so per-operation query parameters can be passed alongside them.
 */
export function pickStandardQuery(value: { readonly [key: string]: QueryValue }): QueryParams {
  const out: { [key: string]: QueryValue } = {};
  for (const name of STANDARD_QUERY_NAMES) {
    const entry = value[name];
    if (entry !== undefined) out[name] = entry;
  }
  return out;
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
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null) continue;
      if (Array.isArray(value)) {
        for (const item of value) url.searchParams.append(key, String(item));
      } else {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url;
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

const P_NAME = "/v1beta1/{name}";
const P_RESOURCE = "/v1beta1/{resource}";
const P_FHIR_TYPE = "/v1beta1/{parent}/fhir/{type}";

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/v1beta1/{consentStore}:checkDataAccess", operationId: "healthcare.projects.locations.datasets.consentStores.checkDataAccess" },
  { method: "POST", path: "/v1beta1/{consentStore}:evaluateUserConsents", operationId: "healthcare.projects.locations.datasets.consentStores.evaluateUserConsents" },
  { method: "POST", path: "/v1beta1/{consentStore}:queryAccessibleData", operationId: "healthcare.projects.locations.datasets.consentStores.queryAccessibleData" },
  { method: "DELETE", path: P_NAME, operationId: "healthcare.projects.locations.datasets.hl7V2Stores.messages.delete" },
  { method: "GET", path: P_NAME, operationId: "healthcare.projects.locations.datasets.operations.get" },
  { method: "PATCH", path: P_NAME, operationId: "healthcare.projects.locations.datasets.hl7V2Stores.messages.patch" },
  { method: "PUT", path: P_NAME, operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.update" },
  { method: "GET", path: "/v1beta1/{name}/$consent-enforcement-status", operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.Patient-consent-enforcement-status" },
  { method: "GET", path: "/v1beta1/{name}/$everything", operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.Patient-everything" },
  { method: "DELETE", path: "/v1beta1/{name}/$purge", operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.Resource-purge" },
  { method: "GET", path: "/v1beta1/{name}/$translate", operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.ConceptMap-translate" },
  { method: "GET", path: "/v1beta1/{name}/_history", operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.history" },
  { method: "GET", path: "/v1beta1/{name}/fhir/metadata", operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.capabilities" },
  { method: "GET", path: "/v1beta1/{name}/locations", operationId: "healthcare.projects.locations.list" },
  { method: "GET", path: "/v1beta1/{name}/operations", operationId: "healthcare.projects.locations.datasets.operations.list" },
  { method: "POST", path: "/v1beta1/{name}:activate", operationId: "healthcare.projects.locations.datasets.consentStores.consents.activate" },
  { method: "POST", path: "/v1beta1/{name}:applyAdminConsents", operationId: "healthcare.projects.locations.datasets.fhirStores.applyAdminConsents" },
  { method: "POST", path: "/v1beta1/{name}:applyConsents", operationId: "healthcare.projects.locations.datasets.fhirStores.applyConsents" },
  { method: "POST", path: "/v1beta1/{name}:archive", operationId: "healthcare.projects.locations.datasets.consentStores.userDataMappings.archive" },
  { method: "POST", path: "/v1beta1/{name}:cancel", operationId: "healthcare.projects.locations.datasets.operations.cancel" },
  { method: "POST", path: "/v1beta1/{name}:configureSearch", operationId: "healthcare.projects.locations.datasets.fhirStores.configureSearch" },
  { method: "DELETE", path: "/v1beta1/{name}:deleteRevision", operationId: "healthcare.projects.locations.datasets.consentStores.consents.deleteRevision" },
  { method: "POST", path: "/v1beta1/{name}:evaluate", operationId: "healthcare.projects.locations.datasets.annotationStores.evaluate" },
  { method: "GET", path: "/v1beta1/{name}:explainDataAccess", operationId: "healthcare.projects.locations.datasets.fhirStores.explainDataAccess" },
  { method: "POST", path: "/v1beta1/{name}:export", operationId: "healthcare.projects.locations.datasets.hl7V2Stores.export" },
  { method: "GET", path: "/v1beta1/{name}:getDICOMStoreMetrics", operationId: "healthcare.projects.locations.datasets.dicomStores.getDICOMStoreMetrics" },
  { method: "GET", path: "/v1beta1/{name}:getFHIRStoreMetrics", operationId: "healthcare.projects.locations.datasets.fhirStores.getFHIRStoreMetrics" },
  { method: "GET", path: "/v1beta1/{name}:getHL7v2StoreMetrics", operationId: "healthcare.projects.locations.datasets.hl7V2Stores.getHL7v2StoreMetrics" },
  { method: "POST", path: "/v1beta1/{name}:import", operationId: "healthcare.projects.locations.datasets.hl7V2Stores.import" },
  { method: "GET", path: "/v1beta1/{name}:listRevisions", operationId: "healthcare.projects.locations.datasets.consentStores.consents.listRevisions" },
  { method: "POST", path: "/v1beta1/{name}:reject", operationId: "healthcare.projects.locations.datasets.consentStores.consents.reject" },
  { method: "POST", path: "/v1beta1/{name}:revoke", operationId: "healthcare.projects.locations.datasets.consentStores.consents.revoke" },
  { method: "POST", path: "/v1beta1/{name}:rollback", operationId: "healthcare.projects.locations.datasets.fhirStores.rollback" },
  { method: "POST", path: "/v1beta1/{nlpService}:analyzeEntities", operationId: "healthcare.projects.locations.services.nlp.analyzeEntities" },
  { method: "GET", path: "/v1beta1/{parent}/annotationStores", operationId: "healthcare.projects.locations.datasets.annotationStores.list" },
  { method: "POST", path: "/v1beta1/{parent}/annotationStores", operationId: "healthcare.projects.locations.datasets.annotationStores.create" },
  { method: "GET", path: "/v1beta1/{parent}/annotations", operationId: "healthcare.projects.locations.datasets.annotationStores.annotations.list" },
  { method: "POST", path: "/v1beta1/{parent}/annotations", operationId: "healthcare.projects.locations.datasets.annotationStores.annotations.create" },
  { method: "GET", path: "/v1beta1/{parent}/attributeDefinitions", operationId: "healthcare.projects.locations.datasets.consentStores.attributeDefinitions.list" },
  { method: "POST", path: "/v1beta1/{parent}/attributeDefinitions", operationId: "healthcare.projects.locations.datasets.consentStores.attributeDefinitions.create" },
  { method: "GET", path: "/v1beta1/{parent}/consentArtifacts", operationId: "healthcare.projects.locations.datasets.consentStores.consentArtifacts.list" },
  { method: "POST", path: "/v1beta1/{parent}/consentArtifacts", operationId: "healthcare.projects.locations.datasets.consentStores.consentArtifacts.create" },
  { method: "GET", path: "/v1beta1/{parent}/consentStores", operationId: "healthcare.projects.locations.datasets.consentStores.list" },
  { method: "POST", path: "/v1beta1/{parent}/consentStores", operationId: "healthcare.projects.locations.datasets.consentStores.create" },
  { method: "GET", path: "/v1beta1/{parent}/consents", operationId: "healthcare.projects.locations.datasets.consentStores.consents.list" },
  { method: "POST", path: "/v1beta1/{parent}/consents", operationId: "healthcare.projects.locations.datasets.consentStores.consents.create" },
  { method: "GET", path: "/v1beta1/{parent}/datasets", operationId: "healthcare.projects.locations.datasets.list" },
  { method: "POST", path: "/v1beta1/{parent}/datasets", operationId: "healthcare.projects.locations.datasets.create" },
  { method: "GET", path: "/v1beta1/{parent}/dicomStores", operationId: "healthcare.projects.locations.datasets.dicomStores.list" },
  { method: "POST", path: "/v1beta1/{parent}/dicomStores", operationId: "healthcare.projects.locations.datasets.dicomStores.create" },
  { method: "DELETE", path: "/v1beta1/{parent}/dicomWeb/{dicomWebPath}", operationId: "healthcare.projects.locations.datasets.dicomStores.studies.series.instances.delete" },
  { method: "GET", path: "/v1beta1/{parent}/dicomWeb/{dicomWebPath}", operationId: "healthcare.projects.locations.datasets.dicomStores.studies.series.instances.frames.retrieveRendered" },
  { method: "POST", path: "/v1beta1/{parent}/dicomWeb/{dicomWebPath}", operationId: "healthcare.projects.locations.datasets.dicomStores.studies.storeInstances" },
  { method: "POST", path: "/v1beta1/{parent}/fhir", operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.executeBundle" },
  { method: "GET", path: "/v1beta1/{parent}/fhir/$references", operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.Resource-incoming-references" },
  { method: "GET", path: "/v1beta1/{parent}/fhir/ConceptMap/$translate", operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.ConceptMap-search-translate" },
  { method: "GET", path: "/v1beta1/{parent}/fhir/Observation/$lastn", operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.Observation-lastn" },
  { method: "POST", path: "/v1beta1/{parent}/fhir/_search", operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.search" },
  { method: "POST", path: "/v1beta1/{parent}/fhir/{resourceType}/_search", operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.search-type" },
  { method: "DELETE", path: P_FHIR_TYPE, operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.conditionalDelete" },
  { method: "PATCH", path: P_FHIR_TYPE, operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.conditionalPatch" },
  { method: "POST", path: P_FHIR_TYPE, operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.create" },
  { method: "PUT", path: P_FHIR_TYPE, operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.conditionalUpdate" },
  { method: "POST", path: "/v1beta1/{parent}/fhir/{type}/$validate", operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.Resource-validate" },
  { method: "GET", path: "/v1beta1/{parent}/fhirStores", operationId: "healthcare.projects.locations.datasets.fhirStores.list" },
  { method: "POST", path: "/v1beta1/{parent}/fhirStores", operationId: "healthcare.projects.locations.datasets.fhirStores.create" },
  { method: "GET", path: "/v1beta1/{parent}/hl7V2Stores", operationId: "healthcare.projects.locations.datasets.hl7V2Stores.list" },
  { method: "POST", path: "/v1beta1/{parent}/hl7V2Stores", operationId: "healthcare.projects.locations.datasets.hl7V2Stores.create" },
  { method: "GET", path: "/v1beta1/{parent}/messages", operationId: "healthcare.projects.locations.datasets.hl7V2Stores.messages.list" },
  { method: "POST", path: "/v1beta1/{parent}/messages", operationId: "healthcare.projects.locations.datasets.hl7V2Stores.messages.create" },
  { method: "GET", path: "/v1beta1/{parent}/messages:batchGet", operationId: "healthcare.projects.locations.datasets.hl7V2Stores.messages.batchGet" },
  { method: "POST", path: "/v1beta1/{parent}/messages:ingest", operationId: "healthcare.projects.locations.datasets.hl7V2Stores.messages.ingest" },
  { method: "GET", path: "/v1beta1/{parent}/userDataMappings", operationId: "healthcare.projects.locations.datasets.consentStores.userDataMappings.list" },
  { method: "POST", path: "/v1beta1/{parent}/userDataMappings", operationId: "healthcare.projects.locations.datasets.consentStores.userDataMappings.create" },
  { method: "GET", path: "/v1beta1/{resource}:getIamPolicy", operationId: "healthcare.projects.locations.datasets.hl7V2Stores.getIamPolicy" },
  { method: "GET", path: "/v1beta1/{resource}:getStorageInfo", operationId: "healthcare.projects.locations.datasets.dicomStores.dicomWeb.studies.series.instances.getStorageInfo" },
  { method: "POST", path: "/v1beta1/{resource}:setBlobStorageSettings", operationId: "healthcare.projects.locations.datasets.dicomStores.dicomWeb.studies.setBlobStorageSettings" },
  { method: "POST", path: "/v1beta1/{resource}:setIamPolicy", operationId: "healthcare.projects.locations.datasets.hl7V2Stores.setIamPolicy" },
  { method: "POST", path: "/v1beta1/{resource}:testIamPermissions", operationId: "healthcare.projects.locations.datasets.hl7V2Stores.testIamPermissions" },
  { method: "GET", path: "/v1beta1/{series}:getSeriesMetrics", operationId: "healthcare.projects.locations.datasets.dicomStores.dicomWeb.studies.series.getSeriesMetrics" },
  { method: "POST", path: "/v1beta1/{sourceDataset}:deidentify", operationId: "healthcare.projects.locations.datasets.deidentify" },
  { method: "POST", path: "/v1beta1/{sourceStore}:deidentify", operationId: "healthcare.projects.locations.datasets.fhirStores.deidentify" },
  { method: "GET", path: "/v1beta1/{study}:getStudyMetrics", operationId: "healthcare.projects.locations.datasets.dicomStores.dicomWeb.studies.getStudyMetrics" },
];

export function findEndpoint(method: string, path: string): EndpointSpec | undefined {
  const wanted = `${method.toUpperCase()} ${path}`;
  return SDK_ENDPOINTS.find((endpoint) => `${endpoint.method} ${endpoint.path}` === wanted);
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

type AttemptResult =
  | {
      readonly kind: "response";
      readonly ok: boolean;
      readonly status: number;
      readonly text: string;
      readonly retryAfter: string | null;
    }
  | { readonly kind: "failure"; readonly error: Error };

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
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 30_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;
    this.maxDelayMs = config.maxDelayMs ?? MAX_RETRY_DELAY_MS;
    this.refreshToken = config.refreshToken;
    this.token = config.token === undefined ? undefined : assertSafeHeader("Authorization", config.token);

    const headers: { [key: string]: string } = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[key] = assertSafeHeader(key, value);
    }
    if (config.apiKey) headers["X-Goog-Api-Key"] = assertSafeHeader("X-Goog-Api-Key", config.apiKey);
    this.defaultHeaders = headers;
  }

  /** The access token currently used for requests, if any. */
  get accessToken(): string | undefined {
    return this.token;
  }

  /**
   * Refreshes the access token at most once for all concurrent callers. A
   * rotating refresh token is therefore redeemed exactly once per expiry.
   * The refresher is invoked asynchronously so a rejected refresh can never
   * be observed as a still-pending in-flight promise by the next caller.
   */
  private startRefresh(context: RefreshContext): Promise<string> {
    if (this.pendingRefresh) return this.pendingRefresh;
    const refresher = this.refreshToken;
    if (!refresher) return Promise.reject(new Error("No token refresher configured"));
    let pending: Promise<string> | null = null;
    pending = Promise.resolve()
      .then(() => refresher(context))
      .then((next) => {
        if (typeof next !== "string" || next.length === 0) {
          throw new Error("Token refresher returned an empty token");
        }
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
  ): Promise<AttemptResult> {
    const headers = new Headers(this.defaultHeaders);
    if (this.token) headers.set("Authorization", `Bearer ${this.token}`);
    for (const [key, value] of Object.entries(options?.headers ?? {})) {
      headers.set(key, assertSafeHeader(key, value));
    }
    let body: string | undefined;
    if (options?.body !== undefined) {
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
        kind: "response",
        ok: response.ok,
        status: response.status,
        text,
        retryAfter: response.headers.get("retry-after"),
      };
    } catch (error) {
      const failure = error instanceof Error ? error : new Error(String(error));
      if (timedOut) {
        const timeout = new Error(`Request timed out after ${this.timeoutMs}ms`);
        timeout.name = "TimeoutError";
        return { kind: "failure", error: timeout };
      }
      return { kind: "failure", error: failure };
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
      if (result.kind === "response") {
        if (result.ok) return parseBody(result.text) as T;
        if (result.status === 401 && this.refreshToken && !refreshed) {
          refreshed = true;
          if (this.token === tokenUsed || this.token === undefined) {
            await this.startRefresh({ token: tokenUsed, status: 401, attempt });
          }
          attempt += 1;
          continue;
        }
        if (RETRYABLE_STATUS.has(result.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(result.retryAfter, attempt));
          attempt += 1;
          continue;
        }
        throw new ApiError(
          `Cloud Healthcare request failed with status ${result.status}`,
          result.status,
          parseBody(result.text)
        );
      }
      if (callerSignal?.aborted) throw abortError();
      if (attempt >= this.maxRetries) throw result.error;
      await sleep(this.retryDelay(null, attempt));
      attempt += 1;
    }
  }

  private get<T>(path: string, params: PathParams, options?: RequestOptions): Promise<T> {
    return this.send<T>("GET", path, params, options);
  }

  private post<T>(path: string, params: PathParams, options?: RequestOptions): Promise<T> {
    return this.send<T>("POST", path, params, options);
  }

  private put<T>(path: string, params: PathParams, options?: RequestOptions): Promise<T> {
    return this.send<T>("PUT", path, params, options);
  }

  private patch<T>(path: string, params: PathParams, options?: RequestOptions): Promise<T> {
    return this.send<T>("PATCH", path, params, options);
  }

  private del<T>(path: string, params: PathParams, options?: RequestOptions): Promise<T> {
    return this.send<T>("DELETE", path, params, options);
  }

  consentStoresCheckDataAccess(consentStore: string, body: RequestBody, std: StandardQuery = {}): Promise<CheckDataAccessResult> {
    return this.post("/v1beta1/{consentStore}:checkDataAccess", { consentStore }, { body, query: std });
  }

  consentStoresEvaluateUserConsents(consentStore: string, body: RequestBody, std: StandardQuery = {}): Promise<JsonObject> {
    return this.post("/v1beta1/{consentStore}:evaluateUserConsents", { consentStore }, { body, query: std });
  }

  consentStoresQueryAccessibleData(consentStore: string, body: RequestBody, std: StandardQuery = {}): Promise<OperationResult> {
    return this.post("/v1beta1/{consentStore}:queryAccessibleData", { consentStore }, { body, query: std });
  }

  messagesDelete(name: string, std: StandardQuery = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.del(P_NAME, { name }, { ...options, query: { ...std, ...options.query } });
  }

  operationsGet(name: string, opts: Opts<{ view?: string }> = {}): Promise<OperationResult> {
    return this.get(P_NAME, { name }, { query: opts });
  }

  messagesPatch(name: string, body: RequestBody, opts: Opts<{ updateMask?: string }> = {}): Promise<JsonObject> {
    return this.patch(P_NAME, { name }, { body, query: opts });
  }

  fhirUpdate(name: string, body: RequestBody, std: StandardQuery = {}): Promise<HttpBody> {
    return this.put(P_NAME, { name }, { body, query: std });
  }

  fhirPatientConsentEnforcementStatus(
    name: string,
    opts: Opts<{ _count?: number; _page_token?: string }> = {}
  ): Promise<HttpBody> {
    return this.get("/v1beta1/{name}/$consent-enforcement-status", { name }, { query: opts });
  }

  fhirPatientEverything(
    name: string,
    opts: Opts<{ _count?: number; _page_token?: string; _since?: string; _type?: string; end?: string; start?: string }> = {}
  ): Promise<HttpBody> {
    return this.get("/v1beta1/{name}/$everything", { name }, { query: opts });
  }

  fhirResourcePurge(name: string, std: StandardQuery = {}): Promise<JsonObject> {
    return this.del("/v1beta1/{name}/$purge", { name }, { query: std });
  }

  fhirConceptMapTranslate(
    name: string,
    opts: Opts<{ code?: string; conceptMapVersion?: string; system?: string }> = {}
  ): Promise<HttpBody> {
    return this.get("/v1beta1/{name}/$translate", { name }, { query: opts });
  }

  fhirHistory(
    name: string,
    opts: Opts<{ _at?: string; _count?: number; _page_token?: string; _since?: string }> = {}
  ): Promise<HttpBody> {
    return this.get("/v1beta1/{name}/_history", { name }, { query: opts });
  }

  fhirCapabilities(name: string, std: StandardQuery = {}): Promise<HttpBody> {
    return this.get("/v1beta1/{name}/fhir/metadata", { name }, { query: std });
  }

  locationsList(name: string, opts: Opts<{ filter?: string; pageSize?: number; pageToken?: string }> = {}): Promise<ListResponse> {
    return this.get("/v1beta1/{name}/locations", { name }, { query: opts });
  }

  operationsList(name: string, opts: Opts<{ filter?: string; pageSize?: number; pageToken?: string }> = {}): Promise<ListResponse> {
    return this.get("/v1beta1/{name}/operations", { name }, { query: opts });
  }

  consentsActivate(name: string, body: RequestBody, std: StandardQuery = {}): Promise<ConsentResource> {
    return this.post("/v1beta1/{name}:activate", { name }, { body, query: std });
  }

  fhirStoresApplyAdminConsents(name: string, body: RequestBody, std: StandardQuery = {}): Promise<OperationResult> {
    return this.post("/v1beta1/{name}:applyAdminConsents", { name }, { body, query: std });
  }

  fhirStoresApplyConsents(name: string, body: RequestBody, std: StandardQuery = {}): Promise<OperationResult> {
    return this.post("/v1beta1/{name}:applyConsents", { name }, { body, query: std });
  }

  userDataMappingsArchive(name: string, body: RequestBody, std: StandardQuery = {}): Promise<JsonObject> {
    return this.post("/v1beta1/{name}:archive", { name }, { body, query: std });
  }

  operationsCancel(name: string, body: RequestBody, std: StandardQuery = {}): Promise<JsonObject> {
    return this.post("/v1beta1/{name}:cancel", { name }, { body, query: std });
  }

  fhirStoresConfigureSearch(name: string, body: RequestBody, std: StandardQuery = {}): Promise<OperationResult> {
    return this.post("/v1beta1/{name}:configureSearch", { name }, { body, query: std });
  }

  consentsDeleteRevision(name: string, std: StandardQuery = {}): Promise<JsonObject> {
    return this.del("/v1beta1/{name}:deleteRevision", { name }, { query: std });
  }

  annotationStoresEvaluate(name: string, body: RequestBody, std: StandardQuery = {}): Promise<OperationResult> {
    return this.post("/v1beta1/{name}:evaluate", { name }, { body, query: std });
  }

  fhirStoresExplainDataAccess(name: string, opts: Opts<{ resourceId?: string }> = {}): Promise<JsonObject> {
    return this.get("/v1beta1/{name}:explainDataAccess", { name }, { query: opts });
  }

  hl7V2StoresExport(name: string, body: RequestBody, std: StandardQuery = {}): Promise<OperationResult> {
    return this.post("/v1beta1/{name}:export", { name }, { body, query: std });
  }

  dicomStoresGetMetrics(name: string, std: StandardQuery = {}): Promise<JsonObject> {
    return this.get("/v1beta1/{name}:getDICOMStoreMetrics", { name }, { query: std });
  }

  fhirStoresGetMetrics(name: string, std: StandardQuery = {}): Promise<JsonObject> {
    return this.get("/v1beta1/{name}:getFHIRStoreMetrics", { name }, { query: std });
  }

  hl7V2StoresGetMetrics(name: string, std: StandardQuery = {}): Promise<JsonObject> {
    return this.get("/v1beta1/{name}:getHL7v2StoreMetrics", { name }, { query: std });
  }

  hl7V2StoresImport(name: string, body: RequestBody, std: StandardQuery = {}): Promise<OperationResult> {
    return this.post("/v1beta1/{name}:import", { name }, { body, query: std });
  }

  consentsListRevisions(
    name: string,
    opts: Opts<{ filter?: string; pageSize?: number; pageToken?: string }> = {}
  ): Promise<ListResponse> {
    return this.get("/v1beta1/{name}:listRevisions", { name }, { query: opts });
  }

  consentsReject(name: string, body: RequestBody, std: StandardQuery = {}): Promise<ConsentResource> {
    return this.post("/v1beta1/{name}:reject", { name }, { body, query: std });
  }

  consentsRevoke(name: string, body: RequestBody, std: StandardQuery = {}): Promise<ConsentResource> {
    return this.post("/v1beta1/{name}:revoke", { name }, { body, query: std });
  }

  fhirStoresRollback(name: string, body: RequestBody, std: StandardQuery = {}): Promise<OperationResult> {
    return this.post("/v1beta1/{name}:rollback", { name }, { body, query: std });
  }

  nlpAnalyzeEntities(nlpService: string, body: RequestBody, std: StandardQuery = {}): Promise<JsonObject> {
    return this.post("/v1beta1/{nlpService}:analyzeEntities", { nlpService }, { body, query: std });
  }

  annotationStoresList(
    parent: string,
    opts: Opts<{ filter?: string; pageSize?: number; pageToken?: string }> = {}
  ): Promise<ListResponse> {
    return this.get("/v1beta1/{parent}/annotationStores", { parent }, { query: opts });
  }

  annotationStoresCreate(
    parent: string,
    body: RequestBody,
    opts: Opts<{ annotationStoreId?: string }> = {}
  ): Promise<JsonObject> {
    return this.post("/v1beta1/{parent}/annotationStores", { parent }, { body, query: opts });
  }

  annotationsList(
    parent: string,
    opts: Opts<{ filter?: string; pageSize?: number; pageToken?: string; view?: string }> = {}
  ): Promise<ListResponse> {
    return this.get("/v1beta1/{parent}/annotations", { parent }, { query: opts });
  }

  annotationsCreate(parent: string, body: RequestBody, std: StandardQuery = {}): Promise<JsonObject> {
    return this.post("/v1beta1/{parent}/annotations", { parent }, { body, query: std });
  }

  attributeDefinitionsList(
    parent: string,
    opts: Opts<{ filter?: string; pageSize?: number; pageToken?: string }> = {}
  ): Promise<ListResponse> {
    return this.get("/v1beta1/{parent}/attributeDefinitions", { parent }, { query: opts });
  }

  attributeDefinitionsCreate(
    parent: string,
    body: RequestBody,
    opts: Opts<{ attributeDefinitionId?: string }> = {}
  ): Promise<JsonObject> {
    return this.post("/v1beta1/{parent}/attributeDefinitions", { parent }, { body, query: opts });
  }

  consentArtifactsList(
    parent: string,
    opts: Opts<{ filter?: string; pageSize?: number; pageToken?: string }> = {}
  ): Promise<ListResponse> {
    return this.get("/v1beta1/{parent}/consentArtifacts", { parent }, { query: opts });
  }

  consentArtifactsCreate(parent: string, body: RequestBody, std: StandardQuery = {}): Promise<JsonObject> {
    return this.post("/v1beta1/{parent}/consentArtifacts", { parent }, { body, query: std });
  }

  consentStoresList(
    parent: string,
    opts: Opts<{ filter?: string; pageSize?: number; pageToken?: string }> = {}
  ): Promise<ListResponse> {
    return this.get("/v1beta1/{parent}/consentStores", { parent }, { query: opts });
  }

  consentStoresCreate(
    parent: string,
    body: RequestBody,
    opts: Opts<{ consentStoreId?: string }> = {}
  ): Promise<JsonObject> {
    return this.post("/v1beta1/{parent}/consentStores", { parent }, { body, query: opts });
  }

  consentsList(
    parent: string,
    opts: Opts<{ filter?: string; pageSize?: number; pageToken?: string }> = {}
  ): Promise<ListResponse> {
    return this.get("/v1beta1/{parent}/consents", { parent }, { query: opts });
  }

  consentsCreate(parent: string, body: RequestBody, std: StandardQuery = {}): Promise<ConsentResource> {
    return this.post("/v1beta1/{parent}/consents", { parent }, { body, query: std });
  }

  datasetsList(parent: string, opts: Opts<{ pageSize?: number; pageToken?: string }> = {}): Promise<ListResponse> {
    return this.get("/v1beta1/{parent}/datasets", { parent }, { query: opts });
  }

  datasetsCreate(parent: string, body: RequestBody, opts: Opts<{ datasetId?: string }> = {}): Promise<OperationResult> {
    return this.post("/v1beta1/{parent}/datasets", { parent }, { body, query: opts });
  }

  dicomStoresList(
    parent: string,
    opts: Opts<{ filter?: string; pageSize?: number; pageToken?: string }> = {}
  ): Promise<ListResponse> {
    return this.get("/v1beta1/{parent}/dicomStores", { parent }, { query: opts });
  }

  dicomStoresCreate(parent: string, body: RequestBody, opts: Opts<{ dicomStoreId?: string }> = {}): Promise<JsonObject> {
    return this.post("/v1beta1/{parent}/dicomStores", { parent }, { body, query: opts });
  }

  dicomWebInstancesDelete(parent: string, dicomWebPath: string, std: StandardQuery = {}): Promise<JsonObject> {
    return this.del("/v1beta1/{parent}/dicomWeb/{dicomWebPath}", { parent, dicomWebPath }, { query: std });
  }

  dicomWebFramesRetrieveRendered(parent: string, dicomWebPath: string, std: StandardQuery = {}): Promise<HttpBody> {
    return this.get("/v1beta1/{parent}/dicomWeb/{dicomWebPath}", { parent, dicomWebPath }, { query: std });
  }

  dicomWebStoreInstances(
    parent: string,
    dicomWebPath: string,
    body: RequestBody,
    std: StandardQuery = {}
  ): Promise<HttpBody> {
    return this.post("/v1beta1/{parent}/dicomWeb/{dicomWebPath}", { parent, dicomWebPath }, { body, query: std });
  }

  fhirExecuteBundle(parent: string, body: RequestBody, std: StandardQuery = {}): Promise<HttpBody> {
    return this.post("/v1beta1/{parent}/fhir", { parent }, { body, query: std });
  }

  fhirIncomingReferences(
    parent: string,
    opts: Opts<{ _count?: number; _page_token?: string; _summary?: string; _type?: string; target?: string }> = {}
  ): Promise<HttpBody> {
    return this.get("/v1beta1/{parent}/fhir/$references", { parent }, { query: opts });
  }

  fhirConceptMapSearchTranslate(
    parent: string,
    opts: Opts<{
      code?: string;
      conceptMapVersion?: string;
      source?: string;
      system?: string;
      target?: string;
      url?: string;
    }> = {}
  ): Promise<HttpBody> {
    return this.get("/v1beta1/{parent}/fhir/ConceptMap/$translate", { parent }, { query: opts });
  }

  fhirObservationLastn(parent: string, std: StandardQuery = {}): Promise<HttpBody> {
    return this.get("/v1beta1/{parent}/fhir/Observation/$lastn", { parent }, { query: std });
  }

  fhirSearch(parent: string, body: RequestBody, std: StandardQuery = {}): Promise<HttpBody> {
    return this.post("/v1beta1/{parent}/fhir/_search", { parent }, { body, query: std });
  }

  fhirSearchType(parent: string, resourceType: string, body: RequestBody, std: StandardQuery = {}): Promise<HttpBody> {
    return this.post("/v1beta1/{parent}/fhir/{resourceType}/_search", { parent, resourceType }, { body, query: std });
  }

  fhirConditionalDelete(parent: string, type: string, std: StandardQuery = {}): Promise<JsonObject> {
    return this.del(P_FHIR_TYPE, { parent, type }, { query: std });
  }

  fhirConditionalPatch(parent: string, type: string, body: RequestBody, std: StandardQuery = {}): Promise<HttpBody> {
    return this.patch(P_FHIR_TYPE, { parent, type }, { body, query: std });
  }

  fhirCreate(parent: string, type: string, body: RequestBody, std: StandardQuery = {}): Promise<HttpBody> {
    return this.post(P_FHIR_TYPE, { parent, type }, { body, query: std });
  }

  fhirConditionalUpdate(parent: string, type: string, body: RequestBody, std: StandardQuery = {}): Promise<HttpBody> {
    return this.put(P_FHIR_TYPE, { parent, type }, { body, query: std });
  }

  fhirResourceValidate(
    parent: string,
    type: string,
    body: RequestBody,
    opts: Opts<{ profile?: string }> = {}
  ): Promise<HttpBody> {
    return this.post("/v1beta1/{parent}/fhir/{type}/$validate", { parent, type }, { body, query: opts });
  }

  fhirStoresList(
    parent: string,
    opts: Opts<{ filter?: string; pageSize?: number; pageToken?: string }> = {}
  ): Promise<ListResponse> {
    return this.get("/v1beta1/{parent}/fhirStores", { parent }, { query: opts });
  }

  fhirStoresCreate(parent: string, body: RequestBody, opts: Opts<{ fhirStoreId?: string }> = {}): Promise<JsonObject> {
    return this.post("/v1beta1/{parent}/fhirStores", { parent }, { body, query: opts });
  }

  hl7V2StoresList(
    parent: string,
    opts: Opts<{ filter?: string; pageSize?: number; pageToken?: string }> = {}
  ): Promise<ListResponse> {
    return this.get("/v1beta1/{parent}/hl7V2Stores", { parent }, { query: opts });
  }

  hl7V2StoresCreate(
    parent: string,
    body: RequestBody,
    opts: Opts<{ hl7V2StoreId?: string }> = {}
  ): Promise<JsonObject> {
    return this.post("/v1beta1/{parent}/hl7V2Stores", { parent }, { body, query: opts });
  }

  messagesList(
    parent: string,
    opts: Opts<{ filter?: string; orderBy?: string; pageSize?: number; pageToken?: string; view?: string }> = {}
  ): Promise<ListResponse> {
    return this.get("/v1beta1/{parent}/messages", { parent }, { query: opts });
  }

  messagesCreate(parent: string, body: RequestBody, std: StandardQuery = {}): Promise<Message> {
    return this.post("/v1beta1/{parent}/messages", { parent }, { body, query: std });
  }

  messagesBatchGet(parent: string, opts: Opts<{ ids?: readonly string[]; view?: string }> = {}): Promise<JsonObject> {
    return this.get("/v1beta1/{parent}/messages:batchGet", { parent }, { query: opts });
  }

  messagesIngest(parent: string, body: RequestBody, std: StandardQuery = {}): Promise<JsonObject> {
    return this.post("/v1beta1/{parent}/messages:ingest", { parent }, { body, query: std });
  }

  userDataMappingsList(
    parent: string,
    opts: Opts<{ filter?: string; pageSize?: number; pageToken?: string }> = {}
  ): Promise<ListResponse> {
    return this.get("/v1beta1/{parent}/userDataMappings", { parent }, { query: opts });
  }

  userDataMappingsCreate(parent: string, body: RequestBody, std: StandardQuery = {}): Promise<JsonObject> {
    return this.post("/v1beta1/{parent}/userDataMappings", { parent }, { body, query: std });
  }

  iamGetPolicy(resource: string, opts: Opts<{ "options.requestedPolicyVersion"?: number }> = {}): Promise<Policy> {
    return this.get("/v1beta1/{resource}:getIamPolicy", { resource }, { query: opts });
  }

  dicomWebGetStorageInfo(resource: string, std: StandardQuery = {}): Promise<StorageInfo> {
    return this.get("/v1beta1/{resource}:getStorageInfo", { resource }, { query: std });
  }

  dicomWebSetBlobStorageSettings(resource: string, body: RequestBody, std: StandardQuery = {}): Promise<OperationResult> {
    return this.post("/v1beta1/{resource}:setBlobStorageSettings", { resource }, { body, query: std });
  }

  iamSetPolicy(resource: string, body: RequestBody, std: StandardQuery = {}): Promise<Policy> {
    return this.post("/v1beta1/{resource}:setIamPolicy", { resource }, { body, query: std });
  }

  iamTestPermissions(resource: string, body: RequestBody, std: StandardQuery = {}): Promise<JsonObject> {
    return this.post("/v1beta1/{resource}:testIamPermissions", { resource }, { body, query: std });
  }

  dicomWebGetSeriesMetrics(series: string, std: StandardQuery = {}): Promise<JsonObject> {
    return this.get("/v1beta1/{series}:getSeriesMetrics", { series }, { query: std });
  }

  datasetsDeidentify(sourceDataset: string, body: RequestBody, std: StandardQuery = {}): Promise<OperationResult> {
    return this.post("/v1beta1/{sourceDataset}:deidentify", { sourceDataset }, { body, query: std });
  }

  fhirStoresDeidentify(sourceStore: string, body: RequestBody, std: StandardQuery = {}): Promise<OperationResult> {
    return this.post("/v1beta1/{sourceStore}:deidentify", { sourceStore }, { body, query: std });
  }

  dicomWebGetStudyMetrics(study: string, std: StandardQuery = {}): Promise<JsonObject> {
    return this.get("/v1beta1/{study}:getStudyMetrics", { study }, { query: std });
  }
}

export function createClient(config: ClientConfig = {}): HealthcareClient {
  return new HealthcareClient(config);
}
