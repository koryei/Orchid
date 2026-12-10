/**
 * Zero-dependency TypeScript SDK for the Azure Shared Image Gallery service
 * (`apisguru-apis-azure.com-compute-gallery-2018-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const GALLERIES_BY_SUBSCRIPTION = "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/galleries";
const GALLERIES_BY_RESOURCE_GROUP =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries";
const GALLERY = `${GALLERIES_BY_RESOURCE_GROUP}/{galleryName}`;
const GALLERY_IMAGES = `${GALLERY}/images`;
const GALLERY_IMAGE = `${GALLERY_IMAGES}/{galleryImageName}`;
const GALLERY_IMAGE_VERSIONS = `${GALLERY_IMAGE}/versions`;
const GALLERY_IMAGE_VERSION = `${GALLERY_IMAGE_VERSIONS}/{galleryImageVersionName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: GALLERIES_BY_SUBSCRIPTION, operationId: "Galleries_List" },
  { method: "GET", path: GALLERIES_BY_RESOURCE_GROUP, operationId: "Galleries_ListByResourceGroup" },
  { method: "DELETE", path: GALLERY, operationId: "Galleries_Delete" },
  { method: "GET", path: GALLERY, operationId: "Galleries_Get" },
  { method: "PUT", path: GALLERY, operationId: "Galleries_CreateOrUpdate" },
  { method: "GET", path: GALLERY_IMAGES, operationId: "GalleryImages_ListByGallery" },
  { method: "DELETE", path: GALLERY_IMAGE, operationId: "GalleryImages_Delete" },
  { method: "GET", path: GALLERY_IMAGE, operationId: "GalleryImages_Get" },
  { method: "PUT", path: GALLERY_IMAGE, operationId: "GalleryImages_CreateOrUpdate" },
  { method: "GET", path: GALLERY_IMAGE_VERSIONS, operationId: "GalleryImageVersions_ListByGalleryImage" },
  { method: "DELETE", path: GALLERY_IMAGE_VERSION, operationId: "GalleryImageVersions_Delete" },
  { method: "GET", path: GALLERY_IMAGE_VERSION, operationId: "GalleryImageVersions_Get" },
  { method: "PUT", path: GALLERY_IMAGE_VERSION, operationId: "GalleryImageVersions_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Provisioning state reported by Azure for gallery resources. */
export type ProvisioningState = "Creating" | "Updating" | "Failed" | "Succeeded" | "Deleting" | "Migrating";

/** Common Azure resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Azure error payload returned by the `default` response. */
export interface ApiErrorBody {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: readonly ApiErrorBody[];
  readonly innererror?: { readonly exceptiontype?: string; readonly errordetail?: string };
}

/** Error envelope returned by the Gallery service. */
export interface CloudError {
  readonly error?: ApiErrorBody;
}

/** Unique, Azure-generated gallery name. */
export interface GalleryIdentifier {
  readonly uniqueName?: string;
}

/** Properties of a Shared Image Gallery. */
export interface GalleryProperties {
  readonly description?: string;
  readonly identifier?: GalleryIdentifier;
  readonly provisioningState?: ProvisioningState;
}

/** A Shared Image Gallery resource. */
export interface Gallery extends Resource {
  readonly properties?: GalleryProperties;
}

/** Paged gallery list response. */
export interface GalleryList {
  readonly value: readonly Gallery[];
  readonly nextLink?: string;
}

/** Disallowed disk configuration of a gallery image definition. */
export interface Disallowed {
  readonly diskTypes?: readonly string[];
}

/** Gallery image definition identifier (publisher/offer/sku triple). */
export interface GalleryImageIdentifier {
  readonly offer: string;
  readonly publisher: string;
  readonly sku: string;
}

/** Marketplace purchase plan of a gallery image definition. */
export interface ImagePurchasePlan {
  readonly name?: string;
  readonly product?: string;
  readonly publisher?: string;
}

/** Inclusive range of a recommended machine resource. */
export interface ResourceRange {
  readonly max?: number;
  readonly min?: number;
}

/** Recommended machine configuration for a gallery image definition. */
export interface RecommendedMachineConfiguration {
  readonly memory?: ResourceRange;
  readonly vCPUs?: ResourceRange;
}

/** Properties of a gallery image definition. */
export interface GalleryImageProperties {
  readonly description?: string;
  readonly disallowed?: Disallowed;
  readonly endOfLifeDate?: string;
  readonly eula?: string;
  readonly identifier?: GalleryImageIdentifier;
  readonly osState?: "Generalized" | "Specialized";
  readonly osType?: "Windows" | "Linux";
  readonly privacyStatementUri?: string;
  readonly provisioningState?: ProvisioningState;
  readonly purchasePlan?: ImagePurchasePlan;
  readonly recommended?: RecommendedMachineConfiguration;
  readonly releaseNoteUri?: string;
}

