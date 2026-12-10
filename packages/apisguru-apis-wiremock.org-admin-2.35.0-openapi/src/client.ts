/**
 * Zero-dependency TypeScript SDK for the WireMock admin API
 * (`apisguru-apis-wiremock.org-admin-2.35.0-openapi`).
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
  { method: "GET", path: "/__admin/mappings", operationId: "getStubMappings" },
  { method: "POST", path: "/__admin/mappings", operationId: "createStubMapping" },
  { method: "DELETE", path: "/__admin/mappings", operationId: "deleteAllStubMappings" },
  { method: "POST", path: "/__admin/mappings/find-by-metadata", operationId: "findStubMappingsByMetadata" },
  { method: "POST", path: "/__admin/mappings/import", operationId: "importStubMappings" },
  { method: "POST", path: "/__admin/mappings/remove-by-metadata", operationId: "removeStubMappingsByMetadata" },
  { method: "POST", path: "/__admin/mappings/reset", operationId: "resetStubMappings" },
  { method: "POST", path: "/__admin/mappings/save", operationId: "saveStubMappings" },
  { method: "GET", path: "/__admin/mappings/{stubMappingId}", operationId: "getStubMapping" },
  { method: "PUT", path: "/__admin/mappings/{stubMappingId}", operationId: "updateStubMapping" },
  { method: "DELETE", path: "/__admin/mappings/{stubMappingId}", operationId: "deleteStubMapping" },
  { method: "POST", path: "/__admin/near-misses/request", operationId: "findNearMissesForRequest" },
  { method: "POST", path: "/__admin/near-misses/request-pattern", operationId: "findNearMissesForRequestPattern" },
  { method: "POST", path: "/__admin/recordings/snapshot", operationId: "takeSnapshotRecording" },
  { method: "POST", path: "/__admin/recordings/start", operationId: "startRecording" },
  { method: "GET", path: "/__admin/recordings/status", operationId: "getRecordingStatus" },
  { method: "POST", path: "/__admin/recordings/stop", operationId: "stopRecording" },
  { method: "GET", path: "/__admin/requests", operationId: "getRequests" },
  { method: "DELETE", path: "/__admin/requests", operationId: "deleteAllRequests" },
  { method: "POST", path: "/__admin/requests/count", operationId: "countRequests" },
  { method: "POST", path: "/__admin/requests/find", operationId: "findRequests" },
  { method: "POST", path: "/__admin/requests/remove", operationId: "removeRequests" },
  { method: "POST", path: "/__admin/requests/remove-by-metadata", operationId: "removeRequestsByMetadata" },
  { method: "POST", path: "/__admin/requests/reset", operationId: "resetRequests" },
  { method: "GET", path: "/__admin/requests/unmatched", operationId: "getUnmatchedRequests" },
  { method: "GET", path: "/__admin/requests/unmatched/near-misses", operationId: "getUnmatchedRequestsNearMisses" },
  { method: "GET", path: "/__admin/requests/{requestId}", operationId: "getRequest" },
  { method: "DELETE", path: "/__admin/requests/{requestId}", operationId: "deleteRequest" },
  { method: "POST", path: "/__admin/reset", operationId: "resetAll" },
  { method: "GET", path: "/__admin/scenarios", operationId: "getScenarios" },
  { method: "POST", path: "/__admin/scenarios/reset", operationId: "resetScenarios" },
  { method: "POST", path: "/__admin/settings", operationId: "updateSettings" },
  { method: "POST", path: "/__admin/shutdown", operationId: "shutdown" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form JSON document used by the admin API request bodies. */
export type JsonObject = Record<string, unknown>;

/** Payload accepted when creating or updating a stub mapping. */
export type StubMappingInput = JsonObject;

/** Payload accepted when matching logged requests against criteria. */
export type RequestPatternInput = JsonObject;

/** A WireMock stub mapping as returned by the admin API. */
export interface StubMapping {
  id?: string;
  uuid?: string;
  name?: string;
  priority?: number;
  persistent?: boolean;
  metadata?: JsonObject;
  request?: JsonObject;
  response?: JsonObject;
  scenarioName?: string;
  requiredScenarioState?: string;
  newScenarioState?: string;
  postServeActions?: JsonObject;
}

/** Envelope returned when listing stub mappings. */
export interface StubMappingsResult {
  mappings?: StubMapping[];
  meta?: { total: number };
}

/** Envelope returned when listing logged requests. */
export interface RequestsResult {
  requests?: JsonObject[];
  meta?: { total: number };
  requestJournalDisabled?: boolean;
}

/** A near miss pairing a logged request with the closest stub pattern. */
export interface NearMiss {
  request?: JsonObject;
  requestPattern?: JsonObject;
  matchResult?: JsonObject;
}

/** Envelope returned by the near-miss endpoints. */
export interface NearMissesResult {
  nearMisses?: NearMiss[];
}

/** Envelope returned by the scenario listing endpoint. */
export interface ScenariosResult {
  scenarios?: JsonObject[];
}

/** Response of the request counting endpoint. */
export interface RequestCountResult {
  count?: number;
}

