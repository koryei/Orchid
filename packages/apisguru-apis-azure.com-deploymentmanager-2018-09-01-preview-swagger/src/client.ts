/**
 * Zero-dependency TypeScript SDK for the Azure Deployment Manager API
 * (`apisguru-apis-azure.com-deploymentmanager-2018-09-01-preview-swagger`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTIONS = "/subscriptions/{subscriptionId}";
const ARM_ROOT = `${SUBSCRIPTIONS}/resourceGroups/{resourceGroupName}/providers/Microsoft.DeploymentManager`;
const OPERATIONS_PATH = `${SUBSCRIPTIONS}/providers/Microsoft.DeploymentManager/operations`;
const ARTIFACT_SOURCES_PATH = `${ARM_ROOT}/artifactSources/{artifactSourceName}`;
const ROLLOUTS_PATH = `${ARM_ROOT}/rollouts/{rolloutName}`;
const SERVICE_TOPOLOGIES_PATH = `${ARM_ROOT}/serviceTopologies/{serviceTopologyName}`;
const SERVICES_PATH = `${SERVICE_TOPOLOGIES_PATH}/services/{serviceName}`;
const SERVICE_UNITS_PATH = `${SERVICES_PATH}/serviceUnits/{serviceUnitName}`;
const STEPS_PATH = `${ARM_ROOT}/steps/{stepName}`;

/** Path templates of every Deployment Manager collection, keyed semantically. */
export const API_PATHS = {
  operations: OPERATIONS_PATH,
  artifactSources: ARTIFACT_SOURCES_PATH,
  rollouts: ROLLOUTS_PATH,
  serviceTopologies: SERVICE_TOPOLOGIES_PATH,
  services: SERVICES_PATH,
  serviceUnits: SERVICE_UNITS_PATH,
  steps: STEPS_PATH,
} as const;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: OPERATIONS_PATH, operationId: "Operations_Get" },
  { method: "DELETE", path: ARTIFACT_SOURCES_PATH, operationId: "ArtifactSources_Delete" },
  { method: "GET", path: ARTIFACT_SOURCES_PATH, operationId: "ArtifactSources_Get" },
  { method: "PUT", path: ARTIFACT_SOURCES_PATH, operationId: "ArtifactSources_CreateOrUpdate" },
  { method: "DELETE", path: ROLLOUTS_PATH, operationId: "Rollouts_Delete" },
  { method: "GET", path: ROLLOUTS_PATH, operationId: "Rollouts_Get" },
  { method: "PUT", path: ROLLOUTS_PATH, operationId: "Rollouts_CreateOrUpdate" },
  { method: "POST", path: `${ROLLOUTS_PATH}/cancel`, operationId: "Rollouts_Cancel" },
  { method: "POST", path: `${ROLLOUTS_PATH}/restart`, operationId: "Rollouts_Restart" },
  { method: "DELETE", path: SERVICE_TOPOLOGIES_PATH, operationId: "ServiceTopologies_Delete" },
  { method: "GET", path: SERVICE_TOPOLOGIES_PATH, operationId: "ServiceTopologies_Get" },
  { method: "PUT", path: SERVICE_TOPOLOGIES_PATH, operationId: "ServiceTopologies_CreateOrUpdate" },
  { method: "DELETE", path: SERVICES_PATH, operationId: "Services_Delete" },
  { method: "GET", path: SERVICES_PATH, operationId: "Services_Get" },
  { method: "PUT", path: SERVICES_PATH, operationId: "Services_CreateOrUpdate" },
  { method: "DELETE", path: SERVICE_UNITS_PATH, operationId: "ServiceUnits_Delete" },
  { method: "GET", path: SERVICE_UNITS_PATH, operationId: "ServiceUnits_Get" },
  { method: "PUT", path: SERVICE_UNITS_PATH, operationId: "ServiceUnits_CreateOrUpdate" },
  { method: "DELETE", path: STEPS_PATH, operationId: "Steps_Delete" },
  { method: "GET", path: STEPS_PATH, operationId: "Steps_Get" },
  { method: "PUT", path: STEPS_PATH, operationId: "Steps_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form JSON object accepted as a request payload. */
export type ResourceBody = Record<string, unknown>;

/** Managed identity attached to a Deployment Manager resource. */
export interface Identity {
  type: string;
  identityIds: string[];
}

/** Envelope shared by every tracked Azure Resource Manager resource. */
export interface DeploymentManagerResource {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
  identity?: Identity;
  properties?: Record<string, unknown>;
}

/** Human readable detail of a provider operation. */
export interface OperationDetail {
  provider?: string;
  resource?: string;
  operation?: string;
  description?: string;
}

/** One entry of `GET .../operations`. */
export interface OperationSummary {
  name?: string;
  origin?: string;
  display?: OperationDetail;
  properties?: Record<string, unknown>;
}

/** Standard Azure error payload. */
export interface CloudErrorBody {
  code?: string;
  message?: string;
  target?: string;
  details?: CloudErrorBody[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** `api-version` query value (default `2018-09-01-preview`). */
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

/** Parameters accepted by every operation. */
export interface CommonParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Parameters scoped to a resource group. */
export interface ResourceGroupParams extends CommonParams {
  resourceGroupName: string;
}

/** Parameters identifying an artifact source. */
export interface ArtifactSourceParams extends ResourceGroupParams {
  artifactSourceName: string;
}

/** Parameters identifying a rollout. */
export interface RolloutParams extends ResourceGroupParams {
  rolloutName: string;
}

/** Parameters for `Rollouts_Get`. */
export interface RolloutGetParams extends RolloutParams {
  retryAttempt?: number;
}

/** Parameters for `Rollouts_Restart`. */
export interface RolloutRestartParams extends RolloutParams {
  skipSucceeded?: boolean;
}

/** Parameters identifying a service topology. */
export interface ServiceTopologyParams extends ResourceGroupParams {
  serviceTopologyName: string;
}

/** Parameters identifying a service. */
export interface ServiceParams extends ServiceTopologyParams {
  serviceName: string;
}

/** Parameters identifying a service unit. */
export interface ServiceUnitParams extends ServiceParams {
  serviceUnitName: string;
}

/** Parameters identifying a deployment step. */
export interface StepParams extends ResourceGroupParams {
  stepName: string;
}

/** Error thrown for non-2xx responses and malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }

  /** Typed view of the error payload when the service returned one. */
  asCloudError(): CloudErrorBody | undefined {
    if (this.body && typeof this.body === "object" && "error" in this.body) {
      const envelope = (this.body as { error?: CloudErrorBody }).error;
      if (envelope) {
        return envelope;
      }
    }
    return typeof this.body === "string" ? { message: this.body } : undefined;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-09-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || /[/\\]/.test(raw) || /%2e|%2f|%5c/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function fillPath(
  template: string,
  params: Record<string, string | number | boolean | undefined>
): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePathParam(value);
  });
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

interface CallOptions {
  pathParams?: Record<string, string | number | boolean | undefined>;
  query?: Record<string, QueryValue>;
  body?: ResourceBody;
  signal?: AbortSignal;
}

/**
 * Typed client for the Azure Deployment Manager API.
 *
 * @example
 * const client = new OrchidClient({ headers: { Authorization: `Bearer ${token}` } });
 * const topology = await client.serviceTopologiesGet({
 *   subscriptionId: "00000000-0000-0000-0000-000000000000",
 *   resourceGroupName: "myResourceGroup",
 *   serviceTopologyName: "myTopology",
 * });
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
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const prefix = base.pathname.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${prefix}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../providers/Microsoft.DeploymentManager/operations` */
  async operationsGet(params: CommonParams, options: RequestOptions = {}): Promise<OperationSummary[]> {
    return this.request<OperationSummary[]>("GET", OPERATIONS_PATH, {
      pathParams: { ...params },
      query: { "api-version": params.apiVersion },
      signal: options.signal,
    });
  }

  /** `DELETE .../artifactSources/{artifactSourceName}` */
  async artifactSourcesDelete(params: ArtifactSourceParams, options: RequestOptions = {}): Promise<void> {
    await this.request<void>("DELETE", ARTIFACT_SOURCES_PATH, {
      pathParams: { ...params },
      query: { "api-version": params.apiVersion },
      signal: options.signal,
    });
  }

  /** `GET .../artifactSources/{artifactSourceName}` */
  async artifactSourcesGet(
    params: ArtifactSourceParams,
    options: RequestOptions = {}
  ): Promise<DeploymentManagerResource> {
    return this.request<DeploymentManagerResource>("GET", ARTIFACT_SOURCES_PATH, {
      pathParams: { ...params },
      query: { "api-version": params.apiVersion },
      signal: options.signal,
    });
  }

  /** `PUT .../artifactSources/{artifactSourceName}` */
  async artifactSourcesCreateOrUpdate(
    params: ArtifactSourceParams,
    body: ResourceBody,
    options: RequestOptions = {}
  ): Promise<DeploymentManagerResource> {
    return this.request<DeploymentManagerResource>("PUT", ARTIFACT_SOURCES_PATH, {
      pathParams: { ...params },
      query: { "api-version": params.apiVersion },
      body,
      signal: options.signal,
    });
  }

  /** `DELETE .../rollouts/{rolloutName}` */
  async rolloutsDelete(params: RolloutParams, options: RequestOptions = {}): Promise<void> {
    await this.request<void>("DELETE", ROLLOUTS_PATH, {
      pathParams: { ...params },
      query: { "api-version": params.apiVersion },
      signal: options.signal,
    });
  }

  /** `GET .../rollouts/{rolloutName}` */
  async rolloutsGet(
    params: RolloutGetParams,
    options: RequestOptions = {}
  ): Promise<DeploymentManagerResource> {
    return this.request<DeploymentManagerResource>("GET", ROLLOUTS_PATH, {
      pathParams: { ...params },
      query: { "api-version": params.apiVersion, retryAttempt: params.retryAttempt },
      signal: options.signal,
    });
  }

  /** `PUT .../rollouts/{rolloutName}` */
  async rolloutsCreateOrUpdate(
    params: RolloutParams,
    body: ResourceBody,
    options: RequestOptions = {}
  ): Promise<DeploymentManagerResource> {
    return this.request<DeploymentManagerResource>("PUT", ROLLOUTS_PATH, {
      pathParams: { ...params },
      query: { "api-version": params.apiVersion },
      body,
      signal: options.signal,
    });
  }

  /** `POST .../rollouts/{rolloutName}/cancel` */
  async rolloutsCancel(
    params: RolloutParams,
    options: RequestOptions = {}
  ): Promise<DeploymentManagerResource> {
    return this.request<DeploymentManagerResource>("POST", `${ROLLOUTS_PATH}/cancel`, {
      pathParams: { ...params },
      query: { "api-version": params.apiVersion },
      signal: options.signal,
    });
  }

  /** `POST .../rollouts/{rolloutName}/restart` */
  async rolloutsRestart(
    params: RolloutRestartParams,
    options: RequestOptions = {}
  ): Promise<DeploymentManagerResource> {
    return this.request<DeploymentManagerResource>("POST", `${ROLLOUTS_PATH}/restart`, {
      pathParams: { ...params },
      query: { "api-version": params.apiVersion, skipSucceeded: params.skipSucceeded },
      signal: options.signal,
    });
  }

  /** `DELETE .../serviceTopologies/{serviceTopologyName}` */
  async serviceTopologiesDelete(
    params: ServiceTopologyParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<void>("DELETE", SERVICE_TOPOLOGIES_PATH, {
      pathParams: { ...params },
      query: { "api-version": params.apiVersion },
      signal: options.signal,
    });
  }

  /** `GET .../serviceTopologies/{serviceTopologyName}` */
  async serviceTopologiesGet(
    params: ServiceTopologyParams,
    options: RequestOptions = {}
  ): Promise<DeploymentManagerResource> {
    return this.request<DeploymentManagerResource>("GET", SERVICE_TOPOLOGIES_PATH, {
      pathParams: { ...params },
      query: { "api-version": params.apiVersion },
      signal: options.signal,
    });
  }

  /** `PUT .../serviceTopologies/{serviceTopologyName}` */
  async serviceTopologiesCreateOrUpdate(
    params: ServiceTopologyParams,
    body: ResourceBody,
    options: RequestOptions = {}
  ): Promise<DeploymentManagerResource> {
    return this.request<DeploymentManagerResource>("PUT", SERVICE_TOPOLOGIES_PATH, {
      pathParams: { ...params },
      query: { "api-version": params.apiVersion },
      body,
      signal: options.signal,
    });
  }

  /** `DELETE .../services/{serviceName}` */
  async servicesDelete(params: ServiceParams, options: RequestOptions = {}): Promise<void> {
    await this.request<void>("DELETE", SERVICES_PATH, {
      pathParams: { ...params },
      query: { "api-version": params.apiVersion },
      signal: options.signal,
    });
  }

  /** `GET .../services/{serviceName}` */
  async servicesGet(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<DeploymentManagerResource> {
    return this.request<DeploymentManagerResource>("GET", SERVICES_PATH, {
      pathParams: { ...params },
      query: { "api-version": params.apiVersion },
      signal: options.signal,
    });
  }

  /** `PUT .../services/{serviceName}` */
  async servicesCreateOrUpdate(
    params: ServiceParams,
    body: ResourceBody,
    options: RequestOptions = {}
  ): Promise<DeploymentManagerResource> {
    return this.request<DeploymentManagerResource>("PUT", SERVICES_PATH, {
      pathParams: { ...params },
      query: { "api-version": params.apiVersion },
      body,
      signal: options.signal,
    });
  }

  /** `DELETE .../serviceUnits/{serviceUnitName}` */
  async serviceUnitsDelete(params: ServiceUnitParams, options: RequestOptions = {}): Promise<void> {
    await this.request<void>("DELETE", SERVICE_UNITS_PATH, {
      pathParams: { ...params },
      query: { "api-version": params.apiVersion },
      signal: options.signal,
    });
  }

  /** `GET .../serviceUnits/{serviceUnitName}` */
  async serviceUnitsGet(
    params: ServiceUnitParams,
    options: RequestOptions = {}
  ): Promise<DeploymentManagerResource> {
    return this.request<DeploymentManagerResource>("GET", SERVICE_UNITS_PATH, {
      pathParams: { ...params },
      query: { "api-version": params.apiVersion },
      signal: options.signal,
    });
  }

  /** `PUT .../serviceUnits/{serviceUnitName}` */
  async serviceUnitsCreateOrUpdate(
    params: ServiceUnitParams,
    body: ResourceBody,
    options: RequestOptions = {}
  ): Promise<DeploymentManagerResource> {
    return this.request<DeploymentManagerResource>("PUT", SERVICE_UNITS_PATH, {
      pathParams: { ...params },
      query: { "api-version": params.apiVersion },
      body,
      signal: options.signal,
    });
  }

  /** `DELETE .../steps/{stepName}` */
  async stepsDelete(params: StepParams, options: RequestOptions = {}): Promise<void> {
    await this.request<void>("DELETE", STEPS_PATH, {
      pathParams: { ...params },
      query: { "api-version": params.apiVersion },
      signal: options.signal,
    });
  }

  /** `GET .../steps/{stepName}` */
  async stepsGet(params: StepParams, options: RequestOptions = {}): Promise<DeploymentManagerResource> {
    return this.request<DeploymentManagerResource>("GET", STEPS_PATH, {
      pathParams: { ...params },
      query: { "api-version": params.apiVersion },
      signal: options.signal,
    });
  }

  /** `PUT .../steps/{stepName}` */
  async stepsCreateOrUpdate(
    params: StepParams,
    body: ResourceBody,
    options: RequestOptions = {}
  ): Promise<DeploymentManagerResource> {
    return this.request<DeploymentManagerResource>("PUT", STEPS_PATH, {
      pathParams: { ...params },
      query: { "api-version": params.apiVersion },
      body,
      signal: options.signal,
    });
  }

  private async request<T>(method: string, pathTemplate: string, opts: CallOptions): Promise<T> {
    const path = fillPath(pathTemplate, opts.pathParams ?? {});
    const query: Record<string, QueryValue> = { ...(opts.query ?? {}) };
    if (query["api-version"] === undefined) {
      query["api-version"] = this.apiVersion;
    }
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      opts.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        let payload: string | undefined;
        if (opts.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(opts.body);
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
        if (opts.signal?.aborted || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        opts.signal?.removeEventListener("abort", forwardAbort);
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
