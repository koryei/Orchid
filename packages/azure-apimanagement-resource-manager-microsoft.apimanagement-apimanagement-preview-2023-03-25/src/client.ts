/**
 * Zero-dependency TypeScript SDK for the Azure API Management Policy Fragments
 * resource provider
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-25`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const FRAGMENTS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyFragments";
const FRAGMENT_PATH = `${FRAGMENTS_PATH}/{id}`;
const REFERENCES_PATH = `${FRAGMENT_PATH}/listReferences`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: FRAGMENTS_PATH, operationId: "PolicyFragment_ListByService" },
  { method: "DELETE", path: FRAGMENT_PATH, operationId: "PolicyFragment_Delete" },
  { method: "GET", path: FRAGMENT_PATH, operationId: "PolicyFragment_Get" },
  { method: "HEAD", path: FRAGMENT_PATH, operationId: "PolicyFragment_GetEntityTag" },
  { method: "PUT", path: FRAGMENT_PATH, operationId: "PolicyFragment_CreateOrUpdate" },
  { method: "POST", path: REFERENCES_PATH, operationId: "PolicyFragment_ListReferences" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** Format of the policy fragment content. */
export type PolicyFragmentContentFormat = "xml" | "rawxml";

/** Resource definition shared by API Management entities. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Policy fragment contract properties. */
export interface PolicyFragmentContractProperties {
  readonly description?: string;
  readonly format?: PolicyFragmentContentFormat;
  readonly value: string;
}

/** Policy fragment contract details. */
export interface PolicyFragmentContract extends Resource {
  readonly properties?: PolicyFragmentContractProperties;
}

/** The response of the list policy fragments operation. */
export interface PolicyFragmentCollection {
  readonly nextLink?: string;
  readonly value?: readonly PolicyFragmentContract[];
}

/** A policy resource reference. */
export interface ResourceCollectionValueItem extends Resource {
  readonly name?: string;
}

/** The response of the list references operation. */
export interface ResourceCollection {
  readonly nextLink?: string;
  readonly value?: readonly ResourceCollectionValueItem[];
}

/** Error field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error body contract. */
export interface ErrorResponseBody {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Error response describing why an operation failed. */
export interface ErrorResponse {
  readonly error?: ErrorResponseBody;
}

/** Path parameters shared by every policy fragment operation. */
export interface ServiceScopeParams {
  /** Subscription credentials which uniquely identify the Microsoft Azure subscription. */
  subscriptionId: string;
  /** The name of the resource group. */
  resourceGroupName: string;
  /** The name of the API Management service. */
  serviceName: string;
}

/** Path parameters for operations addressing a single policy fragment. */
export interface FragmentScopeParams extends ServiceScopeParams {
  /** A resource identifier for the policy fragment. */
  id: string;
}

/** Parameters for `PolicyFragment_ListByService`. */
export interface ListFragmentsParams extends ServiceScopeParams {
  /** OData filter. */
  filter?: string;
  /** OData order by query option. */
  orderby?: string;
  /** Number of records to return. */
  top?: number;
  /** Number of records to skip. */
  skip?: number;
}

/** Parameters for `PolicyFragment_Get`. */
export interface GetFragmentParams extends FragmentScopeParams {
  /** Policy fragment content format. */
  format?: PolicyFragmentContentFormat;
}

/** Parameters for `PolicyFragment_Delete`. */
export interface DeleteFragmentParams extends FragmentScopeParams {
  /** ETag of the entity, or `*` for unconditional update. */
  ifMatch: string;
}

/** Parameters for `PolicyFragment_CreateOrUpdate`. */
export interface CreateOrUpdateFragmentParams extends FragmentScopeParams {
  /** The policy fragment contents to apply. */
  body: PolicyFragmentContract;
  /** ETag of the entity. Not required when creating. */
  ifMatch?: string;
}

/** Parameters for `PolicyFragment_ListReferences`. */
export interface ListReferencesParams extends FragmentScopeParams {
  /** Number of records to return. */
  top?: number;
  /** Number of records to skip. */
  skip?: number;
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

/** Result of an operation whose only meaningful payload is the ETag header. */
export interface EntityTagResult {
  /** Current entity state version from the `ETag` response header. */
  etag: string | null;
  /** HTTP status code of the response. */
  status: number;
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
const DEFAULT_API_VERSION = "2023-03-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

interface RequestSpec {
  readonly pathParams: Record<string, PathValue>;
  readonly query: Record<string, QueryValue>;
  readonly headers: Record<string, string | undefined>;
  readonly body?: unknown;
  readonly options: RequestOptions;
}

/**
 * Typed client for the Azure API Management Policy Fragments provider.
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

  /** `GET .../policyFragments` — lists all policy fragments. */
  async listPolicyFragments(
    params: ListFragmentsParams,
    options: RequestOptions = {}
  ): Promise<PolicyFragmentCollection> {
    return this.request<PolicyFragmentCollection>("GET", FRAGMENTS_PATH, {
      pathParams: this.serviceScope(params),
      query: { $filter: params.filter, $orderby: params.orderby, $top: params.top, $skip: params.skip },
      headers: {},
      options,
    });
  }

