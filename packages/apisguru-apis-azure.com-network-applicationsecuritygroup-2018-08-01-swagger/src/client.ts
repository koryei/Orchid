/**
 * Zero-dependency TypeScript SDK for the Azure Network
 * ApplicationSecurityGroups API
 * (`apisguru-apis-azure.com-network-applicationsecuritygroup-2018-08-01-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const PROVIDER = "/providers/Microsoft.Network/applicationSecurityGroups";
const GROUP_BASE = `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}${PROVIDER}`;
const GROUP_ONE = `${GROUP_BASE}/{applicationSecurityGroupName}`;

/** Path template of `ApplicationSecurityGroups_ListAll`. */
export const PATH_LIST_ALL = `${SUBSCRIPTION}${PROVIDER}`;
/** Path template of `ApplicationSecurityGroups_List`. */
export const PATH_LIST = GROUP_BASE;
/** Path template of `ApplicationSecurityGroups_Get`. */
export const PATH_GET = GROUP_ONE;
/** Path template of `ApplicationSecurityGroups_CreateOrUpdate`. */
export const PATH_CREATE_OR_UPDATE = GROUP_ONE;
/** Path template of `ApplicationSecurityGroups_Delete`. */
export const PATH_DELETE = GROUP_ONE;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PATH_LIST_ALL, operationId: "ApplicationSecurityGroups_ListAll" },
  { method: "GET", path: PATH_LIST, operationId: "ApplicationSecurityGroups_List" },
  { method: "DELETE", path: PATH_DELETE, operationId: "ApplicationSecurityGroups_Delete" },
  { method: "GET", path: PATH_GET, operationId: "ApplicationSecurityGroups_Get" },
  { method: "PUT", path: PATH_CREATE_OR_UPDATE, operationId: "ApplicationSecurityGroups_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters are strings, numbers or booleans. */
export type PathValue = string | number | boolean;

/** Properties of an application security group. */
export interface ApplicationSecurityGroupPropertiesFormat {
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
}

/** An application security group in a resource group. */
export interface ApplicationSecurityGroup {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly etag?: string;
  readonly properties?: ApplicationSecurityGroupPropertiesFormat;
}

/** A list of application security groups. */
export interface ApplicationSecurityGroupListResult {
  readonly nextLink?: string;
  readonly value?: readonly ApplicationSecurityGroup[];
}

/** Parameters shared by every subscription-scoped operation. */
export interface SubscriptionParams {
  readonly subscriptionId: string;
}

/** Parameters for the resource-group scoped collection operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/** Parameters identifying a single application security group. */
export interface ApplicationSecurityGroupParams extends ResourceGroupParams {
  readonly applicationSecurityGroupName: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure API version, defaults to `2018-08-01`. */
  apiVersion?: string;
  /** Static OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Async bearer-token provider (for example a cached Azure AD credential). */
  getToken?: () => Promise<string | undefined> | string | undefined;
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
const DEFAULT_API_VERSION = "2018-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw === "." || raw === ".." || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
 * Typed client for the Azure Network ApplicationSecurityGroups API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const groups = await client.list({ subscriptionId, resourceGroupName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly getToken: (() => Promise<string | undefined> | string | undefined) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Expand a path template with the given parameters. */
  expandPath(template: string, params: Record<string, PathValue>): string {
    return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathParam(value);
    });
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET` all application security groups in a subscription. */
  async listAll(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ApplicationSecurityGroupListResult> {
    return this.request<ApplicationSecurityGroupListResult>(
      "GET",
      PATH_LIST_ALL,
      { subscriptionId: params.subscriptionId },
      undefined,
      options
    );
  }

  /** `GET` all application security groups in a resource group. */
  async list(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ApplicationSecurityGroupListResult> {
    return this.request<ApplicationSecurityGroupListResult>(
      "GET",
      PATH_LIST,
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
      undefined,
      options
    );
  }

  /** `GET` a single application security group. */
  async get(
    params: ApplicationSecurityGroupParams,
    options: RequestOptions = {}
  ): Promise<ApplicationSecurityGroup> {
    return this.request<ApplicationSecurityGroup>(
      "GET",
      PATH_GET,
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        applicationSecurityGroupName: params.applicationSecurityGroupName,
      },
      undefined,
      options
    );
  }

  /** `PUT` create or update an application security group. */
  async createOrUpdate(
    params: ApplicationSecurityGroupParams,
    body: ApplicationSecurityGroup,
    options: RequestOptions = {}
  ): Promise<ApplicationSecurityGroup> {
    return this.request<ApplicationSecurityGroup>(
      "PUT",
      PATH_CREATE_OR_UPDATE,
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        applicationSecurityGroupName: params.applicationSecurityGroupName,
      },
      body,
      options
    );
  }

  /** `DELETE` an application security group (long-running operation). */
  async delete(params: ApplicationSecurityGroupParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      PATH_DELETE,
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        applicationSecurityGroupName: params.applicationSecurityGroupName,
      },
      undefined,
      options
    );
  }

  private async resolveAuthHeader(): Promise<string | undefined> {
    const provided = this.getToken ? await this.getToken() : undefined;
    const token = provided ?? this.token;
    if (!token) {
      return undefined;
    }
    return `Bearer ${token}`;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = this.expandPath(pathTemplate, pathParams);
    const url = this.buildUrl(path, { "api-version": this.apiVersion });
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
        const auth = await this.resolveAuthHeader();
        if (auth) {
          headers.set("Authorization", sanitizeHeaderValue(auth));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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
