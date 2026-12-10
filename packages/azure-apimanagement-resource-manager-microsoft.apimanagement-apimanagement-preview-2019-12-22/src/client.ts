/**
 * Zero-dependency TypeScript SDK for the Azure API Management "Policy"
 * resource provider
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12-22`).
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

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** The Resource definition shared by every API Management entity. */
export interface ResourceContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Policy contract Properties. */
export interface PolicyContractProperties {
  /** The value of the policy as a string. */
  readonly value: string;
  /** The policy format: `xml`, `xml-link`, `rawxml` or `rawxml-link`. */
  readonly format?: string;
}

/** Policy Contract details. */
export interface PolicyContract extends ResourceContract {
  readonly properties?: PolicyContractProperties;
}

/** Paged Policy list representation. */
export interface PolicyCollection {
  readonly nextLink?: string;
  readonly value?: readonly PolicyContract[];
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

/** Policy export formats accepted by `Policy_Get`. */
export type PolicyExportFormat = "xml" | "rawxml";

/** Common path parameters for the policies collection route. */
export interface ServiceScopeParams {
  /** Subscription credentials which uniquely identify the Microsoft Azure subscription. */
  subscriptionId: string;
  /** The name of the resource group. */
  resourceGroupName: string;
  /** The name of the API Management service. */
  serviceName: string;
}

/** Common path parameters for a single policy route. */
export interface PolicyScopeParams extends ServiceScopeParams {
  /** The identifier of the Policy. */
  policyId: string;
}

/** Parameters for {@link OrchidClient.policyListByService}. */
export interface ListByServiceParams extends ServiceScopeParams {
  /** Number of records to return. */
  top?: number;
  /** Number of records to skip. */
  skip?: number;
}

/** Parameters for {@link OrchidClient.policyGetEntityTag} and {@link OrchidClient.policyDelete}. */
export interface PolicyIdParams extends PolicyScopeParams {
  /** ETag of the entity; required for delete. */
  ifMatch?: string;
}

/** Parameters for {@link OrchidClient.policyGet}. */
export interface PolicyGetParams extends PolicyScopeParams {
  /** Format of the policy export. */
  format?: PolicyExportFormat;
}

/** Parameters for {@link OrchidClient.policyCreateOrUpdate}. */
export interface PolicyCreateOrUpdateParams extends PolicyScopeParams {
  /** ETag of the entity; optional on create. */
  ifMatch?: string;
  /** The policy contents to apply. */
  body: PolicyContract;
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

/** Result of a HEAD request: the response headers of the entity state probe. */
export interface EntityState {
  /** Current entity state version. */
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
const DEFAULT_API_VERSION = "2019-12-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

interface RequestSpec {
  readonly method: string;
  readonly pathTemplate: string;
  readonly pathParams: Record<string, PathValue>;
  readonly query: Record<string, QueryValue>;
  readonly headers?: Record<string, string>;
  readonly body?: unknown;
  readonly options: RequestOptions;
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

/**
 * Typed client for the Azure API Management Policy provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const page = await client.policyListByService({ subscriptionId, resourceGroupName, serviceName });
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

  /** `GET .../policies` — lists all the Global Policy definitions of the service. */
  async policyListByService(params: ListByServiceParams, options: RequestOptions = {}): Promise<PolicyCollection> {
    return this.request<PolicyCollection>({
      method: "GET",
      pathTemplate: POLICIES_PATH,
      pathParams: this.scopePath(params),
      query: { $top: params.top, $skip: params.skip },
      options,
    });
  }

  /** `HEAD .../policies/{policyId}` — gets the entity state (ETag) of the Global policy definition. */
  async policyGetEntityTag(params: PolicyIdParams, options: RequestOptions = {}): Promise<EntityState> {
    const response = await this.send({
      method: "HEAD",
      pathTemplate: POLICY_PATH,
      pathParams: this.policyPath(params),
      query: {},
      options,
    });
    return { etag: response.headers.get("ETag") };
  }

  /** `GET .../policies/{policyId}` — gets the Global policy definition of the service. */
  async policyGet(params: PolicyGetParams, options: RequestOptions = {}): Promise<PolicyContract> {
    return this.request<PolicyContract>({
      method: "GET",
      pathTemplate: POLICY_PATH,
      pathParams: this.policyPath(params),
      query: { format: params.format },
      options,
    });
  }

  /** `PUT .../policies/{policyId}` — creates or updates the global policy configuration. */
  async policyCreateOrUpdate(
    params: PolicyCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<PolicyContract> {
    return this.request<PolicyContract>({
      method: "PUT",
      pathTemplate: POLICY_PATH,
      pathParams: this.policyPath(params),
      query: {},
      headers: this.ifMatchHeader(params.ifMatch, false),
      body: params.body,
      options,
    });
  }

  /** `DELETE .../policies/{policyId}` — deletes the global policy configuration. */
  async policyDelete(params: PolicyIdParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>({
      method: "DELETE",
      pathTemplate: POLICY_PATH,
      pathParams: this.policyPath(params),
      query: {},
      headers: this.ifMatchHeader(params.ifMatch, true),
      options,
    });
  }

  private scopePath(params: ServiceScopeParams): Record<string, PathValue> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    };
  }

  private policyPath(params: PolicyScopeParams): Record<string, PathValue> {
    return { ...this.scopePath(params), policyId: params.policyId };
  }

  private ifMatchHeader(ifMatch: string | undefined, required: boolean): Record<string, string> {
    if (ifMatch === undefined || ifMatch === "") {
      if (required) {
        throw new Error("Missing required If-Match header value");
      }
      return {};
    }
    return { "If-Match": ifMatch };
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(spec: RequestSpec): Promise<T> {
    const response = await this.send(spec);
    const text = await response.text();
    return parseBody(text, response.ok, response.status) as T;
  }

  private async send(spec: RequestSpec): Promise<Response> {
    const url = this.buildUrl(spec.pathTemplate, spec.pathParams, {
      ...spec.query,
      "api-version": spec.options.apiVersion ?? this.apiVersion,
    });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      const signal = spec.options.signal;
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(spec.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const init: RequestInit = { method: spec.method, headers, signal: controller.signal };
        if (spec.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(spec.body);
        }

        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${spec.method} ${spec.pathTemplate}`,
          response.status,
          parseBody(text, false, response.status)
        );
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
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${spec.method} ${spec.pathTemplate}`);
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
