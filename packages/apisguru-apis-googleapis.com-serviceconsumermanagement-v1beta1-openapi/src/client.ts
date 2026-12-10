/**
 * Zero-dependency TypeScript SDK for the Google Service Consumer Management
 * API (v1beta1).
 *
 * Uses only Web Standards (`fetch`, `URL`, `Headers`, `AbortController`) so the
 * same code runs in browsers, Bun, Deno and Node 18+ without polyfills.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export type QueryValue = string | number | boolean | undefined | null;

export type QueryParams = { readonly [key: string]: QueryValue };

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

export interface CommonQuery {
  readonly dollarXgafv?: "1" | "2";
  readonly accessToken?: string;
  readonly alt?: "json" | "media" | "proto";
  readonly callback?: string;
  readonly fields?: string;
  readonly key?: string;
  readonly oauthToken?: string;
  readonly prettyPrint?: boolean;
  readonly quotaUser?: string;
  readonly uploadProtocol?: string;
  readonly uploadType?: string;
}

export interface RequestOptions {
  readonly query?: QueryParams;
  readonly body?: unknown;
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly accessToken?: string;
  readonly apiKey?: string;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [key: string]: string };
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
}

export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: Json[];
}

export interface Operation {
  readonly name?: string;
  readonly done?: boolean;
  readonly error?: Status;
  readonly metadata?: { readonly [key: string]: Json };
  readonly response?: { readonly [key: string]: Json };
}

export interface V1Beta1QuotaOverride {
  readonly name?: string;
  readonly metric?: string;
  readonly unit?: string;
  readonly overrideValue?: string;
  readonly dimensions?: { readonly [key: string]: string };
  readonly adminOverrideAncestor?: string;
}

export interface V1Beta1ProducerQuotaPolicy {
  readonly name?: string;
  readonly metric?: string;
  readonly unit?: string;
  readonly policyValue?: string;
  readonly container?: string;
  readonly dimensions?: { readonly [key: string]: string };
}

export interface V1Beta1QuotaBucket {
  readonly defaultLimit?: string;
  readonly effectiveLimit?: string;
  readonly dimensions?: { readonly [key: string]: string };
  readonly adminOverride?: V1Beta1QuotaOverride;
  readonly consumerOverride?: V1Beta1QuotaOverride;
  readonly producerOverride?: V1Beta1QuotaOverride;
  readonly producerQuotaPolicy?: V1Beta1ProducerQuotaPolicy;
}

export interface V1Beta1ConsumerQuotaLimit {
  readonly name?: string;
  readonly metric?: string;
  readonly unit?: string;
  readonly isPrecise?: boolean;
  readonly quotaBuckets?: V1Beta1QuotaBucket[];
  readonly supportedLocations?: string[];
}

export interface V1Beta1ConsumerQuotaMetric {
  readonly name?: string;
  readonly metric?: string;
  readonly displayName?: string;
  readonly unit?: string;
  readonly consumerQuotaLimits?: V1Beta1ConsumerQuotaLimit[];
  readonly descendantConsumerQuotaLimits?: V1Beta1ConsumerQuotaLimit[];
}

export interface V1Beta1ListConsumerQuotaMetricsResponse {
  readonly metrics?: V1Beta1ConsumerQuotaMetric[];
  readonly nextPageToken?: string;
}

export interface V1Beta1ListProducerOverridesResponse {
  readonly overrides?: V1Beta1QuotaOverride[];
  readonly nextPageToken?: string;
}

export interface V1Beta1OverrideInlineSource {
  readonly overrides?: V1Beta1QuotaOverride[];
}

export interface V1Beta1ImportProducerOverridesRequest {
  readonly force?: boolean;
  readonly forceOnly?: QuotaSafetyCheck[];
  readonly inlineSource?: V1Beta1OverrideInlineSource;
}

export interface V1Beta1ImportProducerOverridesResponse {
  readonly overrides?: V1Beta1QuotaOverride[];
}

export type QuotaSafetyCheck =
  | "QUOTA_SAFETY_CHECK_UNSPECIFIED"
  | "LIMIT_DECREASE_BELOW_USAGE"
  | "LIMIT_DECREASE_PERCENTAGE_TOO_HIGH";

export type QuotaView = "QUOTA_VIEW_UNSPECIFIED" | "BASIC" | "FULL";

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

const DEFAULT_BASE_URL = "https://serviceconsumermanagement.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe characters in header ${name}`);
  }
  return value;
}

/**
 * Encodes a Google resource name used as a multi-segment path variable.
 *
 * Every character except `[-_.~/0-9A-Za-z]` is percent-encoded per segment,
 * while already-encoded sequences such as `%2F` are preserved. Dot segments,
 * backslashes and control characters are rejected to prevent path traversal.
 */
