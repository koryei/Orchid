/**
 * Zero-dependency TypeScript SDK for the Azure Time Series Insights management
 * API. Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { redactSecrets, sanitizeHeaderValue, sanitizeJsonBody, sanitizePathParam } from "./security";
import type {
  AccessPolicyCreateOrUpdateParameters,
  AccessPolicyListResponse,
  AccessPolicyParams,
  AccessPolicyResource,
  AccessPolicyUpdateParameters,
  ClientOptions,
  EnvironmentListResponse,
  EnvironmentParams,
  EnvironmentResource,
  EventHubEventSourceCreateOrUpdateParameters,
  EventHubEventSourceUpdateParameters,
  EventSourceListResponse,
  EventSourceParams,
  EventSourceResource,
  FetchLike,
  IoTHubEventSourceCreateOrUpdateParameters,
  IoTHubEventSourceUpdateParameters,
  LongTermEnvironmentCreateOrUpdateParameters,
  LongTermEnvironmentUpdateParameters,
  OperationListResult,
  PathValue,
  QueryValue,
  ReferenceDataSetCreateOrUpdateParameters,
  ReferenceDataSetListResponse,
  ReferenceDataSetParams,
  ReferenceDataSetResource,
  ReferenceDataSetUpdateParameters,
  RequestOptions,
  StandardEnvironmentCreateOrUpdateParameters,
  StandardEnvironmentUpdateParameters,
} from "./types";

export * from "./types";

/** Default API root taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Default `api-version` query parameter value. */
export const DEFAULT_API_VERSION = "2018-08-15-preview";

const TS = "/providers/Microsoft.TimeSeriesInsights";
const SUB = "/subscriptions/{subscriptionId}";
const RG = "/resourceGroups/{resourceGroupName}";
const ENVS = `${SUB}${RG}${TS}/environments`;
const ENV = `${ENVS}/{environmentName}`;
const APS = `${ENV}/accessPolicies`;
const AP = `${APS}/{accessPolicyName}`;
const ESS = `${ENV}/eventSources`;
const ES = `${ESS}/{eventSourceName}`;
const RDSS = `${ENV}/referenceDataSets`;
const RDS = `${RDSS}/{referenceDataSetName}`;

/** Status codes that are retried with exponential backoff. */
const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly { method: string; path: string; operationId: string }[] = [
  { method: "GET", path: `${TS}/operations`, operationId: "Operations_List" },
  { method: "GET", path: `${SUB}${TS}/environments`, operationId: "Environments_ListBySubscription" },
  { method: "GET", path: ENVS, operationId: "Environments_ListByResourceGroup" },
  { method: "DELETE", path: ENV, operationId: "Environments_Delete" },
  { method: "GET", path: ENV, operationId: "Environments_Get" },
  { method: "PATCH", path: ENV, operationId: "Environments_Update" },
  { method: "PUT", path: ENV, operationId: "Environments_CreateOrUpdate" },
  { method: "GET", path: APS, operationId: "AccessPolicies_ListByEnvironment" },
  { method: "DELETE", path: AP, operationId: "AccessPolicies_Delete" },
  { method: "GET", path: AP, operationId: "AccessPolicies_Get" },
  { method: "PATCH", path: AP, operationId: "AccessPolicies_Update" },
  { method: "PUT", path: AP, operationId: "AccessPolicies_CreateOrUpdate" },
  { method: "GET", path: ESS, operationId: "EventSources_ListByEnvironment" },
  { method: "DELETE", path: ES, operationId: "EventSources_Delete" },
  { method: "GET", path: ES, operationId: "EventSources_Get" },
  { method: "PATCH", path: ES, operationId: "EventSources_Update" },
  { method: "PUT", path: ES, operationId: "EventSources_CreateOrUpdate" },
  { method: "GET", path: RDSS, operationId: "ReferenceDataSets_ListByEnvironment" },
  { method: "DELETE", path: RDS, operationId: "ReferenceDataSets_Delete" },
  { method: "GET", path: RDS, operationId: "ReferenceDataSets_Get" },
  { method: "PATCH", path: RDS, operationId: "ReferenceDataSets_Update" },
  { method: "PUT", path: RDS, operationId: "ReferenceDataSets_CreateOrUpdate" },
];

