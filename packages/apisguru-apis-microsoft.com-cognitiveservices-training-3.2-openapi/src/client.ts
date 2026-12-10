/**
 * Zero-dependency TypeScript SDK for the Azure Custom Vision Training API v3.2
 * (`apisguru-apis-microsoft.com-cognitiveservices-training-3.2-openapi`).
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `URLSearchParams`,
 * `Headers`, `AbortController`, `FormData` and `Blob`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/domains", operationId: "GetDomains" },
  { method: "GET", path: "/domains/{domainId}", operationId: "GetDomain" },
  { method: "GET", path: "/projects", operationId: "GetProjects" },
  { method: "POST", path: "/projects", operationId: "CreateProject" },
  { method: "POST", path: "/projects/import", operationId: "ImportProject" },
  { method: "DELETE", path: "/projects/{projectId}", operationId: "DeleteProject" },
  { method: "GET", path: "/projects/{projectId}", operationId: "GetProject" },
  { method: "PATCH", path: "/projects/{projectId}", operationId: "UpdateProject" },
  { method: "GET", path: "/projects/{projectId}/export", operationId: "ExportProject" },
  { method: "DELETE", path: "/projects/{projectId}/images", operationId: "DeleteImages" },
  { method: "POST", path: "/projects/{projectId}/images", operationId: "CreateImagesFromData" },
  { method: "POST", path: "/projects/{projectId}/images/files", operationId: "CreateImagesFromFiles" },
  { method: "GET", path: "/projects/{projectId}/images/id", operationId: "GetImagesByIds" },
  { method: "POST", path: "/projects/{projectId}/images/predictions", operationId: "CreateImagesFromPredictions" },
  { method: "DELETE", path: "/projects/{projectId}/images/regions", operationId: "DeleteImageRegions" },
  { method: "POST", path: "/projects/{projectId}/images/regions", operationId: "CreateImageRegions" },
  { method: "POST", path: "/projects/{projectId}/images/suggested", operationId: "QuerySuggestedImages" },
  { method: "POST", path: "/projects/{projectId}/images/suggested/count", operationId: "QuerySuggestedImageCount" },
  { method: "GET", path: "/projects/{projectId}/images/tagged", operationId: "GetTaggedImages" },
  { method: "GET", path: "/projects/{projectId}/images/tagged/count", operationId: "GetTaggedImageCount" },
  { method: "DELETE", path: "/projects/{projectId}/images/tags", operationId: "DeleteImageTags" },
  { method: "POST", path: "/projects/{projectId}/images/tags", operationId: "CreateImageTags" },
  { method: "GET", path: "/projects/{projectId}/images/untagged", operationId: "GetUntaggedImages" },
  { method: "GET", path: "/projects/{projectId}/images/untagged/count", operationId: "GetUntaggedImageCount" },
  { method: "POST", path: "/projects/{projectId}/images/urls", operationId: "CreateImagesFromUrls" },
  {
    method: "POST",
    path: "/projects/{projectId}/images/{imageId}/regionproposals",
    operationId: "GetImageRegionProposals",
  },
  { method: "GET", path: "/projects/{projectId}/iterations", operationId: "GetIterations" },
  { method: "DELETE", path: "/projects/{projectId}/iterations/{iterationId}", operationId: "DeleteIteration" },
  { method: "GET", path: "/projects/{projectId}/iterations/{iterationId}", operationId: "GetIteration" },
  { method: "PATCH", path: "/projects/{projectId}/iterations/{iterationId}", operationId: "UpdateIteration" },
  { method: "GET", path: "/projects/{projectId}/iterations/{iterationId}/export", operationId: "GetExports" },
  { method: "POST", path: "/projects/{projectId}/iterations/{iterationId}/export", operationId: "ExportIteration" },
  {
    method: "GET",
    path: "/projects/{projectId}/iterations/{iterationId}/performance",
    operationId: "GetIterationPerformance",
  },
  {
    method: "GET",
    path: "/projects/{projectId}/iterations/{iterationId}/performance/images",
    operationId: "GetImagePerformances",
  },
  {
    method: "GET",
    path: "/projects/{projectId}/iterations/{iterationId}/performance/images/count",
    operationId: "GetImagePerformanceCount",
  },
  {
    method: "DELETE",
    path: "/projects/{projectId}/iterations/{iterationId}/publish",
    operationId: "UnpublishIteration",
  },
  {
    method: "POST",
    path: "/projects/{projectId}/iterations/{iterationId}/publish",
    operationId: "PublishIteration",
  },
  { method: "DELETE", path: "/projects/{projectId}/predictions", operationId: "DeletePrediction" },
  { method: "POST", path: "/projects/{projectId}/predictions/query", operationId: "QueryPredictions" },
  { method: "POST", path: "/projects/{projectId}/quicktest/image", operationId: "QuickTestImage" },
  { method: "POST", path: "/projects/{projectId}/quicktest/url", operationId: "QuickTestImageUrl" },
  { method: "GET", path: "/projects/{projectId}/tags", operationId: "GetTags" },
  { method: "POST", path: "/projects/{projectId}/tags", operationId: "CreateTag" },
  { method: "DELETE", path: "/projects/{projectId}/tags/{tagId}", operationId: "DeleteTag" },
  { method: "GET", path: "/projects/{projectId}/tags/{tagId}", operationId: "GetTag" },
  { method: "PATCH", path: "/projects/{projectId}/tags/{tagId}", operationId: "UpdateTag" },
  {
    method: "POST",
    path: "/projects/{projectId}/tagsandregions/suggestions",
    operationId: "SuggestTagsAndRegions",
  },
  { method: "POST", path: "/projects/{projectId}/train", operationId: "TrainProject" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly string[] | null | undefined;

/** Query-string parameter bag. */
export type QueryRecord = Record<string, QueryValue>;

