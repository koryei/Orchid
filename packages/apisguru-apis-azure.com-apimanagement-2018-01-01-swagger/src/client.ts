/**
 * Zero-dependency TypeScript SDK for the Azure API Management Resource Provider
 * (`apisguru-apis-azure.com-apimanagement-2018-01-01-swagger`).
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
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies/{policyId}",
    operationId: "Policy_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies/{policyId}",
    operationId: "Policy_Get",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies/{policyId}",
    operationId: "Policy_GetEntityTag",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies/{policyId}",
    operationId: "Policy_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policySnippets",
    operationId: "PolicySnippets_ListByService",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/regions",
    operationId: "Regions_ListByService",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** Policy scope filter accepted by the list operations. */
export type PolicyScopeContract = "Tenant" | "Product" | "Api" | "Operation" | "All";

/** Format of the policy content. */
export type PolicyContentFormat = "xml" | "xml-link" | "rawxml" | "rawxml-link";

/** The Resource definition shared by every API Management entity. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Policy contract Properties. */
export interface PolicyContractProperties {
  readonly contentFormat?: PolicyContentFormat;
  readonly policyContent: string;
}

/** Policy Contract details. */
export interface PolicyContract extends Resource {
  readonly properties?: PolicyContractProperties;
}

/** The response of the list policy operation. */
export interface PolicyCollection {
  readonly nextLink?: string;
  readonly value?: readonly PolicyContract[];
}

/** Policy snippet. */
export interface PolicySnippetContract {
  readonly content?: string;
  readonly name?: string;
  readonly scope?: number;
  readonly toolTip?: string;
}

/** The response of the list policy snippets operation. */
export interface PolicySnippetsCollection {
  readonly value?: readonly PolicySnippetContract[];
}

/** Region profile. */
export interface RegionContract {
  readonly isDeleted?: boolean;
  readonly isMasterRegion?: boolean;
  readonly name?: string;
}

/** Lists Regions operation response details. */
export interface RegionListResult {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly RegionContract[];
}

/** Error Field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error Body contract. */
export interface ErrorResponseBody {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Error Response. */
export interface ErrorResponse {
  readonly error?: ErrorResponseBody;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  readonly apiVersion?: string;
}

/** Parameters identifying an API Management service instance. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters identifying a single policy entity. */
export interface PolicyParams extends ServiceParams {
  readonly policyId: string;
}

/** Optional filters for the policy list operation. */
export interface PolicyListParams extends ServiceParams {
  readonly scope?: PolicyScopeContract;
}

/** Optional filter for the policy snippets list operation. */
export interface PolicySnippetsParams extends ServiceParams {
  readonly scope?: PolicyScopeContract;
}

/** Optional paging parameters for the regions list operation. */
export interface RegionsListParams extends ServiceParams {
  readonly top?: number;
  readonly skip?: number;
}

/** Envelope returned by the entity-tag (HEAD) operation. */
export interface EntityTagResult {
  readonly etag: string | null;
}

/** Mutating policy request payload. */
export interface PolicyUpsertParams extends PolicyParams {
  readonly body: PolicyContract;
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
const DEFAULT_API_VERSION = "2018-01-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SERVICE_BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const POLICIES_PATH = `${SERVICE_BASE}/policies`;
const POLICY_PATH = `${POLICIES_PATH}/{policyId}`;
const POLICY_SNIPPETS_PATH = `${SERVICE_BASE}/policySnippets`;
const REGIONS_PATH = `${SERVICE_BASE}/regions`;

/** One decoded HTTP response with the interesting metadata preserved. */
interface ResponseEnvelope<T> {
  readonly status: number;
  readonly etag: string | null;
  readonly data: T;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

function servicePathParams(params: ServiceParams): Record<string, PathValue> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
  };
}

function optionalQuery(entries: Record<string, QueryValue>): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(entries)) {
    if (value !== undefined && value !== null) {
      query[key] = value;
    }
  }
  return query;
}

/**
 * Typed client for the Azure API Management Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const policies = await client.policyListByService({ subscriptionId: "sub", resourceGroupName: "rg", serviceName: "apim" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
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

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../policies` — lists all the global policy definitions of the service. */
  async policyListByService(params: PolicyListParams, options: RequestOptions = {}): Promise<PolicyCollection> {
    const response = await this.request<PolicyCollection>(
      "GET",
      POLICIES_PATH,
      servicePathParams(params),
      optionalQuery({ scope: params.scope }),
      options
    );
    return response.data;
  }

  /** `DELETE .../policies/{policyId}` — deletes the global policy configuration. */
  async policyDelete(params: PolicyParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", POLICY_PATH, this.policyPathParams(params), {}, options);
  }

  /** `GET .../policies/{policyId}` — gets the global policy definition. */
  async policyGet(params: PolicyParams, options: RequestOptions = {}): Promise<PolicyContract> {
    const response = await this.request<PolicyContract>("GET", POLICY_PATH, this.policyPathParams(params), {}, options);
    return response.data;
  }

  /** `HEAD .../policies/{policyId}` — gets the entity state (ETag) version of the policy. */
  async policyGetEntityTag(params: PolicyParams, options: RequestOptions = {}): Promise<EntityTagResult> {
    const response = await this.request<undefined>(
      "HEAD",
      POLICY_PATH,
      this.policyPathParams(params),
      {},
      options
    );
    return { etag: response.etag };
  }

  /** `PUT .../policies/{policyId}` — creates or updates the global policy configuration. */
  async policyCreateOrUpdate(params: PolicyUpsertParams, options: RequestOptions = {}): Promise<PolicyContract> {
    const response = await this.request<PolicyContract>(
      "PUT",
      POLICY_PATH,
      this.policyPathParams(params),
      {},
      options,
      params.body
    );
    return response.data;
  }

  /** `GET .../policySnippets` — lists all policy snippets. */
  async policySnippetsListByService(
    params: PolicySnippetsParams,
    options: RequestOptions = {}
  ): Promise<PolicySnippetsCollection> {
    const response = await this.request<PolicySnippetsCollection>(
      "GET",
      POLICY_SNIPPETS_PATH,
      servicePathParams(params),
      optionalQuery({ scope: params.scope }),
      options
    );
    return response.data;
  }

  /** `GET .../regions` — lists all azure regions in which the service exists. */
  async regionsListByService(params: RegionsListParams, options: RequestOptions = {}): Promise<RegionListResult> {
    const response = await this.request<RegionListResult>(
      "GET",
      REGIONS_PATH,
      servicePathParams(params),
      optionalQuery({ "$top": params.top, "$skip": params.skip }),
      options
    );
    return response.data;
  }

  private policyPathParams(params: PolicyParams): Record<string, PathValue> {
    return { ...servicePathParams(params), policyId: params.policyId };
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<ResponseEnvelope<T>> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const hasBody = body !== undefined;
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
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: hasBody ? JSON.stringify(body) : undefined,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);
        const etag = response.headers.get("ETag");

        if (response.ok) {
          return { status: response.status, etag, data: parsed as T };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
