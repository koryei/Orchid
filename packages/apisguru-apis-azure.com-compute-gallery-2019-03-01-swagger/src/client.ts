/**
 * Zero-dependency TypeScript SDK for the Azure Shared Image Gallery service
 * (`apisguru-apis-azure.com-compute-gallery-2019-03-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTIONS = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUPS = `${SUBSCRIPTIONS}/resourceGroups/{resourceGroupName}`;
const PROVIDER = `${RESOURCE_GROUPS}/providers/Microsoft.Compute/galleries`;
const SUBSCRIPTION_GALLERIES = `${SUBSCRIPTIONS}/providers/Microsoft.Compute/galleries`;
const GALLERY = `${PROVIDER}/{galleryName}`;
const GALLERY_APPLICATIONS = `${GALLERY}/applications`;
const GALLERY_APPLICATION = `${GALLERY_APPLICATIONS}/{galleryApplicationName}`;
const GALLERY_APPLICATION_VERSIONS = `${GALLERY_APPLICATION}/versions`;
const GALLERY_APPLICATION_VERSION = `${GALLERY_APPLICATION_VERSIONS}/{galleryApplicationVersionName}`;
const GALLERY_IMAGES = `${GALLERY}/images`;
const GALLERY_IMAGE = `${GALLERY_IMAGES}/{galleryImageName}`;
const GALLERY_IMAGE_VERSIONS = `${GALLERY_IMAGE}/versions`;
const GALLERY_IMAGE_VERSION = `${GALLERY_IMAGE_VERSIONS}/{galleryImageVersionName}`;

/** 100% of the operations defined in the OpenAPI document (21 operations). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SUBSCRIPTION_GALLERIES, operationId: "Galleries_List" },
  { method: "GET", path: PROVIDER, operationId: "Galleries_ListByResourceGroup" },
  { method: "DELETE", path: GALLERY, operationId: "Galleries_Delete" },
  { method: "GET", path: GALLERY, operationId: "Galleries_Get" },
  { method: "PUT", path: GALLERY, operationId: "Galleries_CreateOrUpdate" },
  { method: "GET", path: GALLERY_APPLICATIONS, operationId: "GalleryApplications_ListByGallery" },
  { method: "DELETE", path: GALLERY_APPLICATION, operationId: "GalleryApplications_Delete" },
  { method: "GET", path: GALLERY_APPLICATION, operationId: "GalleryApplications_Get" },
  { method: "PUT", path: GALLERY_APPLICATION, operationId: "GalleryApplications_CreateOrUpdate" },
  {
    method: "GET",
    path: GALLERY_APPLICATION_VERSIONS,
    operationId: "GalleryApplicationVersions_ListByGalleryApplication",
  },
  {
    method: "DELETE",
    path: GALLERY_APPLICATION_VERSION,
    operationId: "GalleryApplicationVersions_Delete",
  },
  { method: "GET", path: GALLERY_APPLICATION_VERSION, operationId: "GalleryApplicationVersions_Get" },
  {
    method: "PUT",
    path: GALLERY_APPLICATION_VERSION,
    operationId: "GalleryApplicationVersions_CreateOrUpdate",
  },
  { method: "GET", path: GALLERY_IMAGES, operationId: "GalleryImages_ListByGallery" },
  { method: "DELETE", path: GALLERY_IMAGE, operationId: "GalleryImages_Delete" },
  { method: "GET", path: GALLERY_IMAGE, operationId: "GalleryImages_Get" },
  { method: "PUT", path: GALLERY_IMAGE, operationId: "GalleryImages_CreateOrUpdate" },
  {
    method: "GET",
    path: GALLERY_IMAGE_VERSIONS,
    operationId: "GalleryImageVersions_ListByGalleryImage",
  },
  { method: "DELETE", path: GALLERY_IMAGE_VERSION, operationId: "GalleryImageVersions_Delete" },
  { method: "GET", path: GALLERY_IMAGE_VERSION, operationId: "GalleryImageVersions_Get" },
  { method: "PUT", path: GALLERY_IMAGE_VERSION, operationId: "GalleryImageVersions_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters shared by every gallery operation. */
export interface ScopeParams {
  subscriptionId: string;
  resourceGroupName: string;
}

