/**
 * Zero-dependency TypeScript SDK for the Microsoft Custom Vision Training API v2.2
 * (`apisguru-apis-microsoft.com-cognitiveservices-training-2.2-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `AbortController`, `FormData` and `Blob`.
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
  { method: "DELETE", path: "/projects/{projectId}", operationId: "DeleteProject" },
  { method: "GET", path: "/projects/{projectId}", operationId: "GetProject" },
  { method: "PATCH", path: "/projects/{projectId}", operationId: "UpdateProject" },
  { method: "DELETE", path: "/projects/{projectId}/images", operationId: "DeleteImages" },
  { method: "POST", path: "/projects/{projectId}/images", operationId: "CreateImagesFromData" },
  { method: "POST", path: "/projects/{projectId}/images/files", operationId: "CreateImagesFromFiles" },
  { method: "GET", path: "/projects/{projectId}/images/id", operationId: "GetImagesByIds" },
  {
    method: "POST",
    path: "/projects/{projectId}/images/predictions",
    operationId: "CreateImagesFromPredictions",
  },
  { method: "DELETE", path: "/projects/{projectId}/images/regions", operationId: "DeleteImageRegions" },
  { method: "POST", path: "/projects/{projectId}/images/regions", operationId: "CreateImageRegions" },
  { method: "GET", path: "/projects/{projectId}/images/tagged", operationId: "GetTaggedImages" },
  {
    method: "GET",
    path: "/projects/{projectId}/images/tagged/count",
    operationId: "GetTaggedImageCount",
  },
  { method: "DELETE", path: "/projects/{projectId}/images/tags", operationId: "DeleteImageTags" },
  { method: "POST", path: "/projects/{projectId}/images/tags", operationId: "CreateImageTags" },
  { method: "GET", path: "/projects/{projectId}/images/untagged", operationId: "GetUntaggedImages" },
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
  { method: "GET", path: "/projects/{projectId}/iterations/{iterationId}", operationId: "GetIteration" },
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
  { method: "DELETE", path: "/projects/{projectId}/predictions", operationId: "DeletePrediction" },
  { method: "POST", path: "/projects/{projectId}/predictions/query", operationId: "QueryPredictions" },
  { method: "POST", path: "/projects/{projectId}/quicktest/image", operationId: "QuickTestImage" },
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

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter (arrays are comma-joined, `style: form, explode: false`). */
export type QueryValue = string | number | boolean | null | undefined | readonly (string | number)[];

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Request payload kinds accepted by the client. */
export type RequestBody = FormData | Blob | ArrayBuffer | string | object;

