/**
 * Zero-dependency TypeScript SDK for the Azure Stack Admin Compute platform
 * images API
 * (`apisguru-apis-azure.com-azsadmin-platformimages-2015-12-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const BASE_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/artifactTypes/platformImage";

const IMAGE_PATH = `${BASE_PATH}/publishers/{publisher}/offers/{offer}/skus/{sku}/versions/{version}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: BASE_PATH, operationId: "PlatformImages_List" },
  { method: "DELETE", path: IMAGE_PATH, operationId: "PlatformImages_Delete" },
  { method: "GET", path: IMAGE_PATH, operationId: "PlatformImages_Get" },
  { method: "PUT", path: IMAGE_PATH, operationId: "PlatformImages_Create" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Operating system type of a platform image disk. */
export type OsType = "Unknown" | "Windows" | "Linux";

/** Provisioning state of a platform image. */
export type ProvisioningState = "Creating" | "Failed" | "Succeeded" | "Canceled";

/** Information about a data disk. */
export interface DataDisk {
  readonly lun?: number;
  readonly uri?: string;
}

/** Information about the disk image. */
export interface ImageDetails {
  readonly billingPartNumber?: string;
}

/** Operating system disk. */
export interface OsDisk {
  readonly osType?: OsType;
  readonly uri?: string;
}

/** Properties of a platform image. */
export interface PlatformImageProperties {
  readonly dataDisks?: readonly DataDisk[];
  readonly details?: ImageDetails;
  readonly osDisk?: OsDisk;
  readonly provisioningState?: ProvisioningState;
}

/** Platform image represents a virtual machine. */
export interface PlatformImage {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: PlatformImageProperties;
  readonly type?: string;
}

/** List of platform images. */
export type PlatformImageList = readonly PlatformImage[];

/** Parameters used to create a new platform image. */
export interface PlatformImageParameters {
  readonly properties?: PlatformImageProperties;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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
  signal?: AbortSignal;
}

/** Options accepted by `PlatformImages_List`. */
export interface PlatformImagesListParams {
  subscriptionId: string;
  location: string;
  apiVersion?: string;
}

/** Options accepted by the per-image operations (get, delete, create). */
export interface PlatformImageParams {
  subscriptionId: string;
  location: string;
  publisher: string;
  offer: string;
  sku: string;
  version: string;
  apiVersion?: string;
}

/** Options accepted by `PlatformImages_Create`. */
export interface PlatformImageCreateParams extends PlatformImageParams {
  body: PlatformImageParameters;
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

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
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
 * Typed client for the Azure Stack Admin platform images API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const images = await client.platformImagesList({ subscriptionId, location: "local" });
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

  private collectionPath(subscriptionId: string, location: string): string {
    return (
      `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}` +
      `/providers/Microsoft.Compute.Admin/locations/${encodeSegment(location, "location")}` +
      "/artifactTypes/platformImage"
    );
  }

  private imagePath(params: PlatformImageParams): string {
    return (
      `${this.collectionPath(params.subscriptionId, params.location)}` +
      `/publishers/${encodeSegment(params.publisher, "publisher")}` +
      `/offers/${encodeSegment(params.offer, "offer")}` +
      `/skus/${encodeSegment(params.sku, "sku")}` +
      `/versions/${encodeSegment(params.version, "version")}`
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/artifactTypes/platformImage`
   * — returns a list of all platform images.
   */
  async platformImagesList(
    params: PlatformImagesListParams,
    options: RequestOptions = {}
  ): Promise<PlatformImageList> {
    return this.request<PlatformImageList>(
      "GET",
      this.collectionPath(params.subscriptionId, params.location),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET .../publishers/{publisher}/offers/{offer}/skus/{sku}/versions/{version}`
   * — returns the requested platform image.
   */
  async platformImagesGet(
    params: PlatformImageParams,
    options: RequestOptions = {}
  ): Promise<PlatformImage> {
    return this.request<PlatformImage>(
      "GET",
      this.imagePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `DELETE .../publishers/{publisher}/offers/{offer}/skus/{sku}/versions/{version}`
   * — deletes a platform image matching publisher, offer, sku and version.
   */
  async platformImagesDelete(
    params: PlatformImageParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.imagePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `PUT .../publishers/{publisher}/offers/{offer}/skus/{sku}/versions/{version}`
   * — creates a new platform image with the given coordinates.
   */
  async platformImagesCreate(
    params: PlatformImageCreateParams,
    options: RequestOptions = {}
  ): Promise<PlatformImage> {
    return this.request<PlatformImage>(
      "PUT",
      this.imagePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);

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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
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
