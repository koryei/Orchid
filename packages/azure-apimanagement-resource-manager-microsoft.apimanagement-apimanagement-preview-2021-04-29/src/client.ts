/**
 * Zero-dependency TypeScript SDK for the Azure API Management global policy
 * service (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-29`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Base template shared by every service-scoped route of this document. */
export const SERVICE_PATH_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

/** Policy collection route template. */
export const POLICIES_PATH_TEMPLATE = `${SERVICE_PATH_TEMPLATE}/policies`;

/** Single policy route template. */
export const POLICY_PATH_TEMPLATE = `${POLICIES_PATH_TEMPLATE}/{policyId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: POLICIES_PATH_TEMPLATE, operationId: "Policy_ListByService" },
  { method: "HEAD", path: POLICY_PATH_TEMPLATE, operationId: "Policy_GetEntityTag" },
  { method: "GET", path: POLICY_PATH_TEMPLATE, operationId: "Policy_Get" },
  { method: "PUT", path: POLICY_PATH_TEMPLATE, operationId: "Policy_CreateOrUpdate" },
  { method: "DELETE", path: POLICY_PATH_TEMPLATE, operationId: "Policy_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** Policy content serialization format. */
export type PolicyContentFormat = "xml" | "xml-link" | "rawxml" | "rawxml-link";

/** Policy contract properties. */
export interface PolicyContractProperties {
  readonly format?: PolicyContentFormat;
  readonly value: string;
}

/** Policy contract. */
export interface PolicyContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: PolicyContractProperties;
}

/** The response of the list policy operation. */
export interface PolicyCollection {
  readonly value?: readonly PolicyContract[];
  readonly nextLink?: string;
}

/** Error Field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error Body contract. */
export interface ErrorBodyContract {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Result of a HEAD probe: entity tag plus response metadata. */
export interface EntityTagResult {
  readonly etag: string | null;
  readonly status: number;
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
  signal?: AbortSignal;
  apiVersion?: string;
}

/** Parameters shared by every service-scoped route. */
export interface ServiceParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Parameters for the policy listing route. */
export type PolicyListParams = ServiceParams;

/** Parameters for a single-policy route. */
export interface PolicyParams extends ServiceParams {
  policyId: string;
}

/** Parameters for reading a single policy. */
export interface PolicyGetParams extends PolicyParams {
  /** Export format of the policy document. */
  format?: PolicyContentFormat;
}

/** Parameters for creating or updating a policy. */
export interface PolicyWriteParams extends PolicyParams {
  /** Entity tag for optimistic concurrency; omitted when creating. */
  ifMatch?: string;
  /** The policy contents to apply. */
  body: PolicyContract;
}

/** Parameters for deleting a policy; `If-Match` is mandatory. */
export interface PolicyDeleteParams extends PolicyParams {
  ifMatch: string;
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
const DEFAULT_API_VERSION = "2021-04-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

interface RequestExtras {
  body?: unknown;
  ifMatch?: string;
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

function parseBody(text: string, ok: boolean, status: number, hasBody: boolean): unknown {
  if (!hasBody || text.length === 0) {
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

function policyPathParams(params: PolicyParams): Record<string, PathValue> {
  return { ...servicePathParams(params), policyId: params.policyId };
}

/**
 * Typed client for the Azure API Management global policy service.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const policies = await client.policiesListByService({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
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

  /** `GET .../service/{serviceName}/policies` — lists the global policy definitions. */
  async policiesListByService(params: PolicyListParams, options: RequestOptions = {}): Promise<PolicyCollection> {
    return (await this.request(
      "GET",
      POLICIES_PATH_TEMPLATE,
      servicePathParams(params),
      {},
      options
    )) as PolicyCollection;
  }

  /** `HEAD .../policies/{policyId}` — returns the entity tag of a global policy. */
  async policiesGetEntityTag(params: PolicyParams, options: RequestOptions = {}): Promise<EntityTagResult> {
    const result = await this.requestRaw("HEAD", POLICY_PATH_TEMPLATE, policyPathParams(params), {}, options);
    return { etag: result.headers.get("ETag"), status: result.status };
  }

  /** `GET .../policies/{policyId}` — reads a global policy definition. */
  async policiesGet(params: PolicyGetParams, options: RequestOptions = {}): Promise<PolicyContract> {
    return (await this.request(
      "GET",
      POLICY_PATH_TEMPLATE,
      policyPathParams(params),
      { format: params.format },
      options
    )) as PolicyContract;
  }

  /** `PUT .../policies/{policyId}` — creates or updates a global policy. */
  async policiesCreateOrUpdate(params: PolicyWriteParams, options: RequestOptions = {}): Promise<PolicyContract> {
    return (await this.request(
      "PUT",
      POLICY_PATH_TEMPLATE,
      policyPathParams(params),
      {},
      options,
      { body: params.body, ifMatch: params.ifMatch }
    )) as PolicyContract;
  }

  /** `DELETE .../policies/{policyId}` — deletes a global policy. */
  async policiesDelete(params: PolicyDeleteParams, options: RequestOptions = {}): Promise<void> {
    await this.request("DELETE", POLICY_PATH_TEMPLATE, policyPathParams(params), {}, options, {
      ifMatch: params.ifMatch,
    });
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    extra: RequestExtras = {}
  ): Promise<unknown> {
    const result = await this.requestRaw(method, pathTemplate, pathParams, query, options, extra);
    return result.data;
  }

  private async requestRaw(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    extra: RequestExtras = {}
  ): Promise<RawResult> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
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
        if (extra.ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(extra.ifMatch));
        }
        let payload: string | undefined;
        if (extra.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(extra.body);
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const data = parseBody(text, response.ok, response.status, method !== "HEAD");

        if (response.ok) {
          return { status: response.status, headers: response.headers, data };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, data);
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
