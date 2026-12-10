/**
 * Zero-dependency TypeScript SDK for the Azure Network Application Security
 * Groups API (`apisguru-apis-azure.com-network-applicationsecuritygroup-2018-10-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ASG_SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationSecurityGroups";
const ASG_RESOURCE_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups";
const ASG_ITEM_PATH = `${ASG_RESOURCE_GROUP_PATH}/{applicationSecurityGroupName}`;

/** 100% of the operations defined in the ApplicationSecurityGroups OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: ASG_SUBSCRIPTION_PATH, operationId: "ApplicationSecurityGroups_ListAll" },
  { method: "GET", path: ASG_RESOURCE_GROUP_PATH, operationId: "ApplicationSecurityGroups_List" },
  { method: "DELETE", path: ASG_ITEM_PATH, operationId: "ApplicationSecurityGroups_Delete" },
  { method: "GET", path: ASG_ITEM_PATH, operationId: "ApplicationSecurityGroups_Get" },
  { method: "PUT", path: ASG_ITEM_PATH, operationId: "ApplicationSecurityGroups_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Common Azure resource representation. */
export interface AzureResource {
  /** Resource ID. */
  readonly id?: string;
  /** Resource location. */
  readonly location?: string;
  /** Resource name. */
  readonly name?: string;
  /** Resource tags. */
  readonly tags?: Readonly<Record<string, string>>;
  /** Resource type. */
  readonly type?: string;
}

/** Application security group properties. */
export interface ApplicationSecurityGroupPropertiesFormat {
  /** Provisioning state: 'Succeeded', 'Updating', 'Deleting' or 'Failed'. */
  readonly provisioningState?: string;
  /** The resource GUID property of the application security group resource. */
  readonly resourceGuid?: string;
}

/** An application security group in a resource group. */
export interface ApplicationSecurityGroup extends AzureResource {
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

/** Outcome of a long-running Azure operation (`DELETE` / `PUT`). */
export interface LongRunningOperationResult {
  /** HTTP status of the accepted or completed request. */
  readonly status: number;
  /** `Azure-AsyncOperation` polling URL, when supplied by the service. */
  readonly azureAsyncOperation?: string;
  /** `Location` polling URL, when supplied by the service. */
  readonly location?: string;
  /** `Retry-After` header value, when supplied by the service. */
  readonly retryAfter?: string;
}

/** Result of {@link ApplicationSecurityGroupsClient.delete}. */
export interface DeleteResult extends LongRunningOperationResult {
  /** `true` when the service accepted the deletion asynchronously (HTTP 202). */
  readonly accepted: boolean;
}

/** Constructor options for {@link ApplicationSecurityGroupsClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-10-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
const DEFAULT_API_VERSION = "2018-10-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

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

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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

function headerValue(headers: Headers, name: string): string | undefined {
  const value = headers.get(name);
  return value === null ? undefined : value;
}

function longRunningResult(status: number, headers: Headers): LongRunningOperationResult {
  const azureAsyncOperation = headerValue(headers, "Azure-AsyncOperation");
  const location = headerValue(headers, "Location");
  const retryAfter = headerValue(headers, "Retry-After");
  return {
    status,
    ...(azureAsyncOperation === undefined ? {} : { azureAsyncOperation }),
    ...(location === undefined ? {} : { location }),
    ...(retryAfter === undefined ? {} : { retryAfter }),
  };
}

/**
 * Typed client for the Azure Network Application Security Groups API.
 *
 * @example
 * const client = new ApplicationSecurityGroupsClient({ token: process.env.AZURE_TOKEN });
 * const groups = await client.listAll("00000000-0000-0000-0000-000000000000");
 */
export class ApplicationSecurityGroupsClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationSecurityGroups` - gets all application security groups in a subscription. */
  async listAll(subscriptionId: string, options: RequestOptions = {}): Promise<ApplicationSecurityGroupListResult> {
    const path = fillPath(ASG_SUBSCRIPTION_PATH, { subscriptionId });
    return this.send<ApplicationSecurityGroupListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups` - gets all the application security groups in a resource group. */
  async list(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ApplicationSecurityGroupListResult> {
    const path = fillPath(ASG_RESOURCE_GROUP_PATH, { subscriptionId, resourceGroupName });
    return this.send<ApplicationSecurityGroupListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}` - deletes the specified application security group. */
  async delete(
    subscriptionId: string,
    resourceGroupName: string,
    applicationSecurityGroupName: string,
    options: RequestOptions = {}
  ): Promise<DeleteResult> {
    const path = fillPath(ASG_ITEM_PATH, { subscriptionId, resourceGroupName, applicationSecurityGroupName });
    const result = await this.sendRaw("DELETE", path, { signal: options.signal });
    return { accepted: result.status === 202, ...longRunningResult(result.status, result.headers) };
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}` - gets information about the specified application security group. */
  async get(
    subscriptionId: string,
    resourceGroupName: string,
    applicationSecurityGroupName: string,
    options: RequestOptions = {}
  ): Promise<ApplicationSecurityGroup> {
    const path = fillPath(ASG_ITEM_PATH, { subscriptionId, resourceGroupName, applicationSecurityGroupName });
    return this.send<ApplicationSecurityGroup>("GET", path, { signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}` - creates or updates an application security group. */
  async createOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    applicationSecurityGroupName: string,
    body: ApplicationSecurityGroup,
    options: RequestOptions = {}
  ): Promise<ApplicationSecurityGroup> {
    const path = fillPath(ASG_ITEM_PATH, { subscriptionId, resourceGroupName, applicationSecurityGroupName });
    const result = await this.sendRaw("PUT", path, { body, signal: options.signal });
    return (result.data ?? {}) as ApplicationSecurityGroup;
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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
