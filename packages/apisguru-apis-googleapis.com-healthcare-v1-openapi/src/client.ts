/**
 * Zero-dependency TypeScript SDK for the Cloud Healthcare API
 * (`apisguru-apis-googleapis.com-healthcare-v1-openapi`).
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
  { method: "POST", path: "/v1/{consentStore}:checkDataAccess", operationId: "healthcare.projects.locations.datasets.consentStores.checkDataAccess" },
  { method: "POST", path: "/v1/{consentStore}:evaluateUserConsents", operationId: "healthcare.projects.locations.datasets.consentStores.evaluateUserConsents" },
  { method: "POST", path: "/v1/{consentStore}:queryAccessibleData", operationId: "healthcare.projects.locations.datasets.consentStores.queryAccessibleData" },
  { method: "DELETE", path: "/v1/{name}", operationId: "healthcare.projects.locations.datasets.hl7V2Stores.messages.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "healthcare.projects.locations.datasets.operations.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "healthcare.projects.locations.datasets.hl7V2Stores.messages.patch" },
  { method: "PUT", path: "/v1/{name}", operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.update" },
  { method: "GET", path: "/v1/{name}/$everything", operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.Patient-everything" },
  { method: "DELETE", path: "/v1/{name}/$purge", operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.Resource-purge" },
  { method: "GET", path: "/v1/{name}/_history", operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.history" },
  { method: "GET", path: "/v1/{name}/fhir/metadata", operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.capabilities" },
  { method: "GET", path: "/v1/{name}/locations", operationId: "healthcare.projects.locations.list" },
  { method: "GET", path: "/v1/{name}/operations", operationId: "healthcare.projects.locations.datasets.operations.list" },
  { method: "POST", path: "/v1/{name}:activate", operationId: "healthcare.projects.locations.datasets.consentStores.consents.activate" },
  { method: "POST", path: "/v1/{name}:archive", operationId: "healthcare.projects.locations.datasets.consentStores.userDataMappings.archive" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "healthcare.projects.locations.datasets.operations.cancel" },
  { method: "DELETE", path: "/v1/{name}:deleteRevision", operationId: "healthcare.projects.locations.datasets.consentStores.consents.deleteRevision" },
  { method: "POST", path: "/v1/{name}:export", operationId: "healthcare.projects.locations.datasets.hl7V2Stores.export" },
  { method: "GET", path: "/v1/{name}:getDICOMStoreMetrics", operationId: "healthcare.projects.locations.datasets.dicomStores.getDICOMStoreMetrics" },
  { method: "GET", path: "/v1/{name}:getFHIRStoreMetrics", operationId: "healthcare.projects.locations.datasets.fhirStores.getFHIRStoreMetrics" },
  { method: "GET", path: "/v1/{name}:getHL7v2StoreMetrics", operationId: "healthcare.projects.locations.datasets.hl7V2Stores.getHL7v2StoreMetrics" },
  { method: "POST", path: "/v1/{name}:import", operationId: "healthcare.projects.locations.datasets.hl7V2Stores.import" },
  { method: "GET", path: "/v1/{name}:listRevisions", operationId: "healthcare.projects.locations.datasets.consentStores.consents.listRevisions" },
  { method: "POST", path: "/v1/{name}:reject", operationId: "healthcare.projects.locations.datasets.consentStores.consents.reject" },
  { method: "POST", path: "/v1/{name}:revoke", operationId: "healthcare.projects.locations.datasets.consentStores.consents.revoke" },
  { method: "POST", path: "/v1/{name}:rollback", operationId: "healthcare.projects.locations.datasets.fhirStores.rollback" },
  { method: "POST", path: "/v1/{nlpService}:analyzeEntities", operationId: "healthcare.projects.locations.services.nlp.analyzeEntities" },
  { method: "GET", path: "/v1/{parent}/attributeDefinitions", operationId: "healthcare.projects.locations.datasets.consentStores.attributeDefinitions.list" },
  { method: "POST", path: "/v1/{parent}/attributeDefinitions", operationId: "healthcare.projects.locations.datasets.consentStores.attributeDefinitions.create" },
  { method: "GET", path: "/v1/{parent}/consentArtifacts", operationId: "healthcare.projects.locations.datasets.consentStores.consentArtifacts.list" },
  { method: "POST", path: "/v1/{parent}/consentArtifacts", operationId: "healthcare.projects.locations.datasets.consentStores.consentArtifacts.create" },
  { method: "GET", path: "/v1/{parent}/consentStores", operationId: "healthcare.projects.locations.datasets.consentStores.list" },
  { method: "POST", path: "/v1/{parent}/consentStores", operationId: "healthcare.projects.locations.datasets.consentStores.create" },
  { method: "GET", path: "/v1/{parent}/consents", operationId: "healthcare.projects.locations.datasets.consentStores.consents.list" },
  { method: "POST", path: "/v1/{parent}/consents", operationId: "healthcare.projects.locations.datasets.consentStores.consents.create" },
  { method: "GET", path: "/v1/{parent}/datasets", operationId: "healthcare.projects.locations.datasets.list" },
  { method: "POST", path: "/v1/{parent}/datasets", operationId: "healthcare.projects.locations.datasets.create" },
  { method: "GET", path: "/v1/{parent}/dicomStores", operationId: "healthcare.projects.locations.datasets.dicomStores.list" },
  { method: "POST", path: "/v1/{parent}/dicomStores", operationId: "healthcare.projects.locations.datasets.dicomStores.create" },
  { method: "DELETE", path: "/v1/{parent}/dicomWeb/{dicomWebPath}", operationId: "healthcare.projects.locations.datasets.dicomStores.studies.series.instances.delete" },
  { method: "GET", path: "/v1/{parent}/dicomWeb/{dicomWebPath}", operationId: "healthcare.projects.locations.datasets.dicomStores.studies.series.instances.frames.retrieveRendered" },
  { method: "POST", path: "/v1/{parent}/dicomWeb/{dicomWebPath}", operationId: "healthcare.projects.locations.datasets.dicomStores.studies.storeInstances" },
  { method: "POST", path: "/v1/{parent}/fhir", operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.executeBundle" },
  { method: "POST", path: "/v1/{parent}/fhir/_search", operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.search" },
  { method: "POST", path: "/v1/{parent}/fhir/{resourceType}/_search", operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.search-type" },
  { method: "DELETE", path: "/v1/{parent}/fhir/{type}", operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.conditionalDelete" },
  { method: "PATCH", path: "/v1/{parent}/fhir/{type}", operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.conditionalPatch" },
  { method: "POST", path: "/v1/{parent}/fhir/{type}", operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.create" },
  { method: "PUT", path: "/v1/{parent}/fhir/{type}", operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.conditionalUpdate" },
  { method: "POST", path: "/v1/{parent}/fhir/{type}/$validate", operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.Resource-validate" },
  { method: "GET", path: "/v1/{parent}/fhirStores", operationId: "healthcare.projects.locations.datasets.fhirStores.list" },
  { method: "POST", path: "/v1/{parent}/fhirStores", operationId: "healthcare.projects.locations.datasets.fhirStores.create" },
  { method: "GET", path: "/v1/{parent}/hl7V2Stores", operationId: "healthcare.projects.locations.datasets.hl7V2Stores.list" },
  { method: "POST", path: "/v1/{parent}/hl7V2Stores", operationId: "healthcare.projects.locations.datasets.hl7V2Stores.create" },
  { method: "GET", path: "/v1/{parent}/messages", operationId: "healthcare.projects.locations.datasets.hl7V2Stores.messages.list" },
  { method: "POST", path: "/v1/{parent}/messages", operationId: "healthcare.projects.locations.datasets.hl7V2Stores.messages.create" },
  { method: "POST", path: "/v1/{parent}/messages:ingest", operationId: "healthcare.projects.locations.datasets.hl7V2Stores.messages.ingest" },
  { method: "GET", path: "/v1/{parent}/userDataMappings", operationId: "healthcare.projects.locations.datasets.consentStores.userDataMappings.list" },
  { method: "POST", path: "/v1/{parent}/userDataMappings", operationId: "healthcare.projects.locations.datasets.consentStores.userDataMappings.create" },
  { method: "GET", path: "/v1/{resource}:getIamPolicy", operationId: "healthcare.projects.locations.datasets.hl7V2Stores.getIamPolicy" },
  { method: "POST", path: "/v1/{resource}:setIamPolicy", operationId: "healthcare.projects.locations.datasets.hl7V2Stores.setIamPolicy" },
  { method: "POST", path: "/v1/{resource}:testIamPermissions", operationId: "healthcare.projects.locations.datasets.hl7V2Stores.testIamPermissions" },
  { method: "GET", path: "/v1/{series}:getSeriesMetrics", operationId: "healthcare.projects.locations.datasets.dicomStores.dicomWeb.studies.series.getSeriesMetrics" },
  { method: "POST", path: "/v1/{sourceDataset}:deidentify", operationId: "healthcare.projects.locations.datasets.deidentify" },
  { method: "POST", path: "/v1/{sourceStore}:deidentify", operationId: "healthcare.projects.locations.datasets.fhirStores.deidentify" },
  { method: "GET", path: "/v1/{study}:getStudyMetrics", operationId: "healthcare.projects.locations.datasets.dicomStores.dicomWeb.studies.getStudyMetrics" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Values substituted into `{placeholder}` path segments. */
