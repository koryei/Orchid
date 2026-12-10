/**
 * Zero-dependency TypeScript SDK for the Azure Application Security Groups API
 * (`apisguru-apis-azure.com-network-applicationsecuritygroup-2018-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationSecurityGroups";
const GROUP_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups";
const GROUP_ITEM = `${GROUP_BASE}/{applicationSecurityGroupName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: SUBSCRIPTION_BASE,
    operationId: "ApplicationSecurityGroups_ListAll",
  },
  {
    method: "GET",
    path: GROUP_BASE,
    operationId: "ApplicationSecurityGroups_List",
  },
  {
    method: "DELETE",
    path: GROUP_ITEM,
    operationId: "ApplicationSecurityGroups_Delete",
  },
  {
    method: "GET",
    path: GROUP_ITEM,
    operationId: "ApplicationSecurityGroups_Get",
  },
  {
    method: "PUT",
    path: GROUP_ITEM,
    operationId: "ApplicationSecurityGroups_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Properties of an application security group. */
export interface ApplicationSecurityGroupPropertiesFormat {
  /** Read-only provisioning state: Succeeded, Updating, Deleting or Failed. */
  readonly provisioningState?: string;
  /** Read-only unique identifier of the resource. */
  readonly resourceGuid?: string;
}

/** An application security group in a resource group. */
export interface ApplicationSecurityGroup {
  /** Resource ID. */
  readonly id?: string;
  /** Resource location. */
  readonly location?: string;
  /** Resource name (read-only). */
  readonly name?: string;
  /** Resource tags. */
  readonly tags?: Record<string, string>;
  /** Resource type (read-only). */
  readonly type?: string;
  /** A unique read-only string that changes whenever the resource is updated. */
  readonly etag?: string;
  readonly properties?: ApplicationSecurityGroupPropertiesFormat;
}

/** A list of application security groups. */
export interface ApplicationSecurityGroupListResult {
  /** The URL to get the next set of results. */
  readonly nextLink?: string;
  /** A list of application security groups. */
  readonly value?: readonly ApplicationSecurityGroup[];
}

/** Common error envelope returned by the Azure Resource Manager. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Subscription identifier interpolated into every path. */
  subscriptionId?: string;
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

/** Parameters identifying one application security group. */
export interface GroupParams {
  readonly resourceGroupName: string;
  readonly applicationSecurityGroupName: string;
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
const DEFAULT_API_VERSION = "2018-04-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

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

function assertHttpProtocol(url: URL): void {
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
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
 * Typed client for the Azure Application Security Groups API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const groups = await client.listAll();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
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
    assertHttpProtocol(base);
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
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

  /** Resolve an absolute continuation link, refusing any foreign origin. */
  resolveNextLink(nextLink: string, query: Record<string, QueryValue> = {}): URL {
    const base = new URL(this.baseUrl);
    const target = new URL(nextLink, base);
    assertHttpProtocol(target);
    if (target.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        target.searchParams.set(key, String(value));
      }
    }
    return target;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationSecurityGroups`. */
  async listAll(options: RequestOptions = {}): Promise<ApplicationSecurityGroupListResult> {
    return this.request<ApplicationSecurityGroupListResult>("GET", SUBSCRIPTION_BASE, {}, undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups`. */
  async list(resourceGroupName: string, options: RequestOptions = {}): Promise<ApplicationSecurityGroupListResult> {
    return this.request<ApplicationSecurityGroupListResult>(
      "GET",
      GROUP_BASE,
      { resourceGroupName },
      undefined,
      options
    );
  }

  /** `GET .../applicationSecurityGroups/{applicationSecurityGroupName}`. */
  async get(params: GroupParams, options: RequestOptions = {}): Promise<ApplicationSecurityGroup> {
    return this.request<ApplicationSecurityGroup>("GET", GROUP_ITEM, { ...params }, undefined, options);
  }

  /** `PUT .../applicationSecurityGroups/{applicationSecurityGroupName}` (long running). */
  async createOrUpdate(
    params: GroupParams,
    body: ApplicationSecurityGroup,
    options: RequestOptions = {}
  ): Promise<ApplicationSecurityGroup> {
    return this.request<ApplicationSecurityGroup>("PUT", GROUP_ITEM, { ...params }, body, options);
  }

  /** `DELETE .../applicationSecurityGroups/{applicationSecurityGroupName}` (long running). */
  async delete(params: GroupParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", GROUP_ITEM, { ...params }, undefined, options);
  }

  /** Follow an `x-ms-pageable` `nextLink` returned by a list operation. */
  async followNextLink(nextLink: string, options: RequestOptions = {}): Promise<ApplicationSecurityGroupListResult> {
    const url = this.resolveNextLink(nextLink, { "api-version": options.apiVersion ?? this.apiVersion });
    return this.send<ApplicationSecurityGroupListResult>("GET", url, undefined, options);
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
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    return this.send<T>(method, url, body, options);
  }

  private async send<T>(method: string, url: URL, body: unknown, options: RequestOptions): Promise<T> {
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
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${url.pathname}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${url.pathname}`);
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
