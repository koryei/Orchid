/**
 * Zero-dependency TypeScript SDK for the Azure Stack Deployment Admin
 * Action Plan Operations API
 * (`apisguru-apis-azure.com-azsadmin-actionplanoperation-2019-01-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Deployment.Admin/locations/global/actionPlans/{planId}/operations",
    operationId: "ActionPlanOperations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Deployment.Admin/locations/global/actionPlans/{planId}/operations/{operationId}",
    operationId: "ActionPlanOperations_Get",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON value shape used for free-form JToken payloads. */
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | readonly JsonValue[]
  | { readonly [key: string]: JsonValue };

/**
 * Object model of an Azure Resource Manager base resource.
 * Shared by every resource entity of this API.
 */
export interface ResourceBase {
  /** ID of the resource. */
  readonly id?: string;
  /** Location of the resource. */
  readonly location?: string;
  /** Name of the resource. */
  readonly name?: string;
  /** Type of Resource. */
  readonly type?: string;
}

/** Action plan operation type. */
export type ActionType = string;

/** Nested error details of an action plan operation. */
export interface ExtendedErrorInfo {
  readonly [key: string]: JsonValue | undefined;
}

/** Error information attached to an action plan operation. */
export interface ActionPlanOperationError {
  /** Error Code */
  readonly code?: string;
  /** Detailed error information. */
  readonly details?: ExtendedErrorInfo;
  /** Error Message */
  readonly message?: string;
}

/** Action Plan Operation Properties. */
export interface ActionPlanOperationAdminProperties {
  /** Action plan instance identifier. */
  readonly actionPlanInstanceId?: string;
  /** Action plan operation identifier. */
  readonly actionPlanOperationId?: string;
  /** Blob container name storing the deployment data. */
  readonly blobContainerName?: string;
  /** The operation description. */
  readonly description?: string;
  /** The deployment end time. */
  readonly endTime?: string;
  /** Error information. */
  readonly error?: ActionPlanOperationError;
  /** The action plan operation outputs in JToken format. */
  readonly outputs?: { readonly [key: string]: JsonValue };
  /** The deployment parameters in JToken format. */
  readonly parameters?: { readonly [key: string]: JsonValue };
  /** The provisioning state. */
  readonly provisioningState?: string;
  /** The deployment start time. */
  readonly startTime?: string;
  /** The target subscription identifier. */
  readonly subscriptionId?: string;
  /** The operation title. */
  readonly title?: string;
  /** The operation type. */
  readonly type?: ActionType;
}

/** Action Plan Operation Resource Entity. */
export interface ActionPlanOperationResourceEntity extends ResourceBase {
  /** Entity tag of the resource. */
  readonly eTag?: string;
  readonly properties?: ActionPlanOperationAdminProperties;
}

/** List of action plan operations. */
export interface ActionPlanOperationsList {
  /** Continuation token. */
  readonly nextLink?: string;
  /** Array of action plan operations. */
  readonly value?: readonly ActionPlanOperationResourceEntity[];
}

/** Path parameters shared by every operation of this API. */
export interface SubscriptionScopeParams {
  /** Subscription credentials that uniquely identify the Azure subscription. */
  subscriptionId: string;
}

/** Path parameters of `ActionPlanOperations_List`. */
export interface ListOperationsParams extends SubscriptionScopeParams {
  /** Identifier of the action plan. */
  planId: string;
  /** Client API version (defaults to `2019-01-01`). */
  apiVersion?: string;
}

/** Path parameters of `ActionPlanOperations_Get`. */
export interface GetOperationParams extends ListOperationsParams {
  /** Identifier of the action plan operation. */
  operationId: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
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
const DEFAULT_API_VERSION = "2019-01-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function assertPathSegment(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in path parameter: ${name}`);
  }
  return encodeURIComponent(value);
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
 * Typed client for the Action Plan Operations API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const operations = await client.listOperations({ subscriptionId, planId });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../actionPlans/{planId}/operations` — lists the action plan operations. */
  async listOperations(
    params: ListOperationsParams,
    options: RequestOptions = {}
  ): Promise<ActionPlanOperationsList> {
    const subscriptionId = assertPathSegment("subscriptionId", params.subscriptionId);
    const planId = assertPathSegment("planId", params.planId);
    return this.request<ActionPlanOperationsList>(
      "GET",
      `/subscriptions/${subscriptionId}/providers/Microsoft.Deployment.Admin/locations/global/actionPlans/${planId}/operations`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET .../actionPlans/{planId}/operations/{operationId}` — gets one operation. */
  async getOperation(
    params: GetOperationParams,
    options: RequestOptions = {}
  ): Promise<ActionPlanOperationResourceEntity> {
    const subscriptionId = assertPathSegment("subscriptionId", params.subscriptionId);
    const planId = assertPathSegment("planId", params.planId);
    const operationId = assertPathSegment("operationId", params.operationId);
    return this.request<ActionPlanOperationResourceEntity>(
      "GET",
      `/subscriptions/${subscriptionId}/providers/Microsoft.Deployment.Admin/locations/global/actionPlans/${planId}/operations/${operationId}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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
