/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * (`apisguru-apis-azure.com-network-applicationsecuritygroup-2018-02-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationSecurityGroups",
    operationId: "ApplicationSecurityGroups_ListAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups",
    operationId: "ApplicationSecurityGroups_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}",
    operationId: "ApplicationSecurityGroups_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}",
    operationId: "ApplicationSecurityGroups_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}",
    operationId: "ApplicationSecurityGroups_CreateOrUpdate",
  },
];

/** Default API version used when the caller does not override it. */
export const DEFAULT_API_VERSION = "2018-02-01";

/** Default service root (first server of the OpenAPI document). */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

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
  readonly type?: string;
  readonly tags?: Record<string, string>;
  readonly etag?: string;
  readonly properties?: ApplicationSecurityGroupPropertiesFormat;
}

/** A list of application security groups. */
export interface ApplicationSecurityGroupListResult {
  readonly value?: readonly ApplicationSecurityGroup[];
  readonly nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Subscription identifier used to fill `{subscriptionId}`. */
  subscriptionId?: string;
  /** `api-version` query value (default `2018-02-01`). */
  apiVersion?: string;
  /** Bearer token sent as `Authorization` (never logged). */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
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

/** Options shared by every operation (path + query parameters). */
export interface CallOptions extends RequestOptions {
  subscriptionId?: string;
  apiVersion?: string;
  signal?: AbortSignal;
}

/** Options for the resource-group scoped operations. */
export interface ResourceGroupOptions extends CallOptions {
  resourceGroupName: string;
}

/** Options for the single application security group operations. */
export interface ApplicationSecurityGroupOptions extends ResourceGroupOptions {
  applicationSecurityGroupName: string;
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

const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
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
 * Typed client for the Azure Network Management API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "subid", accessToken: token });
 * const groups = await client.listAll();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string | undefined;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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

  /** Resolve `{subscriptionId}` from the call options or the client configuration. */
  private subscription(options: CallOptions): string {
    const value = options.subscriptionId ?? this.subscriptionId;
    if (!value) {
      throw new Error("subscriptionId is required");
    }
    return encodeSegment(value);
  }

  private commonQuery(options: CallOptions): Record<string, QueryValue> {
    return { "api-version": options.apiVersion ?? this.apiVersion };
  }

  /** Render an endpoint path template with concrete path parameters. */
  pathListAll(options: CallOptions): string {
    return `/subscriptions/${this.subscription(options)}/providers/Microsoft.Network/applicationSecurityGroups`;
  }

  /** Render an endpoint path template with concrete path parameters. */
  pathList(options: ResourceGroupOptions): string {
    return `/subscriptions/${this.subscription(options)}/resourceGroups/${encodeSegment(
      options.resourceGroupName
    )}/providers/Microsoft.Network/applicationSecurityGroups`;
  }

  /** Render an endpoint path template with concrete path parameters. */
  pathByName(options: ApplicationSecurityGroupOptions): string {
    return `${this.pathList(options)}/${encodeSegment(options.applicationSecurityGroupName)}`;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationSecurityGroups` */
  async listAll(options: CallOptions = {}): Promise<ApplicationSecurityGroupListResult> {
    return this.request<ApplicationSecurityGroupListResult>("GET", this.pathListAll(options), this.commonQuery(options), undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups` */
  async list(options: ResourceGroupOptions): Promise<ApplicationSecurityGroupListResult> {
    return this.request<ApplicationSecurityGroupListResult>("GET", this.pathList(options), this.commonQuery(options), undefined, options);
  }

  /** `GET .../applicationSecurityGroups/{applicationSecurityGroupName}` */
  async get(options: ApplicationSecurityGroupOptions): Promise<ApplicationSecurityGroup> {
    return this.request<ApplicationSecurityGroup>("GET", this.pathByName(options), this.commonQuery(options), undefined, options);
  }

  /** `PUT .../applicationSecurityGroups/{applicationSecurityGroupName}` */
  async createOrUpdate(
    options: ApplicationSecurityGroupOptions & { body: ApplicationSecurityGroup }
  ): Promise<ApplicationSecurityGroup> {
    const { body } = options;
    return this.request<ApplicationSecurityGroup>("PUT", this.pathByName(options), this.commonQuery(options), body, options);
  }

  /** `DELETE .../applicationSecurityGroups/{applicationSecurityGroupName}` */
  async delete(options: ApplicationSecurityGroupOptions): Promise<void> {
    await this.request<unknown>("DELETE", this.pathByName(options), this.commonQuery(options), undefined, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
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
        if (this.accessToken) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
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
