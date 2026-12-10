/**
 * Zero-dependency TypeScript SDK for the Azure Deployment Manager (ADM) REST API
 * (`apisguru-apis-azure.com-deploymentmanager-2019-11-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Loose JSON object returned by the Azure Resource Manager endpoints. */
export interface JsonObject {
  [key: string]: unknown;
}

/** JSON array payload returned by the list endpoints. */
export type JsonList = JsonObject[];

/** Request body accepted by the create-or-update endpoints. */
export type JsonBody = Record<string, unknown>;

/** Detailed error information of any failure. */
export interface CloudErrorBody {
  code?: string;
  message?: string;
  target?: string;
  details?: CloudErrorBody[];
}

/** Standard Azure error envelope. */
export interface CloudError {
  error?: CloudErrorBody;
}

const P_OPERATIONS = "/providers/Microsoft.DeploymentManager/operations";
const P_RG =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DeploymentManager";
const P_ARTIFACT_SOURCES = `${P_RG}/artifactSources`;
const P_ARTIFACT_SOURCE = `${P_ARTIFACT_SOURCES}/{artifactSourceName}`;
const P_ROLLOUTS = `${P_RG}/rollouts`;
const P_ROLLOUT = `${P_ROLLOUTS}/{rolloutName}`;
const P_TOPOLOGIES = `${P_RG}/serviceTopologies`;
const P_TOPOLOGY = `${P_TOPOLOGIES}/{serviceTopologyName}`;
const P_SERVICES = `${P_TOPOLOGY}/services`;
const P_SERVICE = `${P_SERVICES}/{serviceName}`;
const P_SERVICE_UNITS = `${P_SERVICE}/serviceUnits`;
const P_SERVICE_UNIT = `${P_SERVICE_UNITS}/{serviceUnitName}`;
const P_STEPS = `${P_RG}/steps`;
const P_STEP = `${P_STEPS}/{stepName}`;

/** Every path template used by the SDK, keyed by resource. */
export const API_PATHS = {
  operations: P_OPERATIONS,
  artifactSources: P_ARTIFACT_SOURCES,
  artifactSource: P_ARTIFACT_SOURCE,
  rollouts: P_ROLLOUTS,
  rollout: P_ROLLOUT,
  serviceTopologies: P_TOPOLOGIES,
  serviceTopology: P_TOPOLOGY,
  services: P_SERVICES,
  service: P_SERVICE,
  serviceUnits: P_SERVICE_UNITS,
  serviceUnit: P_SERVICE_UNIT,
  steps: P_STEPS,
  step: P_STEP,
} as const;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: P_OPERATIONS, operationId: "Operations_List" },
  { method: "GET", path: P_ARTIFACT_SOURCES, operationId: "ArtifactSources_List" },
  { method: "GET", path: P_ARTIFACT_SOURCE, operationId: "ArtifactSources_Get" },
  { method: "PUT", path: P_ARTIFACT_SOURCE, operationId: "ArtifactSources_CreateOrUpdate" },
  { method: "DELETE", path: P_ARTIFACT_SOURCE, operationId: "ArtifactSources_Delete" },
  { method: "GET", path: P_ROLLOUTS, operationId: "Rollouts_List" },
  { method: "GET", path: P_ROLLOUT, operationId: "Rollouts_Get" },
  { method: "PUT", path: P_ROLLOUT, operationId: "Rollouts_CreateOrUpdate" },
  { method: "DELETE", path: P_ROLLOUT, operationId: "Rollouts_Delete" },
  { method: "POST", path: `${P_ROLLOUT}/cancel`, operationId: "Rollouts_Cancel" },
  { method: "POST", path: `${P_ROLLOUT}/restart`, operationId: "Rollouts_Restart" },
  { method: "GET", path: P_TOPOLOGIES, operationId: "ServiceTopologies_List" },
  { method: "GET", path: P_TOPOLOGY, operationId: "ServiceTopologies_Get" },
  { method: "PUT", path: P_TOPOLOGY, operationId: "ServiceTopologies_CreateOrUpdate" },
  { method: "DELETE", path: P_TOPOLOGY, operationId: "ServiceTopologies_Delete" },
  { method: "GET", path: P_SERVICES, operationId: "Services_List" },
  { method: "GET", path: P_SERVICE, operationId: "Services_Get" },
  { method: "PUT", path: P_SERVICE, operationId: "Services_CreateOrUpdate" },
  { method: "DELETE", path: P_SERVICE, operationId: "Services_Delete" },
  { method: "GET", path: P_SERVICE_UNITS, operationId: "ServiceUnits_List" },
  { method: "GET", path: P_SERVICE_UNIT, operationId: "ServiceUnits_Get" },
  { method: "PUT", path: P_SERVICE_UNIT, operationId: "ServiceUnits_CreateOrUpdate" },
  { method: "DELETE", path: P_SERVICE_UNIT, operationId: "ServiceUnits_Delete" },
  { method: "GET", path: P_STEPS, operationId: "Steps_List" },
  { method: "GET", path: P_STEP, operationId: "Steps_Get" },
  { method: "PUT", path: P_STEP, operationId: "Steps_CreateOrUpdate" },
  { method: "DELETE", path: P_STEP, operationId: "Steps_Delete" },
];

