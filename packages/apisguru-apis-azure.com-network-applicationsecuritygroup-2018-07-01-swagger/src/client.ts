/**
 * Zero-dependency TypeScript SDK for the Azure Network Application Security
 * Groups API (`apisguru-apis-azure.com-network-applicationsecuritygroup-2018-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */

/** Path of the subscription-wide collection. */
export const PATH_LIST_ALL = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationSecurityGroups";

/** Path of the resource-group collection. */
export const PATH_LIST_BY_GROUP =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups";

/** Path of a single application security group. */
export const PATH_ITEM = `${PATH_LIST_BY_GROUP}/{applicationSecurityGroupName}`;

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PATH_LIST_ALL, operationId: "ApplicationSecurityGroups_ListAll" },
  { method: "GET", path: PATH_LIST_BY_GROUP, operationId: "ApplicationSecurityGroups_List" },
  { method: "DELETE", path: PATH_ITEM, operationId: "ApplicationSecurityGroups_Delete" },
  { method: "GET", path: PATH_ITEM, operationId: "ApplicationSecurityGroups_Get" },
  { method: "PUT", path: PATH_ITEM, operationId: "ApplicationSecurityGroups_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Common Azure resource envelope shared by every ARM resource. */
export interface ResourceCommon {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Properties of an application security group. */
export interface ApplicationSecurityGroupPropertiesFormat {
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
}

/** An application security group in a resource group. */
export interface ApplicationSecurityGroup extends ResourceCommon {
  readonly etag?: string;
  readonly properties?: ApplicationSecurityGroupPropertiesFormat;
}

/** A list of application security groups. */
export interface ApplicationSecurityGroupListResult {
  readonly value?: readonly ApplicationSecurityGroup[];
  readonly nextLink?: string;
}

/** Constructor options for {@link ApplicationSecurityGroupsClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value (default `2018-07-01`). */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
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

/** Options for the create-or-update operation. */
export interface CreateOrUpdateOptions extends RequestOptions {
  /** Optional `If-Match` precondition header value. */
  ifMatch?: string;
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
const DEFAULT_API_VERSION = "2018-07-01";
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

/** Fill `{name}` placeholders of an OpenAPI path template. */
export function expandPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure Network Application Security Groups API.
 *
 * @example
 * const client = new ApplicationSecurityGroupsClient({ accessToken: token });
 * const groups = await client.listAll("00000000-0000-0000-0000-000000000000");
 */
export class ApplicationSecurityGroupsClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationSecurityGroups` */
  async listAll(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ApplicationSecurityGroupListResult> {
    return this.request<ApplicationSecurityGroupListResult>(
      "GET",
      PATH_LIST_ALL,
      { subscriptionId },
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups` */
  async list(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ApplicationSecurityGroupListResult> {
    return this.request<ApplicationSecurityGroupListResult>(
      "GET",
      PATH_LIST_BY_GROUP,
      { subscriptionId, resourceGroupName },
      options
    );
  }

  /** `GET .../{applicationSecurityGroupName}` */
  async get(
    subscriptionId: string,
    resourceGroupName: string,
    applicationSecurityGroupName: string,
    options: RequestOptions = {}
  ): Promise<ApplicationSecurityGroup> {
    return this.request<ApplicationSecurityGroup>(
      "GET",
      PATH_ITEM,
      { subscriptionId, resourceGroupName, applicationSecurityGroupName },
      options
    );
  }

  /** `PUT .../{applicationSecurityGroupName}` */
  async createOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    applicationSecurityGroupName: string,
    body: ApplicationSecurityGroup,
    options: CreateOrUpdateOptions = {}
  ): Promise<ApplicationSecurityGroup> {
    const precondition: Record<string, string> = {};
    if (options.ifMatch) {
      precondition["If-Match"] = options.ifMatch;
    }
    return this.request<ApplicationSecurityGroup>(
      "PUT",
      PATH_ITEM,
      { subscriptionId, resourceGroupName, applicationSecurityGroupName },
      { signal: options.signal, headers: precondition, body }
    );
  }

  /** `DELETE .../{applicationSecurityGroupName}` */
  async delete(
    subscriptionId: string,
    resourceGroupName: string,
    applicationSecurityGroupName: string,
    options: RequestOptions = {}
  ): Promise<ApplicationSecurityGroup | undefined> {
    return this.request<ApplicationSecurityGroup | undefined>(
      "DELETE",
      PATH_ITEM,
      { subscriptionId, resourceGroupName, applicationSecurityGroupName },
      options
    );
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Readonly<Record<string, string>>,
    options: RequestOptions & { headers?: Record<string, string>; body?: unknown } = {}
  ): Promise<T> {
    const path = expandPath(template, pathParams);
    const url = this.buildUrl(path, { "api-version": this.apiVersion });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        headers.set("Accept", "application/json");
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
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

/** Convenience factory mirroring `new ApplicationSecurityGroupsClient(options)`. */
export function createClient(options: ClientOptions = {}): ApplicationSecurityGroupsClient {
  return new ApplicationSecurityGroupsClient(options);
}
