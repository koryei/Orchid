/**
 * Zero-dependency TypeScript SDK for the Azure Custom Vision Training API v3.2.
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers`,
 * `AbortController`, `FormData` and `Blob`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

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
  baseUrl?: string;
  apiKey?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
}

export type ClassificationType = "Multiclass" | "Multilabel";
export type DomainType = "Classification" | "ObjectDetection";
export type ExportPlatform = "CoreML" | "TensorFlow" | "DockerFile" | "ONNX" | "VAIDK";
export type ExportFlavor = "Linux" | "Windows" | "ONNX10" | "ONNX12" | "ARM" | "TensorFlowNormal" | "TensorFlowLite";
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

/**
 * Compact route table: one `"METHOD /path"` row per OpenAPI operation.
 * Every SDK method and `SDK_ENDPOINTS` are derived from this single table.
 */
const ROWS: readonly string[] = [
  "GET /domains",
  "GET /domains/{domainId}",
  "GET /projects",
  "POST /projects",
  "POST /projects/import",
  "DELETE /projects/{projectId}",
  "GET /projects/{projectId}",
  "PATCH /projects/{projectId}",
  "GET /projects/{projectId}/export",
  "DELETE /projects/{projectId}/images",
  "POST /projects/{projectId}/images",
  "POST /projects/{projectId}/images/files",
  "GET /projects/{projectId}/images/id",
  "POST /projects/{projectId}/images/predictions",
  "DELETE /projects/{projectId}/images/regions",
  "POST /projects/{projectId}/images/regions",
  "POST /projects/{projectId}/images/suggested",
  "POST /projects/{projectId}/images/suggested/count",
  "GET /projects/{projectId}/images/tagged",
  "GET /projects/{projectId}/images/tagged/count",
  "DELETE /projects/{projectId}/images/tags",
  "POST /projects/{projectId}/images/tags",
  "GET /projects/{projectId}/images/untagged",
  "GET /projects/{projectId}/images/untagged/count",
  "POST /projects/{projectId}/images/urls",
  "POST /projects/{projectId}/images/{imageId}/regionproposals",
  "GET /projects/{projectId}/iterations",
  "DELETE /projects/{projectId}/iterations/{iterationId}",
  "GET /projects/{projectId}/iterations/{iterationId}",
  "PATCH /projects/{projectId}/iterations/{iterationId}",
  "GET /projects/{projectId}/iterations/{iterationId}/export",
  "POST /projects/{projectId}/iterations/{iterationId}/export",
  "GET /projects/{projectId}/iterations/{iterationId}/performance",
  "GET /projects/{projectId}/iterations/{iterationId}/performance/images",
  "GET /projects/{projectId}/iterations/{iterationId}/performance/images/count",
  "DELETE /projects/{projectId}/iterations/{iterationId}/publish",
  "POST /projects/{projectId}/iterations/{iterationId}/publish",
  "DELETE /projects/{projectId}/predictions",
  "POST /projects/{projectId}/predictions/query",
  "POST /projects/{projectId}/quicktest/image",
  "POST /projects/{projectId}/quicktest/url",
  "GET /projects/{projectId}/tags",
  "POST /projects/{projectId}/tags",
  "DELETE /projects/{projectId}/tags/{tagId}",
  "GET /projects/{projectId}/tags/{tagId}",
  "PATCH /projects/{projectId}/tags/{tagId}",
  "POST /projects/{projectId}/tagsandregions/suggestions",
  "POST /projects/{projectId}/train",
];

/** `[method, pathTemplate]` pairs split once at module load. */
const T: readonly (readonly [string, string])[] = ROWS.map((row) => {
  const gap = row.indexOf(" ");
  return [row.slice(0, gap), row.slice(gap + 1)];
});

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = T.map(([method, path]) => ({
  method,
  path,
  operationId: `${method}${path}`,
}));

const BASE = "https://southcentralus.api.cognitive.microsoft.com/customvision/v3.2/training";
const RETRYABLE = [429, 502, 503, 504];
const enc = encodeURIComponent;

/** Fill a path template's `{param}` slots from positional values, percent-encoded. */
function fill(template: string, args: readonly string[]): string {
  let index = 0;
  return template.replace(/\{[^}]+\}/g, () => enc(args[index++] ?? ""));
}

