/**
 * Zero-dependency TypeScript SDK for the Azure Stack Admin VM Extensions
 * management API (`apisguru-apis-azure.com-azsadmin-vmextensions-2015-12-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const EXTENSIONS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/artifactTypes/VMExtension";

const EXTENSION_VERSION_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/artifactTypes/VMExtension/publishers/{publisher}/types/{type}/versions/{version}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: EXTENSIONS_PATH, operationId: "VMExtensions_List" },
  { method: "DELETE", path: EXTENSION_VERSION_PATH, operationId: "VMExtensions_Delete" },
  { method: "GET", path: EXTENSION_VERSION_PATH, operationId: "VMExtensions_Get" },
  { method: "PUT", path: EXTENSION_VERSION_PATH, operationId: "VMExtensions_Create" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Provisioning state of a Virtual Machine Extension Image. */
export type ProvisioningState = "Creating" | "Failed" | "Succeeded" | "Canceled";

/** Operating system type of a Virtual Machine Extension Image. */
export type OsType = "Unknown" | "Windows" | "Linux";

/** Azure or AzureStack blob information. */
export interface AzureBlob {
  readonly uri?: string;
}

/** Properties of a Virtual Machine Extension Image. */
export interface VMExtensionProperties {
  readonly computeRole?: string;
  readonly isSystemExtension?: boolean;
  readonly provisioningState?: ProvisioningState;
  readonly sourceBlob?: AzureBlob;
  readonly supportMultipleExtensions?: boolean;
  readonly vmOsType?: OsType;
  readonly vmScaleSetEnabled?: boolean;
}

/** Virtual Machine Extension Image resource. */
export interface VMExtension {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: VMExtensionProperties;
}

/** List of virtual machine extensions. */
export type VMExtensionList = readonly VMExtension[];

/** Parameters used to create a new Virtual Machine Extension Image. */
export interface VMExtensionParameters {
  readonly properties?: VMExtensionProperties;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Client API version, defaults to `2015-12-01-preview`. */
  apiVersion?: string;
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

/** Shared query parameters for every operation. */
export interface ApiVersionParams {
  /** Client API version overriding the client default. */
  readonly apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.vmExtensionsList}. */
export interface VMExtensionsListParams extends ApiVersionParams {
  /** Subscription credentials that uniquely identify the Azure subscription. */
  readonly subscriptionId: string;
  /** Location of the resource, e.g. `local`. */
  readonly location: string;
}

/** Parameters accepted by {@link OrchidClient.vmExtensionsDelete}. */
export interface VMExtensionsDeleteParams extends ApiVersionParams {
  readonly subscriptionId: string;
  readonly location: string;
  /** Name of the publisher. */
  readonly publisher: string;
  /** Type of extension. */
  readonly type: string;
  /** The version of the resource. */
  readonly version: string;
}

/** Parameters accepted by {@link OrchidClient.vmExtensionsGet}. */
export interface VMExtensionsGetParams extends ApiVersionParams {
  readonly subscriptionId: string;
  readonly location: string;
  readonly publisher: string;
  readonly type: string;
  readonly version: string;
}

/** Parameters accepted by {@link OrchidClient.vmExtensionsCreate}. */
export interface VMExtensionsCreateParams extends ApiVersionParams {
  readonly subscriptionId: string;
  readonly location: string;
  readonly publisher: string;
  readonly type: string;
  readonly version: string;
  /** Virtual Machine Extension Image creation properties. */
  readonly body: VMExtensionParameters;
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

const DEFAULT_BASE_URL = "https://adminmanagement.local.azurestack.external";
const DEFAULT_API_VERSION = "2015-12-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathValue(value: PathValue, name: string): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e/i.test(raw)) {
    throw new Error(`Unsafe path parameter ${name}: ${raw}`);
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
 * Typed client for the Azure Stack Admin VM Extensions management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const extensions = await client.vmExtensionsList({ subscriptionId, location: "local" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams?: Record<string, PathValue>,
    query?: Record<string, QueryValue>
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathValue(value, key);
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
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

  /** `GET` on `/artifactTypes/VMExtension` - list all Virtual Machine Extension Images. */
  async vmExtensionsList(
    params: VMExtensionsListParams,
    options: RequestOptions = {}
  ): Promise<VMExtensionList> {
    return this.request<VMExtensionList>(
      "GET",
      EXTENSIONS_PATH,
      { subscriptionId: params.subscriptionId, location: params.location },
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE` on `/artifactTypes/VMExtension/.../versions/{version}` - delete an image. */
  async vmExtensionsDelete(
    params: VMExtensionsDeleteParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      EXTENSION_VERSION_PATH,
      {
        subscriptionId: params.subscriptionId,
        location: params.location,
        publisher: params.publisher,
        type: params.type,
        version: params.version,
      },
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET` on `/artifactTypes/VMExtension/.../versions/{version}` - fetch one image. */
  async vmExtensionsGet(
    params: VMExtensionsGetParams,
    options: RequestOptions = {}
  ): Promise<VMExtension> {
    return this.request<VMExtension>(
      "GET",
      EXTENSION_VERSION_PATH,
      {
        subscriptionId: params.subscriptionId,
        location: params.location,
        publisher: params.publisher,
        type: params.type,
        version: params.version,
      },
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT` on `/artifactTypes/VMExtension/.../versions/{version}` - create an image. */
  async vmExtensionsCreate(
    params: VMExtensionsCreateParams,
    options: RequestOptions = {}
  ): Promise<VMExtension> {
    return this.request<VMExtension>(
      "PUT",
      EXTENSION_VERSION_PATH,
      {
        subscriptionId: params.subscriptionId,
        location: params.location,
        publisher: params.publisher,
        type: params.type,
        version: params.version,
      },
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);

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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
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
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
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
