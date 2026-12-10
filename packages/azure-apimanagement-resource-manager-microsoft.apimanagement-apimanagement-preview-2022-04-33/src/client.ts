/**
 * Zero-dependency TypeScript SDK for the Azure API Management global policy
 * API (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-33`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const POLICIES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies";
const POLICY_PATH = `${POLICIES_PATH}/{policyId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: POLICIES_PATH, operationId: "Policy_ListByService" },
  { method: "HEAD", path: POLICY_PATH, operationId: "Policy_GetEntityTag" },
  { method: "GET", path: POLICY_PATH, operationId: "Policy_Get" },
  { method: "PUT", path: POLICY_PATH, operationId: "Policy_CreateOrUpdate" },
  { method: "DELETE", path: POLICY_PATH, operationId: "Policy_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Azure resource identifier shared by every policy operation. */
export interface PolicyScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  /** API version, defaults to `2022-04-01-preview`. */
  apiVersion?: string;
}

/** Policy representation returned by the Azure API Management service. */
export interface PolicyContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly value?: string;
    readonly format?: string;
  };
}

/** Collection envelope returned by `Policy_ListByService`. */
export interface PolicyCollection {
  readonly value?: readonly PolicyContract[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Parameters accepted by {@link OrchidClient.policyListByService}. */
export interface PolicyListParams extends PolicyScope {
  /** OData `$filter` expression. */
  filter?: string;
  /** OData `$top` page size. */
  top?: number;
  /** OData `$skip` offset. */
  skip?: number;
}

/** Parameters accepted by the single-policy operations. */
export interface PolicyParams extends PolicyScope {
  policyId: string;
  /** Export format of the policy document (`rawxml`, `xml`, `rawxml-link`, `xml-link`). */
  format?: string;
}

/** Parameters accepted by {@link OrchidClient.policyCreateOrUpdate}. */
export interface PolicyWriteParams extends PolicyParams {
  body: PolicyContract;
  /** `If-Match` value; defaults to `*` when omitted. */
  ifMatch?: string;
}

/** Parameters accepted by {@link OrchidClient.policyDelete}. */
export interface PolicyDeleteParams extends PolicyParams {
  /** `If-Match` value; defaults to `*` when omitted. */
  ifMatch?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription id used when a call omits it. */
  subscriptionId?: string;
  /** API version used when a call omits it (default `2022-04-01-preview`). */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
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

/** Successful response with the raw headers preserved (ETag support). */
export interface PolicyResponse<T> {
  readonly data: T;
  readonly etag: string | null;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2022-04-01-preview";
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

function encodeSegment(value: string, name: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the Azure API Management global policy API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN, subscriptionId: "sub" });
 * const policies = await client.policyListByService({ subscriptionId: "sub", resourceGroupName: "rg", serviceName: "apim" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string | undefined;
  private readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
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

  private policiesPath(scope: PolicyScope): string {
    const subscription = encodeSegment(scope.subscriptionId ?? this.subscriptionId ?? "", "subscriptionId");
    const resourceGroup = encodeSegment(scope.resourceGroupName, "resourceGroupName");
    const service = encodeSegment(scope.serviceName, "serviceName");
    return `/subscriptions/${subscription}/resourceGroups/${resourceGroup}/providers/Microsoft.ApiManagement/service/${service}/policies`;
  }

  private policyPath(params: PolicyParams): string {
    return `${this.policiesPath(params)}/${encodeSegment(params.policyId, "policyId")}`;
  }

  private version(scope: PolicyScope): string {
    return scope.apiVersion ?? this.apiVersion;
  }

  /** `GET /policies` — lists every global policy definition of the service. */
  async policyListByService(
    params: PolicyListParams,
    options: RequestOptions = {}
  ): Promise<PolicyCollection> {
    const result = await this.request<PolicyCollection>(
      "GET",
      this.policiesPath(params),
      {
        "api-version": this.version(params),
        $filter: params.filter,
        $top: params.top,
        $skip: params.skip,
      },
      options,
      undefined
    );
    return result.data ?? { value: [] };
  }

  /** `HEAD /policies/{policyId}` — returns the current ETag for a policy. */
  async policyGetEntityTag(
    params: PolicyParams,
    options: RequestOptions = {}
  ): Promise<PolicyResponse<null>> {
    return this.request<null>(
      "HEAD",
      this.policyPath(params),
      { "api-version": this.version(params) },
      options,
      undefined
    );
  }

  /** `GET /policies/{policyId}` — fetches one global policy definition. */
  async policyGet(params: PolicyParams, options: RequestOptions = {}): Promise<PolicyContract> {
    const result = await this.request<PolicyContract>(
      "GET",
      this.policyPath(params),
      { "api-version": this.version(params), format: params.format },
      options,
      undefined
    );
    return result.data ?? {};
  }

  /** `PUT /policies/{policyId}` — creates or updates the global policy. */
  async policyCreateOrUpdate(
    params: PolicyWriteParams,
    options: RequestOptions = {}
  ): Promise<PolicyContract> {
    const result = await this.request<PolicyContract>(
      "PUT",
      this.policyPath(params),
      { "api-version": this.version(params) },
      options,
      { body: params.body, ifMatch: params.ifMatch ?? "*" }
    );
    return result.data ?? {};
  }

  /** `DELETE /policies/{policyId}` — removes the global policy. */
  async policyDelete(params: PolicyDeleteParams, options: RequestOptions = {}): Promise<boolean> {
    await this.request<null>(
      "DELETE",
      this.policyPath(params),
      { "api-version": this.version(params) },
      options,
      { ifMatch: params.ifMatch ?? "*" }
    );
    return true;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    write: { body: PolicyContract; ifMatch?: string } | { ifMatch: string } | undefined
  ): Promise<PolicyResponse<T>> {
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
        if (this.token) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        let payload: string | undefined;
        if (write && "body" in write) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(write.body);
        }
        if (write?.ifMatch) {
          headers.set("If-Match", sanitizeHeaderValue(write.ifMatch));
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const etag = response.headers.get("ETag");

        if (response.ok) {
          return { data: parseBody(text, true) as T, etag };
        }
        const parsed = parseBody(text, false);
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