/** Axis-aligned bounding box in normalised image coordinates. */
export interface BoundingBox {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** A region annotated on an image. */
export interface Region {
  readonly tagId: string;
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** A project domain. */
export interface Domain {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly exportable?: boolean;
  readonly enabled?: boolean;
}

/** Settings associated with a project. */
export interface ProjectSettings {
  readonly domainId: string;
  readonly classificationType?: string;
}

/** A Custom Vision project. */
export interface Project {
  readonly id?: string;
  readonly name?: string;
  readonly description?: string;
  readonly settings?: ProjectSettings;
  readonly created?: string;
  readonly lastModified?: string;
  readonly thumbnailUri?: string;
}

/** A tag inside a project. */
export interface Tag {
  readonly id?: string;
  readonly name?: string;
  readonly description?: string;
  readonly type?: string;
  readonly imageCount?: number;
}

/** A training iteration of a project. */
export interface Iteration {
  readonly id?: string;
  readonly name?: string;
  readonly projectId?: string;
  readonly domainId?: string;
  readonly isDefault?: boolean;
  readonly status?: string;
  readonly exportable?: boolean;
  readonly classificationType?: string;
  readonly created?: string;
  readonly lastModified?: string;
  readonly trainedAt?: string;
}

/** An exported iteration artifact. */
export interface Export {
  readonly platform?: string;
  readonly flavor?: string;
  readonly status?: string;
  readonly downloadUri?: string;
  readonly newerVersionAvailable?: boolean;
}

/** A training image. */
export interface Image {
  readonly id?: string;
  readonly created?: string;
  readonly width?: number;
  readonly height?: number;
  readonly originalImageUri?: string;
  readonly resizedImageUri?: string;
  readonly thumbnailUri?: string;
  readonly tags?: readonly ImageTag[];
  readonly regions?: readonly ImageRegion[];
}

/** A tag attached to an image. */
export interface ImageTag {
  readonly tagId?: string;
  readonly tagName?: string;
  readonly created?: string;
}

/** A region attached to an image. */
export interface ImageRegion {
  readonly regionId?: string;
  readonly tagId?: string;
  readonly tagName?: string;
  readonly left?: number;
  readonly top?: number;
  readonly width?: number;
  readonly height?: number;
  readonly created?: string;
}

/** A single image creation result. */
export interface ImageCreateResult {
  readonly image?: Image;
  readonly sourceUrl?: string;
  readonly status?: string;
}

/** Response of every image-creation endpoint. */
export interface ImageCreateSummary {
  readonly isBatchSuccessful?: boolean;
  readonly images?: readonly ImageCreateResult[];
}

/** Entry of an image-file batch. */
export interface ImageFileCreateEntry {
  readonly name?: string;
  readonly contents?: string;
  readonly tagIds?: readonly string[];
  readonly regions?: readonly Region[];
}

/** Batch of image files to upload. */
export interface ImageFileCreateBatch {
  readonly images?: readonly ImageFileCreateEntry[];
  readonly tagIds?: readonly string[];
}

/** Entry of an image-id batch. */
export interface ImageIdCreateEntry {
  readonly id?: string;
  readonly tagIds?: readonly string[];
  readonly regions?: readonly Region[];
}

/** Batch of predicted image ids. */
export interface ImageIdCreateBatch {
  readonly images?: readonly ImageIdCreateEntry[];
  readonly tagIds?: readonly string[];
}

/** Entry of an image-url batch. */
export interface ImageUrlCreateEntry {
  readonly url?: string;
  readonly tagIds?: readonly string[];
  readonly regions?: readonly Region[];
}

/** Batch of image urls. */
export interface ImageUrlCreateBatch {
  readonly images?: readonly ImageUrlCreateEntry[];
  readonly tagIds?: readonly string[];
}

/** A single image url payload. */
export interface ImageUrl {
  readonly url?: string;
}

/** Entry associating a region to an image. */
export interface ImageRegionCreateEntry {
  readonly imageId: string;
  readonly tagId: string;
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** Batch of image regions to create. */
export interface ImageRegionCreateBatch {
  readonly regions?: readonly ImageRegionCreateEntry[];
}

/** Created image region. */
export interface ImageRegionCreateResult extends ImageRegionCreateEntry {
  readonly regionId?: string;
  readonly tagName?: string;
  readonly created?: string;
}

/** Summary of a region creation request. */
export interface ImageRegionCreateSummary {
  readonly created?: readonly ImageRegionCreateResult[];
  readonly duplicated?: readonly ImageRegionCreateEntry[];
  readonly exceeded?: readonly ImageRegionCreateEntry[];
}

/** Entry associating a tag to an image. */
export interface ImageTagCreateEntry {
  readonly imageId: string;
  readonly tagId: string;
}

/** Batch of image tags to create. */
export interface ImageTagCreateBatch {
  readonly tags?: readonly ImageTagCreateEntry[];
}

/** Summary of a tag creation request. */
export interface ImageTagCreateSummary {
  readonly created?: readonly ImageTagCreateEntry[];
  readonly duplicated?: readonly ImageTagCreateEntry[];
  readonly exceeded?: readonly ImageTagCreateEntry[];
}

/** A model prediction for a tag. */
export interface Prediction {
  readonly tagId?: string;
  readonly tagName?: string;
  readonly probability?: number;
  readonly boundingBox?: BoundingBox;
}

/** Result of a quick-test classification. */
export interface ImagePrediction {
  readonly id?: string;
  readonly project?: string;
  readonly iteration?: string;
  readonly created?: string;
  readonly predictions?: readonly Prediction[];
}

/** Detailed performance of a trained iteration. */
export interface IterationPerformance {
  readonly precision?: number;
  readonly precisionStdDeviation?: number;
  readonly recall?: number;
  readonly recallStdDeviation?: number;
  readonly averagePrecision?: number;
  readonly perTagPerformance?: readonly TagPerformance[];
}

/** Per-tag performance metrics. */
export interface TagPerformance {
  readonly id?: string;
  readonly name?: string;
  readonly precision?: number;
  readonly precisionStdDeviation?: number;
  readonly recall?: number;
  readonly recallStdDeviation?: number;
  readonly averagePrecision?: number;
}

/** Performance of a single image. */
export interface ImagePerformance {
  readonly id?: string;
  readonly created?: string;
  readonly width?: number;
  readonly height?: number;
  readonly imageUri?: string;
  readonly thumbnailUri?: string;
  readonly predictions?: readonly Prediction[];
  readonly tags?: readonly ImageTag[];
  readonly regions?: readonly ImageRegion[];
}

/** Tag filter of a prediction query. */
export interface PredictionQueryTag {
  readonly id?: string;
  readonly minThreshold?: number;
  readonly maxThreshold?: number;
}

/** Continuation token of a prediction query. */
export interface PredictionQueryToken {
  readonly application?: string;
  readonly session?: string;
  readonly continuation?: string;
  readonly maxCount?: number;
  readonly orderBy?: string;
  readonly tags?: readonly PredictionQueryTag[];
  readonly iterationId?: string;
  readonly startTime?: string;
  readonly endTime?: string;
}

/** A stored prediction returned by a query. */
export interface StoredImagePrediction {
  readonly id?: string;
  readonly project?: string;
  readonly iteration?: string;
  readonly created?: string;
  readonly domain?: string;
  readonly originalImageUri?: string;
  readonly resizedImageUri?: string;
  readonly thumbnailUri?: string;
  readonly predictions?: readonly Prediction[];
}

/** Paged result of a prediction query. */
export interface PredictionQueryResult {
  readonly token?: PredictionQueryToken;
  readonly results?: readonly StoredImagePrediction[];
}

/** A proposed region with its confidence. */
export interface RegionProposal {
  readonly confidence?: number;
  readonly boundingBox?: BoundingBox;
}

/** Region proposals for an image. */
export interface ImageRegionProposal {
  readonly projectId?: string;
  readonly imageId?: string;
  readonly proposals?: readonly RegionProposal[];
}

/** Constructor options for {@link TrainingClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Value of the required `Training-Key` header. */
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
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

const DEFAULT_BASE_URL =
  "https://southcentralus.api.cognitive.microsoft.com/customvision/v2.2/Training";
const API_KEY_HEADER = "Training-Key";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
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

function appendQuery(url: URL, query: Record<string, QueryValue> | undefined): void {
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === "") continue;
    url.searchParams.set(key, typeof value === "object" ? value.join(",") : String(value));
  }
}

/** Copy bytes into a plain `ArrayBuffer` so they are valid `BlobPart`/`BodyInit` values. */
function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const out = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(out).set(bytes);
  return out;
}