export function encodeResourcePath(value: string): string {
  if (value.length === 0) throw new Error("Empty path parameter");
  if (UNSAFE_CHARS.test(value) || value.includes("\\")) {
    throw new Error("Unsafe path parameter");
  }
  const segments = value.split("/");
  for (const segment of segments) {
    if (segment === "." || segment === "..") throw new Error("Unsafe path parameter");
  }
  return segments
    .map((segment) => encodeURIComponent(segment).replace(/%25([0-9a-fA-F]{2})/g, "%$1"))
    .join("/");
}

export function toQueryParams(common?: CommonQuery): QueryParams {
  if (!common) return {};
  return {
    "$.xgafv": common.dollarXgafv,
    access_token: common.accessToken,
    alt: common.alt,
    callback: common.callback,
    fields: common.fields,
    key: common.key,
    oauth_token: common.oauthToken,
    prettyPrint: common.prettyPrint,
    quotaUser: common.quotaUser,
    upload_protocol: common.uploadProtocol,
    uploadType: common.uploadType,
  };
}

export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: { readonly [key: string]: string },
  query?: QueryParams
): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return encodeResourcePath(value);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }
  }
  return url;
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "DELETE", path: "/v1beta1/{name}", operationId: "serviceconsumermanagement.services.consumerQuotaMetrics.limits.producerOverrides.delete" },
  { method: "GET", path: "/v1beta1/{name}", operationId: "serviceconsumermanagement.services.consumerQuotaMetrics.limits.get" },
  { method: "PATCH", path: "/v1beta1/{name}", operationId: "serviceconsumermanagement.services.consumerQuotaMetrics.limits.producerOverrides.patch" },
  { method: "GET", path: "/v1beta1/{parent}/consumerQuotaMetrics", operationId: "serviceconsumermanagement.services.consumerQuotaMetrics.list" },
  { method: "POST", path: "/v1beta1/{parent}/consumerQuotaMetrics:importProducerOverrides", operationId: "serviceconsumermanagement.services.consumerQuotaMetrics.importProducerOverrides" },
  { method: "GET", path: "/v1beta1/{parent}/producerOverrides", operationId: "serviceconsumermanagement.services.consumerQuotaMetrics.limits.producerOverrides.list" },
  { method: "POST", path: "/v1beta1/{parent}/producerOverrides", operationId: "serviceconsumermanagement.services.consumerQuotaMetrics.limits.producerOverrides.create" },
];

export interface GetLimitOptions extends CommonQuery {
  readonly view?: QuotaView;
}

export interface DeleteProducerOverrideOptions extends CommonQuery {
  readonly force?: boolean;
  readonly forceOnly?: QuotaSafetyCheck[];
}

export interface PatchProducerOverrideOptions extends DeleteProducerOverrideOptions {
  readonly updateMask?: string;
}

export interface ListConsumerQuotaMetricsOptions extends CommonQuery {
  readonly pageSize?: number;
  readonly pageToken?: string;
  readonly view?: QuotaView;
}

export interface ListProducerOverridesOptions extends CommonQuery {
  readonly pageSize?: number;
  readonly pageToken?: string;
}

export interface CreateProducerOverrideOptions extends CommonQuery {
  readonly force?: boolean;
  readonly forceOnly?: QuotaSafetyCheck[];
}

function withChecks(options?: DeleteProducerOverrideOptions): QueryParams {
  return {
    ...toQueryParams(options),
    force: options?.force,
    forceOnly: options?.forceOnly?.length ? options.forceOnly.join(",") : undefined,
  };
}

export class ServiceConsumerManagementClient {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 30_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;

