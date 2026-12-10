/**
 * Zero-dependency TypeScript SDK for the Azure Custom Vision Training API (v2.1).
 *
 * Uses only Web Standards: fetch, URL, Headers, FormData and AbortController.
 */

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link TrainingApiClient}. */
export interface TrainingClientConfig {
  baseUrl?: string;
  trainingKey?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class TrainingApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "TrainingApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_BASE_URL =
  "https://southcentralus.api.cognitive.microsoft.com/customvision/v2.1/Training";

export type Classifier = "Multiclass" | "Multilabel";
export type DomainType = "Classification" | "ObjectDetection";
export type OrderBy = "Newest" | "Oldest";
export type PredictionOrderBy = OrderBy | "Suggested";
export type ExportPlatform = "CoreML" | "TensorFlow" | "DockerFile" | "ONNX";
export type ExportFlavor = "Linux" | "Windows";
export type ExportStatus = "Exporting" | "Failed" | "Done";
export type ImageUploadStatus =
  | "OK"
  | "OKDuplicate"
  | "ErrorSource"
  | "ErrorImageFormat"
  | "ErrorImageSize"
  | "ErrorStorage"
  | "ErrorLimitExceed"
  | "ErrorTagLimitExceed"
  | "ErrorRegionLimitExceed"
  | "ErrorUnknown";

/** A Custom Vision domain. */
export interface Domain extends JsonObject {
  enabled?: boolean;
  exportable?: boolean;
  id?: string;
  name?: string;
  type?: DomainType;
}

/** Settings attached to a project. */
export interface ProjectSettings extends JsonObject {
  classificationType?: Classifier;
  domainId?: string;
}

/** A training project. */
export interface Project extends JsonObject {
  created?: string;
  description?: string;
  id?: string;
  lastModified?: string;
  name?: string;
  settings?: ProjectSettings;
  thumbnailUri?: string;
}

/** A project tag. */
export interface Tag extends JsonObject {
  description?: string;
  id?: string;
  imageCount?: number;
  name?: string;
}

/** One trained iteration of a project. */
export interface Iteration extends JsonObject {
  classificationType?: Classifier;
  created?: string;
  domainId?: string;
  exportable?: boolean;
  id?: string;
  isDefault?: boolean;
  lastModified?: string;
  name?: string;
  projectId?: string;
  status?: string;
  trainedAt?: string;
}

/** One exported iteration artifact. */
export interface Export extends JsonObject {
  downloadUri?: string;
  flavor?: ExportFlavor;
  newerVersionAvailable?: boolean;
  platform?: ExportPlatform;
  status?: ExportStatus;
}

/** Axis-aligned rectangle in normalized coordinates. */
export interface BoundingBox extends JsonObject {
  height?: number;
  left?: number;
  top?: number;
  width?: number;
}

/** One tag prediction for an image. */
export interface Prediction extends JsonObject {
  boundingBox?: BoundingBox;
  probability?: number;
  tagId?: string;
  tagName?: string;
}

/** Tag assignment record on an image. */
export interface ImageTag extends JsonObject {
  created?: string;
  tagId?: string;
  tagName?: string;
}

/** Region annotation on an image. */
export interface ImageRegion extends JsonObject {
  created?: string;
  height?: number;
  left?: number;
  regionId?: string;
  tagId?: string;
  tagName?: string;
  top?: number;
  width?: number;
}

/** A training image. */
export interface Image extends JsonObject {
  created?: string;
  height?: number;
  id?: string;
  imageUri?: string;
  regions?: ImageRegion[];
  tags?: ImageTag[];
  thumbnailUri?: string;
  width?: number;
}

/** Result of uploading one image. */
export interface ImageCreateResult extends JsonObject {
  image?: Image;
  sourceUrl?: string;
  status?: ImageUploadStatus;
}

/** Result of a batch image upload. */
export interface ImageCreateSummary extends JsonObject {
  images?: ImageCreateResult[];
  isBatchSuccessful?: boolean;
}

/** Image performance model. */
export interface ImagePerformance extends JsonObject {
  created?: string;
  height?: number;
  id?: string;
  imageUri?: string;
  predictions?: Prediction[];
  regions?: ImageRegion[];
  tags?: ImageTag[];
  thumbnailUri?: string;
  width?: number;
}

/** Prediction produced by a quick test. */
export interface ImagePrediction extends JsonObject {
  created?: string;
  id?: string;
  iteration?: string;
  predictions?: Prediction[];
  project?: string;
}

/** Region proposal for one image. */
export interface RegionProposal extends JsonObject {
  boundingBox?: BoundingBox;
  confidence?: number;
}

/** Region proposals returned for an image. */
export interface ImageRegionProposal extends JsonObject {
  imageId?: string;
  projectId?: string;
  proposals?: RegionProposal[];
}

/** Per-tag performance metrics. */
export interface TagPerformance extends JsonObject {
  averagePrecision?: number;
  id?: string;
  name?: string;
  precision?: number;
  precisionStdDeviation?: number;
  recall?: number;
  recallStdDeviation?: number;
}

/** Detailed iteration performance metrics. */
export interface IterationPerformance extends JsonObject {
  averagePrecision?: number;
  perTagPerformance?: TagPerformance[];
  precision?: number;
  precisionStdDeviation?: number;
  recall?: number;
  recallStdDeviation?: number;
}

/** Threshold filter used when querying predictions. */
export interface PredictionQueryTag extends JsonObject {
  id?: string;
  maxThreshold?: number;
  minThreshold?: number;
}

/** Cursor token used to page through stored predictions. */
export interface PredictionQueryToken extends JsonObject {
  application?: string;
  continuation?: string;
  endTime?: string;
  iterationId?: string;
  maxCount?: number;
  orderBy?: PredictionOrderBy;
  session?: string;
  startTime?: string;
  tags?: PredictionQueryTag[];
}

/** Stored prediction result. */
export interface StoredImagePrediction extends JsonObject {
  created?: string;
  domain?: string;
  id?: string;
  imageUri?: string;
  iteration?: string;
  predictions?: Prediction[];
  project?: string;
  thumbnailUri?: string;
}

/** Paged prediction query response. */
export interface PredictionQueryResult extends JsonObject {
  results?: StoredImagePrediction[];
  token?: PredictionQueryToken;
}

/** Image referenced by URL. */
export interface ImageUrl extends JsonObject {
  url?: string;
}

/** Region annotation to create. */
export interface Region extends JsonObject {
  height: number;
  left: number;
  tagId: string;
  top: number;
  width: number;
}

/** One file-based image entry. */
export interface ImageFileCreateEntry extends JsonObject {
  contents?: string;
  name?: string;
  regions?: Region[];
  tagIds?: string[];
}

/** Batch of file-based images. */
export interface ImageFileCreateBatch extends JsonObject {
  images?: ImageFileCreateEntry[];
  tagIds?: string[];
}

/** One prediction-id image entry. */
export interface ImageIdCreateEntry extends JsonObject {
  id?: string;
  regions?: Region[];
  tagIds?: string[];
}

/** Batch of prediction-id images. */
export interface ImageIdCreateBatch extends JsonObject {
  images?: ImageIdCreateEntry[];
  tagIds?: string[];
}

/** One url-based image entry. */
export interface ImageUrlCreateEntry extends JsonObject {
  regions?: Region[];
  tagIds?: string[];
  url?: string;
}

/** Batch of url-based images. */
export interface ImageUrlCreateBatch extends JsonObject {
  images?: ImageUrlCreateEntry[];
  tagIds?: string[];
}

/** Region to create on an image. */
export interface ImageRegionCreateEntry extends JsonObject {
  height: number;
  imageId: string;
  left: number;
  tagId: string;
  top: number;
  width: number;
}

/** Batch of regions to create. */
export interface ImageRegionCreateBatch extends JsonObject {
  regions?: ImageRegionCreateEntry[];
}

/** Created region result. */
export interface ImageRegionCreateResult extends JsonObject {
  created?: string;
  height?: number;
  imageId?: string;
  left?: number;
  regionId?: string;
  tagId?: string;
  tagName?: string;
  top?: number;
  width?: number;
}

/** Summary of a region creation batch. */
export interface ImageRegionCreateSummary extends JsonObject {
  created?: ImageRegionCreateResult[];
  duplicated?: ImageRegionCreateEntry[];
  exceeded?: ImageRegionCreateEntry[];
}

/** Image/tag association to create. */
export interface ImageTagCreateEntry extends JsonObject {
  imageId?: string;
  tagId?: string;
}

/** Batch of image/tag associations. */
export interface ImageTagCreateBatch extends JsonObject {
  tags?: ImageTagCreateEntry[];
}

/** Summary of an image tag creation batch. */
export interface ImageTagCreateSummary extends JsonObject {
  created?: ImageTagCreateEntry[];
  duplicated?: ImageTagCreateEntry[];
  exceeded?: ImageTagCreateEntry[];
}

type QueryValue = string | number | boolean | string[] | number[] | undefined;

interface RequestSpec {
  pathParams?: Record<string, string>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  form?: Record<string, string | Blob>;
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function appendQuery(url: URL, query: Record<string, QueryValue>): void {
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      if (value.length === 0) continue;
      url.searchParams.set(key, value.join(","));
    } else {
      url.searchParams.set(key, String(value));
    }
  }
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/domains", operationId: "GetDomains" },
  { method: "GET", path: "/domains/{domainId}", operationId: "GetDomain" },
  { method: "GET", path: "/projects", operationId: "GetProjects" },
  { method: "POST", path: "/projects", operationId: "CreateProject" },
  { method: "DELETE", path: "/projects/{projectId}", operationId: "DeleteProject" },
  { method: "GET", path: "/projects/{projectId}", operationId: "GetProject" },
  { method: "PATCH", path: "/projects/{projectId}", operationId: "UpdateProject" },
  { method: "DELETE", path: "/projects/{projectId}/images", operationId: "DeleteImages" },
  { method: "POST", path: "/projects/{projectId}/images", operationId: "CreateImagesFromData" },
  {
    method: "POST",
    path: "/projects/{projectId}/images/files",
    operationId: "CreateImagesFromFiles",
  },
  { method: "GET", path: "/projects/{projectId}/images/id", operationId: "GetImagesByIds" },
  {
    method: "POST",
    path: "/projects/{projectId}/images/predictions",
    operationId: "CreateImagesFromPredictions",
  },
  {
    method: "DELETE",
    path: "/projects/{projectId}/images/regions",
    operationId: "DeleteImageRegions",
  },
  {
    method: "POST",
    path: "/projects/{projectId}/images/regions",
    operationId: "CreateImageRegions",
  },
  { method: "GET", path: "/projects/{projectId}/images/tagged", operationId: "GetTaggedImages" },
  {
    method: "GET",
    path: "/projects/{projectId}/images/tagged/count",
    operationId: "GetTaggedImageCount",
  },
  { method: "DELETE", path: "/projects/{projectId}/images/tags", operationId: "DeleteImageTags" },
  { method: "POST", path: "/projects/{projectId}/images/tags", operationId: "CreateImageTags" },
  {
    method: "GET",
    path: "/projects/{projectId}/images/untagged",
    operationId: "GetUntaggedImages",
  },
  {
    method: "GET",
    path: "/projects/{projectId}/images/untagged/count",
    operationId: "GetUntaggedImageCount",
  },
  { method: "POST", path: "/projects/{projectId}/images/urls", operationId: "CreateImagesFromUrls" },
  { method: "GET", path: "/projects/{projectId}/iterations", operationId: "GetIterations" },
  {
    method: "DELETE",
    path: "/projects/{projectId}/iterations/{iterationId}",
    operationId: "DeleteIteration",
  },
  {
    method: "GET",
    path: "/projects/{projectId}/iterations/{iterationId}",
    operationId: "GetIteration",
  },
  {
    method: "PATCH",
    path: "/projects/{projectId}/iterations/{iterationId}",
    operationId: "UpdateIteration",
  },
  {
    method: "GET",
    path: "/projects/{projectId}/iterations/{iterationId}/export",
    operationId: "GetExports",
  },
  {
    method: "POST",
    path: "/projects/{projectId}/iterations/{iterationId}/export",
    operationId: "ExportIteration",
  },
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
    path: "/projects/{projectId}/predictions",
    operationId: "DeletePrediction",
  },
  {
    method: "POST",
    path: "/projects/{projectId}/predictions/query",
    operationId: "QueryPredictions",
  },
  {
    method: "POST",
    path: "/projects/{projectId}/quicktest/image",
    operationId: "QuickTestImage",
  },
  { method: "POST", path: "/projects/{projectId}/quicktest/url", operationId: "QuickTestImageUrl" },
  { method: "GET", path: "/projects/{projectId}/tags", operationId: "GetTags" },
  { method: "POST", path: "/projects/{projectId}/tags", operationId: "CreateTag" },
  { method: "DELETE", path: "/projects/{projectId}/tags/{tagId}", operationId: "DeleteTag" },
  { method: "GET", path: "/projects/{projectId}/tags/{tagId}", operationId: "GetTag" },
  { method: "PATCH", path: "/projects/{projectId}/tags/{tagId}", operationId: "UpdateTag" },
  { method: "POST", path: "/projects/{projectId}/train", operationId: "TrainProject" },
  {
    method: "POST",
    path: "/{projectId}/images/{imageId}/regionproposals",
    operationId: "GetImageRegionProposals",
  },
];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/**
 * Client for the Azure Custom Vision Training API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so every endpoint method stays a thin, typed wrapper.
 */
