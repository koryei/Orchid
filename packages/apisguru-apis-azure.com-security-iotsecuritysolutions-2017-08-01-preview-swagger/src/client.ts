/**
 * Zero-dependency TypeScript SDK for the Azure Security Center IoT Security
 * Solutions API (`apisguru-apis-azure.com-security-iotsecuritysolutions-2017-08-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the IoT Security Solutions OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/iotSecuritySolutions",
    operationId: "IoTSecuritySolutions_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions",
    operationId: "IoTSecuritySolutionsResourceGroup_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}",
    operationId: "IotSecuritySolution_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}",
    operationId: "IotSecuritySolution_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}",
    operationId: "IotSecuritySolution_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}",
    operationId: "IotSecuritySolution_Create",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Recommendation status. */
export type RecommendationConfigStatus = "Disabled" | "Enabled";

/** Security solution status. */
export type SecuritySolutionStatus = "Enabled" | "Disabled";

/** Recommendation configuration. */
export interface RecommendationConfigurationProperties {
  readonly name?: string;
  readonly recommendationType?: string;
  readonly status: RecommendationConfigStatus;
}

/** List of recommendation configuration. */
export type RecommendationConfigurationList = readonly RecommendationConfigurationProperties[];

/** Properties of the solution's user defined resources. */
export interface UserDefinedResourcesProperties {
  readonly query: string | null;
  readonly querySubscriptions: readonly string[] | null;
}

/** A container holding only the Tags for a resource. */
export interface TagsResource {
  readonly tags?: Readonly<Record<string, string>>;
}

/** Security Solution setting data. */
export interface IoTSecuritySolutionProperties {
  readonly autoDiscoveredResources?: readonly string[];
  readonly disabledDataSources?: readonly string[];
  readonly displayName: string;
  readonly export?: readonly string[];
  readonly iotHubs: readonly string[];
  readonly recommendationsConfiguration?: RecommendationConfigurationList;
  readonly status?: SecuritySolutionStatus;
  readonly userDefinedResources?: UserDefinedResourcesProperties;
  readonly workspace: string;
}

/** Describes an Azure resource. */
export interface AzureResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Security Solution. */
export interface IoTSecuritySolutionModel extends TagsResource, AzureResource {
  readonly location?: string;
  readonly properties?: IoTSecuritySolutionProperties;
}

/** List of IoT solutions. */
export interface IoTSecuritySolutionsList {
  readonly nextLink?: string;
  readonly value: readonly IoTSecuritySolutionModel[];
}

/** Payload accepted by the update operation. */
export interface UpdateIotSecuritySolutionData extends TagsResource {
  readonly recommendationsConfiguration?: RecommendationConfigurationList;
  readonly userDefinedResources?: UserDefinedResourcesProperties;
}

/** Error details returned by the service. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
}

/** Error response structure. */
export interface ErrorResponse {
  readonly error?: ErrorDetails;
}

/** Parameters accepted by the list operations. */
export interface ListParams {
  /** OData filter expression; the API supports filtering by `iotHubs`. */
  readonly filter?: string;
}

/** Constructor options for {@link IotSecuritySolutionsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2017-08-01-preview`. */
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
const DEFAULT_API_VERSION = "2017-08-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const SOLUTIONS_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Security/iotSecuritySolutions";
const SOLUTIONS_GROUP =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions";
const SOLUTION_ITEM =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}";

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

function decodeSegment(part: string): string {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}

function encodeSegment(key: string, value: string): string {
  for (const part of value.split("/")) {
    const decoded = decodeSegment(part);
    if (decoded === "." || decoded === "..") {
      throw new Error("Path traversal segment rejected");
    }
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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
 * Typed client for the Azure Security Center IoT Security Solutions API.
 *
 * @example
 * const client = new IotSecuritySolutionsClient({ token: process.env.AZURE_TOKEN });
 * const solutions = await client.listBySubscription("00000000-0000-0000-0000-000000000000");
 */
export class IotSecuritySolutionsClient {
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/iotSecuritySolutions`. */
  async listBySubscription(
    subscriptionId: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<IoTSecuritySolutionsList> {
    const path = fillPath(SOLUTIONS_BASE, { subscriptionId });
    return this.send<IoTSecuritySolutionsList>("GET", path, {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions`. */
  async listByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<IoTSecuritySolutionsList> {
    const path = fillPath(SOLUTIONS_GROUP, { subscriptionId, resourceGroupName });
    return this.send<IoTSecuritySolutionsList>("GET", path, {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `GET .../iotSecuritySolutions/{solutionName}` - details of a specific IoT security solution. */
  async get(
    subscriptionId: string,
    resourceGroupName: string,
    solutionName: string,
    options: RequestOptions = {}
  ): Promise<IoTSecuritySolutionModel> {
    const path = fillPath(SOLUTION_ITEM, { subscriptionId, resourceGroupName, solutionName });
    return this.send<IoTSecuritySolutionModel>("GET", path, { signal: options.signal });
  }

  /** `PUT .../iotSecuritySolutions/{solutionName}` - create or replace a solution. */
  async createOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    solutionName: string,
    body: IoTSecuritySolutionModel,
    options: RequestOptions = {}
  ): Promise<IoTSecuritySolutionModel> {
    const path = fillPath(SOLUTION_ITEM, { subscriptionId, resourceGroupName, solutionName });
    return this.send<IoTSecuritySolutionModel>("PUT", path, { body, signal: options.signal });
  }

  /** `PATCH .../iotSecuritySolutions/{solutionName}` - update tags or user defined resources. */
  async update(
    subscriptionId: string,
    resourceGroupName: string,
    solutionName: string,
    body: UpdateIotSecuritySolutionData,
    options: RequestOptions = {}
  ): Promise<IoTSecuritySolutionModel> {
    const path = fillPath(SOLUTION_ITEM, { subscriptionId, resourceGroupName, solutionName });
    return this.send<IoTSecuritySolutionModel>("PATCH", path, { body, signal: options.signal });
  }

  /** `DELETE .../iotSecuritySolutions/{solutionName}` - delete a solution. */
  async remove(
    subscriptionId: string,
    resourceGroupName: string,
    solutionName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(SOLUTION_ITEM, { subscriptionId, resourceGroupName, solutionName });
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

/** Convenience factory mirroring `new IotSecuritySolutionsClient(options)`. */
export function createClient(options: ClientOptions = {}): IotSecuritySolutionsClient {
  return new IotSecuritySolutionsClient(options);
}
