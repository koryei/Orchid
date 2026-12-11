/**
 * Zero-dependency TypeScript SDK for the Azure API Management Global Policy API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-42`).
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies",
    operationId: "Policy_ListByService",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies/{policyId}",
    operationId: "Policy_GetEntityTag",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies/{policyId}",
    operationId: "Policy_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies/{policyId}",
    operationId: "Policy_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies/{policyId}",
    operationId: "Policy_Delete",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters shared by every Global Policy operation. */
export interface ResourceParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Parameters for the operations addressing a single policy. */
export interface PolicyParams extends ResourceParams {
  policyId: string;
}

/** Parameters for `GET .../policies`. */
export interface ListPoliciesParams extends ResourceParams {
  /** OData filter, e.g. `name eq 'policy'`. */
  filter?: string;
  /** Number of records to return. */
  top?: number;
  /** Number of records to skip. */
  skip?: number;
}

/** Parameters for `GET .../policies/{policyId}`. */
export interface GetPolicyParams extends PolicyParams {
  /** Export format: `rawxml`, `rawxml-link`, `xml` or `xml-link`. */
  format?: string;
}

/** Parameters for `PUT .../policies/{policyId}`. */
export interface SetPolicyParams extends PolicyParams {
  /** Policy contents to apply. */
  body: PolicyContract;
  /** ETag for optimistic concurrency; `*` for an unconditional write. */
  ifMatch?: string;
}

/** Parameters for `DELETE .../policies/{policyId}`. */
export interface DeletePolicyParams extends PolicyParams {
  /** Required ETag of the policy to remove. */
  ifMatch: string;
}

/** A policy contract as returned by the service. */
export interface PolicyContract {
  properties?: {
    value?: string;
    format?: string;
  };
}

/** A pageable collection of policy contracts. */
export interface PolicyCollection {
  value?: PolicyContract[];
  count?: number;
  nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Management API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** API version query parameter (default `2023-05-01-preview`). */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Result of a `HEAD` request: the entity tag of the current policy. */
export interface EntityTagResult {
  readonly etag: string | null;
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
const DEFAULT_API_VERSION = "2023-05-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies";
const ENTITY_PATH = `${COLLECTION_PATH}/{policyId}`;

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match: string, key: string): string => {
    const value = values[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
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
 * Typed client for the Azure API Management Global Policy API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const policies = await client.listPolicies({ subscriptionId: "s", resourceGroupName: "rg", serviceName: "apim" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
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

  /** `GET .../policies` — list every global policy of the service. */
  listPolicies(
    params: ListPoliciesParams,
    options: RequestOptions = {}
  ): Promise<PolicyCollection> {
    const path = fillPath(COLLECTION_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    });
    return this.request<PolicyCollection>("GET", path, {
      "$filter": params.filter,
      "$top": params.top,
      "$skip": params.skip,
      "api-version": this.apiVersion,
    }, options);
  }

  /** `HEAD .../policies/{policyId}` — read the entity tag of a policy. */
  getPolicyEntityTag(
    params: PolicyParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    const path = fillPath(ENTITY_PATH, this.policyPathValues(params));
    return this.requestHead(path, { "api-version": this.apiVersion }, options);
  }

  /** `GET .../policies/{policyId}` — fetch one global policy definition. */
  getPolicy(params: GetPolicyParams, options: RequestOptions = {}): Promise<PolicyContract> {
    const path = fillPath(ENTITY_PATH, this.policyPathValues(params));
    return this.request<PolicyContract>("GET", path, {
      format: params.format,
      "api-version": this.apiVersion,
    }, options);
  }

  /** `PUT .../policies/{policyId}` — create or update a global policy. */
  createOrUpdatePolicy(
    params: SetPolicyParams,
    options: RequestOptions = {}
  ): Promise<PolicyContract> {
    const path = fillPath(ENTITY_PATH, this.policyPathValues(params));
    return this.request<PolicyContract>(
      "PUT",
      path,
      { "api-version": this.apiVersion },
      options,
      params.body,
      params.ifMatch ? { "If-Match": params.ifMatch } : {}
    );
  }

  /** `DELETE .../policies/{policyId}` — remove a global policy. */
  deletePolicy(params: DeletePolicyParams, options: RequestOptions = {}): Promise<void> {
    const path = fillPath(ENTITY_PATH, this.policyPathValues(params));
    return this.request<void>(
      "DELETE",
      path,
      { "api-version": this.apiVersion },
      options,
      undefined,
      { "If-Match": params.ifMatch }
    );
  }

  private policyPathValues(params: PolicyParams): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      policyId: params.policyId,
    };
  }

  private async requestHead(
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<EntityTagResult> {
    const response = await this.send("HEAD", path, query, options, undefined, {});
    return { etag: response.headers.get("ETag") };
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown,
    extraHeaders: Record<string, string> = {}
  ): Promise<T> {
    const response = await this.send(method, path, query, options, body, extraHeaders);
    const text = await response.text();
    const parsed = parseBody(text, response.ok);
    if (response.status === 204 || text.length === 0) {
      return undefined as T;
    }
    return parsed as T;
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body: unknown,
    extraHeaders: Record<string, string>
  ): Promise<Response> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });

        if (response.ok || !RETRYABLE_STATUS.has(response.status) || attempt === this.maxRetries) {
          if (!response.ok) {
            const text = await response.text();
            throw new ApiError(
              `HTTP ${response.status} for ${method} ${path}`,
              response.status,
              parseBody(text, false)
            );
          }
          return response;
        }
        const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
        await sleep(
          Number.isFinite(retryAfter) && retryAfter > 0
            ? Math.min(retryAfter * 1000, 2_000)
            : this.baseDelayMs * (attempt + 1)
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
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
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