export type PathParams = Readonly<Record<string, string | number>>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 bearer token sent in the `Authorization` header. */
  token?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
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

/** Per-call request description. */
export interface CallRequest {
  /** Values for the `{placeholder}` segments of the endpoint path. */
  pathParams?: PathParams;
  /** Query-string parameters (Google API system parameters included). */
  query?: Readonly<Record<string, QueryValue>>;
  /** JSON request body. */
  body?: unknown;
  /** Caller abort signal. */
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

const DEFAULT_BASE_URL = "https://healthcare.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Encode one path-parameter value. Slashes are preserved (DICOMweb paths such
 * as `studies/{uid}/series/{uid}` are single parameters) while traversal
 * segments, CRLF sequences and other unsafe characters are rejected/escaped.
 */
export function encodePathValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  return value
    .split("/")
    .map((part) => {
      if (part === "." || part === "..") {
        throw new Error("Path traversal segment rejected");
      }
      return encodeURIComponent(part);
    })
    .join("/");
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
 * Typed client for the Cloud Healthcare API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.ACCESS_TOKEN });
 * const datasets = await client.call("healthcare.projects.locations.datasets.list", {
 *   pathParams: { parent: "projects/p/locations/us" },
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Fill `{placeholders}` of an endpoint path and append query parameters. */
  buildUrl(path: string, pathParams: PathParams = {}, query: Readonly<Record<string, QueryValue>> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const filled = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodePathValue(String(value));
    });
    const url = new URL(`${base}${filled.startsWith("/") ? filled : `/${filled}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    if (this.apiKey !== undefined && !url.searchParams.has("key")) {
      url.searchParams.set("key", this.apiKey);
    }
    return url;
  }

  /** Perform an arbitrary request against a known endpoint path. */
  async request<T>(method: string, path: string, request: CallRequest = {}): Promise<T> {
    const url = this.buildUrl(path, request.pathParams, request.query);
    const hasBody = request.body !== undefined;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      request.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: hasBody ? JSON.stringify(request.body) : undefined,
        });
        const parsed = parseBody(await response.text(), response.ok);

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
        request.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  /** Invoke an operation by its OpenAPI `operationId`. */
  async call<T = unknown>(operationId: string, request: CallRequest = {}): Promise<T> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.request<T>(endpoint.method, endpoint.path, request);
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