/** Reject path templates that could escape the configured origin. */
function assertSafeTemplate(pathTemplate: string): void {
  if (!pathTemplate.startsWith("/")) {
    throw new Error("Unsafe endpoint path template");
  }
  if (pathTemplate.startsWith("//") || pathTemplate.includes("://")) {
    throw new Error("Unsafe endpoint path template");
  }
  if (pathTemplate.includes("..") || /[\\\u0000]/.test(pathTemplate)) {
    throw new Error("Unsafe endpoint path template");
  }
}

/** Redact a caught error while preserving its identity when nothing is secret. */
function redactError(error: unknown): unknown {
  if (!(error instanceof Error)) {
    return new Error("Request failed");
  }
  const redacted = redactSecrets(error.message);
  return redacted === error.message ? error : new Error(redacted);
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new ApiError("Request aborted", 0, undefined));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    if (signal?.aborted) {
      onAbort();
      return;
    }
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Parse a `Retry-After` header expressed either as delta-seconds or as an HTTP
 * date into a bounded millisecond delay. Returns `undefined` when unusable.
 */
export function parseRetryAfter(header: string | null, maxDelayMs: number, now = Date.now()): number | undefined {
  const raw = header?.trim() ?? "";
  if (raw === "") {
    return undefined;
  }
  if (/^-?\d+(?:\.\d+)?$/.test(raw)) {
    const seconds = Number(raw);
    return seconds >= 0 ? Math.min(Math.round(seconds * 1000), maxDelayMs) : undefined;
  }
  const date = Date.parse(raw);
  if (Number.isNaN(date)) {
    return undefined;
  }
  return Math.min(Math.max(date - now, 0), maxDelayMs);
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/** Error thrown for non-2xx responses, timeouts, aborts or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/**
 * Typed client for the Azure Time Series Insights management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken, subscriptionId });
 * const environments = await client.listEnvironmentsBySubscription();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly fetchFn: FetchLike;
  private tokenFlight: Promise<string> | null = null;
  private tokenGeneration = 0;

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (!/^https?:$/.test(base.protocol)) {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username !== "" || base.password !== "") {
      throw new Error("Base URL must not contain credentials");
    }
    assertSafeTemplate(pathTemplate);
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const prefix = `${base.origin}${base.pathname.replace(/\/+$/, "")}`;
    const url = new URL(`${prefix}${resolved}`);
    if (url.origin !== base.origin || url.host !== base.host) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, `${value}`);
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.TimeSeriesInsights/operations` — list provider operations. */
  listOperations(o: RequestOptions = {}): Promise<OperationListResult> {
    return this.request("GET", `${TS}/operations`, {}, undefined, o);
  }

  /** `GET .../subscriptions/{subscriptionId}/.../environments` — list environments in a subscription. */
  listEnvironmentsBySubscription(o: RequestOptions = {}): Promise<EnvironmentListResponse> {
    return this.request("GET", `${SUB}${TS}/environments`, {}, undefined, o);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../environments` — list environments in a resource group. */
  listEnvironmentsByResourceGroup(rg: string, o: RequestOptions = {}): Promise<EnvironmentListResponse> {
    return this.request("GET", ENVS, { resourceGroupName: rg }, undefined, o);
  }

  /** `GET .../environments/{environmentName}` — get one environment. */
  getEnvironment(p: EnvironmentParams, expand?: string, o: RequestOptions = {}): Promise<EnvironmentResource> {
    return this.request("GET", ENV, { ...p }, undefined, o, { $expand: expand });
  }

  /** `PUT .../environments/{environmentName}` — create or update an environment (long running). */
  createOrUpdateEnvironment(
    p: EnvironmentParams,
    body: StandardEnvironmentCreateOrUpdateParameters | LongTermEnvironmentCreateOrUpdateParameters,
    o: RequestOptions = {}
  ): Promise<EnvironmentResource> {
    return this.request("PUT", ENV, { ...p }, body, o);
  }

  /** `PATCH .../environments/{environmentName}` — update an environment (long running). */
  updateEnvironment(
    p: EnvironmentParams,
    body: StandardEnvironmentUpdateParameters | LongTermEnvironmentUpdateParameters,
    o: RequestOptions = {}
  ): Promise<EnvironmentResource> {
    return this.request("PATCH", ENV, { ...p }, body, o);
  }

  /** `DELETE .../environments/{environmentName}` — delete an environment. */
  async deleteEnvironment(p: EnvironmentParams, o: RequestOptions = {}): Promise<void> {
    await this.request("DELETE", ENV, { ...p }, undefined, o);
  }

  /** `GET .../environments/{environmentName}/accessPolicies` — list access policies. */
  listAccessPolicies(p: EnvironmentParams, o: RequestOptions = {}): Promise<AccessPolicyListResponse> {
    return this.request("GET", APS, { ...p }, undefined, o);
  }

  /** `GET .../accessPolicies/{accessPolicyName}` — get one access policy. */
  getAccessPolicy(p: AccessPolicyParams, o: RequestOptions = {}): Promise<AccessPolicyResource> {
    return this.request("GET", AP, { ...p }, undefined, o);
  }

  /** `PUT .../accessPolicies/{accessPolicyName}` — create or update an access policy. */
  createOrUpdateAccessPolicy(
    p: AccessPolicyParams,
    body: AccessPolicyCreateOrUpdateParameters,
    o: RequestOptions = {}
  ): Promise<AccessPolicyResource> {
    return this.request("PUT", AP, { ...p }, body, o);
  }

  /** `PATCH .../accessPolicies/{accessPolicyName}` — update an access policy. */
  updateAccessPolicy(
    p: AccessPolicyParams,
    body: AccessPolicyUpdateParameters,
    o: RequestOptions = {}
  ): Promise<AccessPolicyResource> {
    return this.request("PATCH", AP, { ...p }, body, o);
  }

  /** `DELETE .../accessPolicies/{accessPolicyName}` — delete an access policy. */
  async deleteAccessPolicy(p: AccessPolicyParams, o: RequestOptions = {}): Promise<void> {
    await this.request("DELETE", AP, { ...p }, undefined, o);
  }

  /** `GET .../environments/{environmentName}/eventSources` — list event sources. */
  listEventSources(p: EnvironmentParams, o: RequestOptions = {}): Promise<EventSourceListResponse> {
    return this.request("GET", ESS, { ...p }, undefined, o);
  }

  /** `GET .../eventSources/{eventSourceName}` — get one event source. */
  getEventSource(p: EventSourceParams, o: RequestOptions = {}): Promise<EventSourceResource> {
    return this.request("GET", ES, { ...p }, undefined, o);
  }

  /** `PUT .../eventSources/{eventSourceName}` — create or update an event source. */
  createOrUpdateEventSource(
    p: EventSourceParams,
    body: EventHubEventSourceCreateOrUpdateParameters | IoTHubEventSourceCreateOrUpdateParameters,
    o: RequestOptions = {}
  ): Promise<EventSourceResource> {
    return this.request("PUT", ES, { ...p }, body, o);
  }

  /** `PATCH .../eventSources/{eventSourceName}` — update an event source. */
  updateEventSource(
    p: EventSourceParams,
    body: EventHubEventSourceUpdateParameters | IoTHubEventSourceUpdateParameters,
    o: RequestOptions = {}
  ): Promise<EventSourceResource> {
    return this.request("PATCH", ES, { ...p }, body, o);
  }

  /** `DELETE .../eventSources/{eventSourceName}` — delete an event source. */
  async deleteEventSource(p: EventSourceParams, o: RequestOptions = {}): Promise<void> {
    await this.request("DELETE", ES, { ...p }, undefined, o);
  }

  /** `GET .../environments/{environmentName}/referenceDataSets` — list reference data sets. */
  listReferenceDataSets(p: EnvironmentParams, o: RequestOptions = {}): Promise<ReferenceDataSetListResponse> {
    return this.request("GET", RDSS, { ...p }, undefined, o);
  }

  /** `GET .../referenceDataSets/{referenceDataSetName}` — get one reference data set. */
  getReferenceDataSet(p: ReferenceDataSetParams, o: RequestOptions = {}): Promise<ReferenceDataSetResource> {
    return this.request("GET", RDS, { ...p }, undefined, o);
  }

  /** `PUT .../referenceDataSets/{referenceDataSetName}` — create or update a reference data set. */
  createOrUpdateReferenceDataSet(
    p: ReferenceDataSetParams,
    body: ReferenceDataSetCreateOrUpdateParameters,
    o: RequestOptions = {}
  ): Promise<ReferenceDataSetResource> {
    return this.request("PUT", RDS, { ...p }, body, o);
  }

  /** `PATCH .../referenceDataSets/{referenceDataSetName}` — update a reference data set. */
  updateReferenceDataSet(
    p: ReferenceDataSetParams,
    body: ReferenceDataSetUpdateParameters,
    o: RequestOptions = {}
  ): Promise<ReferenceDataSetResource> {
    return this.request("PATCH", RDS, { ...p }, body, o);
  }

  /** `DELETE .../referenceDataSets/{referenceDataSetName}` — delete a reference data set. */
  async deleteReferenceDataSet(p: ReferenceDataSetParams, o: RequestOptions = {}): Promise<void> {
    await this.request("DELETE", RDS, { ...p }, undefined, o);
  }

  /**
   * Resolve the bearer token, single-flighting concurrent OAuth refreshes so a
   * burst of parallel requests performs at most one refresh per generation.
   */
  private resolveToken(): Promise<string> | undefined {
    const source = this.accessToken;
    if (source === undefined) {
      return undefined;
    }
    if (typeof source === "string") {
      return Promise.resolve(source);
    }
    if (this.tokenFlight === null) {
      const flight: Promise<string> = Promise.resolve()
        .then(() => source())
        .then((token) => token)
        .catch((error: unknown) => {
          if (this.tokenFlight === flight) {
            this.tokenFlight = null;
          }
          throw error;
        });
      this.tokenFlight = flight;
    }
    return this.tokenFlight;
  }

  /** Drop the cached token so the next request triggers a fresh OAuth refresh. */
  private invalidateToken(): void {
    this.tokenFlight = null;
    this.tokenGeneration += 1;
  }

  private retryDelay(retryAfter: string | null, attempt: number): number {
    const parsed = parseRetryAfter(retryAfter, this.maxDelayMs);
    if (parsed !== undefined) {
      return parsed;
    }
    return Math.min(this.baseDelayMs * attempt, this.maxDelayMs);
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    o: RequestOptions,
    query: Record<string, QueryValue> = {}
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, { ...query, "api-version": o.apiVersion ?? this.apiVersion });
    const payload = body === undefined ? undefined : sanitizeJsonBody(body);
    let attempt = 0;
    let refreshed = false;
    for (;;) {
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forward = (): void => controller.abort();
      o.signal?.addEventListener("abort", forward, { once: true });
      try {
        if (o.signal?.aborted) {
          throw new ApiError("Request aborted", 0, undefined);
        }
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderValue(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const generation = this.tokenGeneration;
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok, response.status);
        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && !refreshed && typeof this.accessToken === "function") {
          refreshed = true;
          if (generation === this.tokenGeneration) {
            this.invalidateToken();
          }
          continue;
        }
        const retryable = RETRYABLE_STATUS.has(response.status) || response.status >= 500;
        if (!retryable || attempt >= this.maxRetries) {
          throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
        }
        attempt += 1;
        await sleep(this.retryDelay(response.headers.get("Retry-After"), attempt), o.signal);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (timedOut) {
          throw new ApiError(`Request timed out after ${this.timeoutMs}ms`, 408, undefined);
        }
        if (o.signal?.aborted) {
          throw new ApiError("Request aborted", 0, undefined);
        }
        if (attempt >= this.maxRetries) {
          throw redactError(error);
        }
        attempt += 1;
        await sleep(Math.min(this.baseDelayMs * attempt, this.maxDelayMs), o.signal);
      } finally {
        clearTimeout(timer);
        o.signal?.removeEventListener("abort", forward);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}