function imageForm(data: Blob | Uint8Array): FormData {
  const form = new FormData();
  if (data instanceof Blob) {
    form.append("imageData", data);
  } else {
    form.append("imageData", new Blob([toArrayBuffer(data)]));
  }
  return form;
}

/**
 * Typed client for the Microsoft Custom Vision Training API v2.2.
 *
 * @example
 * const client = new TrainingClient({ apiKey: process.env.TRAINING_KEY });
 * const projects = await client.getProjects();
 */
export class TrainingClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    const headers: Record<string, string> = { ...(options.headers ?? {}) };
    if (options.apiKey) {
      headers[API_KEY_HEADER] = options.apiKey;
    }
    this.headers = headers;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query);
    return url;
  }

  /** `GET /domains` — get a list of the available domains. */
  async getDomains(options: RequestOptions = {}): Promise<readonly Domain[]> {
    return this.request<readonly Domain[]>("GET", "/domains", {}, undefined, undefined, options);
  }

  /** `GET /domains/{domainId}` — get information about a specific domain. */
  async getDomain(domainId: string, options: RequestOptions = {}): Promise<Domain> {
    return this.request<Domain>("GET", "/domains/{domainId}", { domainId }, undefined, undefined, options);
  }

  /** `GET /projects` — get your projects. */
  async getProjects(options: RequestOptions = {}): Promise<readonly Project[]> {
    return this.request<readonly Project[]>("GET", "/projects", {}, undefined, undefined, options);
  }

  /** `POST /projects` — create a project. */
  async createProject(
    name: string,
    params: { description?: string; domainId?: string; classificationType?: string } = {},
    options: RequestOptions = {}
  ): Promise<Project> {
    const query: Record<string, QueryValue> = {
      name,
      description: params.description,
      domainId: params.domainId,
      classificationType: params.classificationType,
    };
    return this.request<Project>("POST", "/projects", {}, query, undefined, options);
  }

  /** `DELETE /projects/{projectId}` — delete a specific project. */
  async deleteProject(projectId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/projects/{projectId}", { projectId }, undefined, undefined, options);
  }

  /** `GET /projects/{projectId}` — get a specific project. */
  async getProject(projectId: string, options: RequestOptions = {}): Promise<Project> {
    return this.request<Project>("GET", "/projects/{projectId}", { projectId }, undefined, undefined, options);
  }

  /** `PATCH /projects/{projectId}` — update a specific project. */
  async updateProject(projectId: string, body: Project, options: RequestOptions = {}): Promise<Project> {
    return this.request<Project>("PATCH", "/projects/{projectId}", { projectId }, undefined, body, options);
  }

  /** `DELETE /projects/{projectId}/images` — delete images from the training set. */
  async deleteImages(
    projectId: string,
    imageIds: readonly string[],
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/projects/{projectId}/images",
      { projectId },
      { imageIds },
      undefined,
      options
    );
  }

  /** `POST /projects/{projectId}/images` — add images from raw binary data. */
  async createImagesFromData(
    projectId: string,
    imageData: Blob | Uint8Array,
    tagIds?: readonly string[],
    options: RequestOptions = {}
  ): Promise<ImageCreateSummary> {
    return this.request<ImageCreateSummary>(
      "POST",
      "/projects/{projectId}/images",
      { projectId },
      { tagIds },
      imageForm(imageData),
      options
    );
  }

  /** `POST /projects/{projectId}/images/files` — add a batch of image files. */
  async createImagesFromFiles(
    projectId: string,
    body: ImageFileCreateBatch,
    options: RequestOptions = {}
  ): Promise<ImageCreateSummary> {
    return this.request<ImageCreateSummary>(
      "POST",
      "/projects/{projectId}/images/files",
      { projectId },
      undefined,
      body,
      options
    );
  }

  /** `GET /projects/{projectId}/images/id` — get images by id for an iteration. */
  async getImagesByIds(
    projectId: string,
    params: { imageIds?: readonly string[]; iterationId?: string } = {},
    options: RequestOptions = {}
  ): Promise<readonly Image[]> {
    return this.request<readonly Image[]>(
      "GET",
      "/projects/{projectId}/images/id",
      { projectId },
      { imageIds: params.imageIds, iterationId: params.iterationId },
      undefined,
      options
    );
  }

  /** `POST /projects/{projectId}/images/predictions` — add predicted images to the training set. */
  async createImagesFromPredictions(
    projectId: string,
    body: ImageIdCreateBatch,
    options: RequestOptions = {}
  ): Promise<ImageCreateSummary> {
    return this.request<ImageCreateSummary>(
      "POST",
      "/projects/{projectId}/images/predictions",
      { projectId },
      undefined,
      body,
      options
    );
  }

  /** `DELETE /projects/{projectId}/images/regions` — delete a set of image regions. */
  async deleteImageRegions(
    projectId: string,
    regionIds: readonly string[],
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/projects/{projectId}/images/regions",
      { projectId },
      { regionIds },
      undefined,
      options
    );
  }

  /** `POST /projects/{projectId}/images/regions` — create a set of image regions. */
  async createImageRegions(
    projectId: string,
    body: ImageRegionCreateBatch,
    options: RequestOptions = {}
  ): Promise<ImageRegionCreateSummary> {
    return this.request<ImageRegionCreateSummary>(
      "POST",
      "/projects/{projectId}/images/regions",
      { projectId },
      undefined,
      body,
      options
    );
  }

  /** `GET /projects/{projectId}/images/tagged` — get tagged images. */
  async getTaggedImages(
    projectId: string,
    params: {
      iterationId?: string;
      tagIds?: readonly string[];
      orderBy?: string;
      take?: number;
      skip?: number;
    } = {},
    options: RequestOptions = {}
  ): Promise<readonly Image[]> {
    return this.request<readonly Image[]>(
      "GET",
      "/projects/{projectId}/images/tagged",
      { projectId },
      {
        iterationId: params.iterationId,
        tagIds: params.tagIds,
        orderBy: params.orderBy,
        take: params.take,
        skip: params.skip,
      },
      undefined,
      options
    );
  }

  /** `GET /projects/{projectId}/images/tagged/count` — count tagged images. */
  async getTaggedImageCount(
    projectId: string,
    params: { iterationId?: string; tagIds?: readonly string[] } = {},
    options: RequestOptions = {}
  ): Promise<number> {
    return this.request<number>(
      "GET",
      "/projects/{projectId}/images/tagged/count",
      { projectId },
      { iterationId: params.iterationId, tagIds: params.tagIds },
      undefined,
      options
    );
  }

  /** `DELETE /projects/{projectId}/images/tags` — remove tags from images. */
  async deleteImageTags(
    projectId: string,
    imageIds: readonly string[],
    tagIds: readonly string[],
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/projects/{projectId}/images/tags",
      { projectId },
      { imageIds, tagIds },
      undefined,
      options
    );
  }

  /** `POST /projects/{projectId}/images/tags` — associate images with tags. */
  async createImageTags(
    projectId: string,
    body: ImageTagCreateBatch,
    options: RequestOptions = {}
  ): Promise<ImageTagCreateSummary> {
    return this.request<ImageTagCreateSummary>(
      "POST",
      "/projects/{projectId}/images/tags",
      { projectId },
      undefined,
      body,
      options
    );
  }

  /** `GET /projects/{projectId}/images/untagged` — get untagged images. */
  async getUntaggedImages(
    projectId: string,
    params: { iterationId?: string; orderBy?: string; take?: number; skip?: number } = {},
    options: RequestOptions = {}
  ): Promise<readonly Image[]> {
    return this.request<readonly Image[]>(
      "GET",
      "/projects/{projectId}/images/untagged",
      { projectId },
      {
        iterationId: params.iterationId,
        orderBy: params.orderBy,
        take: params.take,
        skip: params.skip,
      },
      undefined,
      options
    );
  }

  /** `GET /projects/{projectId}/images/untagged/count` — count untagged images. */
  async getUntaggedImageCount(
    projectId: string,
    params: { iterationId?: string } = {},
    options: RequestOptions = {}
  ): Promise<number> {
    return this.request<number>(
      "GET",
      "/projects/{projectId}/images/untagged/count",
      { projectId },
      { iterationId: params.iterationId },
      undefined,
      options
    );
  }

  /** `POST /projects/{projectId}/images/urls` — add images from urls. */
  async createImagesFromUrls(
    projectId: string,
    body: ImageUrlCreateBatch,
    options: RequestOptions = {}
  ): Promise<ImageCreateSummary> {
    return this.request<ImageCreateSummary>(
      "POST",
      "/projects/{projectId}/images/urls",
      { projectId },
      undefined,
      body,
      options
    );
  }

  /** `GET /projects/{projectId}/iterations` — get iterations for the project. */
  async getIterations(projectId: string, options: RequestOptions = {}): Promise<readonly Iteration[]> {
    return this.request<readonly Iteration[]>(
      "GET",
      "/projects/{projectId}/iterations",
      { projectId },
      undefined,
      undefined,
      options
    );
  }

  /** `DELETE /projects/{projectId}/iterations/{iterationId}` — delete an iteration. */
  async deleteIteration(
    projectId: string,
    iterationId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/projects/{projectId}/iterations/{iterationId}",
      { projectId, iterationId },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /projects/{projectId}/iterations/{iterationId}` — get a specific iteration. */
  async getIteration(
    projectId: string,
    iterationId: string,
    options: RequestOptions = {}
  ): Promise<Iteration> {
    return this.request<Iteration>(
      "GET",
      "/projects/{projectId}/iterations/{iterationId}",
      { projectId, iterationId },
      undefined,
      undefined,
      options
    );
  }

  /** `PATCH /projects/{projectId}/iterations/{iterationId}` — update an iteration. */
  async updateIteration(
    projectId: string,
    iterationId: string,
    body: Iteration,
    options: RequestOptions = {}
  ): Promise<Iteration> {
    return this.request<Iteration>(
      "PATCH",
      "/projects/{projectId}/iterations/{iterationId}",
      { projectId, iterationId },
      undefined,
      body,
      options
    );
  }

  /** `GET /projects/{projectId}/iterations/{iterationId}/export` — list exports. */
  async getExports(
    projectId: string,
    iterationId: string,
    options: RequestOptions = {}
  ): Promise<readonly Export[]> {
    return this.request<readonly Export[]>(
      "GET",
      "/projects/{projectId}/iterations/{iterationId}/export",
      { projectId, iterationId },
      undefined,
      undefined,
      options
    );
  }

  /** `POST /projects/{projectId}/iterations/{iterationId}/export` — export an iteration. */
  async exportIteration(
    projectId: string,
    iterationId: string,
    platform: string,
    flavor?: string,
    options: RequestOptions = {}
  ): Promise<Export> {
    return this.request<Export>(
      "POST",
      "/projects/{projectId}/iterations/{iterationId}/export",
      { projectId, iterationId },
      { platform, flavor },
      undefined,
      options
    );
  }

  /** `GET /projects/{projectId}/iterations/{iterationId}/performance` — iteration performance. */
  async getIterationPerformance(
    projectId: string,
    iterationId: string,
    params: { threshold?: number; overlapThreshold?: number } = {},
    options: RequestOptions = {}
  ): Promise<IterationPerformance> {
    return this.request<IterationPerformance>(
      "GET",
      "/projects/{projectId}/iterations/{iterationId}/performance",
      { projectId, iterationId },
      { threshold: params.threshold, overlapThreshold: params.overlapThreshold },
      undefined,
      options
    );
  }

  /** `GET /projects/{projectId}/iterations/{iterationId}/performance/images` — per-image performance. */
  async getImagePerformances(
    projectId: string,
    iterationId: string,
    params: {
      tagIds?: readonly string[];
      orderBy?: string;
      take?: number;
      skip?: number;
    } = {},
    options: RequestOptions = {}
  ): Promise<readonly ImagePerformance[]> {
    return this.request<readonly ImagePerformance[]>(
      "GET",
      "/projects/{projectId}/iterations/{iterationId}/performance/images",
      { projectId, iterationId },
      {
        tagIds: params.tagIds,
        orderBy: params.orderBy,
        take: params.take,
        skip: params.skip,
      },
      undefined,
      options
    );
  }

  /** `GET /projects/{projectId}/iterations/{iterationId}/performance/images/count` — count. */
  async getImagePerformanceCount(
    projectId: string,
    iterationId: string,
    tagIds?: readonly string[],
    options: RequestOptions = {}
  ): Promise<number> {
    return this.request<number>(
      "GET",
      "/projects/{projectId}/iterations/{iterationId}/performance/images/count",
      { projectId, iterationId },
      { tagIds },
      undefined,
      options
    );
  }

  /** `DELETE /projects/{projectId}/predictions` — delete predicted images. */
  async deletePrediction(
    projectId: string,
    ids: readonly string[],
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/projects/{projectId}/predictions",
      { projectId },
      { ids },
      undefined,
      options
    );
  }

  /** `POST /projects/{projectId}/predictions/query` — query stored predictions. */
  async queryPredictions(
    projectId: string,
    body: PredictionQueryToken,
    options: RequestOptions = {}
  ): Promise<PredictionQueryResult> {
    return this.request<PredictionQueryResult>(
      "POST",
      "/projects/{projectId}/predictions/query",
      { projectId },
      undefined,
      body,
      options
    );
  }

  /** `POST /projects/{projectId}/quicktest/image` — quick test an image. */
  async quickTestImage(
    projectId: string,
    imageData: Blob | Uint8Array,
    iterationId?: string,
    options: RequestOptions = {}
  ): Promise<ImagePrediction> {
    return this.request<ImagePrediction>(
      "POST",
      "/projects/{projectId}/quicktest/image",
      { projectId },
      { iterationId },
      imageForm(imageData),
      options
    );
  }

  /** `POST /projects/{projectId}/quicktest/url` — quick test an image url. */
  async quickTestImageUrl(
    projectId: string,
    body: ImageUrl,
    iterationId?: string,
    options: RequestOptions = {}
  ): Promise<ImagePrediction> {
    return this.request<ImagePrediction>(
      "POST",
      "/projects/{projectId}/quicktest/url",
      { projectId },
      { iterationId },
      body,
      options
    );
  }

  /** `GET /projects/{projectId}/tags` — get the tags of a project. */
  async getTags(
    projectId: string,
    params: { iterationId?: string } = {},
    options: RequestOptions = {}
  ): Promise<readonly Tag[]> {
    return this.request<readonly Tag[]>(
      "GET",
      "/projects/{projectId}/tags",
      { projectId },
      { iterationId: params.iterationId },
      undefined,
      options
    );
  }

  /** `POST /projects/{projectId}/tags` — create a tag. */
  async createTag(
    projectId: string,
    name: string,
    params: { description?: string; type?: string } = {},
    options: RequestOptions = {}
  ): Promise<Tag> {
    return this.request<Tag>(
      "POST",
      "/projects/{projectId}/tags",
      { projectId },
      { name, description: params.description, type: params.type },
      undefined,
      options
    );
  }

  /** `DELETE /projects/{projectId}/tags/{tagId}` — delete a tag. */
  async deleteTag(projectId: string, tagId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/projects/{projectId}/tags/{tagId}",
      { projectId, tagId },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /projects/{projectId}/tags/{tagId}` — get a specific tag. */
  async getTag(
    projectId: string,
    tagId: string,
    params: { iterationId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Tag> {
    return this.request<Tag>(
      "GET",
      "/projects/{projectId}/tags/{tagId}",
      { projectId, tagId },
      { iterationId: params.iterationId },
      undefined,
      options
    );
  }

  /** `PATCH /projects/{projectId}/tags/{tagId}` — update a tag. */
  async updateTag(
    projectId: string,
    tagId: string,
    body: Tag,
    options: RequestOptions = {}
  ): Promise<Tag> {
    return this.request<Tag>(
      "PATCH",
      "/projects/{projectId}/tags/{tagId}",
      { projectId, tagId },
      undefined,
      body,
      options
    );
  }

  /** `POST /projects/{projectId}/train` — queue the project for training. */
  async trainProject(projectId: string, options: RequestOptions = {}): Promise<Iteration> {
    return this.request<Iteration>(
      "POST",
      "/projects/{projectId}/train",
      { projectId },
      undefined,
      undefined,
      options
    );
  }

  /** `POST /{projectId}/images/{imageId}/regionproposals` — region proposals for an image. */
  async getImageRegionProposals(
    projectId: string,
    imageId: string,
    options: RequestOptions = {}
  ): Promise<ImageRegionProposal> {
    return this.request<ImageRegionProposal>(
      "POST",
      "/{projectId}/images/{imageId}/regionproposals",
      { projectId, imageId },
      undefined,
      undefined,
      options
    );
  }

  private encodeBody(body: RequestBody | undefined, headers: Headers): BodyInit | undefined {
    if (body === undefined) {
      return undefined;
    }
    if (body instanceof FormData) {
      return body;
    }
    if (body instanceof Blob) {
      headers.set("Content-Type", body.type || "application/octet-stream");
      return body;
    }
    if (body instanceof ArrayBuffer) {
      headers.set("Content-Type", "application/octet-stream");
      return body;
    }
    if (typeof body === "string") {
      headers.set("Content-Type", "text/plain");
      return body;
    }
    headers.set("Content-Type", "application/json");
    return JSON.stringify(body);
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue> | undefined,
    body: RequestBody | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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
        headers.set("Accept", "application/json");
        const payload = this.encodeBody(body, headers);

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

/** Convenience factory mirroring `new TrainingClient(options)`. */
export function createClient(options: ClientOptions = {}): TrainingClient {
  return new TrainingClient(options);
}
