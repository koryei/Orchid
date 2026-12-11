/**
 * Zero-dependency TypeScript SDK for the Azure Time Series Insights API
 * (`apisguru-apis-azure.com-timeseriesinsights-2017-02-28-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every caller-supplied value is treated as hostile: see `./security`.
 */
import {
  MAX_JSON_DEPTH,
  buildSameOriginUrl,
  encodePathSegment,
  inspectJson,
  normalizeBaseUrl,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJson,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments";

/** 100% of the operations defined in the Time Series Insights OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.TimeSeriesInsights/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.TimeSeriesInsights/environments",
    operationId: "Environments_ListBySubscription",
  },
  { method: "GET", path: BASE, operationId: "Environments_ListByResourceGroup" },
  { method: "DELETE", path: `${BASE}/{environmentName}`, operationId: "Environments_Delete" },
  { method: "GET", path: `${BASE}/{environmentName}`, operationId: "Environments_Get" },
  { method: "PATCH", path: `${BASE}/{environmentName}`, operationId: "Environments_Update" },
  { method: "PUT", path: `${BASE}/{environmentName}`, operationId: "Environments_CreateOrUpdate" },
  { method: "GET", path: `${BASE}/{environmentName}/accessPolicies`, operationId: "AccessPolicies_ListByEnvironment" },
  {
    method: "DELETE",
    path: `${BASE}/{environmentName}/accessPolicies/{accessPolicyName}`,
    operationId: "AccessPolicies_Delete",
  },
  {
    method: "GET",
    path: `${BASE}/{environmentName}/accessPolicies/{accessPolicyName}`,
    operationId: "AccessPolicies_Get",
  },
  {
    method: "PATCH",
    path: `${BASE}/{environmentName}/accessPolicies/{accessPolicyName}`,
    operationId: "AccessPolicies_Update",
  },
  {
    method: "PUT",
    path: `${BASE}/{environmentName}/accessPolicies/{accessPolicyName}`,
    operationId: "AccessPolicies_CreateOrUpdate",
  },
  { method: "GET", path: `${BASE}/{environmentName}/eventSources`, operationId: "EventSources_ListByEnvironment" },
  {
    method: "DELETE",
    path: `${BASE}/{environmentName}/eventSources/{eventSourceName}`,
    operationId: "EventSources_Delete",
  },
  { method: "GET", path: `${BASE}/{environmentName}/eventSources/{eventSourceName}`, operationId: "EventSources_Get" },
  {
    method: "PATCH",
    path: `${BASE}/{environmentName}/eventSources/{eventSourceName}`,
    operationId: "EventSources_Update",
  },
  {
    method: "PUT",
    path: `${BASE}/{environmentName}/eventSources/{eventSourceName}`,
    operationId: "EventSources_CreateOrUpdate",
  },
  {
    method: "GET",
    path: `${BASE}/{environmentName}/referenceDataSets`,
    operationId: "ReferenceDataSets_ListByEnvironment",
  },
  {
    method: "DELETE",
    path: `${BASE}/{environmentName}/referenceDataSets/{referenceDataSetName}`,
    operationId: "ReferenceDataSets_Delete",
  },
  {
    method: "GET",
    path: `${BASE}/{environmentName}/referenceDataSets/{referenceDataSetName}`,
    operationId: "ReferenceDataSets_Get",
  },
  {
    method: "PATCH",
    path: `${BASE}/{environmentName}/referenceDataSets/{referenceDataSetName}`,
    operationId: "ReferenceDataSets_Update",
  },
  {
    method: "PUT",
    path: `${BASE}/{environmentName}/referenceDataSets/{referenceDataSetName}`,
    operationId: "ReferenceDataSets_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Resource envelope shared by every Time Series Insights resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Resource envelope of an Azure Resource Manager tracked resource. */
export interface TrackedResource extends Resource {
  readonly location: string;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Uniform list envelope returned by the collection endpoints. */
export interface ListResponse<T> {
  readonly value?: readonly T[];
}

/** One Time Series Insights REST operation. */
export interface Operation {
  readonly name?: string;
  readonly display?: {
    readonly description?: string;
    readonly operation?: string;
    readonly provider?: string;
    readonly resource?: string;
  };
}

/** Result of the operation list request. */
export interface OperationListResult extends ListResponse<Operation> {
  readonly nextLink?: string;
}

/** The capacity/SLA/billing tier of an environment. */
export interface Sku {
  readonly name: "S1" | "S2";
  readonly capacity: number;
}

/** Properties accepted when creating an environment. */
export interface EnvironmentCreationProperties {
  readonly dataRetentionTime: string;
  readonly storageLimitExceededBehavior?: "PurgeOldData" | "PauseIngress";
}

/** Read-only environment properties. */
export interface EnvironmentResourceProperties extends EnvironmentCreationProperties {
  readonly creationTime?: string;
  readonly provisioningState?: string;
  readonly dataAccessFqdn?: string;
  readonly dataAccessId?: string;
}

/** A Time Series Insights environment. */
export interface EnvironmentResource extends TrackedResource {
  readonly sku?: Sku;
  readonly properties?: EnvironmentResourceProperties;
}

/** Body of `Environments_CreateOrUpdate`. */
export interface EnvironmentCreateOrUpdateParameters {
  readonly location: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly sku: Sku;
  readonly properties: EnvironmentCreationProperties;
}

/** Body of `Environments_Update`. */
export interface EnvironmentUpdateParameters {
  readonly tags?: Readonly<Record<string, string>>;
  readonly sku?: Sku;
  readonly properties?: { readonly dataRetentionTime?: string };
}

/** Role granted to a principal on the environment data plane. */
export type AccessPolicyRole = "Reader" | "Contributor";

/** Access policy properties. */
export interface AccessPolicyResourceProperties {
  readonly description?: string;
  readonly principalObjectId?: string;
  readonly roles?: readonly AccessPolicyRole[];
}

/** An access policy granting a principal access to an environment. */
export interface AccessPolicyResource extends Resource {
  readonly properties?: AccessPolicyResourceProperties;
}

/** Body of `AccessPolicies_CreateOrUpdate`. */
export interface AccessPolicyCreateOrUpdateParameters {
  readonly properties: AccessPolicyResourceProperties;
}

/** Body of `AccessPolicies_Update`. */
export interface AccessPolicyUpdateParameters {
  readonly properties: {
    readonly description?: string;
    readonly roles?: readonly AccessPolicyRole[];
  };
}

/** Kind discriminator of an event source. */
export type EventSourceKind = "Microsoft.EventHub" | "Microsoft.IoTHub";

/** An event source feeding data into an environment. */
export interface EventSourceResource extends TrackedResource {
  readonly kind: EventSourceKind;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** Body of `EventSources_CreateOrUpdate`. */
export interface EventSourceCreateOrUpdateParameters {
  readonly location: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly kind: EventSourceKind;
  readonly properties: Readonly<Record<string, unknown>>;
}

/** Body of `EventSources_Update`. */
export interface EventSourceUpdateParameters {
  readonly tags?: Readonly<Record<string, string>>;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** A key property of a reference data set. */
export interface ReferenceDataSetKeyProperty {
  readonly name?: string;
  readonly type?: "String" | "Double" | "Bool" | "DateTime";
}

/** A reference data set holding metadata joined with events. */
export interface ReferenceDataSetResource extends TrackedResource {
  readonly properties?: {
    readonly keyProperties?: readonly ReferenceDataSetKeyProperty[];
    readonly provisioningState?: string;
    readonly creationTime?: string;
  };
}

/** Body of `ReferenceDataSets_CreateOrUpdate`. */
export interface ReferenceDataSetCreateOrUpdateParameters {
  readonly location: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly properties: { readonly keyProperties: readonly ReferenceDataSetKeyProperty[] };
}

/** Body of `ReferenceDataSets_Update`. */
export interface ReferenceDataSetUpdateParameters {
  readonly tags?: Readonly<Record<string, string>>;
}

/** Constructor options for {@link TimeSeriesInsightsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2017-02-28-preview`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /**
   * Async token source used for OAuth refresh. Concurrent requests share one
   * in-flight refresh (single flight), so a token can never be refreshed twice
   * in parallel or leak between callers.
   */
  tokenProvider?: () => Promise<string>;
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
  readonly signal?: AbortSignal;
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
const DEFAULT_API_VERSION = "2017-02-28-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const MAX_RESPONSE_DEPTH = MAX_JSON_DEPTH;
const MAX_RESPONSE_NODES = 50_000;

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePathSegment(key, value);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
  const problem = inspectJson(parsed, MAX_RESPONSE_DEPTH, MAX_RESPONSE_NODES);
  if (problem !== null) {
    throw new ApiError(`Malformed JSON response: ${problem}`, ok ? 200 : 502, text);
  }
  return sanitizeJson(parsed);
}

/**
 * Typed client for the Azure Time Series Insights management API.
 *
 * @example
 * const client = new TimeSeriesInsightsClient({ token: process.env.AZURE_TOKEN });
 * const environments = await client.listEnvironmentsBySubscription("subid");
 */
export class TimeSeriesInsightsClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private refresh: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = normalizeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL).toString().replace(/\/$/, "");
    this.apiVersion = sanitizeHeaderValue(options.apiVersion ?? DEFAULT_API_VERSION, "api-version");
    this.token = options.token;
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    return buildSameOriginUrl(this.baseUrl, path, query);
  }

  /**
   * Resolve the bearer token, sharing a single in-flight refresh between all
   * concurrent callers so an OAuth rotation is never performed twice at once.
   */
  private async currentToken(): Promise<string | undefined> {
    if (this.tokenProvider === undefined) {
      return this.token;
    }
    if (this.refresh === null) {
      this.refresh = this.tokenProvider().finally(() => {
        this.refresh = null;
      });
    }
    return this.refresh;
  }

  /** `GET /providers/Microsoft.TimeSeriesInsights/operations` - list every REST operation. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.send<OperationListResult>("GET", "/providers/Microsoft.TimeSeriesInsights/operations", {
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.TimeSeriesInsights/environments`. */
  async listEnvironmentsBySubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ListResponse<EnvironmentResource>> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.TimeSeriesInsights/environments", {
      subscriptionId,
    });
    return this.send<ListResponse<EnvironmentResource>>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/.../environments`. */
  async listEnvironmentsByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ListResponse<EnvironmentResource>> {
    const path = fillPath(BASE, { subscriptionId, resourceGroupName });
    return this.send<ListResponse<EnvironmentResource>>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../environments/{environmentName}`. */
  async deleteEnvironment(
    subscriptionId: string,
    resourceGroupName: string,
    environmentName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(`${BASE}/{environmentName}`, { subscriptionId, resourceGroupName, environmentName });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../environments/{environmentName}`. */
  async getEnvironment(
    subscriptionId: string,
    resourceGroupName: string,
    environmentName: string,
    options: RequestOptions = {}
  ): Promise<EnvironmentResource> {
    const path = fillPath(`${BASE}/{environmentName}`, { subscriptionId, resourceGroupName, environmentName });
    return this.send<EnvironmentResource>("GET", path, { signal: options.signal });
  }

  /** `PATCH .../environments/{environmentName}`. */
  async updateEnvironment(
    subscriptionId: string,
    resourceGroupName: string,
    environmentName: string,
    body: EnvironmentUpdateParameters,
    options: RequestOptions = {}
  ): Promise<EnvironmentResource> {
    const path = fillPath(`${BASE}/{environmentName}`, { subscriptionId, resourceGroupName, environmentName });
    return this.send<EnvironmentResource>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT .../environments/{environmentName}`. */
  async createOrUpdateEnvironment(
    subscriptionId: string,
    resourceGroupName: string,
    environmentName: string,
    body: EnvironmentCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<EnvironmentResource> {
    const path = fillPath(`${BASE}/{environmentName}`, { subscriptionId, resourceGroupName, environmentName });
    return this.send<EnvironmentResource>("PUT", path, { body, signal: options.signal });
  }

  /** `GET .../environments/{environmentName}/accessPolicies`. */
  async listAccessPolicies(
    subscriptionId: string,
    resourceGroupName: string,
    environmentName: string,
    options: RequestOptions = {}
  ): Promise<ListResponse<AccessPolicyResource>> {
    const path = fillPath(`${BASE}/{environmentName}/accessPolicies`, {
      subscriptionId,
      resourceGroupName,
      environmentName,
    });
    return this.send<ListResponse<AccessPolicyResource>>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../accessPolicies/{accessPolicyName}`. */
  async deleteAccessPolicy(
    subscriptionId: string,
    resourceGroupName: string,
    environmentName: string,
    accessPolicyName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(`${BASE}/{environmentName}/accessPolicies/{accessPolicyName}`, {
      subscriptionId,
      resourceGroupName,
      environmentName,
      accessPolicyName,
    });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../accessPolicies/{accessPolicyName}`. */
  async getAccessPolicy(
    subscriptionId: string,
    resourceGroupName: string,
    environmentName: string,
    accessPolicyName: string,
    options: RequestOptions = {}
  ): Promise<AccessPolicyResource> {
    const path = fillPath(`${BASE}/{environmentName}/accessPolicies/{accessPolicyName}`, {
      subscriptionId,
      resourceGroupName,
      environmentName,
      accessPolicyName,
    });
    return this.send<AccessPolicyResource>("GET", path, { signal: options.signal });
  }

  /** `PATCH .../accessPolicies/{accessPolicyName}`. */
  async updateAccessPolicy(
    subscriptionId: string,
    resourceGroupName: string,
    environmentName: string,
    accessPolicyName: string,
    body: AccessPolicyUpdateParameters,
    options: RequestOptions = {}
  ): Promise<AccessPolicyResource> {
    const path = fillPath(`${BASE}/{environmentName}/accessPolicies/{accessPolicyName}`, {
      subscriptionId,
      resourceGroupName,
      environmentName,
      accessPolicyName,
    });
    return this.send<AccessPolicyResource>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT .../accessPolicies/{accessPolicyName}`. */
  async createOrUpdateAccessPolicy(
    subscriptionId: string,
    resourceGroupName: string,
    environmentName: string,
    accessPolicyName: string,
    body: AccessPolicyCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<AccessPolicyResource> {
    const path = fillPath(`${BASE}/{environmentName}/accessPolicies/{accessPolicyName}`, {
      subscriptionId,
      resourceGroupName,
      environmentName,
      accessPolicyName,
    });
    return this.send<AccessPolicyResource>("PUT", path, { body, signal: options.signal });
  }

  /** `GET .../environments/{environmentName}/eventSources`. */
  async listEventSources(
    subscriptionId: string,
    resourceGroupName: string,
    environmentName: string,
    options: RequestOptions = {}
  ): Promise<ListResponse<EventSourceResource>> {
    const path = fillPath(`${BASE}/{environmentName}/eventSources`, {
      subscriptionId,
      resourceGroupName,
      environmentName,
    });
    return this.send<ListResponse<EventSourceResource>>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../eventSources/{eventSourceName}`. */
  async deleteEventSource(
    subscriptionId: string,
    resourceGroupName: string,
    environmentName: string,
    eventSourceName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(`${BASE}/{environmentName}/eventSources/{eventSourceName}`, {
      subscriptionId,
      resourceGroupName,
      environmentName,
      eventSourceName,
    });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../eventSources/{eventSourceName}`. */
  async getEventSource(
    subscriptionId: string,
    resourceGroupName: string,
    environmentName: string,
    eventSourceName: string,
    options: RequestOptions = {}
  ): Promise<EventSourceResource> {
    const path = fillPath(`${BASE}/{environmentName}/eventSources/{eventSourceName}`, {
      subscriptionId,
      resourceGroupName,
      environmentName,
      eventSourceName,
    });
    return this.send<EventSourceResource>("GET", path, { signal: options.signal });
  }

  /** `PATCH .../eventSources/{eventSourceName}`. */
  async updateEventSource(
    subscriptionId: string,
    resourceGroupName: string,
    environmentName: string,
    eventSourceName: string,
    body: EventSourceUpdateParameters,
    options: RequestOptions = {}
  ): Promise<EventSourceResource> {
    const path = fillPath(`${BASE}/{environmentName}/eventSources/{eventSourceName}`, {
      subscriptionId,
      resourceGroupName,
      environmentName,
      eventSourceName,
    });
    return this.send<EventSourceResource>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT .../eventSources/{eventSourceName}`. */
  async createOrUpdateEventSource(
    subscriptionId: string,
    resourceGroupName: string,
    environmentName: string,
    eventSourceName: string,
    body: EventSourceCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<EventSourceResource> {
    const path = fillPath(`${BASE}/{environmentName}/eventSources/{eventSourceName}`, {
      subscriptionId,
      resourceGroupName,
      environmentName,
      eventSourceName,
    });
    return this.send<EventSourceResource>("PUT", path, { body, signal: options.signal });
  }

  /** `GET .../environments/{environmentName}/referenceDataSets`. */
  async listReferenceDataSets(
    subscriptionId: string,
    resourceGroupName: string,
    environmentName: string,
    options: RequestOptions = {}
  ): Promise<ListResponse<ReferenceDataSetResource>> {
    const path = fillPath(`${BASE}/{environmentName}/referenceDataSets`, {
      subscriptionId,
      resourceGroupName,
      environmentName,
    });
    return this.send<ListResponse<ReferenceDataSetResource>>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../referenceDataSets/{referenceDataSetName}`. */
  async deleteReferenceDataSet(
    subscriptionId: string,
    resourceGroupName: string,
    environmentName: string,
    referenceDataSetName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(`${BASE}/{environmentName}/referenceDataSets/{referenceDataSetName}`, {
      subscriptionId,
      resourceGroupName,
      environmentName,
      referenceDataSetName,
    });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../referenceDataSets/{referenceDataSetName}`. */
  async getReferenceDataSet(
    subscriptionId: string,
    resourceGroupName: string,
    environmentName: string,
    referenceDataSetName: string,
    options: RequestOptions = {}
  ): Promise<ReferenceDataSetResource> {
    const path = fillPath(`${BASE}/{environmentName}/referenceDataSets/{referenceDataSetName}`, {
      subscriptionId,
      resourceGroupName,
      environmentName,
      referenceDataSetName,
    });
    return this.send<ReferenceDataSetResource>("GET", path, { signal: options.signal });
  }

  /** `PATCH .../referenceDataSets/{referenceDataSetName}`. */
  async updateReferenceDataSet(
    subscriptionId: string,
    resourceGroupName: string,
    environmentName: string,
    referenceDataSetName: string,
    body: ReferenceDataSetUpdateParameters,
    options: RequestOptions = {}
  ): Promise<ReferenceDataSetResource> {
    const path = fillPath(`${BASE}/{environmentName}/referenceDataSets/{referenceDataSetName}`, {
      subscriptionId,
      resourceGroupName,
      environmentName,
      referenceDataSetName,
    });
    return this.send<ReferenceDataSetResource>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT .../referenceDataSets/{referenceDataSetName}`. */
  async createOrUpdateReferenceDataSet(
    subscriptionId: string,
    resourceGroupName: string,
    environmentName: string,
    referenceDataSetName: string,
    body: ReferenceDataSetCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<ReferenceDataSetResource> {
    const path = fillPath(`${BASE}/{environmentName}/referenceDataSets/{referenceDataSetName}`, {
      subscriptionId,
      resourceGroupName,
      environmentName,
      referenceDataSetName,
    });
    return this.send<ReferenceDataSetResource>("PUT", path, { body, signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const payload = options.body === undefined ? undefined : sanitizeJson(options.body);
    const bodyText = payload === undefined ? undefined : JSON.stringify(payload);
    const token = await this.currentToken();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value, key));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token, "authorization")}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${path}`, token),
          response.status,
          parsed
        );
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

/** Convenience factory mirroring `new TimeSeriesInsightsClient(options)`. */
export function createClient(options: ClientOptions = {}): TimeSeriesInsightsClient {
  return new TimeSeriesInsightsClient(options);
}
