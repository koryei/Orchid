/**
 * Zero-dependency TypeScript SDK for the Azure Enterprise Knowledge Graph API
 * (`apisguru-apis-azure.com-enterpriseknowledgegraph-enterpriseknowledgegraphswagger-2018-12-0`).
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
  {
    method: "GET",
    path: "/providers/Microsoft.EnterpriseKnowledgeGraph/operations",
    operationId: "Operations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.EnterpriseKnowledgeGraph/services",
    operationId: "EnterpriseKnowledgeGraph_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EnterpriseKnowledgeGraph/services",
    operationId: "EnterpriseKnowledgeGraph_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EnterpriseKnowledgeGraph/services/{resourceName}",
    operationId: "EnterpriseKnowledgeGraph_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EnterpriseKnowledgeGraph/services/{resourceName}",
    operationId: "EnterpriseKnowledgeGraph_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EnterpriseKnowledgeGraph/services/{resourceName}",
    operationId: "EnterpriseKnowledgeGraph_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EnterpriseKnowledgeGraph/services/{resourceName}",
    operationId: "EnterpriseKnowledgeGraph_Create",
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

/** The SKU name of an Enterprise Knowledge Graph account. */
export type SkuName = "F0" | "S1";

/** The SKU of the Enterprise Knowledge Graph service account. */
export interface Sku {
  name: SkuName;
}

/** The parameters used to describe an Enterprise Knowledge Graph resource. */
export interface EnterpriseKnowledgeGraphProperties {
  description?: string;
  metadata?: Record<string, unknown>;
  provisioningState?: "Creating" | "Deleting" | "Failed" | "Succeeded";
}

/** Enterprise Knowledge Graph resource definition. */
export interface EnterpriseKnowledgeGraph extends ArmResource {
  location?: string;
  sku?: Sku;
  tags?: Record<string, string>;
  properties?: EnterpriseKnowledgeGraphProperties;
}

/** The list of Enterprise Knowledge Graph service operation responses. */
export interface EnterpriseKnowledgeGraphResponseList {
  nextLink?: string;
  value?: EnterpriseKnowledgeGraph[];
}

/** Enterprise Knowledge Graph service error body. */
export interface ErrorBody {
  code: string;
  message: string;
}

/** Enterprise Knowledge Graph service error object. */
export interface ErrorResponse {
  error?: ErrorBody;
}

/** The display information of an operation. */
export interface OperationDisplayInfo {
  description?: string;
  operation?: string;
  provider?: string;
  resource?: string;
}

/** An operation supported by Enterprise Knowledge Graph Service Management. */
export interface OperationEntity {
  display?: OperationDisplayInfo;
  name?: string;
  origin?: string;
  properties?: Record<string, unknown>;
}

/** The list of Enterprise Knowledge Graph operation responses. */
export interface OperationEntityListResult {
  nextLink?: string;
  value?: OperationEntity[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2018-12-03`. */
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

/** Options accepted by the list operations. */
export interface ListParams {
  subscriptionId?: string;
  /** Opaque continuation token returned by a previous page. */
  skipToken?: string;
}

/** Options accepted by the resource-scoped operations. */
export interface ResourceParams {
  subscriptionId?: string;
  resourceGroupName: string;
  resourceName: string;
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
const DEFAULT_API_VERSION = "2018-12-03";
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
 * Typed client for the Azure Enterprise Knowledge Graph API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const services = await client.listBySubscription();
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

  private resourcePath(resourceGroupName: string, resourceName: string, subscriptionId: string | undefined): string {
    const sub = this.subscriptionOf(subscriptionId);
    return `/subscriptions/${encodeSegment(sub)}/resourceGroups/${encodeSegment(
      resourceGroupName
    )}/providers/Microsoft.EnterpriseKnowledgeGraph/services/${encodeSegment(resourceName)}`;
  }

  /** `GET /providers/Microsoft.EnterpriseKnowledgeGraph/operations` — list provider operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationEntityListResult> {
    return this.request<OperationEntityListResult>(
      "GET",
      "/providers/Microsoft.EnterpriseKnowledgeGraph/operations",
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EnterpriseKnowledgeGraph/services`. */
  async list(
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<EnterpriseKnowledgeGraphResponseList> {
    const sub = this.subscriptionOf(params.subscriptionId);
    return this.request<EnterpriseKnowledgeGraphResponseList>(
      "GET",
      `/subscriptions/${encodeSegment(sub)}/providers/Microsoft.EnterpriseKnowledgeGraph/services`,
      { $skipToken: params.skipToken },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EnterpriseKnowledgeGraph/services`. */
  async listByResourceGroup(
    resourceGroupName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<EnterpriseKnowledgeGraphResponseList> {
    const sub = this.subscriptionOf(params.subscriptionId);
    return this.request<EnterpriseKnowledgeGraphResponseList>(
      "GET",
      `/subscriptions/${encodeSegment(sub)}/resourceGroups/${encodeSegment(
        resourceGroupName
      )}/providers/Microsoft.EnterpriseKnowledgeGraph/services`,
      { $skipToken: params.skipToken },
      undefined,
      options
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EnterpriseKnowledgeGraph/services/{resourceName}`. */
  async remove(params: ResourceParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.resourcePath(params.resourceGroupName, params.resourceName, params.subscriptionId),
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EnterpriseKnowledgeGraph/services/{resourceName}`. */
  async get(params: ResourceParams, options: RequestOptions = {}): Promise<EnterpriseKnowledgeGraph> {
    return this.request<EnterpriseKnowledgeGraph>(
      "GET",
      this.resourcePath(params.resourceGroupName, params.resourceName, params.subscriptionId),
      {},
      undefined,
      options
    );
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EnterpriseKnowledgeGraph/services/{resourceName}`. */
  async update(
    params: ResourceParams,
    body: EnterpriseKnowledgeGraph,
    options: RequestOptions = {}
  ): Promise<EnterpriseKnowledgeGraph> {
    return this.request<EnterpriseKnowledgeGraph>(
      "PATCH",
      this.resourcePath(params.resourceGroupName, params.resourceName, params.subscriptionId),
      {},
      body,
      options
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EnterpriseKnowledgeGraph/services/{resourceName}`. */
  async create(
    params: ResourceParams,
    body: EnterpriseKnowledgeGraph,
    options: RequestOptions = {}
  ): Promise<EnterpriseKnowledgeGraph> {
    return this.request<EnterpriseKnowledgeGraph>(
      "PUT",
      this.resourcePath(params.resourceGroupName, params.resourceName, params.subscriptionId),
      {},
      body,
      options
    );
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