export class TrainingApiClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: TrainingClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.defaultHeaders = {
      Accept: "application/json",
      ...(config.trainingKey === undefined ? {} : { "Training-Key": config.trainingKey }),
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    const base = new URL(this.baseUrl);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    return url.toString();
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    spec: RequestSpec = {},
    options?: RequestOptions
  ): Promise<T> {
    const url = new URL(this.buildUrl(fillPath(pathTemplate, spec.pathParams ?? {})));
    appendQuery(url, spec.query ?? {});
    const headers = new Headers(this.defaultHeaders);
    for (const [key, value] of Object.entries(options?.headers ?? {})) {
      headers.set(key, value);
    }
    let payload: string | FormData | undefined;
    if (spec.form !== undefined) {
      const form = new FormData();
      for (const [key, value] of Object.entries(spec.form)) {
        form.append(key, value);
      }
      payload = form;
    } else if (spec.body !== undefined) {
      payload = JSON.stringify(spec.body);
      headers.set("Content-Type", "application/json");
    }

    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const response = await this.fetchImpl(url.toString(), {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new TrainingApiError(
          `HTTP ${response.status} for ${method} ${pathTemplate}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof TrainingApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  getDomains(options?: RequestOptions): Promise<Domain[]> {
    return this.request<Domain[]>("GET", "/domains", {}, options);
  }

  getDomain(params: { domainId: string }, options?: RequestOptions): Promise<Domain> {
    return this.request<Domain>(
      "GET",
      "/domains/{domainId}",
      { pathParams: { domainId: params.domainId } },
      options
    );
  }

  getProjects(options?: RequestOptions): Promise<Project[]> {
    return this.request<Project[]>("GET", "/projects", {}, options);
  }

  createProject(
    params: {
      name: string;
      description?: string;
      domainId?: string;
      classificationType?: Classifier;
    },
    options?: RequestOptions
  ): Promise<Project> {
    return this.request<Project>(
      "POST",
      "/projects",
      {
        query: {
          name: params.name,
          description: params.description,
          domainId: params.domainId,
          classificationType: params.classificationType,
        },
      },
      options
    );
  }

  deleteProject(params: { projectId: string }, options?: RequestOptions): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/projects/{projectId}",
      { pathParams: { projectId: params.projectId } },
      options
    );
  }

  getProject(params: { projectId: string }, options?: RequestOptions): Promise<Project> {
    return this.request<Project>(
      "GET",
      "/projects/{projectId}",
      { pathParams: { projectId: params.projectId } },
      options
    );
  }

  updateProject(
    params: { projectId: string; project: Project },
    options?: RequestOptions
  ): Promise<Project> {
    return this.request<Project>(
      "PATCH",
      "/projects/{projectId}",
      { pathParams: { projectId: params.projectId }, body: params.project },
      options
    );
  }

  deleteImages(
    params: { projectId: string; imageIds: string[] },
    options?: RequestOptions
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/projects/{projectId}/images",
      { pathParams: { projectId: params.projectId }, query: { imageIds: params.imageIds } },
      options
    );
  }

  createImagesFromData(
    params: { projectId: string; tagIds?: string[]; imageData: string | Blob },
    options?: RequestOptions
  ): Promise<ImageCreateSummary> {
    const data =
      typeof params.imageData === "string"
        ? new Blob([params.imageData], { type: "application/octet-stream" })
        : params.imageData;
    return this.request<ImageCreateSummary>(
      "POST",
      "/projects/{projectId}/images",
      {
        pathParams: { projectId: params.projectId },
        query: { tagIds: params.tagIds },
        form: { imageData: data },
      },
      options
    );
  }

  createImagesFromFiles(
    params: { projectId: string; batch: ImageFileCreateBatch },
    options?: RequestOptions
  ): Promise<ImageCreateSummary> {
    return this.request<ImageCreateSummary>(
      "POST",
      "/projects/{projectId}/images/files",
      { pathParams: { projectId: params.projectId }, body: params.batch },
      options
    );
  }

  getImagesByIds(
    params: { projectId: string; imageIds?: string[]; iterationId?: string },
    options?: RequestOptions
  ): Promise<Image[]> {
    return this.request<Image[]>(
      "GET",
      "/projects/{projectId}/images/id",
      {
        pathParams: { projectId: params.projectId },
        query: { imageIds: params.imageIds, iterationId: params.iterationId },
      },
      options
    );
  }

  createImagesFromPredictions(
    params: { projectId: string; batch: ImageIdCreateBatch },
    options?: RequestOptions
  ): Promise<ImageCreateSummary> {
    return this.request<ImageCreateSummary>(
      "POST",
      "/projects/{projectId}/images/predictions",
      { pathParams: { projectId: params.projectId }, body: params.batch },
      options
    );
  }

  deleteImageRegions(
    params: { projectId: string; regionIds: string[] },
    options?: RequestOptions
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/projects/{projectId}/images/regions",
      { pathParams: { projectId: params.projectId }, query: { regionIds: params.regionIds } },
      options
    );
  }

  createImageRegions(
    params: { projectId: string; batch: ImageRegionCreateBatch },
    options?: RequestOptions
  ): Promise<ImageRegionCreateSummary> {
    return this.request<ImageRegionCreateSummary>(
      "POST",
      "/projects/{projectId}/images/regions",
      { pathParams: { projectId: params.projectId }, body: params.batch },
      options
    );
  }

  getTaggedImages(
    params: {
      projectId: string;
      iterationId?: string;
      tagIds?: string[];
      orderBy?: OrderBy;
      take?: number;
      skip?: number;
    },
    options?: RequestOptions
  ): Promise<Image[]> {
    return this.request<Image[]>(
      "GET",
      "/projects/{projectId}/images/tagged",
      {
        pathParams: { projectId: params.projectId },
        query: {
          iterationId: params.iterationId,
          tagIds: params.tagIds,
          orderBy: params.orderBy,
          take: params.take,
          skip: params.skip,
        },
      },
      options
    );
  }

  getTaggedImageCount(
    params: { projectId: string; iterationId?: string; tagIds?: string[] },
    options?: RequestOptions
  ): Promise<number> {
    return this.request<number>(
      "GET",
      "/projects/{projectId}/images/tagged/count",
      {
        pathParams: { projectId: params.projectId },
        query: { iterationId: params.iterationId, tagIds: params.tagIds },
      },
      options
    );
  }

  deleteImageTags(
    params: { projectId: string; imageIds: string[]; tagIds: string[] },
    options?: RequestOptions
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/projects/{projectId}/images/tags",
      {
        pathParams: { projectId: params.projectId },
        query: { imageIds: params.imageIds, tagIds: params.tagIds },
      },
      options
    );
  }

  createImageTags(
    params: { projectId: string; batch: ImageTagCreateBatch },
    options?: RequestOptions
  ): Promise<ImageTagCreateSummary> {
    return this.request<ImageTagCreateSummary>(
      "POST",
      "/projects/{projectId}/images/tags",
      { pathParams: { projectId: params.projectId }, body: params.batch },
      options
    );
  }

  getUntaggedImages(
    params: {
      projectId: string;
      iterationId?: string;
      orderBy?: OrderBy;
      take?: number;
      skip?: number;
    },
    options?: RequestOptions
  ): Promise<Image[]> {
    return this.request<Image[]>(
      "GET",
      "/projects/{projectId}/images/untagged",
      {
        pathParams: { projectId: params.projectId },
        query: {
          iterationId: params.iterationId,
          orderBy: params.orderBy,
          take: params.take,
          skip: params.skip,
        },
      },
      options
    );
  }

  getUntaggedImageCount(
    params: { projectId: string; iterationId?: string },
    options?: RequestOptions
  ): Promise<number> {
    return this.request<number>(
      "GET",
      "/projects/{projectId}/images/untagged/count",
      {
        pathParams: { projectId: params.projectId },
        query: { iterationId: params.iterationId },
      },
      options
    );
  }

  createImagesFromUrls(
    params: { projectId: string; batch: ImageUrlCreateBatch },
    options?: RequestOptions
  ): Promise<ImageCreateSummary> {
    return this.request<ImageCreateSummary>(
      "POST",
      "/projects/{projectId}/images/urls",
      { pathParams: { projectId: params.projectId }, body: params.batch },
      options
    );
  }

  getIterations(params: { projectId: string }, options?: RequestOptions): Promise<Iteration[]> {
    return this.request<Iteration[]>(
      "GET",
      "/projects/{projectId}/iterations",
      { pathParams: { projectId: params.projectId } },
      options
    );
  }

  deleteIteration(
    params: { projectId: string; iterationId: string },
    options?: RequestOptions
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/projects/{projectId}/iterations/{iterationId}",
      { pathParams: { projectId: params.projectId, iterationId: params.iterationId } },
      options
    );
  }

  getIteration(
    params: { projectId: string; iterationId: string },
    options?: RequestOptions
  ): Promise<Iteration> {
    return this.request<Iteration>(
      "GET",
      "/projects/{projectId}/iterations/{iterationId}",
      { pathParams: { projectId: params.projectId, iterationId: params.iterationId } },
      options
    );
  }

  updateIteration(
    params: { projectId: string; iterationId: string; iteration: Iteration },
    options?: RequestOptions
  ): Promise<Iteration> {
    return this.request<Iteration>(
      "PATCH",
      "/projects/{projectId}/iterations/{iterationId}",
      {
        pathParams: { projectId: params.projectId, iterationId: params.iterationId },
        body: params.iteration,
      },
      options
    );
  }

  getExports(
    params: { projectId: string; iterationId: string },
    options?: RequestOptions
  ): Promise<Export[]> {
    return this.request<Export[]>(
      "GET",
      "/projects/{projectId}/iterations/{iterationId}/export",
      { pathParams: { projectId: params.projectId, iterationId: params.iterationId } },
      options
    );
  }

  exportIteration(
    params: {
      projectId: string;
      iterationId: string;
      platform: ExportPlatform;
      flavor?: ExportFlavor;
    },
    options?: RequestOptions
  ): Promise<Export> {
    return this.request<Export>(
      "POST",
      "/projects/{projectId}/iterations/{iterationId}/export",
      {
        pathParams: { projectId: params.projectId, iterationId: params.iterationId },
        query: { platform: params.platform, flavor: params.flavor },
      },
      options
    );
  }

  getIterationPerformance(
    params: {
      projectId: string;
      iterationId: string;
      threshold?: number;
      overlapThreshold?: number;
    },
    options?: RequestOptions
  ): Promise<IterationPerformance> {
    return this.request<IterationPerformance>(
      "GET",
      "/projects/{projectId}/iterations/{iterationId}/performance",
      {
        pathParams: { projectId: params.projectId, iterationId: params.iterationId },
        query: { threshold: params.threshold, overlapThreshold: params.overlapThreshold },
      },
      options
    );
  }

  getImagePerformances(
    params: {
      projectId: string;
      iterationId: string;
      tagIds?: string[];
      orderBy?: OrderBy;
      take?: number;
      skip?: number;
    },
    options?: RequestOptions
  ): Promise<ImagePerformance[]> {
    return this.request<ImagePerformance[]>(
      "GET",
      "/projects/{projectId}/iterations/{iterationId}/performance/images",
      {
        pathParams: { projectId: params.projectId, iterationId: params.iterationId },
        query: {
          tagIds: params.tagIds,
          orderBy: params.orderBy,
          take: params.take,
          skip: params.skip,
        },
      },
      options
    );
  }

  getImagePerformanceCount(
    params: { projectId: string; iterationId: string; tagIds?: string[] },
    options?: RequestOptions
  ): Promise<number> {
    return this.request<number>(
      "GET",
      "/projects/{projectId}/iterations/{iterationId}/performance/images/count",
      {
        pathParams: { projectId: params.projectId, iterationId: params.iterationId },
        query: { tagIds: params.tagIds },
      },
      options
    );
  }

  deletePrediction(params: { projectId: string; ids: string[] }, options?: RequestOptions): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/projects/{projectId}/predictions",
      { pathParams: { projectId: params.projectId }, query: { ids: params.ids } },
      options
    );
  }

  queryPredictions(
    params: { projectId: string; token: PredictionQueryToken },
    options?: RequestOptions
  ): Promise<PredictionQueryResult> {
    return this.request<PredictionQueryResult>(
      "POST",
      "/projects/{projectId}/predictions/query",
      { pathParams: { projectId: params.projectId }, body: params.token },
      options
    );
  }

  quickTestImage(
    params: { projectId: string; iterationId?: string; imageData: string | Blob },
    options?: RequestOptions
  ): Promise<ImagePrediction> {
    const data =
      typeof params.imageData === "string"
        ? new Blob([params.imageData], { type: "application/octet-stream" })
        : params.imageData;
    return this.request<ImagePrediction>(
      "POST",
      "/projects/{projectId}/quicktest/image",
      {
        pathParams: { projectId: params.projectId },
        query: { iterationId: params.iterationId },
        form: { imageData: data },
      },
      options
    );
  }

  quickTestImageUrl(
    params: { projectId: string; iterationId?: string; imageUrl: ImageUrl },
    options?: RequestOptions
  ): Promise<ImagePrediction> {
    return this.request<ImagePrediction>(
      "POST",
      "/projects/{projectId}/quicktest/url",
      {
        pathParams: { projectId: params.projectId },
        query: { iterationId: params.iterationId },
        body: params.imageUrl,
      },
      options
    );
  }

  getTags(
    params: { projectId: string; iterationId?: string },
    options?: RequestOptions
  ): Promise<Tag[]> {
    return this.request<Tag[]>(
      "GET",
      "/projects/{projectId}/tags",
      {
        pathParams: { projectId: params.projectId },
        query: { iterationId: params.iterationId },
      },
      options
    );
  }

  createTag(
    params: { projectId: string; name: string; description?: string },
    options?: RequestOptions
  ): Promise<Tag> {
    return this.request<Tag>(
      "POST",
      "/projects/{projectId}/tags",
      {
        pathParams: { projectId: params.projectId },
        query: { name: params.name, description: params.description },
      },
      options
    );
  }

  deleteTag(params: { projectId: string; tagId: string }, options?: RequestOptions): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/projects/{projectId}/tags/{tagId}",
      { pathParams: { projectId: params.projectId, tagId: params.tagId } },
      options
    );
  }

  getTag(
    params: { projectId: string; tagId: string; iterationId?: string },
    options?: RequestOptions
  ): Promise<Tag> {
    return this.request<Tag>(
      "GET",
      "/projects/{projectId}/tags/{tagId}",
      {
        pathParams: { projectId: params.projectId, tagId: params.tagId },
        query: { iterationId: params.iterationId },
      },
      options
    );
  }

  updateTag(
    params: { projectId: string; tagId: string; tag: Tag },
    options?: RequestOptions
  ): Promise<Tag> {
    return this.request<Tag>(
      "PATCH",
      "/projects/{projectId}/tags/{tagId}",
      {
        pathParams: { projectId: params.projectId, tagId: params.tagId },
        body: params.tag,
      },
      options
    );
  }

  trainProject(params: { projectId: string }, options?: RequestOptions): Promise<Iteration> {
    return this.request<Iteration>(
      "POST",
      "/projects/{projectId}/train",
      { pathParams: { projectId: params.projectId } },
      options
    );
  }

  getImageRegionProposals(
    params: { projectId: string; imageId: string },
    options?: RequestOptions
  ): Promise<ImageRegionProposal> {
    return this.request<ImageRegionProposal>(
      "POST",
      "/{projectId}/images/{imageId}/regionproposals",
      { pathParams: { projectId: params.projectId, imageId: params.imageId } },
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: TrainingClientConfig = {}): TrainingApiClient {
  return new TrainingApiClient(config);
}
