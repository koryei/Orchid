/**
 * Zero-dependency TypeScript SDK for the Azure Shared Image Gallery service
 * (`apisguru-apis-azure.com-compute-gallery-2019-07-01-swagger`).
 *
 * Every operation is one short row of {@link ROWS}; the typed methods, the
 * `SDK_ENDPOINTS` manifest and the URL/query construction are all derived from
 * that table, so the bundle stays small while covering 100% of the spec.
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

/**
 * One operation row: `[method name, HTTP verb, OpenAPI path, operationId, kind]`
 * where kind `0` is a plain request, `1` carries a JSON body and `2` accepts the
 * `$expand` query parameter.
 */
type Row = readonly [string, string, string, string, number];

const SUB = "/subscriptions/{subscriptionId}";
const SUB_GALLERIES = `${SUB}/providers/Microsoft.Compute/galleries`;
const GALLERIES = `${SUB}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries`;
const GALLERY = `${GALLERIES}/{galleryName}`;
const APPLICATIONS = `${GALLERY}/applications`;
const APPLICATION = `${APPLICATIONS}/{galleryApplicationName}`;
const APPLICATION_VERSIONS = `${APPLICATION}/versions`;
const APPLICATION_VERSION = `${APPLICATION_VERSIONS}/{galleryApplicationVersionName}`;
const IMAGES = `${GALLERY}/images`;
const IMAGE = `${IMAGES}/{galleryImageName}`;
const IMAGE_VERSIONS = `${IMAGE}/versions`;
const IMAGE_VERSION = `${IMAGE_VERSIONS}/{galleryImageVersionName}`;

/** 100% of the operations defined in the OpenAPI document. */
const ROWS: readonly Row[] = [
  ["galleriesList", "GET", SUB_GALLERIES, "Galleries_List", 0],
  ["galleriesListByResourceGroup", "GET", GALLERIES, "Galleries_ListByResourceGroup", 0],
  ["galleriesDelete", "DELETE", GALLERY, "Galleries_Delete", 0],
  ["galleriesGet", "GET", GALLERY, "Galleries_Get", 0],
  ["galleriesUpdate", "PATCH", GALLERY, "Galleries_Update", 1],
  ["galleriesCreateOrUpdate", "PUT", GALLERY, "Galleries_CreateOrUpdate", 1],
  ["galleryApplicationsList", "GET", APPLICATIONS, "GalleryApplications_ListByGallery", 0],
  ["galleryApplicationsDelete", "DELETE", APPLICATION, "GalleryApplications_Delete", 0],
  ["galleryApplicationsGet", "GET", APPLICATION, "GalleryApplications_Get", 0],
  ["galleryApplicationsUpdate", "PATCH", APPLICATION, "GalleryApplications_Update", 1],
  ["galleryApplicationsCreateOrUpdate", "PUT", APPLICATION, "GalleryApplications_CreateOrUpdate", 1],
  [
    "galleryApplicationVersionsList",
    "GET",
    APPLICATION_VERSIONS,
    "GalleryApplicationVersions_ListByGalleryApplication",
    0,
  ],
  ["galleryApplicationVersionsDelete", "DELETE", APPLICATION_VERSION, "GalleryApplicationVersions_Delete", 0],
  ["galleryApplicationVersionsGet", "GET", APPLICATION_VERSION, "GalleryApplicationVersions_Get", 2],
  ["galleryApplicationVersionsUpdate", "PATCH", APPLICATION_VERSION, "GalleryApplicationVersions_Update", 1],
  ["galleryApplicationVersionsCreateOrUpdate", "PUT", APPLICATION_VERSION, "GalleryApplicationVersions_CreateOrUpdate", 1],
  ["galleryImagesList", "GET", IMAGES, "GalleryImages_ListByGallery", 0],
  ["galleryImagesDelete", "DELETE", IMAGE, "GalleryImages_Delete", 0],
  ["galleryImagesGet", "GET", IMAGE, "GalleryImages_Get", 0],
  ["galleryImagesUpdate", "PATCH", IMAGE, "GalleryImages_Update", 1],
  ["galleryImagesCreateOrUpdate", "PUT", IMAGE, "GalleryImages_CreateOrUpdate", 1],
  ["galleryImageVersionsList", "GET", IMAGE_VERSIONS, "GalleryImageVersions_ListByGalleryImage", 0],
  ["galleryImageVersionsDelete", "DELETE", IMAGE_VERSION, "GalleryImageVersions_Delete", 0],
  ["galleryImageVersionsGet", "GET", IMAGE_VERSION, "GalleryImageVersions_Get", 2],
  ["galleryImageVersionsUpdate", "PATCH", IMAGE_VERSION, "GalleryImageVersions_Update", 1],
  ["galleryImageVersionsCreateOrUpdate", "PUT", IMAGE_VERSION, "GalleryImageVersions_CreateOrUpdate", 1],
];