function header(name: string, value: string): [string, string] {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return [name, value];
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function abortError(): Error {
  const error = new Error("The operation was aborted");
  error.name = "AbortError";
  return error;
}

function blob(data: BinaryPayload): Blob {
  if (data instanceof Blob) {
    return data;
  }
  return new Blob([data instanceof Uint8Array ? new Uint8Array(data) : data]);
}

interface CallOptions extends RequestOptions {
  query?: QueryRecord;
  body?: unknown;
  form?: FormData;
}

/** Per-call options carrying a query-string bag. */
const Q = (options: RequestOptions, query: QueryRecord = {}): CallOptions => ({ ...options, query });

/**
 * Typed client for the Azure Custom Vision Training API v3.2.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.TRAINING_KEY });
 * const projects = await client.getProjects();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly key: string | undefined;
  private readonly extra: Readonly<Record<string, string>>;
  private readonly timeout: number;
  private readonly retries: number;
  private readonly delay: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE;
    this.key = options.apiKey;
    this.extra = options.headers ?? {};
    this.timeout = options.timeoutMs ?? 15000;
    this.retries = options.maxRetries ?? 2;
    this.delay = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: QueryRecord): URL {
    const base = this.baseUrl.replace(/\/$/, "");
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [k, v] of Object.entries(query ?? {})) {
      const text = Array.isArray(v) ? v.join(",") : v === undefined || v === null || v === "" ? undefined : String(v);
      if (text !== undefined) {
        url.searchParams.set(k, text);
      }
    }
    return url;
  }

  /** `GET /domains` — list the available domains. */
  getDomains(options: RequestOptions = {}): Promise<Domain[]> {
    return this.send(0, [], options);
  }

  /** `GET /domains/{domainId}` — information about a specific domain. */
  getDomain(domainId: string, options: RequestOptions = {}): Promise<Domain> {
    return this.send(1, [domainId], options);
  }

  /** `GET /projects` — list your projects. */
  getProjects(options: RequestOptions = {}): Promise<Project[]> {
    return this.send(2, [], options);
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
    return this.send(3, [], Q(options, { ...params }));
  }

  /** `POST /projects/import` — import a project from an export token. */
  importProject(token: string, options: RequestOptions = {}): Promise<Project> {
    return this.send(4, [], Q(options, { token }));
  }

  /** `DELETE /projects/{projectId}` — delete a project. */
  deleteProject(projectId: string, options: RequestOptions = {}): Promise<void> {
    return this.send(5, [projectId], options);
  }

  /** `GET /projects/{projectId}` — get a specific project. */
  getProject(projectId: string, options: RequestOptions = {}): Promise<Project> {
    return this.send(6, [projectId], options);
  }

  /** `PATCH /projects/{projectId}` — update a project. */
  updateProject(projectId: string, body: ProjectUpdate, options: RequestOptions = {}): Promise<Project> {
    return this.send(7, [projectId], { ...options, body });
  }

  /** `GET /projects/{projectId}/export` — export a project. */
  exportProject(projectId: string, options: RequestOptions = {}): Promise<ProjectExport> {
    return this.send(8, [projectId], options);
  }

  /** `DELETE /projects/{projectId}/images` — delete training images. */
  deleteImages(
    projectId: string,
    params: { imageIds?: readonly string[]; allImages?: boolean; allIterations?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send(9, [projectId], Q(options, { ...params }));
  }

  /** `POST /projects/{projectId}/images` — upload images as multipart form data. */
  createImagesFromData(
    projectId: string,
    params: { imageData: BinaryPayload; tagIds?: readonly string[] },
    options: RequestOptions = {}
  ): Promise<ImageCreateSummary> {
    const form = new FormData();
    form.append("imageData", blob(params.imageData), "image");
    return this.send(10, [projectId], { ...Q(options, { tagIds: params.tagIds }), form });
  }

  /** `POST /projects/{projectId}/images/files` — add a batch of image files. */
  createImagesFromFiles(
    projectId: string,
    body: ImageFileCreateBatch,
    options: RequestOptions = {}
  ): Promise<ImageCreateSummary> {
    return this.send(11, [projectId], { ...options, body });
  }

  /** `GET /projects/{projectId}/images/id` — get images by id. */
  getImagesByIds(
    projectId: string,
    params: { imageIds?: readonly string[]; iterationId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Image[]> {
    return this.send(12, [projectId], Q(options, { ...params }));
  }

  /** `POST /projects/{projectId}/images/predictions` — add predicted images. */
  createImagesFromPredictions(
    projectId: string,
    body: ImageIdCreateBatch,
    options: RequestOptions = {}
  ): Promise<ImageCreateSummary> {
    return this.send(13, [projectId], { ...options, body });
  }

  /** `DELETE /projects/{projectId}/images/regions` — delete image regions. */
  deleteImageRegions(projectId: string, regionIds: readonly string[], options: RequestOptions = {}): Promise<void> {
    return this.send(14, [projectId], Q(options, { regionIds }));
  }

  /** `POST /projects/{projectId}/images/regions` — create image regions. */
  createImageRegions(
    projectId: string,
    body: ImageRegionCreateBatch,
    options: RequestOptions = {}
  ): Promise<ImageRegionCreateSummary> {
    return this.send(15, [projectId], { ...options, body });
  }

  /** `POST /projects/{projectId}/images/suggested` — query suggested images. */
  querySuggestedImages(
    projectId: string,
    iterationId: string,
    body: SuggestedTagAndRegionQueryToken,
    options: RequestOptions = {}
  ): Promise<SuggestedTagAndRegionQuery> {
    return this.send(16, [projectId], { ...Q(options, { iterationId }), body });
  }

  /** `POST /projects/{projectId}/images/suggested/count` — count suggested images. */
  querySuggestedImageCount(
    projectId: string,
    iterationId: string,
    body: TagFilter,
    options: RequestOptions = {}
  ): Promise<Record<string, number>> {
    return this.send(17, [projectId], { ...Q(options, { iterationId }), body });
  }

  /** `GET /projects/{projectId}/images/tagged` — list tagged images. */
  getTaggedImages(projectId: string, params: ImageListParams = {}, options: RequestOptions = {}): Promise<Image[]> {
    return this.send(18, [projectId], Q(options, { ...params }));
  }

  /** `GET /projects/{projectId}/images/tagged/count` — count tagged images. */
  getTaggedImageCount(
    projectId: string,
    params: { iterationId?: string; tagIds?: readonly string[] } = {},
    options: RequestOptions = {}
  ): Promise<number> {
    return this.send(19, [projectId], Q(options, { ...params }));
  }

  /** `DELETE /projects/{projectId}/images/tags` — remove tags from images. */
  deleteImageTags(
    projectId: string,
    params: { imageIds: readonly string[]; tagIds: readonly string[] },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send(20, [projectId], Q(options, params));
  }

  /** `POST /projects/{projectId}/images/tags` — associate images with tags. */
  createImageTags(
    projectId: string,
    body: ImageTagCreateBatch,
    options: RequestOptions = {}
  ): Promise<ImageTagCreateSummary> {
    return this.send(21, [projectId], { ...options, body });
  }

  /** `GET /projects/{projectId}/images/untagged` — list untagged images. */
  getUntaggedImages(
    projectId: string,
    params: { iterationId?: string; orderBy?: ImageOrderBy; take?: number; skip?: number } = {},
    options: RequestOptions = {}
  ): Promise<Image[]> {
    return this.send(22, [projectId], Q(options, { ...params }));
  }

  /** `GET /projects/{projectId}/images/untagged/count` — count untagged images. */
  getUntaggedImageCount(
    projectId: string,
    params: { iterationId?: string } = {},
    options: RequestOptions = {}
  ): Promise<number> {
    return this.send(23, [projectId], Q(options, { ...params }));
  }

  /** `POST /projects/{projectId}/images/urls` — add images from urls. */
  createImagesFromUrls(
    projectId: string,
    body: ImageUrlCreateBatch,
    options: RequestOptions = {}
  ): Promise<ImageCreateSummary> {
    return this.send(24, [projectId], { ...options, body });
  }

  /** `POST /projects/{projectId}/images/{imageId}/regionproposals` — region proposals. */
  getImageRegionProposals(
    projectId: string,
    imageId: string,
    options: RequestOptions = {}
  ): Promise<ImageRegionProposal> {
    return this.send(25, [projectId, imageId], options);
  }

  /** `GET /projects/{projectId}/iterations` — list iterations. */
  getIterations(projectId: string, options: RequestOptions = {}): Promise<Iteration[]> {
    return this.send(26, [projectId], options);
  }

  /** `DELETE /projects/{projectId}/iterations/{iterationId}` — delete an iteration. */
  deleteIteration(projectId: string, iterationId: string, options: RequestOptions = {}): Promise<void> {
    return this.send(27, [projectId, iterationId], options);
  }

  /** `GET /projects/{projectId}/iterations/{iterationId}` — get an iteration. */
  getIteration(projectId: string, iterationId: string, options: RequestOptions = {}): Promise<Iteration> {
    return this.send(28, [projectId, iterationId], options);
  }

  /** `PATCH /projects/{projectId}/iterations/{iterationId}` — update an iteration. */
  updateIteration(
    projectId: string,
    iterationId: string,
    body: IterationUpdate,
    options: RequestOptions = {}
  ): Promise<Iteration> {
    return this.send(29, [projectId, iterationId], { ...options, body });
  }

  /** `GET /projects/{projectId}/iterations/{iterationId}/export` — list exports. */
  getExports(projectId: string, iterationId: string, options: RequestOptions = {}): Promise<Export[]> {
    return this.send(30, [projectId, iterationId], options);
  }

  /** `POST /projects/{projectId}/iterations/{iterationId}/export` — export an iteration. */
  exportIteration(
    projectId: string,
    iterationId: string,
    params: { platform: ExportPlatform; flavor?: ExportFlavor },
    options: RequestOptions = {}
  ): Promise<Export> {
    return this.send(31, [projectId, iterationId], Q(options, { ...params }));
  }

  /** `GET /projects/{projectId}/iterations/{iterationId}/performance` — iteration performance. */
  getIterationPerformance(
    projectId: string,
    iterationId: string,
    params: { threshold?: number; overlapThreshold?: number } = {},
    options: RequestOptions = {}
  ): Promise<IterationPerformance> {
    return this.send(32, [projectId, iterationId], Q(options, { ...params }));
  }

  /** `GET /projects/{projectId}/iterations/{iterationId}/performance/images` — image performances. */
  getImagePerformances(
    projectId: string,
    iterationId: string,
    params: ImageListParams = {},
    options: RequestOptions = {}
  ): Promise<ImagePerformance[]> {
    return this.send(33, [projectId, iterationId], Q(options, { ...params }));
  }

  /** `GET /projects/{projectId}/iterations/{iterationId}/performance/images/count` — image count. */
  getImagePerformanceCount(
    projectId: string,
    iterationId: string,
    params: { tagIds?: readonly string[] } = {},
    options: RequestOptions = {}
  ): Promise<number> {
    return this.send(34, [projectId, iterationId], Q(options, { ...params }));
  }

  /** `DELETE /projects/{projectId}/iterations/{iterationId}/publish` — unpublish an iteration. */
  unpublishIteration(projectId: string, iterationId: string, options: RequestOptions = {}): Promise<void> {
    return this.send(35, [projectId, iterationId], options);
  }

  /** `POST /projects/{projectId}/iterations/{iterationId}/publish` — publish an iteration. */
  publishIteration(
    projectId: string,
    iterationId: string,
    params: { publishName: string; predictionId: string },
    options: RequestOptions = {}
  ): Promise<boolean> {
    return this.send(36, [projectId, iterationId], Q(options, { ...params }));
  }

  /** `DELETE /projects/{projectId}/predictions` — delete predicted images. */
  deletePrediction(projectId: string, ids: readonly string[], options: RequestOptions = {}): Promise<void> {
    return this.send(37, [projectId], Q(options, { ids }));
  }

  /** `POST /projects/{projectId}/predictions/query` — query predicted images. */
  queryPredictions(
    projectId: string,
    body: PredictionQueryToken,
    options: RequestOptions = {}
  ): Promise<PredictionQueryResult> {
    return this.send(38, [projectId], { ...options, body });
  }

  /** `POST /projects/{projectId}/quicktest/image` — quick test an image. */
  quickTestImage(
    projectId: string,
    params: QuickTestParams & { imageData: BinaryPayload },
    options: RequestOptions = {}
  ): Promise<ImagePrediction> {
    const form = new FormData();
    form.append("imageData", blob(params.imageData), "image");
    return this.send(39, [projectId], {
      ...Q(options, { iterationId: params.iterationId, store: params.store }),
      form,
    });
  }

  /** `POST /projects/{projectId}/quicktest/url` — quick test an image url. */
  quickTestImageUrl(
    projectId: string,
    body: ImageUrl,
    params: QuickTestParams = {},
    options: RequestOptions = {}
  ): Promise<ImagePrediction> {
    return this.send(40, [projectId], {
      ...Q(options, { iterationId: params.iterationId, store: params.store }),
      body,
    });
  }

  /** `GET /projects/{projectId}/tags` — list tags. */
  getTags(projectId: string, params: { iterationId?: string } = {}, options: RequestOptions = {}): Promise<Tag[]> {
    return this.send(41, [projectId], Q(options, { ...params }));
  }

  /** `POST /projects/{projectId}/tags` — create a tag. */
  createTag(
    projectId: string,
    params: { name: string; description?: string; type?: TagType },
    options: RequestOptions = {}
  ): Promise<Tag> {
    return this.send(42, [projectId], Q(options, { ...params }));
  }

  /** `DELETE /projects/{projectId}/tags/{tagId}` — delete a tag. */
  deleteTag(projectId: string, tagId: string, options: RequestOptions = {}): Promise<void> {
    return this.send(43, [projectId, tagId], options);
  }

  /** `GET /projects/{projectId}/tags/{tagId}` — get a tag. */
  getTag(
    projectId: string,
    tagId: string,
    params: { iterationId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Tag> {
    return this.send(44, [projectId, tagId], Q(options, { ...params }));
  }

  /** `PATCH /projects/{projectId}/tags/{tagId}` — update a tag. */
  updateTag(projectId: string, tagId: string, body: TagUpdate, options: RequestOptions = {}): Promise<Tag> {
    return this.send(45, [projectId, tagId], { ...options, body });
  }

  /** `POST /projects/{projectId}/tagsandregions/suggestions` — suggest tags and regions. */
  suggestTagsAndRegions(
    projectId: string,
    params: { iterationId: string; imageIds: readonly string[] },
    options: RequestOptions = {}
  ): Promise<SuggestedTagAndRegion[]> {
    return this.send(46, [projectId], Q(options, { ...params }));
  }

  /** `POST /projects/{projectId}/train` — queue a project for training. */
  trainProject(projectId: string, params: TrainProjectParams = {}, options: RequestOptions = {}): Promise<Iteration> {
    const { trainingParameters, ...query } = params;
    return this.send(47, [projectId], { ...Q(options, { ...query }), body: trainingParameters });
  }

  private async send<T>(row: number, args: readonly string[], options: CallOptions): Promise<T> {
    if (options.signal?.aborted) {
      throw abortError();
    }
    const [method, template] = T[row] ?? ["GET", ""];
    const path = fill(template, args);
    const url = this.buildUrl(path, options.query);
    for (let attempt = 0; ; attempt += 1) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), this.timeout);
      const forward = (): void => ctrl.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [k, v] of Object.entries(this.extra)) {
          headers.set(...header(k, v));
        }
        if (this.key !== undefined) {
          headers.set(...header("Training-Key", this.key));
        }
        headers.set("Accept", "application/json");

        let payload: BodyInit | undefined = options.form;
        if (payload === undefined && options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: ctrl.signal });
        const text = await response.text();
        let parsed: unknown = text || undefined;
        if (text) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError("Malformed JSON response", 200, text);
            }
          }
        }

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.retries) {
          const after = Number(response.headers.get("Retry-After") ?? 0);
          await sleep(after > 0 ? Math.min(after * 1000, 2000) : this.delay * (attempt + 1));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (options.signal?.aborted) {
          throw error;
        }
        if (error instanceof ApiError || attempt >= this.retries) {
          throw error;
        }
        await sleep(this.delay * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