  /** `GET .../policyFragments/{id}` — gets a policy fragment. */
  async getPolicyFragment(
    params: GetFragmentParams,
    options: RequestOptions = {}
  ): Promise<PolicyFragmentContract> {
    return this.request<PolicyFragmentContract>("GET", FRAGMENT_PATH, {
      pathParams: this.fragmentScope(params),
      query: { format: params.format },
      headers: {},
      options,
    });
  }

  /** `HEAD .../policyFragments/{id}` — gets the entity state (ETag). */
  async getPolicyFragmentEntityTag(
    params: FragmentScopeParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    return this.requestEmpty("HEAD", FRAGMENT_PATH, {
      pathParams: this.fragmentScope(params),
      query: {},
      headers: {},
      options,
    });
  }

  /** `PUT .../policyFragments/{id}` — creates or updates a policy fragment. */
  async createOrUpdatePolicyFragment(
    params: CreateOrUpdateFragmentParams,
    options: RequestOptions = {}
  ): Promise<PolicyFragmentContract> {
    return this.request<PolicyFragmentContract>("PUT", FRAGMENT_PATH, {
      pathParams: this.fragmentScope(params),
      query: {},
      headers: { "If-Match": params.ifMatch },
      body: params.body,
      options,
    });
  }

  /** `DELETE .../policyFragments/{id}` — deletes a policy fragment. */
  async deletePolicyFragment(
    params: DeleteFragmentParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    return this.requestEmpty("DELETE", FRAGMENT_PATH, {
      pathParams: this.fragmentScope(params),
      query: {},
      headers: { "If-Match": params.ifMatch },
      options,
    });
  }

  /** `POST .../policyFragments/{id}/listReferences` — lists referencing policies. */
  async listPolicyFragmentReferences(
    params: ListReferencesParams,
    options: RequestOptions = {}
  ): Promise<ResourceCollection> {
    return this.request<ResourceCollection>("POST", REFERENCES_PATH, {
      pathParams: this.fragmentScope(params),
      query: { $top: params.top, $skip: params.skip },
      headers: {},
      options,
    });
  }

  private serviceScope(params: ServiceScopeParams): Record<string, PathValue> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    };
  }

  private fragmentScope(params: FragmentScopeParams): Record<string, PathValue> {
    return { ...this.serviceScope(params), id: params.id };
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async buildHeaders(extra: Record<string, string | undefined>): Promise<Headers> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    for (const [key, value] of Object.entries(extra)) {
      if (value !== undefined && value !== "") {
        headers.set(key, sanitizeHeaderValue(value));
      }
    }
    const token = await this.resolveToken();
    if (token) {
      headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
    }
    return headers;
  }

  private async request<T>(method: string, pathTemplate: string, spec: RequestSpec): Promise<T> {
    const response = await this.send(method, pathTemplate, spec);
    const text = await response.text();
    return parseBody(text, true, response.status) as T;
  }

  private async requestEmpty(
    method: string,
    pathTemplate: string,
    spec: RequestSpec
  ): Promise<EntityTagResult> {
    const response = await this.send(method, pathTemplate, spec);
    return { etag: response.headers.get("ETag"), status: response.status };
  }

  private async send(method: string, pathTemplate: string, spec: RequestSpec): Promise<Response> {
    const url = this.buildUrl(pathTemplate, spec.pathParams, {
      ...spec.query,
      "api-version": spec.options.apiVersion ?? this.apiVersion,
    });
    const headers = await this.buildHeaders(spec.headers);
    const bodyText = spec.body === undefined ? undefined : JSON.stringify(spec.body);
    if (bodyText !== undefined) {
      headers.set("Content-Type", "application/json");
    }

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      spec.options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        if (response.ok) {
          return response;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const text = await response.text();
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${pathTemplate}`,
          response.status,
          parseBody(text, false, response.status)
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        spec.options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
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