/** Response of the recording status endpoint. */
export interface RecordingStatusResult {
  status?: "NeverStarted" | "Recording" | "Stopped";
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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

/** Pagination parameters of `GET /__admin/mappings`. */
export interface ListMappingsParams {
  limit?: number;
  offset?: number;
}

/** Filter parameters of `GET /__admin/requests`. */
export interface ListRequestsParams {
  limit?: string;
  since?: string;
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

const DEFAULT_BASE_URL = "http://localhost:8080";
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

function pathSegment(value: string, name: string): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`${name} is required`);
  }
  return encodeURIComponent(raw);
}

/**
 * Typed client for the WireMock admin API.
 *
 * @example
 * const client = new OrchidClient({ baseUrl: "http://localhost:8080" });
 * const { mappings } = await client.getStubMappings({ limit: 10 });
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

  /** `GET /__admin/mappings` - all stub mappings. */
  async getStubMappings(params: ListMappingsParams = {}, options: RequestOptions = {}): Promise<StubMappingsResult> {
    return this.send<StubMappingsResult>("GET", "/__admin/mappings", { limit: params.limit, offset: params.offset }, undefined, options);
  }

  /** `POST /__admin/mappings` - create a new stub mapping. */
  async createStubMapping(body: StubMappingInput, options: RequestOptions = {}): Promise<StubMapping> {
    return this.send<StubMapping>("POST", "/__admin/mappings", undefined, body, options);
  }

  /** `DELETE /__admin/mappings` - delete all stub mappings. */
  async deleteAllStubMappings(options: RequestOptions = {}): Promise<void> {
    return this.send<void>("DELETE", "/__admin/mappings", undefined, undefined, options);
  }

  /** `POST /__admin/mappings/find-by-metadata` - find stubs by metadata. */
  async findStubMappingsByMetadata(body: JsonObject, options: RequestOptions = {}): Promise<StubMappingsResult> {
    return this.send<StubMappingsResult>("POST", "/__admin/mappings/find-by-metadata", undefined, body, options);
  }

  /** `POST /__admin/mappings/import` - import stub mappings into the backing store. */
  async importStubMappings(body: JsonObject, options: RequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/__admin/mappings/import", undefined, body, options);
  }

  /** `POST /__admin/mappings/remove-by-metadata` - delete stubs matching metadata. */
  async removeStubMappingsByMetadata(body: JsonObject, options: RequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/__admin/mappings/remove-by-metadata", undefined, body, options);
  }

  /** `POST /__admin/mappings/reset` - restore the default stub mappings. */
  async resetStubMappings(options: RequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/__admin/mappings/reset", undefined, undefined, options);
  }

  /** `POST /__admin/mappings/save` - persist stub mappings to the backing store. */
  async saveStubMappings(options: RequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/__admin/mappings/save", undefined, undefined, options);
  }

  /** `GET /__admin/mappings/{stubMappingId}` - stub mapping by ID. */
  async getStubMapping(stubMappingId: string, options: RequestOptions = {}): Promise<StubMapping> {
    const path = `/__admin/mappings/${pathSegment(stubMappingId, "stubMappingId")}`;
    return this.send<StubMapping>("GET", path, undefined, undefined, options);
  }

  /** `PUT /__admin/mappings/{stubMappingId}` - update a stub mapping. */
  async updateStubMapping(
    stubMappingId: string,
    body: StubMappingInput,
    options: RequestOptions = {}
  ): Promise<StubMapping> {
    const path = `/__admin/mappings/${pathSegment(stubMappingId, "stubMappingId")}`;
    return this.send<StubMapping>("PUT", path, undefined, body, options);
  }

  /** `DELETE /__admin/mappings/{stubMappingId}` - delete a stub mapping. */
  async deleteStubMapping(stubMappingId: string, options: RequestOptions = {}): Promise<void> {
    const path = `/__admin/mappings/${pathSegment(stubMappingId, "stubMappingId")}`;
    return this.send<void>("DELETE", path, undefined, undefined, options);
  }

  /** `POST /__admin/near-misses/request` - near misses for a specific request. */
  async findNearMissesForRequest(body: JsonObject, options: RequestOptions = {}): Promise<NearMissesResult> {
    return this.send<NearMissesResult>("POST", "/__admin/near-misses/request", undefined, body, options);
  }

  /** `POST /__admin/near-misses/request-pattern` - near misses for a request pattern. */
  async findNearMissesForRequestPattern(
    body: RequestPatternInput,
    options: RequestOptions = {}
  ): Promise<NearMissesResult> {
    return this.send<NearMissesResult>("POST", "/__admin/near-misses/request-pattern", undefined, body, options);
  }

  /** `POST /__admin/recordings/snapshot` - take a snapshot recording. */
  async takeSnapshotRecording(body: JsonObject, options: RequestOptions = {}): Promise<StubMappingsResult> {
    return this.send<StubMappingsResult>("POST", "/__admin/recordings/snapshot", undefined, body, options);
  }

  /** `POST /__admin/recordings/start` - start recording. */
  async startRecording(body: JsonObject, options: RequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/__admin/recordings/start", undefined, body, options);
  }

  /** `GET /__admin/recordings/status` - recording status. */
  async getRecordingStatus(options: RequestOptions = {}): Promise<RecordingStatusResult> {
    return this.send<RecordingStatusResult>("GET", "/__admin/recordings/status", undefined, undefined, options);
  }

  /** `POST /__admin/recordings/stop` - stop recording and return captured stubs. */
  async stopRecording(options: RequestOptions = {}): Promise<StubMappingsResult> {
    return this.send<StubMappingsResult>("POST", "/__admin/recordings/stop", undefined, undefined, options);
  }

  /** `GET /__admin/requests` - all requests in the journal. */
  async getRequests(params: ListRequestsParams = {}, options: RequestOptions = {}): Promise<RequestsResult> {
    return this.send<RequestsResult>(
      "GET",
      "/__admin/requests",
      { limit: params.limit, since: params.since },
      undefined,
      options
    );
  }

  /** `DELETE /__admin/requests` - empty the request journal. */
  async deleteAllRequests(options: RequestOptions = {}): Promise<void> {
    return this.send<void>("DELETE", "/__admin/requests", undefined, undefined, options);
  }

  /** `POST /__admin/requests/count` - count requests matching a pattern. */
  async countRequests(body: RequestPatternInput, options: RequestOptions = {}): Promise<RequestCountResult> {
    return this.send<RequestCountResult>("POST", "/__admin/requests/count", undefined, body, options);
  }

  /** `POST /__admin/requests/find` - find requests matching a pattern. */
  async findRequests(body: RequestPatternInput, options: RequestOptions = {}): Promise<RequestsResult> {
    return this.send<RequestsResult>("POST", "/__admin/requests/find", undefined, body, options);
  }

  /** `POST /__admin/requests/remove` - remove requests matching a pattern. */
  async removeRequests(body: RequestPatternInput, options: RequestOptions = {}): Promise<RequestsResult> {
    return this.send<RequestsResult>("POST", "/__admin/requests/remove", undefined, body, options);
  }

  /** `POST /__admin/requests/remove-by-metadata` - remove requests matching metadata. */
  async removeRequestsByMetadata(body: JsonObject, options: RequestOptions = {}): Promise<RequestsResult> {
    return this.send<RequestsResult>("POST", "/__admin/requests/remove-by-metadata", undefined, body, options);
  }

  /** `POST /__admin/requests/reset` - empty the request journal (deprecated). */
  async resetRequests(options: RequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/__admin/requests/reset", undefined, undefined, options);
  }

  /** `GET /__admin/requests/unmatched` - requests not matched by any stub. */
  async getUnmatchedRequests(options: RequestOptions = {}): Promise<RequestsResult> {
    return this.send<RequestsResult>("GET", "/__admin/requests/unmatched", undefined, undefined, options);
  }

  /** `GET /__admin/requests/unmatched/near-misses` - near misses of unmatched requests. */
  async getUnmatchedRequestsNearMisses(options: RequestOptions = {}): Promise<NearMissesResult> {
    return this.send<NearMissesResult>("GET", "/__admin/requests/unmatched/near-misses", undefined, undefined, options);
  }

  /** `GET /__admin/requests/{requestId}` - logged request by ID. */
  async getRequest(requestId: string, options: RequestOptions = {}): Promise<JsonObject> {
    const path = `/__admin/requests/${pathSegment(requestId, "requestId")}`;
    return this.send<JsonObject>("GET", path, undefined, undefined, options);
  }

  /** `DELETE /__admin/requests/{requestId}` - delete a logged request. */
  async deleteRequest(requestId: string, options: RequestOptions = {}): Promise<void> {
    const path = `/__admin/requests/${pathSegment(requestId, "requestId")}`;
    return this.send<void>("DELETE", path, undefined, undefined, options);
  }

  /** `POST /__admin/reset` - reset mappings and the request journal. */
  async resetAll(options: RequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/__admin/reset", undefined, undefined, options);
  }

  /** `GET /__admin/scenarios` - all scenarios. */
  async getScenarios(options: RequestOptions = {}): Promise<ScenariosResult> {
    return this.send<ScenariosResult>("GET", "/__admin/scenarios", undefined, undefined, options);
  }

  /** `POST /__admin/scenarios/reset` - reset the state of all scenarios. */
  async resetScenarios(options: RequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/__admin/scenarios/reset", undefined, undefined, options);
  }

  /** `POST /__admin/settings` - update global settings. */
  async updateSettings(body: JsonObject, options: RequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/__admin/settings", undefined, body, options);
  }

  /** `POST /__admin/shutdown` - shut the WireMock server down. */
  async shutdown(options: RequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/__admin/shutdown", undefined, undefined, options);
  }

  private async send<T>(
    method: string,
    path: string,
    query?: Record<string, QueryValue>,
    body?: unknown,
    options: RequestOptions = {}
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
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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

    throw lastError instanceof Error ? lastError : new Error(`Request failed: ${method} ${path}`);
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
