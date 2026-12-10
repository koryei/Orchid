/**
 * Zero-dependency TypeScript SDK for the Azure Stack Admin Deployment Admin
 * file container resource provider
 * (`apisguru-apis-azure.com-azsadmin-filecontainer-2019-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Collection path of the file containers of a subscription. */
export const FILE_CONTAINERS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Deployment.Admin/locations/global/fileContainers";

/** Item path of a single file container of a subscription. */
export const FILE_CONTAINER_PATH = `${FILE_CONTAINERS_PATH}/{fileContainerId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: FILE_CONTAINERS_PATH, operationId: "FileContainers_List" },
  { method: "DELETE", path: FILE_CONTAINER_PATH, operationId: "FileContainers_Delete" },
  { method: "GET", path: FILE_CONTAINER_PATH, operationId: "FileContainers_Get" },
  { method: "PUT", path: FILE_CONTAINER_PATH, operationId: "FileContainers_Create" },
];

/** Fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Specifies the file post copy action. */
export type PostCopyAction = "None" | "Unzip";

/** Extended error information. */
export interface ErrorInfo {
  /** The error code. */
  readonly code?: string;
  /** The detailed error messages. */
  readonly details?: readonly ErrorInfo[];
  /** The error message. */
  readonly message?: string;
}

/** File container resource identifier containing product manifest. */
export type FileContainerId = string;

/** Specifies the remote file location. */
export type SourceUri = string;

/** File container properties. */
export interface FileContainerAdminProperties {
  /** Extended error information. */
  readonly error?: ErrorInfo;
  /** File container resource identifier containing product manifest. */
  readonly fileContainerId?: FileContainerId;
  /** The file post copy action. */
  readonly postCopyAction?: PostCopyAction;
  /** Provisioning state of the resource. */
  readonly provisioningState?: string;
  /** The remote file location. */
  readonly sourceUri?: SourceUri;
  /** The file or container Uri. Read-only, a user cannot set it. */
  readonly uri?: string;
}

/** File container entity. */
export interface FileContainer {
  /** ID of the resource. */
  readonly id?: string;
  /** Location of the resource. */
  readonly location?: string;
  /** Name of the resource. */
  readonly name?: string;
  /** Type of the resource. */
  readonly type?: string;
  /** File container properties. */
  readonly properties?: FileContainerAdminProperties;
}

/** List of file containers. */
export interface FileContainersList {
  /** Continuation token. */
  readonly nextLink?: string;
  /** List of file containers. */
  readonly value?: readonly FileContainer[];
}

/** Parameters for creating a new file container. */
export interface FileContainerParameters {
  /** The file post copy action. */
  readonly postCopyAction?: PostCopyAction;
  /** The remote file location. */
  readonly sourceUri?: SourceUri;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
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
  readonly signal?: AbortSignal;
}

/** Parameters identifying a subscription scoped collection request. */
export interface SubscriptionParams {
  /** Subscription credentials that uniquely identify the Azure subscription. */
  readonly subscriptionId: string;
  /** Client API version. */
  readonly apiVersion?: string;
}

/** Parameters identifying a single file container. */
export interface FileContainerParams extends SubscriptionParams {
  /** The file container identifier. */
  readonly fileContainerId: string;
}

/** Parameters for creating a file container. */
export interface FileContainerCreateParams extends FileContainerParams {
  /** The parameters required to create a new file container. */
  readonly body: FileContainerParameters;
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
const DEFAULT_API_VERSION = "2019-01-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.includes("..") || value.includes("/") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${label}`);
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

interface ApiResponse<T> {
  readonly data: T;
  readonly headers: Headers;
  readonly status: number;
}

interface RequestSpec {
  readonly pathParams: Record<string, string>;
  readonly query: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
  readonly options: RequestOptions;
}

/**
 * Typed client for the Azure Stack Admin Deployment Admin file container API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const containers = await client.fileContainersList({ subscriptionId: "subid" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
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

  /** Build a same-origin URL for a concrete endpoint path. */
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

  /** Interpolate `{name}` placeholders of a path template with encoded values. */
  buildPath(template: string, params: Record<string, string>): string {
    return template.replace(/\{([^}]+)\}/g, (_match, key: string): string => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeSegment(value, key);
    });
  }

  /** `GET .../fileContainers` (FileContainers_List) — returns an array of file containers. */
  async fileContainersList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<FileContainersList> {
    const response = await this.request<FileContainersList>("GET", FILE_CONTAINERS_PATH, {
      pathParams: { subscriptionId: params.subscriptionId },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
    return response.data;
  }

  /** `GET .../fileContainers/{fileContainerId}` (FileContainers_Get) — container details. */
  async fileContainersGet(
    params: FileContainerParams,
    options: RequestOptions = {}
  ): Promise<FileContainer> {
    const response = await this.request<FileContainer>("GET", FILE_CONTAINER_PATH, {
      pathParams: {
        subscriptionId: params.subscriptionId,
        fileContainerId: params.fileContainerId,
      },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
    return response.data;
  }

  /** `PUT .../fileContainers/{fileContainerId}` (FileContainers_Create) — creates a container. */
  async fileContainersCreate(
    params: FileContainerCreateParams,
    options: RequestOptions = {}
  ): Promise<FileContainer> {
    const response = await this.request<FileContainer>("PUT", FILE_CONTAINER_PATH, {
      pathParams: {
        subscriptionId: params.subscriptionId,
        fileContainerId: params.fileContainerId,
      },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      body: params.body,
      options,
    });
    return response.data;
  }

  /** `DELETE .../fileContainers/{fileContainerId}` (FileContainers_Delete) — deletes a container. */
  async fileContainersDelete(
    params: FileContainerParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("DELETE", FILE_CONTAINER_PATH, {
      pathParams: {
        subscriptionId: params.subscriptionId,
        fileContainerId: params.fileContainerId,
      },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  private prepareHeaders(extra?: Record<string, string>): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (this.accessToken !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
    }
    for (const [key, value] of Object.entries(extra ?? {})) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    return headers;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    spec: RequestSpec
  ): Promise<ApiResponse<T>> {
    const path = this.buildPath(pathTemplate, spec.pathParams);
    const url = this.buildUrl(path, spec.query);
    const preparedHeaders = this.prepareHeaders(spec.headers);
    let bodyStr: string | undefined;
    if (spec.body !== undefined) {
      preparedHeaders.set("Content-Type", "application/json");
      bodyStr = JSON.stringify(spec.body);
    }

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      spec.options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers(preparedHeaders);
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (bodyStr !== undefined) {
          init.body = bodyStr;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
        if (response.ok) {
          return { data: parsed as T, headers: response.headers, status: response.status };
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
        if (attempt >= this.maxRetries) {
          throw error instanceof Error ? error : new Error(`Request failed: ${method} ${path}`);
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        spec.options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${method} ${path}`);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