/** Path parameters addressing one gallery. */
export interface GalleryParams extends ScopeParams {
  galleryName: string;
}

/** Path parameters addressing one gallery Application Definition. */
export interface GalleryApplicationParams extends GalleryParams {
  galleryApplicationName: string;
}

/** Path parameters addressing one gallery Application Version. */
export interface GalleryApplicationVersionParams extends GalleryApplicationParams {
  galleryApplicationVersionName: string;
}

/** Path parameters addressing one gallery Image Definition. */
export interface GalleryImageParams extends GalleryParams {
  galleryImageName: string;
}

/** Path parameters addressing one gallery Image Version. */
export interface GalleryImageVersionParams extends GalleryImageParams {
  galleryImageVersionName: string;
}

/** The Resource model definition shared by every gallery resource. */
export interface Resource {
  readonly id?: string;
  location: string;
  readonly name?: string;
  tags?: Record<string, string>;
  readonly type?: string;
}

/** Describes the gallery unique name. */
export interface GalleryIdentifier {
  readonly uniqueName?: string;
}

/** Describes the properties of a Shared Image Gallery. */
export interface GalleryProperties {
  description?: string;
  identifier?: GalleryIdentifier;
  readonly provisioningState?: string;
}

/** Specifies information about the Shared Image Gallery. */
export interface Gallery extends Resource {
  properties?: GalleryProperties;
}

/** The List Galleries operation response. */
export interface GalleryList {
  nextLink?: string;
  value?: Gallery[];
}

/** Describes the properties of a gallery Application Definition. */
export interface GalleryApplicationProperties {
  description?: string;
  endOfLifeDate?: string;
  eula?: string;
  privacyStatementUri?: string;
  releaseNoteUri?: string;
  supportedOSType?: "Windows" | "Linux";
}

/** Specifies information about the gallery Application Definition. */
export interface GalleryApplication extends Resource {
  properties?: GalleryApplicationProperties;
}

/** The List Gallery Applications operation response. */
export interface GalleryApplicationList {
  nextLink?: string;
  value?: GalleryApplication[];
}

/** Describes the target region information. */
export interface TargetRegion {
  name?: string;
  regionalReplicaCount?: number;
  storageAccountType?: "Standard_LRS" | "Standard_ZRS";
}

/** Describes the basic gallery artifact publishing profile. */
export interface GalleryArtifactPublishingProfileBase {
  endOfLifeDate?: string;
  excludeFromLatest?: boolean;
  readonly publishedDate?: string;
  replicaCount?: number;
  storageAccountType?: "Standard_LRS" | "Standard_ZRS";
  targetRegions?: TargetRegion[];
}

/** The source image from which the Application Version is going to be created. */
export interface UserArtifactSource {
  fileName?: string;
  mediaLink?: string;
}

/** The publishing profile of a gallery Application Version. */
export interface GalleryApplicationVersionPublishingProfile
  extends GalleryArtifactPublishingProfileBase {
  contentType?: string;
  enableHealthCheck?: boolean;
  source?: UserArtifactSource;
}

/** The regional replication status. */
export interface RegionalReplicationStatus {
  readonly details?: string;
  readonly progress?: number;
  readonly region?: string;
  readonly state?: "Unknown" | "Replicating" | "Completed" | "Failed";
}

/** The replication status of a gallery artifact. */
export interface ReplicationStatus {
  readonly aggregatedState?: "Unknown" | "InProgress" | "Completed" | "Failed";
  readonly summary?: RegionalReplicationStatus[];
}

/** Describes the properties of a gallery Application Version. */
export interface GalleryApplicationVersionProperties {
  readonly provisioningState?: string;
  publishingProfile?: GalleryApplicationVersionPublishingProfile;
  replicationStatus?: ReplicationStatus;
}

/** Specifies information about the gallery Application Version. */
export interface GalleryApplicationVersion extends Resource {
  properties?: GalleryApplicationVersionProperties;
}

/** The List Gallery Application versions operation response. */
export interface GalleryApplicationVersionList {
  nextLink?: string;
  value?: GalleryApplicationVersion[];
}

/** This is the gallery Image Definition identifier. */
export interface GalleryImageIdentifier {
  offer?: string;
  publisher?: string;
  sku?: string;
}

/** Describes the disallowed disk types. */
export interface Disallowed {
  diskTypes?: string[];
}

