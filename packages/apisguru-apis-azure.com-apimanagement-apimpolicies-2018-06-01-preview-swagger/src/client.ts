/**
 * Zero-dependency TypeScript SDK for the Azure API Management Global Policies API
 * (`apisguru-apis-azure.com-apimanagement-apimpolicies-2018-06-01-preview-swagger`).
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
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Format of the policy content. */
export type PolicyContentFormat = "xml" | "xml-link" | "rawxml" | "rawxml-link";

/** Policy contract properties. */
export interface PolicyContractProperties {
  /** Json escaped Xml encoded contents of the policy. */
  readonly policyContent: string;
  /** Format of the policy content, defaults to `xml`. */
  readonly contentFormat?: PolicyContentFormat;
}

/** Policy contract details. */
export interface PolicyContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: PolicyContractProperties;
}

/** The response of the list policy operation. */
export interface PolicyList {
  readonly value?: readonly PolicyContract[];
  readonly nextLink?: string;
}

/** Error field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error body contract. */
export interface ErrorBodyContract {
  readonly code?: string;
  readonly message?: string;
  readonly details?: readonly ErrorFieldContract[];
}

/** Error response describing why the operation failed. */
export interface ErrorResponse {
  readonly error?: ErrorBodyContract;
}

/** Result of the entity-state (HEAD) operation. */
export interface EntityTagResult {
  /** Current entity state version from the `ETag` header. */
  readonly etag?: string;
}

/** Result of a write operation carrying the response entity and its ETag. */
export interface PolicyWriteResult {
  readonly policy?: PolicyContract;
  readonly etag?: string;
}

/** Parameters shared by every operation of the Policies API. */
export interface ServiceParams {
  /** The name of the resource group. */
  resourceGroupName: string;
  /** The name of the API Management service. */
  serviceName: string;
  /** Version of the API to be used with the client request. */
  apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.policyListByService}. */
export interface ListPoliciesParams extends ServiceParams {}

/** Parameters accepted by {@link OrchidClient.policyDelete}. */
export interface PolicyIdParams extends ServiceParams {
  /** The identifier of the policy (`policy`). */
  policyId: string;
  /** ETag of the entity; `*` for unconditional update. */
  ifMatch: string;
}

/** Parameters accepted by {@link OrchidClient.policyGet}. */
export interface GetPolicyParams extends ServiceParams {
  /** The identifier of the policy (`policy`). */
  policyId: string;
}

/** Parameters accepted by {@link OrchidClient.policyGetEntityTag}. */
export interface GetPolicyEntityTagParams extends ServiceParams {
  /** The identifier of the policy (`policy`). */
  policyId: string;
}

/** Parameters accepted by {@link OrchidClient.policyCreateOrUpdate}. */
export interface CreateOrUpdatePolicyParams extends ServiceParams {
  /** The identifier of the policy (`policy`). */
  policyId: string;
  /** The policy contents to apply. */
  body: PolicyContract;
  /** ETag of the entity; required when updating an existing entity. */
  ifMatch?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription id used to fill `{subscriptionId}`. */
  subscriptionId?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /** Default `api-version` query value (default `2018-06-01-preview`). */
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

/** Raw response returned by the low-level `send` method. */
export interface RawResponse {
  readonly status: number;
  readonly headers: Headers;
  readonly body: unknown;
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
const DEFAULT_API_VERSION = "2018-06-01-preview";
const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies";
const POLICY_PATH = `${SERVICE_PATH}/{policyId}`;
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

function segment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

function etagOf(headers: Headers): string | undefined {
  const etag = headers.get("ETag") ?? headers.get("etag");
  return etag === null ? undefined : etag;
}

/**
 * Typed client for the Azure API Management Global Policies API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const page = await client.policyListByService({ resourceGroupName: "rg1", serviceName: "apimService1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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

  /** Fill `{placeholder}` segments of an OpenAPI path template. */
  resolvePath(template: string, values: Record<string, string>): string {
    return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match: string, key: string): string => {
      const value = values[key];
      return value === undefined ? match : segment(value);
    });
  }

  /**
   * `GET .../policies` (`Policy_ListByService`) — lists all the global policy
   * definitions of the API Management service.
   */
  async policyListByService(
    params: ListPoliciesParams,
    options: RequestOptions = {}
  ): Promise<PolicyList> {
    const path = this.resolvePath(SERVICE_PATH, {
      subscriptionId: this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    });
    const response = await this.send("GET", path, {
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
    return (response.body ?? {}) as PolicyList;
  }

  /**
   * `GET .../policies/{policyId}` (`Policy_Get`) — gets the global policy
   * definition of the API Management service.
   */
  async policyGet(params: GetPolicyParams, options: RequestOptions = {}): Promise<PolicyWriteResult> {
    const path = this.policyPath(params);
    const response = await this.send("GET", path, {
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
    return { policy: (response.body ?? {}) as PolicyContract, etag: etagOf(response.headers) };
  }

  /**
   * `HEAD .../policies/{policyId}` (`Policy_GetEntityTag`) — gets the entity
   * state (ETag) version of the global policy definition.
   */
  async policyGetEntityTag(
    params: GetPolicyEntityTagParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    const path = this.policyPath(params);
    const response = await this.send("HEAD", path, {
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
      expectBody: false,
    });
    return { etag: etagOf(response.headers) };
  }

  /**
   * `PUT .../policies/{policyId}` (`Policy_CreateOrUpdate`) — creates or
   * updates the global policy configuration of the API Management service.
   */
  async policyCreateOrUpdate(
    params: CreateOrUpdatePolicyParams,
    options: RequestOptions = {}
  ): Promise<PolicyWriteResult> {
    const path = this.policyPath(params);
    const response = await this.send("PUT", path, {
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      headers: params.ifMatch === undefined ? {} : { "If-Match": params.ifMatch },
      body: params.body,
      options,
    });
    return { policy: (response.body ?? {}) as PolicyContract, etag: etagOf(response.headers) };
  }

  /**
   * `DELETE .../policies/{policyId}` (`Policy_Delete`) — deletes the global
   * policy configuration of the API Management service.
   */
  async policyDelete(params: PolicyIdParams, options: RequestOptions = {}): Promise<void> {
    const path = this.policyPath(params);
    await this.send("DELETE", path, {
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      headers: { "If-Match": params.ifMatch },
      options,
      expectBody: false,
    });
  }

  private policyPath(params: PolicyIdParams | GetPolicyParams): string {
    return this.resolvePath(POLICY_PATH, {
      subscriptionId: this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      policyId: params.policyId,
    });
  }

  private async send(
    method: string,
    path: string,
    init: {
      query: Record<string, QueryValue>;
      headers?: Record<string, string>;
      body?: unknown;
      options: RequestOptions;
      expectBody?: boolean;
    }
  ): Promise<RawResponse> {
    const url = this.buildUrl(path, init.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(init.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

        const requestInit: RequestInit = { method, headers, signal: controller.signal };
        if (init.body !== undefined) {
          headers.set("Content-Type", "application/json");
          requestInit.body = JSON.stringify(init.body);
        }

        const response = await this.fetchFn(url, requestInit);
        const text = await response.text();
        const parsed = parseBody(text, response.ok && init.expectBody !== false);

        if (response.ok) {
          return { status: response.status, headers: response.headers, body: parsed };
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
        init.options.signal?.removeEventListener("abort", forwardAbort);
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
