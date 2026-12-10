/**
 * Zero-dependency TypeScript SDK for the Azure Advisor API
 * (`apisguru-apis-azure.com-advisor-2020-01-01-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.Advisor/metadata", operationId: "RecommendationMetadata_List" },
  { method: "GET", path: "/providers/Microsoft.Advisor/metadata/{name}", operationId: "RecommendationMetadata_Get" },
  { method: "GET", path: "/providers/Microsoft.Advisor/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Advisor/configurations",
    operationId: "Configurations_ListBySubscription",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Advisor/configurations/{configurationName}",
    operationId: "Configurations_CreateInSubscription",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Advisor/generateRecommendations",
    operationId: "Recommendations_Generate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Advisor/generateRecommendations/{operationId}",
    operationId: "Recommendations_GetGenerateStatus",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Advisor/recommendations",
    operationId: "Recommendations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Advisor/suppressions",
    operationId: "Suppressions_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.Advisor/configurations",
    operationId: "Configurations_ListByResourceGroup",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.Advisor/configurations/{configurationName}",
    operationId: "Configurations_CreateInResourceGroup",
  },
  {
    method: "GET",
    path: "/{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}",
    operationId: "Recommendations_Get",
  },
  {
    method: "DELETE",
    path: "/{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}/suppressions/{name}",
    operationId: "Suppressions_Delete",
  },
  {
    method: "GET",
    path: "/{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}/suppressions/{name}",
    operationId: "Suppressions_Get",
  },
  {
    method: "PUT",
    path: "/{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}/suppressions/{name}",
    operationId: "Suppressions_Create",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Base shape of every Azure Resource Manager resource. */
export interface ArmResource {
  id?: string;
  name?: string;
  type?: string;
}

/** Supported metadata value detail. */
export interface MetadataSupportedValueDetail {
  displayName?: string;
  id?: string;
}

/** Metadata entity properties. */
export interface MetadataEntityProperties {
  applicableScenarios?: string[];
  dependsOn?: string[];
  displayName?: string;
  supportedValues?: MetadataSupportedValueDetail[];
}

/** A metadata entity contract. */
export interface MetadataEntity extends ArmResource {
  properties?: MetadataEntityProperties;
}

/** A page of metadata entities. */
export interface MetadataEntityListResult {
  value?: MetadataEntity[];
  nextLink?: string;
}

/** Advisor digest configuration entity. */
export interface DigestConfig {
  actionGroupResourceId?: string;
  categories?: string[];
  frequency?: number;
  language?: string;
  name?: string;
  state?: string;
}

/** Configuration data properties. */
export interface ConfigDataProperties {
  digests?: DigestConfig[];
  exclude?: boolean;
  lowCpuThreshold?: string;
}

/** The Advisor configuration data structure. */
export interface ConfigData extends ArmResource {
  properties?: ConfigDataProperties;
}

/** A page of Advisor configurations. */
export interface ConfigurationListResult {
  value?: ConfigData[];
  nextLink?: string;
}

/** A summary of a recommendation. */
export interface ShortDescription {
  problem?: string;
  solution?: string;
}

/** Recommendation properties. */
export interface RecommendationProperties {
  category?: string;
  extendedProperties?: Record<string, string>;
  impact?: string;
  impactedField?: string;
  impactedValue?: string;
  lastUpdated?: string;
  metadata?: Record<string, unknown>;
  recommendationTypeId?: string;
  risk?: string;
  shortDescription?: ShortDescription;
  suppressionIds?: string[];
}

/** An Advisor recommendation. */
export interface ResourceRecommendationBase extends ArmResource {
  properties?: RecommendationProperties;
}

/** A page of Advisor recommendations. */
export interface ResourceRecommendationBaseListResult {
  value?: ResourceRecommendationBase[];
  nextLink?: string;
}

/** Suppression properties. */
export interface SuppressionProperties {
  suppressionId?: string;
  ttl?: string;
}

