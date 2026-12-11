/**
 * Zero-dependency TypeScript SDK for the Azure Shared Image Gallery service
 * (`apisguru-apis-azure.com-compute-gallery-2019-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every untrusted value (path parameter, header, query entry, JSON body) passes
 * through the hardening guards in `./guards` before it reaches the network.
 */
import {
  GuardError,
  redactSecrets,
  safeBaseUrl,
  safeHeaderName,
  safeHeaderValue,
  safeJsonBody,
  safePathParam,
  safeQueryEntry,
} from "./guards";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

const SUB_GALLERIES = "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/galleries";
const RG_GALLERIES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries";
const GALLERY = `${RG_GALLERIES}/{galleryName}`;
const APPLICATIONS = `${GALLERY}/applications`;
const APPLICATION = `${APPLICATIONS}/{galleryApplicationName}`;
const APPLICATION_VERSIONS = `${APPLICATION}/versions`;
const APPLICATION_VERSION = `${APPLICATION_VERSIONS}/{galleryApplicationVersionName}`;
const IMAGES = `${GALLERY}/images`;
const IMAGE = `${IMAGES}/{galleryImageName}`;
const IMAGE_VERSIONS = `${IMAGE}/versions`;
const IMAGE_VERSION = `${IMAGE_VERSIONS}/{galleryImageVersionName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SUB_GALLERIES, operationId: "Galleries_List" },
  { method: "GET", path: RG_GALLERIES, operationId: "Galleries_ListByResourceGroup" },
  { method: "DELETE", path: GALLERY, operationId: "Galleries_Delete" },
  { method: "GET", path: GALLERY, operationId: "Galleries_Get" },
  { method: "PATCH", path: GALLERY, operationId: "Galleries_Update" },
  { method: "PUT", path: GALLERY, operationId: "Galleries_CreateOrUpdate" },
  { method: "GET", path: APPLICATIONS, operationId: "GalleryApplications_ListByGallery" },
  { method: "DELETE", path: APPLICATION, operationId: "GalleryApplications_Delete" },
  { method: "GET", path: APPLICATION, operationId: "GalleryApplications_Get" },
  { method: "PATCH", path: APPLICATION, operationId: "GalleryApplications_Update" },
  { method: "PUT", path: APPLICATION, operationId: "GalleryApplications_CreateOrUpdate" },
  { method: "GET", path: APPLICATION_VERSIONS, operationId: "GalleryApplicationVersions_ListByGalleryApplication" },
  { method: "DELETE", path: APPLICATION_VERSION, operationId: "GalleryApplicationVersions_Delete" },
  { method: "GET", path: APPLICATION_VERSION, operationId: "GalleryApplicationVersions_Get" },
  { method: "PATCH", path: APPLICATION_VERSION, operationId: "GalleryApplicationVersions_Update" },
  { method: "PUT", path: APPLICATION_VERSION, operationId: "GalleryApplicationVersions_CreateOrUpdate" },
  { method: "GET", path: IMAGES, operationId: "GalleryImages_ListByGallery" },
  { method: "DELETE", path: IMAGE, operationId: "GalleryImages_Delete" },
  { method: "GET", path: IMAGE, operationId: "GalleryImages_Get" },
  { method: "PATCH", path: IMAGE, operationId: "GalleryImages_Update" },
  { method: "PUT", path: IMAGE, operationId: "GalleryImages_CreateOrUpdate" },
  { method: "GET", path: IMAGE_VERSIONS, operationId: "GalleryImageVersions_ListByGalleryImage" },
  { method: "DELETE", path: IMAGE_VERSION, operationId: "GalleryImageVersions_Delete" },
  { method: "GET", path: IMAGE_VERSION, operationId: "GalleryImageVersions_Get" },
  { method: "PATCH", path: IMAGE_VERSION, operationId: "GalleryImageVersions_Update" },
  { method: "PUT", path: IMAGE_VERSION, operationId: "GalleryImageVersions_CreateOrUpdate" },
];

/** Provisioning state reported by the gallery resources. */
export type ProvisioningState = "Creating" | "Updating" | "Failed" | "Succeeded" | "Deleting" | "Migrating";

/** Storage account type used to store a gallery artifact. */
export type StorageAccountType = "Standard_LRS" | "Standard_ZRS";

/** Operating system supported by a gallery artifact. */
export type OperatingSystemType = "Windows" | "Linux";

/** Unique name that Azure generates for a Shared Image Gallery. */
export interface GalleryIdentifier {
  readonly uniqueName?: string;
}

/** Properties of a Shared Image Gallery. */
export interface GalleryProperties {
  readonly description?: string;
  readonly identifier?: GalleryIdentifier;
  readonly provisioningState?: ProvisioningState;
}

/** Common ARM resource envelope fields. */
export interface ResourceEnvelope {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** A Shared Image Gallery. */
export interface Gallery extends ResourceEnvelope {
  readonly properties?: GalleryProperties;
}

/** The updatable fields of a Shared Image Gallery. */
export interface GalleryUpdate extends ResourceEnvelope {
  readonly properties?: GalleryProperties;
}

/** The List Galleries operation response. */
export interface GalleryList {
  readonly nextLink?: string;
  readonly value: readonly Gallery[];
}

/** Describes the properties of a gallery Application Definition. */
export interface GalleryApplicationProperties {
  readonly description?: string;
  readonly endOfLifeDate?: string;
  readonly eula?: string;
  readonly privacyStatementUri?: string;
  readonly releaseNoteUri?: string;
  readonly supportedOSType?: OperatingSystemType;
}

/** A gallery Application Definition. */
export interface GalleryApplication extends ResourceEnvelope {
  readonly properties?: GalleryApplicationProperties;
}

/** The updatable fields of a gallery Application Definition. */
export interface GalleryApplicationUpdate extends ResourceEnvelope {
  readonly properties?: GalleryApplicationProperties;
}

/** The List Gallery Applications operation response. */
export interface GalleryApplicationList {
  readonly nextLink?: string;
  readonly value: readonly GalleryApplication[];
}

/** The source artifact of a gallery Application Version. */
export interface UserArtifactSource {
  readonly fileName: string;
  readonly mediaLink: string;
}

/** Describes a target region for replication. */
export interface TargetRegion {
  readonly name: string;
  readonly regionalReplicaCount?: number;
  readonly storageAccountType?: StorageAccountType;
}

/** Basic gallery artifact publishing profile. */
export interface GalleryArtifactPublishingProfileBase {
  readonly endOfLifeDate?: string;
  readonly excludeFromLatest?: boolean;
  readonly publishedDate?: string;
  readonly replicaCount?: number;
  readonly storageAccountType?: StorageAccountType;
  readonly targetRegions?: readonly TargetRegion[];
}

/** Publishing profile of a gallery Application Version. */
export interface GalleryApplicationVersionPublishingProfile extends GalleryArtifactPublishingProfileBase {
  readonly contentType?: string;
  readonly enableHealthCheck?: boolean;
  readonly source?: UserArtifactSource;
}

/** Regional replication status of a gallery artifact. */
export interface RegionalReplicationStatus {
  readonly details?: string;
  readonly progress?: number;
  readonly region?: string;
  readonly state?: string;
}

/** Replication status of a gallery artifact. */
export interface ReplicationStatus {
  readonly aggregatedState?: string;
  readonly summary?: readonly RegionalReplicationStatus[];
}

/** Properties of a gallery Application Version. */
export interface GalleryApplicationVersionProperties {
  readonly provisioningState?: ProvisioningState;
  readonly publishingProfile?: GalleryApplicationVersionPublishingProfile;
  readonly replicationStatus?: ReplicationStatus;
}

/** A gallery Application Version. */
export interface GalleryApplicationVersion extends ResourceEnvelope {
  readonly properties?: GalleryApplicationVersionProperties;
}

/** The updatable fields of a gallery Application Version. */
export interface GalleryApplicationVersionUpdate extends ResourceEnvelope {
  readonly properties?: GalleryApplicationVersionProperties;
}

/** The List Gallery Application Versions operation response. */
export interface GalleryApplicationVersionList {
  readonly nextLink?: string;
  readonly value: readonly GalleryApplicationVersion[];
}

/** Source of a gallery artifact version (disk, snapshot or image uri). */
export interface GalleryArtifactVersionSource {
  readonly id?: string;
}

/** Base class of a gallery disk image. */
export interface GalleryDiskImage {
  readonly hostCaching?: "None" | "ReadOnly" | "ReadWrite";
  readonly sizeInGB?: number;
  readonly source?: GalleryArtifactVersionSource;
}

/** A gallery data disk image. */
export interface GalleryDataDiskImage extends GalleryDiskImage {
  readonly lun: number;
}

/** The storage profile of a gallery Image Version. */
export interface GalleryImageVersionStorageProfile {
  readonly dataDiskImages?: readonly GalleryDataDiskImage[];
  readonly osDiskImage?: GalleryDiskImage;
  readonly source?: GalleryArtifactVersionSource;
}

/** Properties of a gallery Image Version. */
export interface GalleryImageVersionProperties {
  readonly provisioningState?: ProvisioningState;
  readonly publishingProfile?: GalleryArtifactPublishingProfileBase;
  readonly replicationStatus?: ReplicationStatus;
  readonly storageProfile?: GalleryImageVersionStorageProfile;
}

/** A gallery Image Version. */
export interface GalleryImageVersion extends ResourceEnvelope {
  readonly properties?: GalleryImageVersionProperties;
}

/** The updatable fields of a gallery Image Version. */
export interface GalleryImageVersionUpdate extends ResourceEnvelope {
  readonly properties?: GalleryImageVersionProperties;
}

/** The List Gallery Image Versions operation response. */
export interface GalleryImageVersionList {
  readonly nextLink?: string;
  readonly value: readonly GalleryImageVersion[];
}

/** Identifier of a gallery Image Definition. */
export interface GalleryImageIdentifier {
  readonly offer: string;
  readonly publisher: string;
  readonly sku: string;
}

/** Describes the disallowed disk types. */
export interface Disallowed {
  readonly diskTypes?: readonly string[];
}

/** Describes a resource range. */
export interface ResourceRange {
  readonly max?: number;
  readonly min?: number;
}

/** Recommended machine configuration of a gallery Image Definition. */
export interface RecommendedMachineConfiguration {
  readonly memory?: ResourceRange;
  readonly vCPUs?: ResourceRange;
}

/** Marketplace purchase plan of a gallery Image Definition. */
export interface ImagePurchasePlan {
  readonly name?: string;
  readonly product?: string;
  readonly publisher?: string;
}

/** Properties of a gallery Image Definition. */
export interface GalleryImageProperties {
  readonly description?: string;
  readonly disallowed?: Disallowed;
  readonly endOfLifeDate?: string;
  readonly eula?: string;
  readonly hyperVGeneration?: "V1" | "V2";
  readonly identifier?: GalleryImageIdentifier;
  readonly osState?: "Generalized" | "Specialized";
  readonly osType?: OperatingSystemType;
  readonly privacyStatementUri?: string;
  readonly provisioningState?: ProvisioningState;
  readonly purchasePlan?: ImagePurchasePlan;
  readonly recommended?: RecommendedMachineConfiguration;
  readonly releaseNoteUri?: string;
}

/** A gallery Image Definition. */
export interface GalleryImage extends ResourceEnvelope {
  readonly properties?: GalleryImageProperties;
}

/** The updatable fields of a gallery Image Definition. */
export interface GalleryImageUpdate extends ResourceEnvelope {
  readonly properties?: GalleryImageProperties;
}

/** The List Gallery Images operation response. */
export interface GalleryImageList {
  readonly nextLink?: string;
  readonly value: readonly GalleryImage[];
}

/** Inner error details. */
export interface InnerError {
  readonly errordetail?: string;
  readonly exceptiontype?: string;
}

/** API error details. */
export interface ApiErrorBody {
  readonly code?: string;
  readonly details?: readonly ApiErrorBody[];
  readonly innererror?: InnerError;
  readonly message?: string;
  readonly target?: string;
}

/** An error response from the Compute service. */
export interface CloudError {
  readonly error?: ApiErrorBody;
}

/** Base path parameters shared by every operation. */
export interface ApiVersionParam {
  /** Client API version, defaults to `2019-07-01`. */
  apiVersion?: string;
}

/** Subscription-scoped path parameters. */
export interface SubscriptionParams extends ApiVersionParam {
  subscriptionId: string;
}

/** Resource-group-scoped path parameters. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Gallery-scoped path parameters. */
export interface GalleryParams extends ResourceGroupParams {
  galleryName: string;
}

/** Gallery Application-scoped path parameters. */
export interface GalleryApplicationParams extends GalleryParams {
  galleryApplicationName: string;
}

/** Gallery Application Version-scoped path parameters. */
export interface GalleryApplicationVersionParams extends GalleryApplicationParams {
  galleryApplicationVersionName: string;
}

/** Gallery Image-scoped path parameters. */
export interface GalleryImageParams extends GalleryParams {
  galleryImageName: string;
}

/** Gallery Image Version-scoped path parameters. */
export interface GalleryImageVersionParams extends GalleryImageParams {
  galleryImageVersionName: string;
}

/** Options accepted by gallery Application Version reads. */
export interface GalleryApplicationVersionGetParams extends GalleryApplicationVersionParams {
  /** The expand expression to apply on the operation. */
  expand?: "ReplicationStatus";
}

/** Options accepted by gallery Image Version reads. */
export interface GalleryImageVersionGetParams extends GalleryImageVersionParams {
  /** The expand expression to apply on the operation. */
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
  /**
   * Single-flight async token source. Concurrent requests share exactly one
   * in-flight refresh, so a token race can never mint duplicate credentials.
   */
  tokenProvider?: () => Promise<string>;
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
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-07-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function galleriesPath(p: ResourceGroupParams): string {
  return (
    `/subscriptions/${safePathParam(p.subscriptionId, "subscriptionId")}` +
    `/resourceGroups/${safePathParam(p.resourceGroupName, "resourceGroupName")}` +
    "/providers/Microsoft.Compute/galleries"
  );
}

function galleryPath(p: GalleryParams): string {
  return `${galleriesPath(p)}/${safePathParam(p.galleryName, "galleryName")}`;
}

function applicationPath(p: GalleryApplicationParams): string {
  return `${galleryPath(p)}/applications/${safePathParam(p.galleryApplicationName, "galleryApplicationName")}`;
}

function applicationVersionPath(p: GalleryApplicationVersionParams): string {
  return (
    `${applicationPath(p)}/versions/` +
    safePathParam(p.galleryApplicationVersionName, "galleryApplicationVersionName")
  );
}

function imagePath(p: GalleryImageParams): string {
  return `${galleryPath(p)}/images/${safePathParam(p.galleryImageName, "galleryImageName")}`;
}

function imageVersionPath(p: GalleryImageVersionParams): string {
  return `${imagePath(p)}/versions/${safePathParam(p.galleryImageVersionName, "galleryImageVersionName")}`;
}

/**
 * Typed client for the Azure Shared Image Gallery service.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const galleries = await client.galleriesList({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private token: string | undefined;
  private pendingToken: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.tokenProvider = options.tokenProvider;
    this.token = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = safeBaseUrl(this.baseUrl);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new GuardError("UNSUPPORTED_PROTOCOL", `Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new GuardError("ORIGIN_OVERRIDE", "URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        safeQueryEntry(key, text);
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/galleries` — list galleries under a subscription. */
  async galleriesList(params: SubscriptionParams, options: RequestOptions = {}): Promise<GalleryList> {
    return this.request<GalleryList>("GET", `/subscriptions/${safePathParam(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Compute/galleries`, this.versionQuery(params), undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries` — list galleries under a resource group. */
  async galleriesListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<GalleryList> {
    return this.request<GalleryList>("GET", galleriesPath(params), this.versionQuery(params), undefined, options);
  }

  /** `GET .../galleries/{galleryName}` — retrieve a Shared Image Gallery. */
  async galleriesGet(params: GalleryParams, options: RequestOptions = {}): Promise<Gallery> {
    return this.request<Gallery>("GET", galleryPath(params), this.versionQuery(params), undefined, options);
  }

  /** `PUT .../galleries/{galleryName}` — create or update a Shared Image Gallery. */
  async galleriesCreateOrUpdate(
    params: GalleryParams,
    body: Gallery,
    options: RequestOptions = {}
  ): Promise<Gallery> {
    return this.request<Gallery>("PUT", galleryPath(params), this.versionQuery(params), body, options);
  }

  /** `PATCH .../galleries/{galleryName}` — update a Shared Image Gallery. */
  async galleriesUpdate(
    params: GalleryParams,
    body: GalleryUpdate,
    options: RequestOptions = {}
  ): Promise<Gallery> {
    return this.request<Gallery>("PATCH", galleryPath(params), this.versionQuery(params), body, options);
  }

  /** `DELETE .../galleries/{galleryName}` — delete a Shared Image Gallery. */
  async galleriesDelete(params: GalleryParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", galleryPath(params), this.versionQuery(params), undefined, options);
  }

  /** `GET .../galleries/{galleryName}/applications` — list gallery Application Definitions. */
  async galleryApplicationsList(
    params: GalleryParams,
    options: RequestOptions = {}
  ): Promise<GalleryApplicationList> {
    return this.request<GalleryApplicationList>(
      "GET",
      `${galleryPath(params)}/applications`,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../applications/{galleryApplicationName}` — retrieve a gallery Application Definition. */
  async galleryApplicationsGet(
    params: GalleryApplicationParams,
    options: RequestOptions = {}
  ): Promise<GalleryApplication> {
    return this.request<GalleryApplication>(
      "GET",
      applicationPath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `PUT .../applications/{galleryApplicationName}` — create or update a gallery Application Definition. */
  async galleryApplicationsCreateOrUpdate(
    params: GalleryApplicationParams,
    body: GalleryApplication,
    options: RequestOptions = {}
  ): Promise<GalleryApplication> {
    return this.request<GalleryApplication>(
      "PUT",
      applicationPath(params),
      this.versionQuery(params),
      body,
      options
    );
  }

  /** `PATCH .../applications/{galleryApplicationName}` — update a gallery Application Definition. */
  async galleryApplicationsUpdate(
    params: GalleryApplicationParams,
    body: GalleryApplicationUpdate,
    options: RequestOptions = {}
  ): Promise<GalleryApplication> {
    return this.request<GalleryApplication>(
      "PATCH",
      applicationPath(params),
      this.versionQuery(params),
      body,
      options
    );
  }

  /** `DELETE .../applications/{galleryApplicationName}` — delete a gallery Application Definition. */
  async galleryApplicationsDelete(
    params: GalleryApplicationParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      applicationPath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../applications/{galleryApplicationName}/versions` — list gallery Application Versions. */
  async galleryApplicationVersionsList(
    params: GalleryApplicationParams,
    options: RequestOptions = {}
  ): Promise<GalleryApplicationVersionList> {
    return this.request<GalleryApplicationVersionList>(
      "GET",
      `${applicationPath(params)}/versions`,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../versions/{galleryApplicationVersionName}` — retrieve a gallery Application Version. */
  async galleryApplicationVersionsGet(
    params: GalleryApplicationVersionGetParams,
    options: RequestOptions = {}
  ): Promise<GalleryApplicationVersion> {
    return this.request<GalleryApplicationVersion>(
      "GET",
      applicationVersionPath(params),
      this.expandQuery(params),
      undefined,
      options
    );
  }

  /** `PUT .../versions/{galleryApplicationVersionName}` — create or update a gallery Application Version. */
  async galleryApplicationVersionsCreateOrUpdate(
    params: GalleryApplicationVersionParams,
    body: GalleryApplicationVersion,
    options: RequestOptions = {}
  ): Promise<GalleryApplicationVersion> {
    return this.request<GalleryApplicationVersion>(
      "PUT",
      applicationVersionPath(params),
      this.versionQuery(params),
      body,
      options
    );
  }

  /** `PATCH .../versions/{galleryApplicationVersionName}` — update a gallery Application Version. */
  async galleryApplicationVersionsUpdate(
    params: GalleryApplicationVersionParams,
    body: GalleryApplicationVersionUpdate,
    options: RequestOptions = {}
  ): Promise<GalleryApplicationVersion> {
    return this.request<GalleryApplicationVersion>(
      "PATCH",
      applicationVersionPath(params),
      this.versionQuery(params),
      body,
      options
    );
  }

  /** `DELETE .../versions/{galleryApplicationVersionName}` — delete a gallery Application Version. */
  async galleryApplicationVersionsDelete(
    params: GalleryApplicationVersionParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      applicationVersionPath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../galleries/{galleryName}/images` — list gallery Image Definitions. */
  async galleryImagesList(params: GalleryParams, options: RequestOptions = {}): Promise<GalleryImageList> {
    return this.request<GalleryImageList>(
      "GET",
      `${galleryPath(params)}/images`,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../images/{galleryImageName}` — retrieve a gallery Image Definition. */
  async galleryImagesGet(params: GalleryImageParams, options: RequestOptions = {}): Promise<GalleryImage> {
    return this.request<GalleryImage>("GET", imagePath(params), this.versionQuery(params), undefined, options);
  }

  /** `PUT .../images/{galleryImageName}` — create or update a gallery Image Definition. */
  async galleryImagesCreateOrUpdate(
    params: GalleryImageParams,
    body: GalleryImage,
    options: RequestOptions = {}
  ): Promise<GalleryImage> {
    return this.request<GalleryImage>("PUT", imagePath(params), this.versionQuery(params), body, options);
  }

  /** `PATCH .../images/{galleryImageName}` — update a gallery Image Definition. */
  async galleryImagesUpdate(
    params: GalleryImageParams,
    body: GalleryImageUpdate,
    options: RequestOptions = {}
  ): Promise<GalleryImage> {
    return this.request<GalleryImage>("PATCH", imagePath(params), this.versionQuery(params), body, options);
  }

  /** `DELETE .../images/{galleryImageName}` — delete a gallery Image Definition. */
  async galleryImagesDelete(params: GalleryImageParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", imagePath(params), this.versionQuery(params), undefined, options);
  }

  /** `GET .../images/{galleryImageName}/versions` — list gallery Image Versions. */
  async galleryImageVersionsList(
    params: GalleryImageParams,
    options: RequestOptions = {}
  ): Promise<GalleryImageVersionList> {
    return this.request<GalleryImageVersionList>(
      "GET",
      `${imagePath(params)}/versions`,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../versions/{galleryImageVersionName}` — retrieve a gallery Image Version. */
  async galleryImageVersionsGet(
    params: GalleryImageVersionGetParams,
    options: RequestOptions = {}
  ): Promise<GalleryImageVersion> {
    return this.request<GalleryImageVersion>(
      "GET",
      imageVersionPath(params),
      this.expandQuery(params),
      undefined,
      options
    );
  }

  /** `PUT .../versions/{galleryImageVersionName}` — create or update a gallery Image Version. */
  async galleryImageVersionsCreateOrUpdate(
    params: GalleryImageVersionParams,
    body: GalleryImageVersion,
    options: RequestOptions = {}
  ): Promise<GalleryImageVersion> {
    return this.request<GalleryImageVersion>(
      "PUT",
      imageVersionPath(params),
      this.versionQuery(params),
      body,
      options
    );
  }

  /** `PATCH .../versions/{galleryImageVersionName}` — update a gallery Image Version. */
  async galleryImageVersionsUpdate(
    params: GalleryImageVersionParams,
    body: GalleryImageVersionUpdate,
    options: RequestOptions = {}
  ): Promise<GalleryImageVersion> {
    return this.request<GalleryImageVersion>(
      "PATCH",
      imageVersionPath(params),
      this.versionQuery(params),
      body,
      options
    );
  }

  /** `DELETE .../versions/{galleryImageVersionName}` — delete a gallery Image Version. */
  async galleryImageVersionsDelete(
    params: GalleryImageVersionParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      imageVersionPath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  private versionQuery(params: ApiVersionParam): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion };
  }

  private expandQuery(params: ApiVersionParam & { expand?: string }): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand };
  }

  /** Resolve the bearer token through a single-flight refresh (no duplicate mints). */
  private async resolveToken(): Promise<string | undefined> {
    if (this.tokenProvider === undefined) {
      return this.accessToken;
    }
    if (this.token !== undefined) {
      return this.token;
    }
    if (this.pendingToken === null) {
      this.pendingToken = this.tokenProvider().then(
        (value) => {
          this.token = value;
          this.pendingToken = null;
          return value;
        },
        (error: unknown) => {
          this.pendingToken = null;
          throw error;
        }
      );
    }
    return this.pendingToken;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : safeJsonBody(body);

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const token = await this.resolveToken();
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(safeHeaderName(key), safeHeaderValue(value, key));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${safeHeaderValue(token, "Authorization")}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401) {
          this.token = undefined;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || error instanceof GuardError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        const message = error instanceof Error ? error.message : "Request failed";
        throw new Error(redactSecrets(message), { cause: error });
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