/** Binary payload accepted by the image upload endpoints. */
export type BinaryPayload = Blob | ArrayBuffer | Uint8Array | string;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Training key sent in the `Training-Key` header. */
  apiKey?: string;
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

export type ClassificationType = "Multiclass" | "Multilabel";
export type DomainType = "Classification" | "ObjectDetection";
export type ExportPlatform = "CoreML" | "TensorFlow" | "DockerFile" | "ONNX" | "VAIDK";
export type ExportFlavor =
  | "Linux"
  | "Windows"
  | "ONNX10"
  | "ONNX12"
  | "ARM"
  | "TensorFlowNormal"
  | "TensorFlowLite";
export type ExportStatus = "Exporting" | "Failed" | "Done";
export type ImageOrderBy = "Newest" | "Oldest";
export type PredictionOrderBy = "Newest" | "Oldest" | "Suggested";
export type TagType = "Regular" | "Negative";
export type TrainingType = "Regular" | "Advanced";
export type ProjectStatus = "Succeeded" | "Importing" | "Failed";
export type SuggestionSortBy = "UncertaintyAscending" | "UncertaintyDescending";

/** Bounding box that defines a region of an image. */
export interface BoundingBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** A single tag prediction. */
export interface Prediction {
  tagId?: string;
  tagName?: string | null;
  probability?: number;
  boundingBox?: BoundingBox;
}

