/**
 * Zero-dependency TypeScript SDK for the Azure Advisor API
 * (`apisguru-apis-azure.com-advisor-2016-07-12-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Advisor OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.Advisor/operations", operationId: "Operations_List" },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Advisor/generateRecommendations",
    operationId: "Recommendations_Generate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Advisor/generateRecommendations/{operationId}",
    operationId: "Recommendations_GetGenerateRecommendationsStatus",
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

/** The operation supported by Advisor. */
export interface OperationDisplayInfo {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** One Advisor operation entry. */
export interface OperationEntity {
  readonly display?: OperationDisplayInfo;
  readonly name?: string;
}

/** The list of Advisor operations. */
export interface OperationEntityListResult {
  readonly nextLink?: string;
  readonly value?: readonly OperationEntity[];
}

/** A summary of a recommendation. */
export interface ShortDescription {
  readonly problem?: string;
  readonly solution?: string;
}

/** The properties of a recommendation. */
export interface RecommendationProperties {
  readonly category?: string;
  readonly impact?: string;
  readonly impactedField?: string;
  readonly impactedValue?: string;
  readonly lastUpdated?: string;
  readonly metadata?: Readonly<Record<string, unknown>>;
  readonly recommendationTypeId?: string;
  readonly risk?: string;
  readonly shortDescription?: ShortDescription;
}

/** Advisor recommendation. */
export interface ResourceRecommendationBase {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: RecommendationProperties;
  readonly suppressionIds?: readonly string[];
  readonly type?: string;
}

/** The list of Advisor recommendations. */
export interface ResourceRecommendationBaseListResult {
  readonly nextLink?: string;
  readonly value?: readonly ResourceRecommendationBase[];
}

/** An Azure resource. */
export interface AzureResource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** The details of the snoozed or dismissed rule. */
export interface SuppressionContract extends AzureResource {
  readonly suppressionId?: string;
  readonly ttl?: string;
}

/** Accepted response of the asynchronous recommendation generation call. */
export interface GenerateRecommendationsResult {
  readonly status: number;
  readonly location?: string;
  readonly retryAfter?: string;
}

/** Polling state of a recommendation generation operation. */
export type GenerateRecommendationsStatus = "in-progress" | "completed";

/** Parameters accepted by {@link AdvisorClient.listRecommendations}. */
export interface ListRecommendationsParams {
  readonly filter?: string;
  readonly top?: number;
  readonly skipToken?: string;
}

/** Constructor options for {@link AdvisorClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2016-07-12-preview`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
const DEFAULT_API_VERSION = "2016-07-12-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const PATH_LIKE_PARAMS: ReadonlySet<string> = new Set(["resourceUri"]);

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

function encodeResourcePath(value: string): string {
  const segments: string[] = [];
  for (const part of value.split("/")) {
    if (part.length === 0) {
      continue;
    }
    if (part === "." || part === "..") {
      throw new Error("Path traversal segment rejected");
    }
    segments.push(encodeURIComponent(part));
  }
  if (segments.length === 0) {
    throw new Error("Missing path parameter: resourceUri");
  }
  return `/${segments.join("/")}`;
}

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return PATH_LIKE_PARAMS.has(key) ? encodeResourcePath(value) : encodeSegment(key, value);
  });
  return filled.replace(/\/{2,}/g, "/");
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
 * Typed client for the Azure Advisor management API.
 *
 * @example
 * const client = new AdvisorClient({ token: process.env.AZURE_TOKEN });
 * const operations = await client.listOperations();
 */
export class AdvisorClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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

  /** `GET /providers/Microsoft.Advisor/operations` - list every Advisor REST operation. */
  async listOperations(options: RequestOptions = {}): Promise<OperationEntityListResult> {
    return this.send<OperationEntityListResult>(
      "GET",
      "/providers/Microsoft.Advisor/operations",
      { signal: options.signal }
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Advisor/generateRecommendations`. */
  async generateRecommendations(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<GenerateRecommendationsResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Advisor/generateRecommendations",
      { subscriptionId }
    );
    const result = await this.sendRaw("POST", path, { signal: options.signal });
    const location = result.headers.get("Location");
    const retryAfter = result.headers.get("Retry-After");
    return {
      status: result.status,
      ...(location === null ? {} : { location }),
      ...(retryAfter === null ? {} : { retryAfter }),
    };
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Advisor/generateRecommendations/{operationId}`. */
  async getGenerateRecommendationsStatus(
    subscriptionId: string,
    operationId: string,
    options: RequestOptions = {}
  ): Promise<GenerateRecommendationsStatus> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Advisor/generateRecommendations/{operationId}",
      { subscriptionId, operationId }
    );
    const result = await this.sendRaw("GET", path, { signal: options.signal });
    return result.status === 204 ? "completed" : "in-progress";
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Advisor/recommendations`. */
  async listRecommendations(
    subscriptionId: string,
    params: ListRecommendationsParams = {},
    options: RequestOptions = {}
  ): Promise<ResourceRecommendationBaseListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Advisor/recommendations", {
      subscriptionId,
    });
    return this.send<ResourceRecommendationBaseListResult>("GET", path, {
      query: { "$filter": params.filter, "$top": params.top, "$skipToken": params.skipToken },
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Advisor/suppressions`. */
  async listSuppressions(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<readonly SuppressionContract[]> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Advisor/suppressions", {
      subscriptionId,
    });
    return this.send<readonly SuppressionContract[]>("GET", path, { signal: options.signal });
  }

  /** `GET /{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}`. */
  async getRecommendation(
    resourceUri: string,
    recommendationId: string,
    options: RequestOptions = {}
  ): Promise<ResourceRecommendationBase> {
    const path = fillPath("/{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}", {
      resourceUri,
      recommendationId,
    });
    return this.send<ResourceRecommendationBase>("GET", path, { signal: options.signal });
  }

  /** `GET /{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}/suppressions/{name}`. */
  async getSuppression(
    resourceUri: string,
    recommendationId: string,
    name: string,
    options: RequestOptions = {}
  ): Promise<SuppressionContract> {
    const path = fillPath(
      "/{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}/suppressions/{name}",
      { resourceUri, recommendationId, name }
    );
    return this.send<SuppressionContract>("GET", path, { signal: options.signal });
  }

  /** `PUT /{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}/suppressions/{name}`. */
  async createSuppression(
    resourceUri: string,
    recommendationId: string,
    name: string,
    body: SuppressionContract,
    options: RequestOptions = {}
  ): Promise<SuppressionContract> {
    const path = fillPath(
      "/{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}/suppressions/{name}",
      { resourceUri, recommendationId, name }
    );
    return this.send<SuppressionContract>("PUT", path, { body, signal: options.signal });
  }

  /** `DELETE /{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}/suppressions/{name}`. */
  async deleteSuppression(
    resourceUri: string,
    recommendationId: string,
    name: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}/suppressions/{name}",
      { resourceUri, recommendationId, name }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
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

/** Convenience factory mirroring `new AdvisorClient(options)`. */
export function createClient(options: ClientOptions = {}): AdvisorClient {
  return new AdvisorClient(options);
}
