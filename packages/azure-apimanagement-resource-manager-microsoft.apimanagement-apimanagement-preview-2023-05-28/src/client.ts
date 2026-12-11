/**
 * Zero-dependency TypeScript SDK for the Azure API Management policy
 * restrictions API (`2023-05-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const RESTRICTIONS_PATH = `${SERVICE_BASE}/policyRestrictions`;
const RESTRICTION_PATH = `${RESTRICTIONS_PATH}/{policyRestrictionId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: RESTRICTIONS_PATH, operationId: "PolicyRestriction_ListByService" },
  { method: "HEAD", path: RESTRICTION_PATH, operationId: "PolicyRestriction_GetEntityTag" },
  { method: "GET", path: RESTRICTION_PATH, operationId: "PolicyRestriction_Get" },
  { method: "PUT", path: RESTRICTION_PATH, operationId: "PolicyRestriction_CreateOrUpdate" },
  { method: "PATCH", path: RESTRICTION_PATH, operationId: "PolicyRestriction_Update" },
  { method: "DELETE", path: RESTRICTION_PATH, operationId: "PolicyRestriction_Delete" },
];

/** The resources array item returned by the list operation. */
export interface PolicyRestrictionResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: PolicyRestrictionProperties;
}

/** Properties of a policy restriction. */
export interface PolicyRestrictionProperties {
  readonly scope?: string;
  readonly restrictionRequiresApiApproval?: boolean;
  readonly requireBase?: string;
}

/** Policy restriction contract (create/update payload and response). */
export interface PolicyRestrictionContract extends PolicyRestrictionResource {}

/** Policy restriction update payload. */
export interface PolicyRestrictionUpdateContract {
  readonly properties?: PolicyRestrictionProperties;
}

/** Paged collection of policy restrictions. */
export interface PolicyRestrictionCollection {
  readonly value?: readonly PolicyRestrictionResource[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Error field details. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error response body. */
export interface ErrorResponse {
  readonly error?: ErrorFieldContract;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameter value. */
export type PathValue = string | number | boolean;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server URL. */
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

/** Parameters shared by every service-scoped route. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters for a single policy restriction. */
export interface PolicyRestrictionParams extends ServiceParams {
  readonly policyRestrictionId: string;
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
const JSON_CONTENT_TYPE = "application/json";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

interface RequestConfig {
  readonly pathParams?: Record<string, PathValue>;
  readonly query?: Record<string, QueryValue>;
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

function parseJson(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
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

function restrictionPathParams(params: PolicyRestrictionParams): Record<string, PathValue> {
  return { ...servicePathParams(params), policyRestrictionId: params.policyRestrictionId };
}

/**
 * Typed client for the Azure API Management policy restrictions API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const list = await client.policyRestrictionListByService({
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

  /** `GET .../policyRestrictions` — lists all policy restrictions of the service. */
  async policyRestrictionListByService(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<PolicyRestrictionCollection> {
    return this.request<PolicyRestrictionCollection>("GET", RESTRICTIONS_PATH, {
      pathParams: servicePathParams(params),
      options,
    });
  }

  /** `HEAD .../policyRestrictions/{policyRestrictionId}` — returns the ETag only. */
  async policyRestrictionGetEntityTag(
    params: PolicyRestrictionParams,
    options: RequestOptions = {}
  ): Promise<Headers> {
    return this.request<Headers>("HEAD", RESTRICTION_PATH, {
      pathParams: restrictionPathParams(params),
      options,
    });
  }

  /** `GET .../policyRestrictions/{policyRestrictionId}` — gets one policy restriction. */
  async policyRestrictionGet(
    params: PolicyRestrictionParams,
    options: RequestOptions = {}
  ): Promise<PolicyRestrictionContract> {
    return this.request<PolicyRestrictionContract>("GET", RESTRICTION_PATH, {
      pathParams: restrictionPathParams(params),
      options,
    });
  }

  /** `PUT .../policyRestrictions/{policyRestrictionId}` — creates or updates a restriction. */
  async policyRestrictionCreateOrUpdate(
    params: PolicyRestrictionParams,
    body: PolicyRestrictionContract,
    ifMatch?: string,
    options: RequestOptions = {}
  ): Promise<PolicyRestrictionContract> {
    return this.request<PolicyRestrictionContract>("PUT", RESTRICTION_PATH, {
      pathParams: restrictionPathParams(params),
      headers: ifMatch === undefined ? undefined : { "If-Match": ifMatch },
      body,
      options,
    });
  }

  /** `PATCH .../policyRestrictions/{policyRestrictionId}` — updates a restriction. */
  async policyRestrictionUpdate(
    params: PolicyRestrictionParams,
    body: PolicyRestrictionUpdateContract,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<PolicyRestrictionContract> {
    return this.request<PolicyRestrictionContract>("PATCH", RESTRICTION_PATH, {
      pathParams: restrictionPathParams(params),
      headers: { "If-Match": ifMatch },
      body,
      options,
    });
  }

  /** `DELETE .../policyRestrictions/{policyRestrictionId}` — deletes a restriction. */
  async policyRestrictionDelete(
    params: PolicyRestrictionParams,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", RESTRICTION_PATH, {
      pathParams: restrictionPathParams(params),
      headers: { "If-Match": ifMatch },
      options,
    });
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(method: string, pathTemplate: string, config: RequestConfig): Promise<T> {
    const options = config.options;
    const url = this.buildUrl(pathTemplate, config.pathParams ?? {}, {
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
        headers.set("Accept", JSON_CONTENT_TYPE);
        for (const [key, value] of Object.entries(config.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        let body: string | undefined;
        if (config.body !== undefined) {
          headers.set("Content-Type", JSON_CONTENT_TYPE);
          body = JSON.stringify(config.body);
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });

        if (method === "HEAD") {
          if (response.ok) {
            return response.headers as T;
          }
          if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
            await sleep(this.retryDelay(response, attempt));
            continue;
          }
          throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, undefined);
        }

        const text = await response.text();
        const parsed = parseJson(text);

        if (response.ok) {
          return parsed as T;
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
