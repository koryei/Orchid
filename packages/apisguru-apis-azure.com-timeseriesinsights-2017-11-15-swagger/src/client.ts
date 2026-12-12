/**
 * Zero-dependency TypeScript SDK for the Azure Time Series Insights resource
 * manager API (`apisguru-apis-azure.com-timeseriesinsights-2017-11-15-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation lives in one compact table, so the SDK surface can never
 * drift from `SDK_ENDPOINTS`.
 */
import {
  assertSafeBaseUrl,
  assertSafeKeys,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathParam,
} from "./security";
import { createTokenCache } from "./token";
import type {
  AccessPolicyCreateOrUpdateParameters,
  AccessPolicyListResponse,
  AccessPolicyParams,
  AccessPolicyResource,
  AccessPolicyUpdateParameters,
  ClientOptions,
  EndpointSpec,
  EnvironmentCreateOrUpdateParameters,
  EnvironmentListResponse,
  EnvironmentParams,
  EnvironmentResource,
  EnvironmentUpdateParameters,
  EventSourceCreateOrUpdateParameters,
  EventSourceListResponse,
  EventSourceParams,
  EventSourceResource,
  EventSourceUpdateParameters,
  FetchLike,
  OperationListResult,
  PathValue,
  QueryValue,
  ReferenceDataSetCreateOrUpdateParameters,
  ReferenceDataSetListResponse,
  ReferenceDataSetParams,
  ReferenceDataSetResource,
  ReferenceDataSetUpdateParameters,
  RequestOptions,
} from "./types";

export type * from "./types";

const TIME_SERIES = "/providers/Microsoft.TimeSeriesInsights";
const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const ENVIRONMENTS = `${RG}${TIME_SERIES}/environments`;
const ENVIRONMENT = `${ENVIRONMENTS}/{environmentName}`;
const ACCESS_POLICIES = `${ENVIRONMENT}/accessPolicies`;
const ACCESS_POLICY = `${ACCESS_POLICIES}/{accessPolicyName}`;
const EVENT_SOURCES = `${ENVIRONMENT}/eventSources`;
const EVENT_SOURCE = `${EVENT_SOURCES}/{eventSourceName}`;
const REFERENCE_DATA_SETS = `${ENVIRONMENT}/referenceDataSets`;
const REFERENCE_DATA_SET = `${REFERENCE_DATA_SETS}/{referenceDataSetName}`;

/**
 * Every operation of the document as one row: HTTP method, path template,
 * OpenAPI operationId and call shape.
 *
 * Shape `0` takes only options, `2` takes a resource group name and options,
 * `3` takes path parameters and options, and `4` also takes a request body.
 */
const OPS: readonly (readonly [string, string, string, number])[] = [
  ["GET", `${TIME_SERIES}/operations`, "Operations_List", 0],
  ["GET", `${SUB}${TIME_SERIES}/environments`, "Environments_ListBySubscription", 0],
  ["GET", ENVIRONMENTS, "Environments_ListByResourceGroup", 2],
  ["DELETE", ENVIRONMENT, "Environments_Delete", 3],
  ["GET", ENVIRONMENT, "Environments_Get", 3],
  ["PATCH", ENVIRONMENT, "Environments_Update", 4],
  ["PUT", ENVIRONMENT, "Environments_CreateOrUpdate", 4],
  ["GET", ACCESS_POLICIES, "AccessPolicies_ListByEnvironment", 3],
  ["DELETE", ACCESS_POLICY, "AccessPolicies_Delete", 3],
  ["GET", ACCESS_POLICY, "AccessPolicies_Get", 3],
  ["PATCH", ACCESS_POLICY, "AccessPolicies_Update", 4],
  ["PUT", ACCESS_POLICY, "AccessPolicies_CreateOrUpdate", 4],
  ["GET", EVENT_SOURCES, "EventSources_ListByEnvironment", 3],
  ["DELETE", EVENT_SOURCE, "EventSources_Delete", 3],
  ["GET", EVENT_SOURCE, "EventSources_Get", 3],
  ["PATCH", EVENT_SOURCE, "EventSources_Update", 4],
  ["PUT", EVENT_SOURCE, "EventSources_CreateOrUpdate", 4],
  ["GET", REFERENCE_DATA_SETS, "ReferenceDataSets_ListByEnvironment", 3],
  ["DELETE", REFERENCE_DATA_SET, "ReferenceDataSets_Delete", 3],
  ["GET", REFERENCE_DATA_SET, "ReferenceDataSets_Get", 3],
  ["PATCH", REFERENCE_DATA_SET, "ReferenceDataSets_Update", 4],
  ["PUT", REFERENCE_DATA_SET, "ReferenceDataSets_CreateOrUpdate", 4],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** `Environments_CreateOrUpdate` becomes `environmentsCreateOrUpdate`. */
function camel(operationId: string): string {
  return operationId.replace(/_(\w)/g, (_m, c: string) => c.toUpperCase()).replace(/^\w/, (c) => c.toLowerCase());
}

/** Path parameters of one call, keyed by the `{placeholder}` name of the template. */
type Params = Record<string, PathValue>;

/** Dynamically bound operation of the client. */
type Bound = (...args: unknown[]) => Promise<unknown>;

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-11-15";
const RETRYABLE: readonly number[] = [408, 429, 500, 502, 503, 504];

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    const body = redactSecrets(text.slice(0, 512));
    if (ok) {
      throw new ApiError("Malformed JSON response", status, body);
    }
    return body;
  }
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

