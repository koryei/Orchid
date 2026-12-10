/**
 * Zero-dependency TypeScript SDK for the Azure API Management REST API
 * (`apisguru-apis-azure.com-apimanagement-2017-03-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

import type { PolicyPathParams, ServicePathParams } from "./service-path-params";

export type { PolicyPathParams, ServicePathParams };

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

/** Policy scope filter accepted by the policy endpoints. */
export type PolicyScope = "Tenant" | "Product" | "Api" | "Operation" | "All";

/** Resource envelope of an Api Management entity. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Policy contract properties. */
export interface PolicyContractProperties {
  policyContent: string;
}

/** Policy contract details. */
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

/** Property-level error contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error body contract. */
export interface ErrorResponse {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Parameters of the policy list operation. */
export interface PolicyListParams extends ServicePathParams {
  scope?: PolicyScope;
}

/** Parameters of the policy read/delete operations. */
export interface PolicyIdParams extends PolicyPathParams {
  /** Entity state (Etag) version, `*` applies the operation unconditionally. */
  ifMatch?: string;
}

/** Parameters of the policy create/update operation. */
export interface PolicyUpsertParams extends PolicyPathParams {
  body: PolicyContract;
  ifMatch?: string;
  /** Media type of the request payload (default `application/json`). */
  contentType?: string;
}

/** Parameters of the policy snippets list operation. */
export interface PolicySnippetsParams extends ServicePathParams {
  scope?: PolicyScope;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default subscription id used when a call omits it. */
  subscriptionId?: string;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2017-03-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SERVICE_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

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
 * Typed client for the Azure API Management REST API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "subid", accessToken: token });
 * const regions = await client.regionsList({ resourceGroupName: "rg1", serviceName: "apim1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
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

  /** Expand `{param}` placeholders of an endpoint path. */
  expandPath(template: string, params: Record<string, string>): string {
    return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = params[key];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
  }

  /** `GET .../policies` — lists the global policy definitions. */
  async policiesList(
    params: PolicyListParams,
    options: RequestOptions = {}
  ): Promise<PolicyCollection> {
    return this.request<PolicyCollection>(
      "GET",
      `${SERVICE_PREFIX}/policies`,
      this.servicePath(params),
      { scope: params.scope },
      undefined,
      options
    );
  }

  /** `GET .../policies/{policyId}` — reads one policy definition. */
  async policyGet(params: PolicyIdParams, options: RequestOptions = {}): Promise<PolicyContract> {
    return this.request<PolicyContract>(
      "GET",
      `${SERVICE_PREFIX}/policies/{policyId}`,
      this.policyPath(params),
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../policies/{policyId}` — deletes a policy definition. */
  async policyDelete(params: PolicyIdParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `${SERVICE_PREFIX}/policies/{policyId}`,
      this.policyPath(params),
      {},
      undefined,
      options,
      params.ifMatch === undefined ? {} : { "If-Match": params.ifMatch }
    );
  }

  /** `PUT .../policies/{policyId}` — creates or updates a policy definition. */
  async policyCreateOrUpdate(
    params: PolicyUpsertParams,
    options: RequestOptions = {}
  ): Promise<PolicyContract> {
    return this.request<PolicyContract>(
      "PUT",
      `${SERVICE_PREFIX}/policies/{policyId}`,
      this.policyPath(params),
      {},
      params.body,
      options,
      {
        "Content-Type": params.contentType ?? "application/json",
        ...(params.ifMatch === undefined ? {} : { "If-Match": params.ifMatch }),
      }
    );
  }

  /** `GET .../policySnippets` — lists all policy snippets. */
  async policySnippetsList(
    params: PolicySnippetsParams,
    options: RequestOptions = {}
  ): Promise<PolicySnippetsCollection> {
    return this.request<PolicySnippetsCollection>(
      "GET",
      `${SERVICE_PREFIX}/policySnippets`,
      this.servicePath(params),
      { scope: params.scope },
      undefined,
      options
    );
  }

  /** `GET .../regions` — lists Azure regions where the service exists. */
  async regionsList(
    params: ServicePathParams,
    options: RequestOptions = {}
  ): Promise<RegionListResult> {
    return this.request<RegionListResult>(
      "GET",
      `${SERVICE_PREFIX}/regions`,
      this.servicePath(params),
      {},
      undefined,
      options
    );
  }

  private servicePath(params: ServicePathParams): Record<string, string> {
    const subscriptionId = params.subscriptionId ?? this.subscriptionId;
    if (subscriptionId === undefined || subscriptionId.length === 0) {
      throw new Error("Missing path parameter: subscriptionId");
    }
    return {
      subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    };
  }

  private policyPath(params: PolicyPathParams): Record<string, string> {
    return { ...this.servicePath(params), policyId: params.policyId };
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    extraHeaders: Record<string, string> = {}
  ): Promise<T> {
    const path = this.expandPath(template, pathParams);
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...query });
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = JSON.stringify(body);
          if (!headers.has("Content-Type")) {
            headers.set("Content-Type", "application/json");
          }
        }

        const response = await this.fetchFn(url, init);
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