/** Manifest of every operation: `{ method, path, operationId }`. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map((row) => ({
  method: row[1],
  path: row[2],
  operationId: row[3],
}));

/** Provisioning state reported by the gallery resources. */
export type ProvisioningState = "Creating" | "Updating" | "Failed" | "Succeeded" | "Deleting" | "Migrating";

/** Storage account type used to store a gallery artifact. */
export type StorageAccountType = "Standard_LRS" | "Standard_ZRS";

/** Operating system supported by a gallery artifact. */
export type OperatingSystemType = "Windows" | "Linux";

/** Properties of a Shared Image Gallery. */
export interface GalleryProperties {
  readonly description?: string;
  readonly identifier?: { readonly uniqueName?: string };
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
  readonly source?: { readonly fileName: string; readonly mediaLink: string };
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

/** Base class of a gallery disk image. */
export interface GalleryDiskImage {
  readonly hostCaching?: "None" | "ReadOnly" | "ReadWrite";
  readonly sizeInGB?: number;
  readonly source?: { readonly id?: string };
}

/** A gallery data disk image. */
export interface GalleryDataDiskImage extends GalleryDiskImage {
  readonly lun: number;
}

/** The storage profile of a gallery Image Version. */
export interface GalleryImageVersionStorageProfile {
  readonly dataDiskImages?: readonly GalleryDataDiskImage[];
  readonly osDiskImage?: GalleryDiskImage;
  readonly source?: { readonly id?: string };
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
  readonly identifier?: { readonly offer: string; readonly publisher: string; readonly sku: string };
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

/** API error details. */
export interface ApiErrorBody {
  readonly code?: string;
  readonly details?: readonly ApiErrorBody[];
  readonly innererror?: { readonly errordetail?: string; readonly exceptiontype?: string };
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

/** Path parameters addressed by placeholder name (validated by the guards). */
export type PathParams = Record<string, string | undefined>;

/** Extra parameters understood by the table-driven entry point. */
export interface CallParams extends ApiVersionParam {
  readonly expand?: "ReplicationStatus";
  readonly [key: string]: string | undefined;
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

/**
 * Typed client for the Azure Shared Image Gallery service.
 *
 * Every operation of the OpenAPI document is available both as a generic
 * `call(operationId, params, body?, options?)` entry point and as the named
 * method matching the operation (`client.galleriesList(...)`, ...).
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

    // One named method per table row: (params, body?, options?) or (params, options?).
    const self = this as unknown as Record<string, unknown>;
    for (const row of ROWS) {
      const hasBody = row[4] === 1;
      self[row[0]] = (
        params: CallParams,
        second?: unknown,
        third?: RequestOptions
      ): Promise<unknown> =>
        this.call(
          row[3],
          params,
          hasBody ? second : undefined,
          hasBody ? third : (second as RequestOptions | undefined)
        );
    }
  }

  /**
   * Invoke any operation by its `operationId`, interpolating `{placeholders}`
   * from `params` and sending `body` for operations that accept one.
   */
  async call<T = unknown>(
    operationId: string,
    params: CallParams = {},
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<T> {
    const row = ROWS.find((entry) => entry[3] === operationId);
    if (row === undefined) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const query: Record<string, QueryValue> = { "api-version": params.apiVersion ?? this.apiVersion };
    if (row[4] === 2) {
      query["$expand"] = params.expand;
    }
    const path = row[2].replace(/\{(\w+)\}/g, (_match: string, key: string) =>
      safePathParam(params[key] ?? "", key)
    );
    return this.request<T>(row[1], path, query, row[4] === 1 ? body : undefined, options);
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

/** Typed named methods, one per table row (merged into {@link OrchidClient}). */
export interface OrchidMethods {
  galleriesList(params: SubscriptionParams, options?: RequestOptions): Promise<GalleryList>;
  galleriesListByResourceGroup(
    params: ResourceGroupParams,
    options?: RequestOptions
  ): Promise<GalleryList>;
  galleriesDelete(params: GalleryParams, options?: RequestOptions): Promise<void>;
  galleriesGet(params: GalleryParams, options?: RequestOptions): Promise<Gallery>;
  galleriesUpdate(params: GalleryParams, body: GalleryUpdate, options?: RequestOptions): Promise<Gallery>;
  galleriesCreateOrUpdate(params: GalleryParams, body: Gallery, options?: RequestOptions): Promise<Gallery>;
  galleryApplicationsList(
    params: GalleryParams,
    options?: RequestOptions
  ): Promise<GalleryApplicationList>;
  galleryApplicationsDelete(params: GalleryApplicationParams, options?: RequestOptions): Promise<void>;
  galleryApplicationsGet(
    params: GalleryApplicationParams,
    options?: RequestOptions
  ): Promise<GalleryApplication>;
  galleryApplicationsUpdate(
    params: GalleryApplicationParams,
    body: GalleryApplicationUpdate,
    options?: RequestOptions
  ): Promise<GalleryApplication>;
  galleryApplicationsCreateOrUpdate(
    params: GalleryApplicationParams,
    body: GalleryApplication,
    options?: RequestOptions
  ): Promise<GalleryApplication>;
  galleryApplicationVersionsList(
    params: GalleryApplicationParams,
    options?: RequestOptions
  ): Promise<GalleryApplicationVersionList>;
  galleryApplicationVersionsDelete(
    params: GalleryApplicationVersionParams,
    options?: RequestOptions
  ): Promise<void>;
  galleryApplicationVersionsGet(
    params: GalleryApplicationVersionGetParams,
    options?: RequestOptions
  ): Promise<GalleryApplicationVersion>;
  galleryApplicationVersionsUpdate(
    params: GalleryApplicationVersionParams,
    body: GalleryApplicationVersionUpdate,
    options?: RequestOptions
  ): Promise<GalleryApplicationVersion>;
  galleryApplicationVersionsCreateOrUpdate(
    params: GalleryApplicationVersionParams,
    body: GalleryApplicationVersion,
    options?: RequestOptions
  ): Promise<GalleryApplicationVersion>;
  galleryImagesList(params: GalleryParams, options?: RequestOptions): Promise<GalleryImageList>;
  galleryImagesDelete(params: GalleryImageParams, options?: RequestOptions): Promise<void>;
  galleryImagesGet(params: GalleryImageParams, options?: RequestOptions): Promise<GalleryImage>;
  galleryImagesUpdate(
    params: GalleryImageParams,
    body: GalleryImageUpdate,
    options?: RequestOptions
  ): Promise<GalleryImage>;
  galleryImagesCreateOrUpdate(
    params: GalleryImageParams,
    body: GalleryImage,
    options?: RequestOptions
  ): Promise<GalleryImage>;
  galleryImageVersionsList(
    params: GalleryImageParams,
    options?: RequestOptions
  ): Promise<GalleryImageVersionList>;
  galleryImageVersionsDelete(params: GalleryImageVersionParams, options?: RequestOptions): Promise<void>;
  galleryImageVersionsGet(
    params: GalleryImageVersionGetParams,
    options?: RequestOptions
  ): Promise<GalleryImageVersion>;
  galleryImageVersionsUpdate(
    params: GalleryImageVersionParams,
    body: GalleryImageVersionUpdate,
    options?: RequestOptions
  ): Promise<GalleryImageVersion>;
  galleryImageVersionsCreateOrUpdate(
    params: GalleryImageVersionParams,
    body: GalleryImageVersion,
    options?: RequestOptions
  ): Promise<GalleryImageVersion>;
}

export interface OrchidClient extends OrchidMethods {}