/**
 * Typed client for the Azure Time Series Insights resource manager API.
 *
 * Every operation method is bound from the {@link OPS} table at construction
 * time, so the method list can never drift from {@link SDK_ENDPOINTS}.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken: token });
 * const environments = await client.environmentsListBySubscription();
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
  private readonly fetchFn: FetchLike;
  private readonly tokenCache: ReturnType<typeof createTokenCache> | null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const source = typeof options.accessToken === "function" ? options.accessToken : null;
    this.tokenCache = source === null ? null : createTokenCache(() => Promise.resolve(source()));
    const self = this as unknown as Record<string, Bound>;
    for (const row of OPS) {
      self[camel(row[2])] = this.operation(row);
    }
  }

  /** Bind one table row to a callable that dispatches through {@link OrchidClient.send}. */
  private operation([method, path, , shape]: readonly [string, string, string, number]): Bound {
    return (...args: unknown[]): Promise<unknown> => {
      const options = (args[shape === 0 ? 0 : shape === 4 ? 2 : 1] as RequestOptions | undefined) ?? {};
      const params = (shape === 0 ? {} : shape === 2 ? { resourceGroupName: args[0] } : args[0]) as Params;
      return this.send(method, path, params, shape === 4 ? args[1] : undefined, options);
    };
  }

  /**
   * Build a same-origin URL for a known endpoint path template.
   *
   * Path parameters are refused when they contain traversal, encoded slashes
   * or control characters, the origin of the result must match the configured
   * base URL, and query values are refused when they contain CR/LF.
   */
  buildUrl(pathTemplate: string, pathParams: Params = {}, query: Record<string, QueryValue> = {}): URL {
    const base = assertSafeBaseUrl(this.baseUrl);
    const path = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const root = `${base.origin}${base.pathname.replace(/\/+$/, "")}`;
    const url = new URL(`${root}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.origin !== base.origin || url.host !== base.host) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(sanitizeHeaderName(key), sanitizeHeaderValue(String(value)));
      }
    }
    return url;
  }

  /** Drop the cached token so the next request performs a fresh refresh. */
  invalidateToken(): void {
    this.tokenCache?.invalidate();
  }

  private async send<T>(method: string, path: string, params: Params, body: unknown, options: RequestOptions): Promise<T> {
    const url = this.buildUrl(path, params, {
      "api-version": options.apiVersion ?? this.apiVersion,
      $expand: options.expand,
    });
    if (body !== undefined) {
      assertSafeKeys(body);
    }
    const payload = body === undefined ? undefined : JSON.stringify(body);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      const signal = options.signal;
      if (signal?.aborted === true) {
        forward();
      }
      signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = this.tokenCache === null ? (this.accessToken as string | undefined) : await this.tokenCache.get();
        if (token) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          const after = Number(response.headers.get("Retry-After") ?? "0");
          const wait = after > 0 ? Math.min(after * 1000, 2_000) : this.baseDelayMs * (attempt + 1);
          await new Promise((done) => setTimeout(done, wait));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await new Promise((done) => setTimeout(done, this.baseDelayMs * (attempt + 1)));
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forward);
      }
    }
  }
}

/** Typed surface of the operations bound from the operation table. */
export interface OrchidClient {
  /** `GET /providers/Microsoft.TimeSeriesInsights/operations` — list provider operations. */
  operationsList(o?: RequestOptions): Promise<OperationListResult>;
  /** `GET .../subscriptions/{id}/providers/Microsoft.TimeSeriesInsights/environments`. */
  environmentsListBySubscription(o?: RequestOptions): Promise<EnvironmentListResponse>;
  /** `GET .../resourceGroups/{rg}/providers/Microsoft.TimeSeriesInsights/environments`. */
  environmentsListByResourceGroup(resourceGroupName: string, o?: RequestOptions): Promise<EnvironmentListResponse>;
  /** `GET .../environments/{environmentName}` — read one environment. */
  environmentsGet(p: EnvironmentParams, o?: RequestOptions): Promise<EnvironmentResource>;
  /** `PUT .../environments/{environmentName}` — create or update an environment. */
  environmentsCreateOrUpdate(
    p: EnvironmentParams,
    body: EnvironmentCreateOrUpdateParameters,
    o?: RequestOptions
  ): Promise<EnvironmentResource>;
  /** `PATCH .../environments/{environmentName}` — update an environment. */
  environmentsUpdate(
    p: EnvironmentParams,
    body: EnvironmentUpdateParameters,
    o?: RequestOptions
  ): Promise<EnvironmentResource>;
  /** `DELETE .../environments/{environmentName}` — delete an environment. */
  environmentsDelete(p: EnvironmentParams, o?: RequestOptions): Promise<void>;
  /** `GET .../environments/{environmentName}/accessPolicies`. */
  accessPoliciesListByEnvironment(p: EnvironmentParams, o?: RequestOptions): Promise<AccessPolicyListResponse>;
  /** `GET .../accessPolicies/{accessPolicyName}`. */
  accessPoliciesGet(p: AccessPolicyParams, o?: RequestOptions): Promise<AccessPolicyResource>;
  /** `PUT .../accessPolicies/{accessPolicyName}`. */
  accessPoliciesCreateOrUpdate(
    p: AccessPolicyParams,
    body: AccessPolicyCreateOrUpdateParameters,
    o?: RequestOptions
  ): Promise<AccessPolicyResource>;
  /** `PATCH .../accessPolicies/{accessPolicyName}`. */
  accessPoliciesUpdate(
    p: AccessPolicyParams,
    body: AccessPolicyUpdateParameters,
    o?: RequestOptions
  ): Promise<AccessPolicyResource>;
  /** `DELETE .../accessPolicies/{accessPolicyName}`. */
  accessPoliciesDelete(p: AccessPolicyParams, o?: RequestOptions): Promise<void>;
  /** `GET .../environments/{environmentName}/eventSources`. */
  eventSourcesListByEnvironment(p: EnvironmentParams, o?: RequestOptions): Promise<EventSourceListResponse>;
  /** `GET .../eventSources/{eventSourceName}`. */
  eventSourcesGet(p: EventSourceParams, o?: RequestOptions): Promise<EventSourceResource>;
  /** `PUT .../eventSources/{eventSourceName}`. */
  eventSourcesCreateOrUpdate(
    p: EventSourceParams,
    body: EventSourceCreateOrUpdateParameters,
    o?: RequestOptions
  ): Promise<EventSourceResource>;
  /** `PATCH .../eventSources/{eventSourceName}`. */
  eventSourcesUpdate(
    p: EventSourceParams,
    body: EventSourceUpdateParameters,
    o?: RequestOptions
  ): Promise<EventSourceResource>;
  /** `DELETE .../eventSources/{eventSourceName}`. */
  eventSourcesDelete(p: EventSourceParams, o?: RequestOptions): Promise<void>;
  /** `GET .../environments/{environmentName}/referenceDataSets`. */
  referenceDataSetsListByEnvironment(p: EnvironmentParams, o?: RequestOptions): Promise<ReferenceDataSetListResponse>;
  /** `GET .../referenceDataSets/{referenceDataSetName}`. */
  referenceDataSetsGet(p: ReferenceDataSetParams, o?: RequestOptions): Promise<ReferenceDataSetResource>;
  /** `PUT .../referenceDataSets/{referenceDataSetName}`. */
  referenceDataSetsCreateOrUpdate(
    p: ReferenceDataSetParams,
    body: ReferenceDataSetCreateOrUpdateParameters,
    o?: RequestOptions
  ): Promise<ReferenceDataSetResource>;
  /** `PATCH .../referenceDataSets/{referenceDataSetName}`. */
  referenceDataSetsUpdate(
    p: ReferenceDataSetParams,
    body: ReferenceDataSetUpdateParameters,
    o?: RequestOptions
  ): Promise<ReferenceDataSetResource>;
  /** `DELETE .../referenceDataSets/{referenceDataSetName}`. */
  referenceDataSetsDelete(p: ReferenceDataSetParams, o?: RequestOptions): Promise<void>;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/** A token provider that refreshes at most once at a time and can be invalidated. */
export interface RefreshableTokenSource {
  (): Promise<string>;
  /** Drop the cached token; an in-flight refresh no longer caches its result. */
  invalidate(): void;
}

/**
 * Wrap an OAuth refresh function in a single-flight, generation-aware cache.
 *
 * Concurrent callers share one in-flight refresh, a failed refresh is never
 * cached, and a token that resolves after {@link RefreshableTokenSource.invalidate}
 * is handed to the callers that were already waiting but is not stored, so a
 * rotated or revoked token can never be reinstated.
 *
 * @example
 * const token = createRefreshableTokenSource(fetchAccessToken);
 * const client = new OrchidClient({ accessToken: token });
 * token.invalidate();
 */
export function createRefreshableTokenSource(refresh: () => Promise<string>): RefreshableTokenSource {
  const cache = createTokenCache(refresh);
  const source = (): Promise<string> => cache.get();
  source.invalidate = (): void => {
    cache.invalidate();
  };
  return source;
}