    const headers: { [key: string]: string } = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[key] = assertSafeHeader(key, value);
    }
    if (config.accessToken) {
      headers.Authorization = `Bearer ${assertSafeHeader("Authorization", config.accessToken)}`;
    } else if (config.apiKey) {
      headers["X-Goog-Api-Key"] = assertSafeHeader("X-Goog-Api-Key", config.apiKey);
    }
    this.defaultHeaders = headers;
  }

  private async send(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<unknown> {
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, options?.query);
    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.defaultHeaders);
      for (const [key, value] of Object.entries(options?.headers ?? {})) {
        headers.set(key, assertSafeHeader(key, value));
      }
      let body: string | undefined;
      if (options?.body !== undefined) {
        headers.set("Content-Type", "application/json");
        body = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      if (options?.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
      try {
        const response = await this.fetchImpl(url.toString(), {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) return parseBody(text);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(
          `Service Consumer Management request failed with status ${response.status}`,
          response.status,
          parseBody(text)
        );
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt >= this.maxRetries) throw error;
        await sleep(this.baseDelayMs * 2 ** attempt);
        attempt += 1;
      } finally {
        clearTimeout(timer);
      }
    }
  }

  private async request<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<T> {
    const payload = await this.send(method, pathTemplate, pathParams, options);
    return payload as T;
  }

  /** Deletes a producer override. `DELETE /v1beta1/{name}` */
  deleteProducerOverride(name: string, options?: DeleteProducerOverrideOptions): Promise<Operation> {
    return this.request<Operation>("DELETE", "/v1beta1/{name}", { name }, { query: withChecks(options) });
  }

  /** Retrieves a quota limit summary. `GET /v1beta1/{name}` */
  getConsumerQuotaLimit(name: string, options?: GetLimitOptions): Promise<V1Beta1ConsumerQuotaLimit> {
    return this.request<V1Beta1ConsumerQuotaLimit>("GET", "/v1beta1/{name}", { name }, {
      query: { ...toQueryParams(options), view: options?.view },
    });
  }

  /** Updates a producer override. `PATCH /v1beta1/{name}` */
  patchProducerOverride(
    name: string,
    override?: V1Beta1QuotaOverride,
    options?: PatchProducerOverrideOptions
  ): Promise<Operation> {
    return this.request<Operation>("PATCH", "/v1beta1/{name}", { name }, {
      query: { ...withChecks(options), updateMask: options?.updateMask },
      body: override,
    });
  }

  /** Lists consumer quota metrics. `GET /v1beta1/{parent}/consumerQuotaMetrics` */
  listConsumerQuotaMetrics(
    parent: string,
    options?: ListConsumerQuotaMetricsOptions
  ): Promise<V1Beta1ListConsumerQuotaMetricsResponse> {
    return this.request<V1Beta1ListConsumerQuotaMetricsResponse>(
      "GET",
      "/v1beta1/{parent}/consumerQuotaMetrics",
      { parent },
      {
        query: {
          ...toQueryParams(options),
          pageSize: options?.pageSize,
          pageToken: options?.pageToken,
          view: options?.view,
        },
      }
    );
  }

  /** Imports producer overrides in bulk. `POST /v1beta1/{parent}/consumerQuotaMetrics:importProducerOverrides` */
  importProducerOverrides(
    parent: string,
    request?: V1Beta1ImportProducerOverridesRequest,
    common?: CommonQuery
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1beta1/{parent}/consumerQuotaMetrics:importProducerOverrides",
      { parent },
      { query: toQueryParams(common), body: request }
    );
  }

  /** Lists producer overrides on a limit. `GET /v1beta1/{parent}/producerOverrides` */
  listProducerOverrides(
    parent: string,
    options?: ListProducerOverridesOptions
  ): Promise<V1Beta1ListProducerOverridesResponse> {
    return this.request<V1Beta1ListProducerOverridesResponse>(
      "GET",
      "/v1beta1/{parent}/producerOverrides",
      { parent },
      {
        query: {
          ...toQueryParams(options),
          pageSize: options?.pageSize,
          pageToken: options?.pageToken,
        },
      }
    );
  }

  /** Creates a producer override. `POST /v1beta1/{parent}/producerOverrides` */
  createProducerOverride(
    parent: string,
    override?: V1Beta1QuotaOverride,
    options?: CreateProducerOverrideOptions
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1beta1/{parent}/producerOverrides", { parent }, {
      query: withChecks(options),
      body: override,
    });
  }
}

export function createClient(config: ClientConfig = {}): ServiceConsumerManagementClient {
  return new ServiceConsumerManagementClient(config);
}