/** A snoozed or dismissed recommendation rule. */
export interface SuppressionContract extends ArmResource {
  properties?: SuppressionProperties;
}

/** A page of Advisor suppressions. */
export interface SuppressionContractListResult {
  value?: SuppressionContract[];
  nextLink?: string;
}

/** Display information of an Advisor operation. */
export interface OperationDisplayInfo {
  description?: string;
  operation?: string;
  provider?: string;
  resource?: string;
}

/** An operation supported by Advisor. */
export interface OperationEntity {
  display?: OperationDisplayInfo;
  name?: string;
}

/** A page of Advisor operations. */
export interface OperationEntityListResult {
  value?: OperationEntity[];
  nextLink?: string;
}

/** The ARM error body returned for failed requests. */
export interface ArmErrorResponseBody {
  code?: string;
  message?: string;
}

/** The ARM error envelope returned for failed requests. */
export interface ArmErrorResponse {
  error?: ArmErrorResponseBody;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2020-01-01`. */
  apiVersion?: string;
  /** Default subscription id used by subscription-scoped operations. */
  subscriptionId?: string;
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

/** Options accepted by `Recommendations_List`. */
export interface ListRecommendationsParams {
  subscriptionId?: string;
  filter?: string;
  top?: number;
  skipToken?: string;
}

/** Options accepted by `Suppressions_List`. */
export interface ListSuppressionsParams {
  subscriptionId?: string;
  top?: number;
  skipToken?: string;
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
const DEFAULT_API_VERSION = "2020-01-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (raw.includes("..") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function encodeResourceUri(value: string): string {
  return value
    .split("/")
    .filter((segment) => segment.length > 0)
    .map((segment) => encodeSegment(segment))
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
 * Typed client for the Azure Advisor API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const recommendations = await client.listRecommendations({ top: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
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

  private subscriptionOf(subscriptionId: string | undefined): string {
    const resolved = subscriptionId ?? this.subscriptionId;
    if (!resolved) {
      throw new Error("Missing required path parameter: subscriptionId");
    }
    return resolved;
  }

  /** `GET /providers/Microsoft.Advisor/metadata` — list metadata entities. */
  async listMetadata(options: RequestOptions = {}): Promise<MetadataEntityListResult> {
    return this.request<MetadataEntityListResult>("GET", "/providers/Microsoft.Advisor/metadata", {}, undefined, options);
  }

  /** `GET /providers/Microsoft.Advisor/metadata/{name}` — get one metadata entity. */
  async getMetadata(name: string, options: RequestOptions = {}): Promise<MetadataEntity> {
    return this.request<MetadataEntity>(
      "GET",
      `/providers/Microsoft.Advisor/metadata/${encodeSegment(name)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.Advisor/operations` — list available operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationEntityListResult> {
    return this.request<OperationEntityListResult>(
      "GET",
      "/providers/Microsoft.Advisor/operations",
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Advisor/configurations`. */
  async listConfigurationsBySubscription(
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ConfigurationListResult> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<ConfigurationListResult>(
      "GET",
      `/subscriptions/${encodeSegment(sub)}/providers/Microsoft.Advisor/configurations`,
      {},
      undefined,
      options
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Advisor/configurations/{configurationName}`. */
  async createConfigurationInSubscription(
    configurationName: string,
    body: ConfigData,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ConfigData> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<ConfigData>(
      "PUT",
      `/subscriptions/${encodeSegment(sub)}/providers/Microsoft.Advisor/configurations/${encodeSegment(configurationName)}`,
      {},
      body,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Advisor/generateRecommendations`. */
  async generateRecommendations(subscriptionId?: string, options: RequestOptions = {}): Promise<void> {
    const sub = this.subscriptionOf(subscriptionId);
    await this.request<unknown>(
      "POST",
      `/subscriptions/${encodeSegment(sub)}/providers/Microsoft.Advisor/generateRecommendations`,
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Advisor/generateRecommendations/{operationId}`. */
  async getGenerateStatus(operationId: string, subscriptionId?: string, options: RequestOptions = {}): Promise<void> {
    const sub = this.subscriptionOf(subscriptionId);
    await this.request<unknown>(
      "GET",
      `/subscriptions/${encodeSegment(sub)}/providers/Microsoft.Advisor/generateRecommendations/${encodeSegment(operationId)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Advisor/recommendations`. */
  async listRecommendations(
    params: ListRecommendationsParams = {},
    options: RequestOptions = {}
  ): Promise<ResourceRecommendationBaseListResult> {
    const sub = this.subscriptionOf(params.subscriptionId);
    return this.request<ResourceRecommendationBaseListResult>(
      "GET",
      `/subscriptions/${encodeSegment(sub)}/providers/Microsoft.Advisor/recommendations`,
      { $filter: params.filter, $top: params.top, $skipToken: params.skipToken },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Advisor/suppressions`. */
  async listSuppressions(
    params: ListSuppressionsParams = {},
    options: RequestOptions = {}
  ): Promise<SuppressionContractListResult> {
    const sub = this.subscriptionOf(params.subscriptionId);
    return this.request<SuppressionContractListResult>(
      "GET",
      `/subscriptions/${encodeSegment(sub)}/providers/Microsoft.Advisor/suppressions`,
      { $top: params.top, $skipToken: params.skipToken },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.Advisor/configurations`. */
  async listConfigurationsByResourceGroup(
    resourceGroup: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ConfigurationListResult> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<ConfigurationListResult>(
      "GET",
      `/subscriptions/${encodeSegment(sub)}/resourceGroups/${encodeSegment(
        resourceGroup
      )}/providers/Microsoft.Advisor/configurations`,
      {},
      undefined,
      options
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.Advisor/configurations/{configurationName}`. */
  async createConfigurationInResourceGroup(
    resourceGroup: string,
    configurationName: string,
    body: ConfigData,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ConfigData> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<ConfigData>(
      "PUT",
      `/subscriptions/${encodeSegment(sub)}/resourceGroups/${encodeSegment(
        resourceGroup
      )}/providers/Microsoft.Advisor/configurations/${encodeSegment(configurationName)}`,
      {},
      body,
      options
    );
  }

  /** `GET /{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}`. */
  async getRecommendation(
    resourceUri: string,
    recommendationId: string,
    options: RequestOptions = {}
  ): Promise<ResourceRecommendationBase> {
    return this.request<ResourceRecommendationBase>(
      "GET",
      `/${encodeResourceUri(resourceUri)}/providers/Microsoft.Advisor/recommendations/${encodeSegment(recommendationId)}`,
      {},
      undefined,
      options
    );
  }

  /** `DELETE /{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}/suppressions/{name}`. */
  async deleteSuppression(
    resourceUri: string,
    recommendationId: string,
    name: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.suppressionPath(resourceUri, recommendationId, name),
      {},
      undefined,
      options
    );
  }

  /** `GET /{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}/suppressions/{name}`. */
  async getSuppression(
    resourceUri: string,
    recommendationId: string,
    name: string,
    options: RequestOptions = {}
  ): Promise<SuppressionContract> {
    return this.request<SuppressionContract>(
      "GET",
      this.suppressionPath(resourceUri, recommendationId, name),
      {},
      undefined,
      options
    );
  }

  /** `PUT /{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}/suppressions/{name}`. */
  async createSuppression(
    resourceUri: string,
    recommendationId: string,
    name: string,
    body: SuppressionContract,
    options: RequestOptions = {}
  ): Promise<SuppressionContract> {
    return this.request<SuppressionContract>(
      "PUT",
      this.suppressionPath(resourceUri, recommendationId, name),
      {},
      body,
      options
    );
  }

  private suppressionPath(resourceUri: string, recommendationId: string, name: string): string {
    return `/${encodeResourceUri(resourceUri)}/providers/Microsoft.Advisor/recommendations/${encodeSegment(
      recommendationId
    )}/suppressions/${encodeSegment(name)}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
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