/** A gallery image definition. */
export interface GalleryImage extends Resource {
  readonly properties?: GalleryImageProperties;
}

/** Paged gallery image list response. */
export interface GalleryImageList {
  readonly value: readonly GalleryImage[];
  readonly nextLink?: string;
}

/** Managed artifact source of an image version. */
export interface ManagedArtifact {
  readonly id: string;
}

/** Source image of a gallery image version. */
export interface GalleryArtifactSource {
  readonly managedImage: ManagedArtifact;
}

/** Target region of a gallery image version replication. */
export interface TargetRegion {
  readonly name: string;
  readonly regionalReplicaCount?: number;
}

/** Base publishing profile of a gallery artifact. */
export interface GalleryArtifactPublishingProfileBase {
  readonly source: GalleryArtifactSource;
  readonly targetRegions?: readonly TargetRegion[];
}

/** Publishing profile of a gallery image version. */
export interface GalleryImageVersionPublishingProfile extends GalleryArtifactPublishingProfileBase {
  readonly endOfLifeDate?: string;
  readonly excludeFromLatest?: boolean;
  readonly publishedDate?: string;
  readonly replicaCount?: number;
}

/** Disk image base class. */
export interface GalleryDiskImage {
  readonly hostCaching?: "None" | "ReadOnly" | "ReadWrite";
  readonly sizeInGB?: number;
}

/** OS disk image of a gallery image version. */
export interface GalleryOSDiskImage extends GalleryDiskImage {
  readonly hostCaching?: "None" | "ReadOnly" | "ReadWrite";
}

/** Data disk image of a gallery image version. */
export interface GalleryDataDiskImage extends GalleryDiskImage {
  readonly lun?: number;
}

/** Storage profile of a gallery image version. */
export interface GalleryImageVersionStorageProfile {
  readonly dataDiskImages?: readonly GalleryDataDiskImage[];
  readonly osDiskImage?: GalleryOSDiskImage;
}

/** Regional replication status. */
export interface RegionalReplicationStatus {
  readonly details?: string;
  readonly progress?: number;
  readonly region?: string;
  readonly state?: "Unknown" | "Replicating" | "Completed" | "Failed";
}

/** Replication status of a gallery image version. */
export interface ReplicationStatus {
  readonly aggregatedState?: "Unknown" | "InProgress" | "Completed" | "Failed";
  readonly summary?: readonly RegionalReplicationStatus[];
}

/** Properties of a gallery image version. */
export interface GalleryImageVersionProperties {
  readonly provisioningState?: ProvisioningState;
  readonly publishingProfile: GalleryImageVersionPublishingProfile;
  readonly replicationStatus?: ReplicationStatus;
  readonly storageProfile?: GalleryImageVersionStorageProfile;
}

/** A gallery image version. */
export interface GalleryImageVersion extends Resource {
  readonly properties?: GalleryImageVersionProperties;
}