/** Describes the gallery Image Definition purchase plan. */
export interface ImagePurchasePlan {
  name?: string;
  product?: string;
  publisher?: string;
}

/** Describes the resource range. */
export interface ResourceRange {
  max?: number;
  min?: number;
}

/** The recommended machine configuration for an Image Definition. */
export interface RecommendedMachineConfiguration {
  memory?: ResourceRange;
  vCPUs?: ResourceRange;
}

/** Describes the properties of a gallery Image Definition. */
export interface GalleryImageProperties {
  description?: string;
  disallowed?: Disallowed;
  endOfLifeDate?: string;
  eula?: string;
  identifier?: GalleryImageIdentifier;
  osState?: "Generalized" | "Specialized";
  osType?: "Windows" | "Linux";
  privacyStatementUri?: string;
  readonly provisioningState?: string;
  purchasePlan?: ImagePurchasePlan;
  recommended?: RecommendedMachineConfiguration;
  releaseNoteUri?: string;
}

/** Specifies information about the gallery Image Definition. */
export interface GalleryImage extends Resource {
  properties?: GalleryImageProperties;
}

/** The List Gallery Images operation response. */
export interface GalleryImageList {
  nextLink?: string;
  value?: GalleryImage[];
}

/** The managed artifact. */
export interface ManagedArtifact {
  id?: string;
}

/** The source image from which the Image Version is going to be created. */
export interface GalleryArtifactSource {
  managedImage?: ManagedArtifact;
}

/** This is the disk image base class. */
export interface GalleryDiskImage {
  readonly hostCaching?: "None" | "ReadOnly" | "ReadWrite";
  readonly sizeInGB?: number;
}

/** This is the OS disk image. */
export type GalleryOSDiskImage = GalleryDiskImage;

/** This is the data disk image. */
export interface GalleryDataDiskImage extends GalleryDiskImage {
  readonly lun?: number;
}

/** The storage profile of a Gallery Image Version. */
export interface GalleryImageVersionStorageProfile {
  readonly dataDiskImages?: GalleryDataDiskImage[];
  osDiskImage?: GalleryOSDiskImage;
}

/** The publishing profile of a gallery Image Version. */
export interface GalleryImageVersionPublishingProfile extends GalleryArtifactPublishingProfileBase {
  source?: GalleryArtifactSource;
}

/** Describes the properties of a gallery Image Version. */
export interface GalleryImageVersionProperties {
  readonly provisioningState?: string;
  publishingProfile?: GalleryImageVersionPublishingProfile;
  replicationStatus?: ReplicationStatus;
  storageProfile?: GalleryImageVersionStorageProfile;
}

/** Specifies information about the gallery Image Version. */
export interface GalleryImageVersion extends Resource {
  properties?: GalleryImageVersionProperties;
}

/** The List Gallery Image version operation response. */
export interface GalleryImageVersionList {
  nextLink?: string;
  value?: GalleryImageVersion[];
}

/** Api error details. */
export interface ApiErrorBase {
  code?: string;
  message?: string;
  target?: string;
}

/** Inner error details. */
export interface InnerError {
  errordetail?: string;
  exceptiontype?: string;
}

/** Api error. */
export interface ApiErrorDetail {
  code?: string;
  details?: ApiErrorBase[];
  innererror?: InnerError;
  message?: string;
  target?: string;
}

/** An error response from the Gallery service. */
export interface CloudError {
  error?: ApiErrorDetail;
}

/** Per-call options shared by every operation. */
export interface CallOptions {
  /** Cancels the request when aborted. */
  signal?: AbortSignal;
  /** Client API version query parameter. */
  apiVersion?: string;
}

/** Per-call options for the get-version operations. */
export interface GetVersionOptions extends CallOptions {
  /** `$expand=ReplicationStatus` to include replication status. */
  expand?: "ReplicationStatus";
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

/** Error thrown for non-2xx responses or malformed payloads. */
export class HttpError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-03-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (trimmed === "." || trimmed === ".." || trimmed.includes("/") || trimmed.includes("\\")) {
    throw new Error(`Invalid path parameter: ${value}`);
  }
  return encodeURIComponent(trimmed);
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const raw = params[name];
    if (raw === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeSegment(raw);
  });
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
      throw new HttpError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function scope(params: ScopeParams): Record<string, string> {
  return { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName };
}