/** Region attached to an image or to a create batch. */
export interface Region {
  tagId: string;
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Tag reference stored on an image. */
export interface ImageTag {
  tagId?: string;
  tagName?: string;
  created?: string;
}

/** Region stored on an image. */
export interface ImageRegion extends Region {
  regionId?: string;
  tagName?: string;
  created?: string;
}

/** Image model returned as JSON. */
export interface Image {
  id?: string;
  created?: string;
  width?: number;
  height?: number;
  resizedImageUri?: string;
  thumbnailUri?: string;
  originalImageUri?: string;
  tags?: ImageTag[] | null;
  regions?: ImageRegion[] | null;
}

/** Settings associated with a project. */
export interface ProjectSettings {
  domainId: string;
  classificationType?: ClassificationType | null;
  targetExportPlatforms?: ExportPlatform[];
  detectionParameters?: string;
  useNegativeSet?: boolean | null;
  imageProcessingSettings?: { augmentationMethods?: Record<string, boolean> | null };
}

/** Represents a project. */
export interface Project {
  id?: string;
  name: string;
  description: string | null;
  settings: ProjectSettings;
  created?: string;
  lastModified?: string;
  thumbnailUri?: string;
  drModeEnabled?: boolean | null;
  status?: ProjectStatus;
}

/** Partial project payload used by `PATCH /projects/{projectId}`. */
export type ProjectUpdate = Partial<Project>;

/** Represents a domain. */
export interface Domain {
  id?: string;
  name?: string;
  type?: DomainType;
  exportable?: boolean;
  enabled?: boolean;
}

/** Represents a tag. */
export interface Tag {
  id?: string;
  name: string;
  description: string | null;
  type: TagType;
  imageCount?: number;
}

/** Partial tag payload used by `PATCH /projects/{projectId}/tags/{tagId}`. */
export type TagUpdate = Partial<Tag>;

/** Iteration model sent over JSON. */
export interface Iteration {
  id?: string;
  name: string;
  status?: string;
  created?: string;
  lastModified?: string;
  trainedAt?: string | null;
  projectId?: string;
  exportable?: boolean;
  exportableTo?: ExportPlatform[];
  domainId?: string | null;
  classificationType?: ClassificationType | null;
  trainingType?: TrainingType;
  reservedBudgetInHours?: number;
  publishName?: string;
  originalPublishResourceId?: string;
  trainingTimeInMinutes?: number;
}

/** Partial iteration payload used by `PATCH /projects/{projectId}/iterations/{iterationId}`. */
export type IterationUpdate = Partial<Iteration>;

/** Model export descriptor. */
export interface Export {
  platform?: ExportPlatform;
  status?: ExportStatus;
  downloadUri?: string;
  flavor?: ExportFlavor | null;
  newerVersionAvailable?: boolean;
}

/** Information about a project export. */
export interface ProjectExport {
  iterationCount?: number;
  imageCount?: number;
  tagCount?: number;
  regionCount?: number;
  estimatedImportTimeInMS?: number;
  token?: string;
}

/** Result of one image creation in a batch. */
export interface ImageCreateResult {
  sourceUrl?: string;
  status?: string;
  image?: Image;
}

/** Summary of an image creation batch. */
export interface ImageCreateSummary {
  isBatchSuccessful?: boolean;
  images?: ImageCreateResult[];
}

/** Entry associating a region to an image. */
export interface ImageRegionCreateEntry extends Region {
  imageId: string;
}

/** Stored region created by a batch. */
export interface ImageRegionCreateResult extends Region {
  regionId?: string;
  imageId?: string;
  tagName?: string;
  created?: string;
}

/** Summary of a region creation batch. */
export interface ImageRegionCreateSummary {
  created?: ImageRegionCreateResult[] | null;
  duplicated?: ImageRegionCreateEntry[] | null;
  exceeded?: ImageRegionCreateEntry[] | null;
}

/** Entry associating a tag to an image. */
export interface ImageTagCreateEntry {
  imageId?: string;
  tagId?: string;
}

/** Summary of a tag creation batch. */
export interface ImageTagCreateSummary {
  created?: ImageTagCreateEntry[] | null;
  duplicated?: ImageTagCreateEntry[] | null;
  exceeded?: ImageTagCreateEntry[] | null;
}

/** Region proposal with confidence. */
export interface RegionProposal {
  confidence?: number;
  boundingBox?: BoundingBox;
}

/** Region proposals for a single image. */
export interface ImageRegionProposal {
  projectId?: string;
  imageId?: string;
  proposals?: RegionProposal[];
}

/** Performance of a single tag. */
export interface TagPerformance {
  id?: string;
  name?: string;
  precision?: number;
  precisionStdDeviation?: number;
  recall?: number;
  recallStdDeviation?: number;
  averagePrecision?: number | null;
}

/** Detailed performance data of a trained iteration. */
export interface IterationPerformance {
  precision?: number;
  precisionStdDeviation?: number;
  recall?: number;
  recallStdDeviation?: number;
  averagePrecision?: number | null;
  perTagPerformance?: TagPerformance[];
}

/** Image performance model. */
export interface ImagePerformance {
  id?: string;
  created?: string;
  width?: number;
  height?: number;
  imageUri?: string;
  thumbnailUri?: string;
  predictions?: Prediction[] | null;
  tags?: ImageTag[] | null;
  regions?: ImageRegion[] | null;
}

/** Stored prediction of an image sent to the prediction endpoint. */
export interface StoredImagePrediction {
  id?: string;
  project?: string;
  iteration?: string;
  created?: string;
  predictions?: Prediction[];
  originalImageUri?: string;
  resizedImageUri?: string;
  thumbnailUri?: string;
  domain?: string;
}

/** Tag filter used while querying predictions. */
export interface PredictionQueryTag {
  id?: string;
  minThreshold?: number;
  maxThreshold?: number;
}

/** Continuation token for prediction queries. */
export interface PredictionQueryToken {
  session?: string;
  continuation?: string;
  maxCount?: number;
  orderBy?: PredictionOrderBy;
  tags?: PredictionQueryTag[];
  iterationId?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  application?: string;
}

/** Result of a prediction query. */
export interface PredictionQueryResult {
  token?: PredictionQueryToken;
  results?: StoredImagePrediction[];
}

/** Continuation token for suggested tag/region queries. */
export interface SuggestedTagAndRegionQueryToken {
  tagIds?: string[];
  threshold?: number;
  session?: string;
  continuation?: string;
  maxCount?: number;
  sortBy?: SuggestionSortBy;
}

/** Suggested tags and regions for one stored image. */
export interface StoredSuggestedTagAndRegion {
  id?: string;
  project?: string;
  iteration?: string;
  created?: string;
  predictions?: Prediction[];
  width?: number;
  height?: number;
  resizedImageUri?: string;
  thumbnailUri?: string;
  originalImageUri?: string;
  domain?: string;
  predictionUncertainty?: number;
}

/** Result of a suggested tag/region query. */
export interface SuggestedTagAndRegionQuery {
  token?: SuggestedTagAndRegionQueryToken;
  results?: StoredSuggestedTagAndRegion[];
}

/** Suggested tags and regions for one image. */
export interface SuggestedTagAndRegion {
  id?: string;
  project?: string;
  iteration?: string;
  created?: string;
  predictions?: Prediction[];
  predictionUncertainty?: number;
}

/** Filter used to count suggested tags. */
export interface TagFilter {
  tagIds?: string[];
  threshold?: number;
}

/** Result of an image prediction request. */
export interface ImagePrediction {
  id?: string;
  project?: string;
  iteration?: string;
  created?: string;
  predictions?: Prediction[];
}

/** Image url reference. */
export interface ImageUrl {
  url: string;
}

/** Entry of a file based image batch. */
export interface ImageFileCreateEntry {
  name?: string;
  contents?: string;
  tagIds?: string[];
  regions?: Region[];
}

/** File based image batch. */
export interface ImageFileCreateBatch {
  images?: ImageFileCreateEntry[];
  tagIds?: string[];
}

/** Entry of an id based image batch. */
export interface ImageIdCreateEntry {
  id?: string;
  tagIds?: string[];
  regions?: Region[];
}

/** Id based image batch. */
export interface ImageIdCreateBatch {
  images?: ImageIdCreateEntry[];
  tagIds?: string[];
}

/** Region creation batch. */
export interface ImageRegionCreateBatch {
  regions?: ImageRegionCreateEntry[];
}

/** Tag creation batch. */
export interface ImageTagCreateBatch {
  tags?: ImageTagCreateEntry[];
}

/** Entry of a url based image batch. */
export interface ImageUrlCreateEntry {
  url: string;
  tagIds?: string[];
  regions?: Region[];
}

/** Url based image batch. */
export interface ImageUrlCreateBatch {
  images?: ImageUrlCreateEntry[];
  tagIds?: string[];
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

/** Parameters accepted by the training-parameter aware `trainProject` call. */
export interface TrainProjectParams {
  trainingType?: TrainingType;
  reservedBudgetInHours?: number;
  forceTrain?: boolean;
  notificationEmailAddress?: string;
  trainingParameters?: { selectedTags?: string[] };
}

/** Iteration-scoped quick test parameters. */
export interface QuickTestParams {
  iterationId?: string;
  store?: boolean;
}

/** Paging parameters shared by the image listing endpoints. */
export interface ImageListParams {
  iterationId?: string;
  tagIds?: readonly string[];
  orderBy?: ImageOrderBy;
  take?: number;
  skip?: number;
}

const DEFAULT_BASE_URL =
  "https://southcentralus.api.cognitive.microsoft.com/customvision/v3.2/training";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function toQueryString(value: QueryValue): string | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  if (typeof value === "string") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.join(",");
  }
  return String(value);
}