/** Paged gallery image version list response. */
export interface GalleryImageVersionList {
  readonly value: readonly GalleryImageVersion[];
  readonly nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-06-01`. */
  apiVersion?: string;
  /** Default subscription id used when a call omits it. */
  subscriptionId?: string;
  /** Static OAuth2 bearer token sent as `Authorization`. */
  token?: string;
  /** Async bearer token provider (called per request when `token` is absent). */
  getToken?: () => string | Promise<string>;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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

/** Scope of a subscription-wide call. */
export interface SubscriptionScope {
  subscriptionId?: string;
}

/** Scope of a resource-group call. */
export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

/** Scope of a gallery call. */
export interface GalleryScope extends ResourceGroupScope {
  galleryName: string;
}

/** Scope of a gallery image call. */
export interface GalleryImageScope extends GalleryScope {
  galleryImageName: string;
}

/** Scope of a gallery image version call. */
export interface GalleryImageVersionScope extends GalleryImageScope {
  galleryImageVersionName: string;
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
const DEFAULT_API_VERSION = "2018-06-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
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
 * Typed client for the Azure Shared Image Gallery service.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, token });
 * const galleries = await client.listGalleries();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly token: string | undefined;
  private readonly getToken: (() => string | Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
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
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/galleries` */
  async listGalleries(params: SubscriptionScope = {}, options: RequestOptions = {}): Promise<GalleryList> {
    return this.request<GalleryList>("GET", this.path(GALLERIES_BY_SUBSCRIPTION, params), undefined, {}, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries` */
  async listGalleriesByResourceGroup(
    params: ResourceGroupScope,
    options: RequestOptions = {}
  ): Promise<GalleryList> {
    return this.request<GalleryList>("GET", this.path(GALLERIES_BY_RESOURCE_GROUP, params), undefined, {}, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}` */
  async getGallery(params: GalleryScope, options: RequestOptions = {}): Promise<Gallery> {
    return this.request<Gallery>("GET", this.path(GALLERY, params), undefined, {}, options);
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}` */
  async createOrUpdateGallery(
    params: GalleryScope & { body: Gallery },
    options: RequestOptions = {}
  ): Promise<Gallery> {
    return this.request<Gallery>("PUT", this.path(GALLERY, params), params.body, {}, options);
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}` */
  async deleteGallery(params: GalleryScope, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", this.path(GALLERY, params), undefined, {}, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}/images` */
  async listGalleryImages(params: GalleryScope, options: RequestOptions = {}): Promise<GalleryImageList> {
    return this.request<GalleryImageList>("GET", this.path(GALLERY_IMAGES, params), undefined, {}, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}/images/{galleryImageName}` */
  async getGalleryImage(params: GalleryImageScope, options: RequestOptions = {}): Promise<GalleryImage> {
    return this.request<GalleryImage>("GET", this.path(GALLERY_IMAGE, params), undefined, {}, options);
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}/images/{galleryImageName}` */
  async createOrUpdateGalleryImage(
    params: GalleryImageScope & { body: GalleryImage },
    options: RequestOptions = {}
  ): Promise<GalleryImage> {
    return this.request<GalleryImage>("PUT", this.path(GALLERY_IMAGE, params), params.body, {}, options);
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}/images/{galleryImageName}` */
  async deleteGalleryImage(params: GalleryImageScope, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", this.path(GALLERY_IMAGE, params), undefined, {}, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}/images/{galleryImageName}/versions` */
  async listGalleryImageVersions(
    params: GalleryImageScope,
    options: RequestOptions = {}
  ): Promise<GalleryImageVersionList> {
    return this.request<GalleryImageVersionList>(
      "GET",
      this.path(GALLERY_IMAGE_VERSIONS, params),
      undefined,
      {},
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}/images/{galleryImageName}/versions/{galleryImageVersionName}` */
  async getGalleryImageVersion(
    params: GalleryImageVersionScope & { expand?: "ReplicationStatus" },
    options: RequestOptions = {}
  ): Promise<GalleryImageVersion> {
    return this.request<GalleryImageVersion>(
      "GET",
      this.path(GALLERY_IMAGE_VERSION, params),
      undefined,
      { "$expand": params.expand },
      options
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}/images/{galleryImageName}/versions/{galleryImageVersionName}` */
  async createOrUpdateGalleryImageVersion(
    params: GalleryImageVersionScope & { body: GalleryImageVersion },
    options: RequestOptions = {}
  ): Promise<GalleryImageVersion> {
    return this.request<GalleryImageVersion>(
      "PUT",
      this.path(GALLERY_IMAGE_VERSION, params),
      params.body,
      {},
      options
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}/images/{galleryImageName}/versions/{galleryImageVersionName}` */
  async deleteGalleryImageVersion(params: GalleryImageVersionScope, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", this.path(GALLERY_IMAGE_VERSION, params), undefined, {}, options);
  }

  private path(template: string, params: SubscriptionScope & Partial<GalleryImageVersionScope>): string {
    const subscriptionId = params.subscriptionId ?? this.subscriptionId;
    if (subscriptionId === undefined || subscriptionId.length === 0) {
      throw new Error("subscriptionId is required");
    }
    const values: Record<string, string> = { subscriptionId };
    if (params.resourceGroupName !== undefined) values.resourceGroupName = params.resourceGroupName;
    if (params.galleryName !== undefined) values.galleryName = params.galleryName;
    if (params.galleryImageName !== undefined) values.galleryImageName = params.galleryImageName;
    if (params.galleryImageVersionName !== undefined) {
      values.galleryImageVersionName = params.galleryImageVersionName;
    }
    return fillPath(template, values);
  }

  private async authHeaders(): Promise<Headers> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    const token = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (token !== undefined && token.length > 0) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
    }
    return headers;
  }

  private async request<T>(
    method: string,
    path: string,
    body: unknown,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
    const headers = await this.authHeaders();
    let payload: string | undefined;
    if (body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(body);
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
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