function gallery(params: GalleryParams): Record<string, string> {
  return { ...scope(params), galleryName: params.galleryName };
}

function galleryApplication(params: GalleryApplicationParams): Record<string, string> {
  return { ...gallery(params), galleryApplicationName: params.galleryApplicationName };
}

function galleryApplicationVersion(
  params: GalleryApplicationVersionParams
): Record<string, string> {
  return {
    ...galleryApplication(params),
    galleryApplicationVersionName: params.galleryApplicationVersionName,
  };
}

function galleryImage(params: GalleryImageParams): Record<string, string> {
  return { ...gallery(params), galleryImageName: params.galleryImageName };
}

function galleryImageVersion(params: GalleryImageVersionParams): Record<string, string> {
  return { ...galleryImage(params), galleryImageVersionName: params.galleryImageVersionName };
}

/**
 * Typed client for the Azure Shared Image Gallery service.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const galleries = await client.galleriesList({ subscriptionId, resourceGroupName });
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/galleries` */
  async galleriesList(params: ScopeParams & CallOptions): Promise<GalleryList> {
    return this.request<GalleryList>("GET", SUBSCRIPTION_GALLERIES, scope(params), {}, undefined, params);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries` */
  async galleriesListByResourceGroup(params: ScopeParams & CallOptions): Promise<GalleryList> {
    return this.request<GalleryList>("GET", PROVIDER, scope(params), {}, undefined, params);
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}` */
  async galleriesDelete(params: GalleryParams & CallOptions): Promise<void> {
    return this.request<void>("DELETE", GALLERY, gallery(params), {}, undefined, params);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}` */
  async galleriesGet(params: GalleryParams & CallOptions): Promise<Gallery> {
    return this.request<Gallery>("GET", GALLERY, gallery(params), {}, undefined, params);
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}` */
  async galleriesCreateOrUpdate(params: GalleryParams & CallOptions, body: Gallery): Promise<Gallery> {
    return this.request<Gallery>("PUT", GALLERY, gallery(params), {}, body, params);
  }

  /** `GET .../galleries/{galleryName}/applications` */
  async galleryApplicationsListByGallery(
    params: GalleryParams & CallOptions
  ): Promise<GalleryApplicationList> {
    return this.request<GalleryApplicationList>(
      "GET",
      GALLERY_APPLICATIONS,
      gallery(params),
      {},
      undefined,
      params
    );
  }

  /** `DELETE .../galleries/{galleryName}/applications/{galleryApplicationName}` */
  async galleryApplicationsDelete(params: GalleryApplicationParams & CallOptions): Promise<void> {
    return this.request<void>(
      "DELETE",
      GALLERY_APPLICATION,
      galleryApplication(params),
      {},
      undefined,
      params
    );
  }

  /** `GET .../galleries/{galleryName}/applications/{galleryApplicationName}` */
  async galleryApplicationsGet(
    params: GalleryApplicationParams & CallOptions
  ): Promise<GalleryApplication> {
    return this.request<GalleryApplication>(
      "GET",
      GALLERY_APPLICATION,
      galleryApplication(params),
      {},
      undefined,
      params
    );
  }

  /** `PUT .../galleries/{galleryName}/applications/{galleryApplicationName}` */
  async galleryApplicationsCreateOrUpdate(
    params: GalleryApplicationParams & CallOptions,
    body: GalleryApplication
  ): Promise<GalleryApplication> {
    return this.request<GalleryApplication>(
      "PUT",
      GALLERY_APPLICATION,
      galleryApplication(params),
      {},
      body,
      params
    );
  }

  /** `GET .../applications/{galleryApplicationName}/versions` */
  async galleryApplicationVersionsListByGalleryApplication(
    params: GalleryApplicationParams & CallOptions
  ): Promise<GalleryApplicationVersionList> {
    return this.request<GalleryApplicationVersionList>(
      "GET",
      GALLERY_APPLICATION_VERSIONS,
      galleryApplication(params),
      {},
      undefined,
      params
    );
  }

  /** `DELETE .../applications/{galleryApplicationName}/versions/{galleryApplicationVersionName}` */
  async galleryApplicationVersionsDelete(
    params: GalleryApplicationVersionParams & CallOptions
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      GALLERY_APPLICATION_VERSION,
      galleryApplicationVersion(params),
      {},
      undefined,
      params
    );
  }

  /** `GET .../applications/{galleryApplicationName}/versions/{galleryApplicationVersionName}` */
  async galleryApplicationVersionsGet(
    params: GalleryApplicationVersionParams & GetVersionOptions
  ): Promise<GalleryApplicationVersion> {
    return this.request<GalleryApplicationVersion>(
      "GET",
      GALLERY_APPLICATION_VERSION,
      galleryApplicationVersion(params),
      { $expand: params.expand },
      undefined,
      params
    );
  }

  /** `PUT .../applications/{galleryApplicationName}/versions/{galleryApplicationVersionName}` */
  async galleryApplicationVersionsCreateOrUpdate(
    params: GalleryApplicationVersionParams & CallOptions,
    body: GalleryApplicationVersion
  ): Promise<GalleryApplicationVersion> {
    return this.request<GalleryApplicationVersion>(
      "PUT",
      GALLERY_APPLICATION_VERSION,
      galleryApplicationVersion(params),
      {},
      body,
      params
    );
  }

  /** `GET .../galleries/{galleryName}/images` */
  async galleryImagesListByGallery(params: GalleryParams & CallOptions): Promise<GalleryImageList> {
    return this.request<GalleryImageList>("GET", GALLERY_IMAGES, gallery(params), {}, undefined, params);
  }

  /** `DELETE .../galleries/{galleryName}/images/{galleryImageName}` */
  async galleryImagesDelete(params: GalleryImageParams & CallOptions): Promise<void> {
    return this.request<void>("DELETE", GALLERY_IMAGE, galleryImage(params), {}, undefined, params);
  }

  /** `GET .../galleries/{galleryName}/images/{galleryImageName}` */
  async galleryImagesGet(params: GalleryImageParams & CallOptions): Promise<GalleryImage> {
    return this.request<GalleryImage>("GET", GALLERY_IMAGE, galleryImage(params), {}, undefined, params);
  }

  /** `PUT .../galleries/{galleryName}/images/{galleryImageName}` */
  async galleryImagesCreateOrUpdate(
    params: GalleryImageParams & CallOptions,
    body: GalleryImage
  ): Promise<GalleryImage> {
    return this.request<GalleryImage>("PUT", GALLERY_IMAGE, galleryImage(params), {}, body, params);
  }

  /** `GET .../images/{galleryImageName}/versions` */
  async galleryImageVersionsListByGalleryImage(
    params: GalleryImageParams & CallOptions
  ): Promise<GalleryImageVersionList> {
    return this.request<GalleryImageVersionList>(
      "GET",
      GALLERY_IMAGE_VERSIONS,
      galleryImage(params),
      {},
      undefined,
      params
    );
  }

  /** `DELETE .../images/{galleryImageName}/versions/{galleryImageVersionName}` */
  async galleryImageVersionsDelete(params: GalleryImageVersionParams & CallOptions): Promise<void> {
    return this.request<void>(
      "DELETE",
      GALLERY_IMAGE_VERSION,
      galleryImageVersion(params),
      {},
      undefined,
      params
    );
  }

  /** `GET .../images/{galleryImageName}/versions/{galleryImageVersionName}` */
  async galleryImageVersionsGet(
    params: GalleryImageVersionParams & GetVersionOptions
  ): Promise<GalleryImageVersion> {
    return this.request<GalleryImageVersion>(
      "GET",
      GALLERY_IMAGE_VERSION,
      galleryImageVersion(params),
      { $expand: params.expand },
      undefined,
      params
    );
  }

  /** `PUT .../images/{galleryImageName}/versions/{galleryImageVersionName}` */
  async galleryImageVersionsCreateOrUpdate(
    params: GalleryImageVersionParams & CallOptions,
    body: GalleryImageVersion
  ): Promise<GalleryImageVersion> {
    return this.request<GalleryImageVersion>(
      "PUT",
      GALLERY_IMAGE_VERSION,
      galleryImageVersion(params),
      {},
      body,
      params
    );
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: CallOptions
  ): Promise<T> {
    const path = fillPath(pathTemplate, pathParams);
    const url = this.buildUrl(path, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });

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
        throw new HttpError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof HttpError) {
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