function segment(value: string): string {
  return encodeURIComponent(value);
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

function toBlob(data: BinaryPayload): Blob {
  if (typeof data === "string") {
    return new Blob([data]);
  }
  if (data instanceof Blob) {
    return data;
  }
  if (data instanceof Uint8Array) {
    const bytes = new Uint8Array(data.byteLength);
    bytes.set(data);
    return new Blob([bytes]);
  }
  return new Blob([data]);
}

/**
 * Typed client for the Azure Custom Vision Training API v3.2.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.TRAINING_KEY });
 * const projects = await client.getProjects();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: QueryRecord): URL {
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
      const rendered = toQueryString(value);
      if (rendered !== undefined) {
        url.searchParams.set(key, rendered);
      }
    }
    return url;
  }

  /** `GET /domains` — list the available domains. */
  getDomains(options: RequestOptions = {}): Promise<Domain[]> {
    return this.request<Domain[]>("GET", "/domains", { ...options });
  }

  /** `GET /domains/{domainId}` — information about a specific domain. */
  getDomain(domainId: string, options: RequestOptions = {}): Promise<Domain> {
    return this.request<Domain>("GET", `/domains/${segment(domainId)}`, { ...options });
  }

  /** `GET /projects` — list your projects. */
  getProjects(options: RequestOptions = {}): Promise<Project[]> {
    return this.request<Project[]>("GET", "/projects", { ...options });
  }

  /** `POST /projects` — create a project. */
  createProject(
    params: {
      name: string;
      description?: string;
      domainId?: string;
      classificationType?: ClassificationType;
      targetExportPlatforms?: readonly ExportPlatform[];
    },
    options: RequestOptions = {}
  ): Promise<Project> {
    return this.request<Project>("POST", "/projects", { ...options, query: { ...params } });
  }

  /** `POST /projects/import` — import a project from an export token. */
  importProject(token: string, options: RequestOptions = {}): Promise<Project> {
    return this.request<Project>("POST", "/projects/import", { ...options, query: { token } });
  }

  /** `DELETE /projects/{projectId}` — delete a project. */
  deleteProject(projectId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", `/projects/${segment(projectId)}`, { ...options });
  }

  /** `GET /projects/{projectId}` — get a specific project. */
  getProject(projectId: string, options: RequestOptions = {}): Promise<Project> {
    return this.request<Project>("GET", `/projects/${segment(projectId)}`, { ...options });
  }

  /** `PATCH /projects/{projectId}` — update a project. */
  updateProject(projectId: string, body: ProjectUpdate, options: RequestOptions = {}): Promise<Project> {
    return this.request<Project>("PATCH", `/projects/${segment(projectId)}`, { ...options, body });
  }

  /** `GET /projects/{projectId}/export` — export a project. */
  exportProject(projectId: string, options: RequestOptions = {}): Promise<ProjectExport> {
    return this.request<ProjectExport>("GET", `/projects/${segment(projectId)}/export`, { ...options });
  }

  /** `DELETE /projects/{projectId}/images` — delete training images. */
  deleteImages(
    projectId: string,
    params: { imageIds?: readonly string[]; allImages?: boolean; allIterations?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", `/projects/${segment(projectId)}/images`, {
      ...options,
      query: { ...params },
    });
  }

  /** `POST /projects/{projectId}/images` — upload images as multipart form data. */
  createImagesFromData(
    projectId: string,
    params: { imageData: BinaryPayload; tagIds?: readonly string[] },
    options: RequestOptions = {}
  ): Promise<ImageCreateSummary> {
    const form = new FormData();
    form.append("imageData", toBlob(params.imageData), "image");
    return this.request<ImageCreateSummary>("POST", `/projects/${segment(projectId)}/images`, {
      ...options,
      form,
      query: { tagIds: params.tagIds },
    });
  }

  /** `POST /projects/{projectId}/images/files` — add a batch of image files. */
  createImagesFromFiles(
    projectId: string,
    body: ImageFileCreateBatch,
    options: RequestOptions = {}
  ): Promise<ImageCreateSummary> {
    return this.request<ImageCreateSummary>("POST", `/projects/${segment(projectId)}/images/files`, {
      ...options,
      body,
    });
  }

  /** `GET /projects/{projectId}/images/id` — get images by id. */
  getImagesByIds(
    projectId: string,
    params: { imageIds?: readonly string[]; iterationId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Image[]> {
    return this.request<Image[]>("GET", `/projects/${segment(projectId)}/images/id`, {
      ...options,
      query: { ...params },
    });
  }

  /** `POST /projects/{projectId}/images/predictions` — add predicted images. */
  createImagesFromPredictions(
    projectId: string,
    body: ImageIdCreateBatch,
    options: RequestOptions = {}
  ): Promise<ImageCreateSummary> {
    return this.request<ImageCreateSummary>(
      "POST",
      `/projects/${segment(projectId)}/images/predictions`,
      { ...options, body }
    );
  }

  /** `DELETE /projects/{projectId}/images/regions` — delete image regions. */
  deleteImageRegions(
    projectId: string,
    regionIds: readonly string[],
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", `/projects/${segment(projectId)}/images/regions`, {
      ...options,
      query: { regionIds },
    });
  }

  /** `POST /projects/{projectId}/images/regions` — create image regions. */
  createImageRegions(
    projectId: string,
    body: ImageRegionCreateBatch,
    options: RequestOptions = {}
  ): Promise<ImageRegionCreateSummary> {
    return this.request<ImageRegionCreateSummary>(
      "POST",
      `/projects/${segment(projectId)}/images/regions`,
      { ...options, body }
    );
  }

  /** `POST /projects/{projectId}/images/suggested` — query suggested images. */
  querySuggestedImages(
    projectId: string,
    iterationId: string,
    body: SuggestedTagAndRegionQueryToken,
    options: RequestOptions = {}
  ): Promise<SuggestedTagAndRegionQuery> {
    return this.request<SuggestedTagAndRegionQuery>(
      "POST",
      `/projects/${segment(projectId)}/images/suggested`,
      { ...options, body, query: { iterationId } }
    );
  }

  /** `POST /projects/{projectId}/images/suggested/count` — count suggested images. */
  querySuggestedImageCount(
    projectId: string,
    iterationId: string,
    body: TagFilter,
    options: RequestOptions = {}
  ): Promise<Record<string, number>> {
    return this.request<Record<string, number>>(
      "POST",
      `/projects/${segment(projectId)}/images/suggested/count`,
      { ...options, body, query: { iterationId } }
    );
  }

  /** `GET /projects/{projectId}/images/tagged` — list tagged images. */
  getTaggedImages(projectId: string, params: ImageListParams = {}, options: RequestOptions = {}): Promise<Image[]> {
    return this.request<Image[]>("GET", `/projects/${segment(projectId)}/images/tagged`, {
      ...options,
      query: { ...params },
    });
  }

  /** `GET /projects/{projectId}/images/tagged/count` — count tagged images. */
  getTaggedImageCount(
    projectId: string,
    params: { iterationId?: string; tagIds?: readonly string[] } = {},
    options: RequestOptions = {}
  ): Promise<number> {
    return this.request<number>("GET", `/projects/${segment(projectId)}/images/tagged/count`, {
      ...options,
      query: { ...params },
    });
  }

  /** `DELETE /projects/{projectId}/images/tags` — remove tags from images. */
  deleteImageTags(
    projectId: string,
    params: { imageIds: readonly string[]; tagIds: readonly string[] },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", `/projects/${segment(projectId)}/images/tags`, {
      ...options,
      query: { imageIds: params.imageIds, tagIds: params.tagIds },
    });
  }

  /** `POST /projects/{projectId}/images/tags` — associate images with tags. */
  createImageTags(
    projectId: string,
    body: ImageTagCreateBatch,
    options: RequestOptions = {}
  ): Promise<ImageTagCreateSummary> {
    return this.request<ImageTagCreateSummary>("POST", `/projects/${segment(projectId)}/images/tags`, {
      ...options,
      body,
    });
  }

  /** `GET /projects/{projectId}/images/untagged` — list untagged images. */
  getUntaggedImages(
    projectId: string,
    params: { iterationId?: string; orderBy?: ImageOrderBy; take?: number; skip?: number } = {},
    options: RequestOptions = {}
  ): Promise<Image[]> {
    return this.request<Image[]>("GET", `/projects/${segment(projectId)}/images/untagged`, {
      ...options,
      query: { ...params },
    });
  }

  /** `GET /projects/{projectId}/images/untagged/count` — count untagged images. */
  getUntaggedImageCount(
    projectId: string,
    params: { iterationId?: string } = {},
    options: RequestOptions = {}
  ): Promise<number> {
    return this.request<number>("GET", `/projects/${segment(projectId)}/images/untagged/count`, {
      ...options,
      query: { ...params },
    });
  }

  /** `POST /projects/{projectId}/images/urls` — add images from urls. */
  createImagesFromUrls(
    projectId: string,
    body: ImageUrlCreateBatch,
    options: RequestOptions = {}
  ): Promise<ImageCreateSummary> {
    return this.request<ImageCreateSummary>("POST", `/projects/${segment(projectId)}/images/urls`, {
      ...options,
      body,
    });
  }

  /** `POST /projects/{projectId}/images/{imageId}/regionproposals` — region proposals. */
  getImageRegionProposals(
    projectId: string,
    imageId: string,
    options: RequestOptions = {}
  ): Promise<ImageRegionProposal> {
    return this.request<ImageRegionProposal>(
      "POST",
      `/projects/${segment(projectId)}/images/${segment(imageId)}/regionproposals`,
      { ...options }
    );
  }

  /** `GET /projects/{projectId}/iterations` — list iterations. */
  getIterations(projectId: string, options: RequestOptions = {}): Promise<Iteration[]> {
    return this.request<Iteration[]>("GET", `/projects/${segment(projectId)}/iterations`, { ...options });
  }

  /** `DELETE /projects/{projectId}/iterations/{iterationId}` — delete an iteration. */
  deleteIteration(projectId: string, iterationId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      `/projects/${segment(projectId)}/iterations/${segment(iterationId)}`,
      { ...options }
    );
  }

  /** `GET /projects/{projectId}/iterations/{iterationId}` — get an iteration. */
  getIteration(projectId: string, iterationId: string, options: RequestOptions = {}): Promise<Iteration> {
    return this.request<Iteration>(
      "GET",
      `/projects/${segment(projectId)}/iterations/${segment(iterationId)}`,
      { ...options }
    );
  }

  /** `PATCH /projects/{projectId}/iterations/{iterationId}` — update an iteration. */
  updateIteration(
    projectId: string,
    iterationId: string,
    body: IterationUpdate,
    options: RequestOptions = {}
  ): Promise<Iteration> {
    return this.request<Iteration>(
      "PATCH",
      `/projects/${segment(projectId)}/iterations/${segment(iterationId)}`,
      { ...options, body }
    );
  }

  /** `GET /projects/{projectId}/iterations/{iterationId}/export` — list exports. */
  getExports(projectId: string, iterationId: string, options: RequestOptions = {}): Promise<Export[]> {
    return this.request<Export[]>(
      "GET",
      `/projects/${segment(projectId)}/iterations/${segment(iterationId)}/export`,
      { ...options }
    );
  }

  /** `POST /projects/{projectId}/iterations/{iterationId}/export` — export an iteration. */
  exportIteration(
    projectId: string,
    iterationId: string,
    params: { platform: ExportPlatform; flavor?: ExportFlavor },
    options: RequestOptions = {}
  ): Promise<Export> {
    return this.request<Export>(
      "POST",
      `/projects/${segment(projectId)}/iterations/${segment(iterationId)}/export`,
      { ...options, query: { ...params } }
    );
  }

  /** `GET /projects/{projectId}/iterations/{iterationId}/performance` — iteration performance. */
  getIterationPerformance(
    projectId: string,
    iterationId: string,
    params: { threshold?: number; overlapThreshold?: number } = {},
    options: RequestOptions = {}
  ): Promise<IterationPerformance> {
    return this.request<IterationPerformance>(
      "GET",
      `/projects/${segment(projectId)}/iterations/${segment(iterationId)}/performance`,
      { ...options, query: { ...params } }
    );
  }

  /** `GET /projects/{projectId}/iterations/{iterationId}/performance/images` — image performances. */
  getImagePerformances(
    projectId: string,
    iterationId: string,
    params: ImageListParams = {},
    options: RequestOptions = {}
  ): Promise<ImagePerformance[]> {
    return this.request<ImagePerformance[]>(
      "GET",
      `/projects/${segment(projectId)}/iterations/${segment(iterationId)}/performance/images`,
      { ...options, query: { ...params } }
    );
  }

  /** `GET /projects/{projectId}/iterations/{iterationId}/performance/images/count` — image count. */
  getImagePerformanceCount(
    projectId: string,
    iterationId: string,
    params: { tagIds?: readonly string[] } = {},
    options: RequestOptions = {}
  ): Promise<number> {
    return this.request<number>(
      "GET",
      `/projects/${segment(projectId)}/iterations/${segment(iterationId)}/performance/images/count`,
      { ...options, query: { ...params } }
    );
  }

  /** `DELETE /projects/{projectId}/iterations/{iterationId}/publish` — unpublish an iteration. */
  unpublishIteration(projectId: string, iterationId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      `/projects/${segment(projectId)}/iterations/${segment(iterationId)}/publish`,
      { ...options }
    );
  }

  /** `POST /projects/{projectId}/iterations/{iterationId}/publish` — publish an iteration. */
  publishIteration(
    projectId: string,
    iterationId: string,
    params: { publishName: string; predictionId: string },
    options: RequestOptions = {}
  ): Promise<boolean> {
    return this.request<boolean>(
      "POST",
      `/projects/${segment(projectId)}/iterations/${segment(iterationId)}/publish`,
      { ...options, query: { publishName: params.publishName, predictionId: params.predictionId } }
    );
  }

  /** `DELETE /projects/{projectId}/predictions` — delete predicted images. */
  deletePrediction(projectId: string, ids: readonly string[], options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", `/projects/${segment(projectId)}/predictions`, {
      ...options,
      query: { ids },
    });
  }

  /** `POST /projects/{projectId}/predictions/query` — query predicted images. */
  queryPredictions(
    projectId: string,
    body: PredictionQueryToken,
    options: RequestOptions = {}
  ): Promise<PredictionQueryResult> {
    return this.request<PredictionQueryResult>("POST", `/projects/${segment(projectId)}/predictions/query`, {
      ...options,
      body,
    });
  }

  /** `POST /projects/{projectId}/quicktest/image` — quick test an image. */
  quickTestImage(
    projectId: string,
    params: QuickTestParams & { imageData: BinaryPayload },
    options: RequestOptions = {}
  ): Promise<ImagePrediction> {
    const form = new FormData();
    form.append("imageData", toBlob(params.imageData), "image");
    return this.request<ImagePrediction>("POST", `/projects/${segment(projectId)}/quicktest/image`, {
      ...options,
      form,
      query: { iterationId: params.iterationId, store: params.store },
    });
  }

  /** `POST /projects/{projectId}/quicktest/url` — quick test an image url. */
  quickTestImageUrl(
    projectId: string,
    body: ImageUrl,
    params: QuickTestParams = {},
    options: RequestOptions = {}
  ): Promise<ImagePrediction> {
    return this.request<ImagePrediction>("POST", `/projects/${segment(projectId)}/quicktest/url`, {
      ...options,
      body,
      query: { iterationId: params.iterationId, store: params.store },
    });
  }

  /** `GET /projects/{projectId}/tags` — list tags. */
  getTags(
    projectId: string,
    params: { iterationId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Tag[]> {
    return this.request<Tag[]>("GET", `/projects/${segment(projectId)}/tags`, {
      ...options,
      query: { ...params },
    });
  }

  /** `POST /projects/{projectId}/tags` — create a tag. */
  createTag(
    projectId: string,
    params: { name: string; description?: string; type?: TagType },
    options: RequestOptions = {}
  ): Promise<Tag> {
    return this.request<Tag>("POST", `/projects/${segment(projectId)}/tags`, {
      ...options,
      query: { ...params },
    });
  }

  /** `DELETE /projects/{projectId}/tags/{tagId}` — delete a tag. */
  deleteTag(projectId: string, tagId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", `/projects/${segment(projectId)}/tags/${segment(tagId)}`, {
      ...options,
    });
  }

  /** `GET /projects/{projectId}/tags/{tagId}` — get a tag. */
  getTag(
    projectId: string,
    tagId: string,
    params: { iterationId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Tag> {
    return this.request<Tag>("GET", `/projects/${segment(projectId)}/tags/${segment(tagId)}`, {
      ...options,
      query: { ...params },
    });
  }

  /** `PATCH /projects/{projectId}/tags/{tagId}` — update a tag. */
  updateTag(
    projectId: string,
    tagId: string,
    body: TagUpdate,
    options: RequestOptions = {}
  ): Promise<Tag> {
    return this.request<Tag>("PATCH", `/projects/${segment(projectId)}/tags/${segment(tagId)}`, {
      ...options,
      body,
    });
  }

  /** `POST /projects/{projectId}/tagsandregions/suggestions` — suggest tags and regions. */
  suggestTagsAndRegions(
    projectId: string,
    params: { iterationId: string; imageIds: readonly string[] },
    options: RequestOptions = {}
  ): Promise<SuggestedTagAndRegion[]> {
    return this.request<SuggestedTagAndRegion[]>(
      "POST",
      `/projects/${segment(projectId)}/tagsandregions/suggestions`,
      { ...options, query: { iterationId: params.iterationId, imageIds: params.imageIds } }
    );
  }

  /** `POST /projects/{projectId}/train` — queue a project for training. */
  trainProject(
    projectId: string,
    params: TrainProjectParams = {},
    options: RequestOptions = {}
  ): Promise<Iteration> {
    return this.request<Iteration>("POST", `/projects/${segment(projectId)}/train`, {
      ...options,
      body: params.trainingParameters,
      query: {
        trainingType: params.trainingType,
        reservedBudgetInHours: params.reservedBudgetInHours,
        forceTrain: params.forceTrain,
        notificationEmailAddress: params.notificationEmailAddress,
      },
    });
  }

  private async request<T>(
    method: string,
    path: string,
    options: RequestOptions & { query?: QueryRecord; body?: unknown; form?: FormData }
  ): Promise<T> {
    const url = this.buildUrl(path, options.query);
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
        if (this.apiKey !== undefined) {
          headers.set("Training-Key", sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json");

        let payload: BodyInit | undefined;
        if (options.form !== undefined) {
          payload = options.form;
        } else if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(options.body);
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
