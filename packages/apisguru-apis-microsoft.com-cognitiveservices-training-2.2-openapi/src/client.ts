/**
 * Zero-dependency TypeScript SDK for the Microsoft Custom Vision Training API v2.2
 * (`apisguru-apis-microsoft.com-cognitiveservices-training-2.2-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `AbortController`, `FormData` and `Blob`.
 */
import {
  API_KEY_HEADER,
  ApiError,
  DEFAULT_BASE_URL,
  RETRYABLE_STATUS,
  backoffDelay,
  encodeBody,
  imageForm,
  parseBody,
  resolveUrl,
  retryDelay,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sleep,
} from "./transport";
import type {
  Domain,
  EndpointSpec,
  Export,
  FetchLike,
  Image,
  ImageCreateSummary,
  ImageFileCreateBatch,
  ImageIdCreateBatch,
  ImagePerformance,
  ImagePrediction,
  ImageRegionCreateBatch,
  ImageRegionCreateSummary,
  ImageRegionProposal,
  ImageTagCreateBatch,
  ImageTagCreateSummary,
  ImageUrl,
  ImageUrlCreateBatch,
  Iteration,
  IterationPerformance,
  PathValue,
  PredictionQueryResult,
  PredictionQueryToken,
  Project,
  QueryValue,
  RequestBody,
  Tag,
} from "./types";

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
  /** Retries for 429/502/503/504, timeouts and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound for any single retry delay in milliseconds (default 2000). */
  maxDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
  /**
   * Async credential provider. Concurrent requests share a single in-flight
   * refresh (single flight), and a `401` invalidates the cached credential.
   */
  tokenProvider?: () => Promise<string>;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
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
  private readonly maxDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private tokenFlight: Promise<string> | null = null;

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
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.tokenProvider = options.tokenProvider;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    return resolveUrl(this.baseUrl, path, pathParams, query);
  }

  /** Drops the cached credential so the next request refreshes it. */
  invalidateToken(): void {
    this.tokenFlight = null;
  }

  /** Single-flight credential resolution shared by concurrent requests. */
  private async credential(): Promise<string | undefined> {
    const provider = this.tokenProvider;
    if (!provider) {
      return this.headers[API_KEY_HEADER];
    }
    if (this.tokenFlight === null) {
      const pending = provider().catch((error: unknown) => {
        this.tokenFlight = null;
        throw error;
      });
      this.tokenFlight = pending;
    }
    return this.tokenFlight;
  }

  /** Performs one logical request with retries, timeouts and abort forwarding. */
  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue> | undefined,
    body: RequestBody | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
    for (let attempt = 0; ; attempt += 1) {
      const canRetry = attempt < this.maxRetries;
      if (options.signal?.aborted) {
        throw new Error("Request aborted");
      }
      const controller = new AbortController();
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        const token = await this.credential();
        if (token) {
          headers.set(API_KEY_HEADER, sanitizeHeaderValue(token));
        }
        headers.set("Accept", "application/json");
        const payload = encodeBody(body, headers);
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401) {
          this.invalidateToken();
        }
        if (RETRYABLE_STATUS.has(response.status) && canRetry) {
          await sleep(this.retryDelay(response, attempt), options.signal);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (options.signal?.aborted) {
          throw new Error("Request aborted");
        }
        const timedOut = controller.signal.aborted;
        if (canRetry) {
          await sleep(this.backoff(attempt), options.signal);
          continue;
        }
        if (timedOut) {
          throw new Error(`Request timed out after ${this.timeoutMs}ms: ${method} ${path}`);
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    return retryDelay(response, attempt, this.baseDelayMs, this.maxDelayMs);
  }

  private backoff(attempt: number): number {
    return Math.min(backoffDelay(attempt, this.baseDelayMs), this.maxDelayMs);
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
}

/** Convenience factory mirroring `new TrainingClient(options)`. */
export function createClient(options: ClientOptions = {}): TrainingClient {
  return new TrainingClient(options);
}

export { ApiError };
export type { FetchLike };