/** Optional `api-version` override accepted by every operation. */
export interface ApiVersionParam {
  apiVersion?: string;
}

/** Subscription and resource-group scope shared by most operations. */
export interface Scope extends ApiVersionParam {
  subscriptionId: string;
  resourceGroupName: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2019-11-01-preview`). */
  apiVersion?: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-11-01-preview";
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

function fillPath(template: string, params: Record<string, string | undefined>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

function scopeParams(scope: Scope): Record<string, string | undefined> {
  return { subscriptionId: scope.subscriptionId, resourceGroupName: scope.resourceGroupName };
}

/**
 * Typed client for the Azure Deployment Manager REST API.
 *
 * @example
 * const client = new OrchidClient({ apiVersion: "2019-11-01-preview" });
 * const sources = await client.artifactSourcesList({ subscriptionId, resourceGroupName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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

  /** `GET /providers/Microsoft.DeploymentManager/operations` */
  operationsList(params: ApiVersionParam & RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("GET", P_OPERATIONS, {}, this.av(params), undefined, params);
  }

  /** `GET .../artifactSources` */
  artifactSourcesList(params: Scope, options: RequestOptions = {}): Promise<JsonList> {
    return this.call<JsonList>(
      "GET",
      P_ARTIFACT_SOURCES,
      scopeParams(params),
      this.av(params),
      undefined,
      options
    );
  }

  /** `GET .../artifactSources/{artifactSourceName}` */
  artifactSourcesGet(
    params: Scope & { artifactSourceName: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      P_ARTIFACT_SOURCE,
      { ...scopeParams(params), artifactSourceName: params.artifactSourceName },
      this.av(params),
      undefined,
      options
    );
  }

  /** `PUT .../artifactSources/{artifactSourceName}` */
  artifactSourcesCreateOrUpdate(
    params: Scope & { artifactSourceName: string; body: JsonBody },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "PUT",
      P_ARTIFACT_SOURCE,
      { ...scopeParams(params), artifactSourceName: params.artifactSourceName },
      this.av(params),
      params.body,
      options
    );
  }

  /** `DELETE .../artifactSources/{artifactSourceName}` */
  artifactSourcesDelete(
    params: Scope & { artifactSourceName: string },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call<void>(
      "DELETE",
      P_ARTIFACT_SOURCE,
      { ...scopeParams(params), artifactSourceName: params.artifactSourceName },
      this.av(params),
      undefined,
      options
    );
  }

  /** `GET .../rollouts` */
  rolloutsList(params: Scope, options: RequestOptions = {}): Promise<JsonList> {
    return this.call<JsonList>("GET", P_ROLLOUTS, scopeParams(params), this.av(params), undefined, options);
  }

  /** `GET .../rollouts/{rolloutName}` */
  rolloutsGet(
    params: Scope & { rolloutName: string; retryAttempt?: number },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      P_ROLLOUT,
      { ...scopeParams(params), rolloutName: params.rolloutName },
      { ...this.av(params), retryAttempt: params.retryAttempt },
      undefined,
      options
    );
  }

  /** `PUT .../rollouts/{rolloutName}` */
  rolloutsCreateOrUpdate(
    params: Scope & { rolloutName: string; body: JsonBody },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "PUT",
      P_ROLLOUT,
      { ...scopeParams(params), rolloutName: params.rolloutName },
      this.av(params),
      params.body,
      options
    );
  }

  /** `DELETE .../rollouts/{rolloutName}` */
  rolloutsDelete(params: Scope & { rolloutName: string }, options: RequestOptions = {}): Promise<void> {
    return this.call<void>(
      "DELETE",
      P_ROLLOUT,
      { ...scopeParams(params), rolloutName: params.rolloutName },
      this.av(params),
      undefined,
      options
    );
  }

  /** `POST .../rollouts/{rolloutName}/cancel` */
  rolloutsCancel(params: Scope & { rolloutName: string }, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>(
      "POST",
      `${P_ROLLOUT}/cancel`,
      { ...scopeParams(params), rolloutName: params.rolloutName },
      this.av(params),
      undefined,
      options
    );
  }

  /** `POST .../rollouts/{rolloutName}/restart` */
  rolloutsRestart(
    params: Scope & { rolloutName: string; skipSucceeded?: boolean },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "POST",
      `${P_ROLLOUT}/restart`,
      { ...scopeParams(params), rolloutName: params.rolloutName },
      { ...this.av(params), skipSucceeded: params.skipSucceeded },
      undefined,
      options
    );
  }

  /** `GET .../serviceTopologies` */
  serviceTopologiesList(params: Scope, options: RequestOptions = {}): Promise<JsonList> {
    return this.call<JsonList>(
      "GET",
      P_TOPOLOGIES,
      scopeParams(params),
      this.av(params),
      undefined,
      options
    );
  }

  /** `GET .../serviceTopologies/{serviceTopologyName}` */
  serviceTopologiesGet(
    params: Scope & { serviceTopologyName: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      P_TOPOLOGY,
      { ...scopeParams(params), serviceTopologyName: params.serviceTopologyName },
      this.av(params),
      undefined,
      options
    );
  }

  /** `PUT .../serviceTopologies/{serviceTopologyName}` */
  serviceTopologiesCreateOrUpdate(
    params: Scope & { serviceTopologyName: string; body: JsonBody },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "PUT",
      P_TOPOLOGY,
      { ...scopeParams(params), serviceTopologyName: params.serviceTopologyName },
      this.av(params),
      params.body,
      options
    );
  }

  /** `DELETE .../serviceTopologies/{serviceTopologyName}` */
  serviceTopologiesDelete(
    params: Scope & { serviceTopologyName: string },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call<void>(
      "DELETE",
      P_TOPOLOGY,
      { ...scopeParams(params), serviceTopologyName: params.serviceTopologyName },
      this.av(params),
      undefined,
      options
    );
  }

  /** `GET .../serviceTopologies/{serviceTopologyName}/services` */
  servicesList(
    params: Scope & { serviceTopologyName: string },
    options: RequestOptions = {}
  ): Promise<JsonList> {
    return this.call<JsonList>(
      "GET",
      P_SERVICES,
      { ...scopeParams(params), serviceTopologyName: params.serviceTopologyName },
      this.av(params),
      undefined,
      options
    );
  }

  /** `GET .../serviceTopologies/{serviceTopologyName}/services/{serviceName}` */
  servicesGet(
    params: Scope & { serviceTopologyName: string; serviceName: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      P_SERVICE,
      {
        ...scopeParams(params),
        serviceTopologyName: params.serviceTopologyName,
        serviceName: params.serviceName,
      },
      this.av(params),
      undefined,
      options
    );
  }

  /** `PUT .../serviceTopologies/{serviceTopologyName}/services/{serviceName}` */
  servicesCreateOrUpdate(
    params: Scope & { serviceTopologyName: string; serviceName: string; body: JsonBody },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "PUT",
      P_SERVICE,
      {
        ...scopeParams(params),
        serviceTopologyName: params.serviceTopologyName,
        serviceName: params.serviceName,
      },
      this.av(params),
      params.body,
      options
    );
  }

  /** `DELETE .../serviceTopologies/{serviceTopologyName}/services/{serviceName}` */
  servicesDelete(
    params: Scope & { serviceTopologyName: string; serviceName: string },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call<void>(
      "DELETE",
      P_SERVICE,
      {
        ...scopeParams(params),
        serviceTopologyName: params.serviceTopologyName,
        serviceName: params.serviceName,
      },
      this.av(params),
      undefined,
      options
    );
  }

  /** `GET .../serviceTopologies/{serviceTopologyName}/services/{serviceName}/serviceUnits` */
  serviceUnitsList(
    params: Scope & { serviceTopologyName: string; serviceName: string },
    options: RequestOptions = {}
  ): Promise<JsonList> {
    return this.call<JsonList>(
      "GET",
      P_SERVICE_UNITS,
      {
        ...scopeParams(params),
        serviceTopologyName: params.serviceTopologyName,
        serviceName: params.serviceName,
      },
      this.av(params),
      undefined,
      options
    );
  }

  /** `GET .../serviceUnits/{serviceUnitName}` */
  serviceUnitsGet(
    params: Scope & { serviceTopologyName: string; serviceName: string; serviceUnitName: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      P_SERVICE_UNIT,
      {
        ...scopeParams(params),
        serviceTopologyName: params.serviceTopologyName,
        serviceName: params.serviceName,
        serviceUnitName: params.serviceUnitName,
      },
      this.av(params),
      undefined,
      options
    );
  }

  /** `PUT .../serviceUnits/{serviceUnitName}` */
  serviceUnitsCreateOrUpdate(
    params: Scope & {
      serviceTopologyName: string;
      serviceName: string;
      serviceUnitName: string;
      body: JsonBody;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "PUT",
      P_SERVICE_UNIT,
      {
        ...scopeParams(params),
        serviceTopologyName: params.serviceTopologyName,
        serviceName: params.serviceName,
        serviceUnitName: params.serviceUnitName,
      },
      this.av(params),
      params.body,
      options
    );
  }

  /** `DELETE .../serviceUnits/{serviceUnitName}` */
  serviceUnitsDelete(
    params: Scope & { serviceTopologyName: string; serviceName: string; serviceUnitName: string },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call<void>(
      "DELETE",
      P_SERVICE_UNIT,
      {
        ...scopeParams(params),
        serviceTopologyName: params.serviceTopologyName,
        serviceName: params.serviceName,
        serviceUnitName: params.serviceUnitName,
      },
      this.av(params),
      undefined,
      options
    );
  }

  /** `GET .../steps` */
  stepsList(params: Scope, options: RequestOptions = {}): Promise<JsonList> {
    return this.call<JsonList>("GET", P_STEPS, scopeParams(params), this.av(params), undefined, options);
  }

  /** `GET .../steps/{stepName}` */
  stepsGet(params: Scope & { stepName: string }, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      P_STEP,
      { ...scopeParams(params), stepName: params.stepName },
      this.av(params),
      undefined,
      options
    );
  }

  /** `PUT .../steps/{stepName}` */
  stepsCreateOrUpdate(
    params: Scope & { stepName: string; body: JsonBody },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "PUT",
      P_STEP,
      { ...scopeParams(params), stepName: params.stepName },
      this.av(params),
      params.body,
      options
    );
  }

  /** `DELETE .../steps/{stepName}` */
  stepsDelete(params: Scope & { stepName: string }, options: RequestOptions = {}): Promise<void> {
    return this.call<void>(
      "DELETE",
      P_STEP,
      { ...scopeParams(params), stepName: params.stepName },
      this.av(params),
      undefined,
      options
    );
  }

  private av(params: ApiVersionParam = {}): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion };
  }

  private async call<T>(
    method: string,
    template: string,
    params: Record<string, string | undefined>,
    query: Record<string, QueryValue>,
    body: JsonBody | undefined,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(template, params);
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
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
