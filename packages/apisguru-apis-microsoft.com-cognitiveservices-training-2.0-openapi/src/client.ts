/**
 * Zero-dependency TypeScript SDK for the Microsoft Custom Vision Training API (v2.0).
 *
 * Only Web Standards are used (`fetch`, `URL`, `Headers`, `AbortController`,
 * `FormData`), so the same code runs in browsers, Bun, Deno and Node 18+.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

export type QueryValue = string | number | boolean | undefined | null;
export type QueryParams = { readonly [key: string]: QueryValue };

export interface RequestOptions {
  readonly query?: QueryParams;
  readonly body?: unknown;
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly apiKey?: string;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [key: string]: string };
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
}

export interface Domain {
  readonly id?: string;
  readonly name?: string | null;
  readonly type?: string;
  readonly exportable?: boolean;
  readonly enabled?: boolean;
}

export interface ProjectSettings {
  readonly domainId?: string;
}

export interface Project {
  readonly id?: string;
  readonly name?: string | null;
  readonly description?: string | null;
  readonly created?: string;
  readonly lastModified?: string;
  readonly thumbnailUri?: string | null;
  readonly settings?: ProjectSettings | null;
}

export interface Iteration {
  readonly id?: string;
  readonly name?: string | null;
  readonly projectId?: string;
  readonly domainId?: string | null;
  readonly status?: string | null;
  readonly created?: string;
  readonly lastModified?: string;
  readonly trainedAt?: string | null;
  readonly isDefault?: boolean;
  readonly exportable?: boolean;
}

export interface Export {
  readonly platform?: string;
  readonly flavor?: string | null;
  readonly status?: string;
  readonly downloadUri?: string | null;
}

export interface Tag {
  readonly id?: string;
  readonly name?: string | null;
  readonly description?: string | null;
  readonly imageCount?: number;
}

export interface ImageTag {
  readonly tagId?: string;
  readonly tagName?: string | null;
  readonly created?: string;
}

export interface ImageRegion {
  readonly regionId?: string;
  readonly tagId?: string;
  readonly tagName?: string | null;
  readonly created?: string;
  readonly left?: number;
  readonly top?: number;
  readonly width?: number;
  readonly height?: number;
}

export interface Image {
  readonly id?: string;
  readonly created?: string;
  readonly width?: number;
  readonly height?: number;
  readonly imageUri?: string | null;
  readonly thumbnailUri?: string | null;
  readonly tags?: ImageTag[] | null;
  readonly regions?: ImageRegion[] | null;
}

export interface BoundingBox {
  readonly left?: number;
  readonly top?: number;
  readonly width?: number;
  readonly height?: number;
}

export interface Prediction {
  readonly tagId?: string;
  readonly tagName?: string | null;
  readonly probability?: number;
  readonly boundingBox?: BoundingBox | null;
}

export interface ImagePrediction {
  readonly id?: string;
  readonly project?: string;
  readonly iteration?: string;
  readonly created?: string;
  readonly predictions?: Prediction[] | null;
}

export interface ImagePerformance extends Image {
  readonly predictions?: Prediction[] | null;
}

export interface ImageCreateResult {
  readonly sourceUrl?: string | null;
  readonly status?: string;
  readonly image?: Image | null;
}

export interface ImageCreateSummary {
  readonly isBatchSuccessful?: boolean;
  readonly images?: ImageCreateResult[] | null;
}

export interface RegionProposal {
  readonly confidence?: number;
  readonly boundingBox?: BoundingBox | null;
}

export interface ImageRegionProposal {
  readonly projectId?: string;
  readonly imageId?: string;
  readonly proposals?: RegionProposal[] | null;
}

export interface TagPerformance {
  readonly id?: string;
  readonly name?: string | null;
  readonly precision?: number;
  readonly precisionStdDeviation?: number;
  readonly recall?: number;
  readonly recallStdDeviation?: number;
  readonly averagePrecision?: number | null;
}

export interface IterationPerformance {
  readonly precision?: number;
  readonly precisionStdDeviation?: number;
  readonly recall?: number;
  readonly recallStdDeviation?: number;
  readonly averagePrecision?: number | null;
  readonly perTagPerformance?: TagPerformance[] | null;
}

export interface PredictionQueryTag {
  readonly id?: string;
  readonly minThreshold?: number;
  readonly maxThreshold?: number;
}

export interface PredictionQueryToken {
  readonly application?: string | null;
  readonly continuation?: string | null;
  readonly endTime?: string | null;
  readonly iterationId?: string | null;
  readonly maxCount?: number;
  readonly orderBy?: string;
  readonly session?: string | null;
  readonly startTime?: string | null;
  readonly tags?: PredictionQueryTag[] | null;
}

export interface StoredImagePrediction {
  readonly id?: string;
  readonly project?: string;
  readonly iteration?: string;
  readonly domain?: string;
  readonly created?: string;
  readonly imageUri?: string | null;
  readonly thumbnailUri?: string | null;
  readonly predictions?: Prediction[] | null;
}

export interface PredictionQueryResult {
  readonly results?: StoredImagePrediction[] | null;
  readonly token?: PredictionQueryToken | null;
}

export interface ImageUrl {
  readonly url?: string | null;
}

export interface Region {
  readonly tagId?: string;
  readonly left?: number;
  readonly top?: number;
  readonly width?: number;
  readonly height?: number;
}

export interface ImageFileCreateEntry {
  readonly name?: string | null;
  readonly contents?: string | null;
  readonly tagIds?: string[] | null;
  readonly regions?: Region[] | null;
}

export interface ImageFileCreateBatch {
  readonly images?: ImageFileCreateEntry[] | null;
  readonly tagIds?: string[] | null;
}

export interface ImageIdCreateEntry {
  readonly id?: string;
  readonly tagIds?: string[] | null;
  readonly regions?: Region[] | null;
}

export interface ImageIdCreateBatch {
  readonly images?: ImageIdCreateEntry[] | null;
  readonly tagIds?: string[] | null;
}

export interface ImageUrlCreateEntry {
  readonly url?: string | null;
  readonly tagIds?: string[] | null;
  readonly regions?: Region[] | null;
}

export interface ImageUrlCreateBatch {
  readonly images?: ImageUrlCreateEntry[] | null;
  readonly tagIds?: string[] | null;
}

export interface ImageRegionCreateEntry {
  readonly imageId?: string;
  readonly tagId?: string;
  readonly left?: number;
  readonly top?: number;
  readonly width?: number;
  readonly height?: number;
}

export interface ImageRegionCreateBatch {
  readonly regions?: ImageRegionCreateEntry[] | null;
}

export interface ImageRegionCreateResult {
  readonly regionId?: string;
  readonly imageId?: string;
  readonly tagId?: string;
  readonly tagName?: string | null;
  readonly created?: string;
  readonly left?: number;
  readonly top?: number;
  readonly width?: number;
  readonly height?: number;
}

export interface ImageRegionCreateSummary {
  readonly created?: ImageRegionCreateResult[] | null;
  readonly duplicated?: ImageRegionCreateEntry[] | null;
  readonly exceeded?: ImageRegionCreateEntry[] | null;
}

export interface ImageTagCreateEntry {
  readonly imageId?: string;
  readonly tagId?: string;
}

export interface ImageTagCreateBatch {
  readonly tags?: ImageTagCreateEntry[] | null;
}

export interface ImageTagCreateSummary {
  readonly created?: ImageTagCreateEntry[] | null;
  readonly duplicated?: ImageTagCreateEntry[] | null;
  readonly exceeded?: ImageTagCreateEntry[] | null;
}

export interface CreateProjectParams {
  readonly name: string;
  readonly description?: string;
  readonly domainId?: string;
}

export interface IterationImageQuery {
  readonly iterationId?: string;
  readonly tagIds?: readonly string[];
  readonly orderBy?: "Newest" | "Oldest";
  readonly take?: number;
  readonly skip?: number;
}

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

const DEFAULT_BASE_URL = "https://southcentralus.api.cognitive.microsoft.com/customvision/v2.0/Training";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe characters in header ${name}`);
  }
  return value;
}

function encodePathSegment(value: string): string {
  if (value.length === 0 || value.includes("..") || value.includes("/") || value.includes("\\") || UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function joinIds(ids: readonly string[] | undefined): string | undefined {
  return ids && ids.length > 0 ? ids.join(",") : undefined;
}

function imagePart(data: Uint8Array | string): string | Blob {
  if (typeof data === "string") return data;
  const copy = new Uint8Array(data.length);
  copy.set(data);
  return new Blob([copy.buffer as ArrayBuffer]);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: { readonly [key: string]: string },
  query?: QueryParams
): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return encodePathSegment(value);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }
  }
  return url;
}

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
  { method: "POST", path: "/projects/{projectId}/images/predictions", operationId: "CreateImagesFromPredictions" },
  { method: "DELETE", path: "/projects/{projectId}/images/regions", operationId: "DeleteImageRegions" },
  { method: "POST", path: "/projects/{projectId}/images/regions", operationId: "CreateImageRegions" },
  { method: "GET", path: "/projects/{projectId}/images/tagged", operationId: "GetTaggedImages" },
  { method: "GET", path: "/projects/{projectId}/images/tagged/count", operationId: "GetTaggedImageCount" },
  { method: "DELETE", path: "/projects/{projectId}/images/tags", operationId: "DeleteImageTags" },
  { method: "POST", path: "/projects/{projectId}/images/tags", operationId: "CreateImageTags" },
  { method: "GET", path: "/projects/{projectId}/images/untagged", operationId: "GetUntaggedImages" },
  { method: "GET", path: "/projects/{projectId}/images/untagged/count", operationId: "GetUntaggedImageCount" },
  { method: "POST", path: "/projects/{projectId}/images/urls", operationId: "CreateImagesFromUrls" },
  { method: "GET", path: "/projects/{projectId}/iterations", operationId: "GetIterations" },
  { method: "DELETE", path: "/projects/{projectId}/iterations/{iterationId}", operationId: "DeleteIteration" },
  { method: "GET", path: "/projects/{projectId}/iterations/{iterationId}", operationId: "GetIteration" },
  { method: "PATCH", path: "/projects/{projectId}/iterations/{iterationId}", operationId: "UpdateIteration" },
  { method: "GET", path: "/projects/{projectId}/iterations/{iterationId}/export", operationId: "GetExports" },
  { method: "POST", path: "/projects/{projectId}/iterations/{iterationId}/export", operationId: "ExportIteration" },
  { method: "GET", path: "/projects/{projectId}/iterations/{iterationId}/performance", operationId: "GetIterationPerformance" },
  { method: "GET", path: "/projects/{projectId}/iterations/{iterationId}/performance/images", operationId: "GetImagePerformances" },
  { method: "GET", path: "/projects/{projectId}/iterations/{iterationId}/performance/images/count", operationId: "GetImagePerformanceCount" },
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
  { method: "POST", path: "/{projectId}/images/{imageId}/regionproposals", operationId: "GetImageRegionProposals" },
];

export class TrainingClient {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;

    const headers: Record<string, string> = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[key] = assertSafeHeader(key, value);
    }
    if (config.apiKey) headers["Training-Key"] = assertSafeHeader("Training-Key", config.apiKey);
    this.defaultHeaders = headers;
  }

  private async send(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<unknown> {
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, options?.query);
    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.defaultHeaders);
      for (const [key, value] of Object.entries(options?.headers ?? {})) {
        headers.set(key, assertSafeHeader(key, value));
      }
      let body: BodyInit | undefined;
      const raw = options?.body;
      if (raw !== undefined) {
        if (
          typeof raw === "string" ||
          raw instanceof FormData ||
          raw instanceof Blob ||
          raw instanceof ArrayBuffer ||
          ArrayBuffer.isView(raw) ||
          raw instanceof URLSearchParams
        ) {
          body = raw as BodyInit;
        } else {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(raw);
        }
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      if (options?.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
      try {
        const response = await this.fetchImpl(url.toString(), { method, headers, body, signal: controller.signal });
        const text = await response.text();
        if (response.ok) return parseBody(text);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(`Custom Vision request failed with status ${response.status}`, response.status, parseBody(text));
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt >= this.maxRetries) throw error;
        await sleep(this.baseDelayMs * 2 ** attempt);
        attempt += 1;
      } finally {
        clearTimeout(timer);
      }
    }
  }

  private async request<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<T> {
    const payload = await this.send(method, pathTemplate, pathParams, options);
    return payload as T;
  }

  getDomains(): Promise<Domain[] | null> {
    return this.request<Domain[] | null>("GET", "/domains");
  }

  getDomain(domainId: string): Promise<Domain | null> {
    return this.request<Domain | null>("GET", "/domains/{domainId}", { domainId });
  }

  getProjects(): Promise<Project[] | null> {
    return this.request<Project[] | null>("GET", "/projects");
  }

  createProject(params: CreateProjectParams): Promise<Project | null> {
    return this.request<Project | null>("POST", "/projects", undefined, {
      query: { name: params.name, description: params.description, domainId: params.domainId },
    });
  }

  deleteProject(projectId: string): Promise<void> {
    return this.request<void>("DELETE", "/projects/{projectId}", { projectId });
  }

  getProject(projectId: string): Promise<Project | null> {
    return this.request<Project | null>("GET", "/projects/{projectId}", { projectId });
  }

  updateProject(projectId: string, project: Project): Promise<Project | null> {
    return this.request<Project | null>("PATCH", "/projects/{projectId}", { projectId }, { body: project });
  }

  deleteImages(projectId: string, imageIds: readonly string[]): Promise<void> {
    return this.request<void>("DELETE", "/projects/{projectId}/images", { projectId }, {
      query: { imageIds: joinIds(imageIds) },
    });
  }

  createImagesFromData(
    projectId: string,
    imageData: Uint8Array | string,
    tagIds?: readonly string[]
  ): Promise<ImageCreateSummary | null> {
    const form = new FormData();
    form.append("imageData", imagePart(imageData));
    return this.request<ImageCreateSummary | null>("POST", "/projects/{projectId}/images", { projectId }, {
      query: { tagIds: joinIds(tagIds) },
      body: form,
    });
  }

  createImagesFromFiles(projectId: string, batch: ImageFileCreateBatch): Promise<ImageCreateSummary | null> {
    return this.request<ImageCreateSummary | null>("POST", "/projects/{projectId}/images/files", { projectId }, {
      body: batch,
    });
  }

  getImagesByIds(projectId: string, imageIds?: readonly string[], iterationId?: string): Promise<Image[] | null> {
    return this.request<Image[] | null>("GET", "/projects/{projectId}/images/id", { projectId }, {
      query: { imageIds: joinIds(imageIds), iterationId },
    });
  }

  createImagesFromPredictions(projectId: string, batch: ImageIdCreateBatch): Promise<ImageCreateSummary | null> {
    return this.request<ImageCreateSummary | null>("POST", "/projects/{projectId}/images/predictions", { projectId }, {
      body: batch,
    });
  }

  deleteImageRegions(projectId: string, regionIds: readonly string[]): Promise<void> {
    return this.request<void>("DELETE", "/projects/{projectId}/images/regions", { projectId }, {
      query: { regionIds: joinIds(regionIds) },
    });
  }

  createImageRegions(projectId: string, batch: ImageRegionCreateBatch): Promise<ImageRegionCreateSummary | null> {
    return this.request<ImageRegionCreateSummary | null>("POST", "/projects/{projectId}/images/regions", { projectId }, {
      body: batch,
    });
  }

  getTaggedImages(projectId: string, query?: IterationImageQuery): Promise<Image[] | null> {
    return this.request<Image[] | null>("GET", "/projects/{projectId}/images/tagged", { projectId }, {
      query: {
        iterationId: query?.iterationId,
        tagIds: joinIds(query?.tagIds),
        orderBy: query?.orderBy,
        take: query?.take,
        skip: query?.skip,
      },
    });
  }

  getTaggedImageCount(projectId: string, iterationId?: string, tagIds?: readonly string[]): Promise<number> {
    return this.request<number>("GET", "/projects/{projectId}/images/tagged/count", { projectId }, {
      query: { iterationId, tagIds: joinIds(tagIds) },
    });
  }

  deleteImageTags(projectId: string, imageIds: readonly string[], tagIds: readonly string[]): Promise<void> {
    return this.request<void>("DELETE", "/projects/{projectId}/images/tags", { projectId }, {
      query: { imageIds: joinIds(imageIds), tagIds: joinIds(tagIds) },
    });
  }

  createImageTags(projectId: string, batch: ImageTagCreateBatch): Promise<ImageTagCreateSummary | null> {
    return this.request<ImageTagCreateSummary | null>("POST", "/projects/{projectId}/images/tags", { projectId }, {
      body: batch,
    });
  }

  getUntaggedImages(projectId: string, query?: Omit<IterationImageQuery, "tagIds">): Promise<Image[] | null> {
    return this.request<Image[] | null>("GET", "/projects/{projectId}/images/untagged", { projectId }, {
      query: { iterationId: query?.iterationId, orderBy: query?.orderBy, take: query?.take, skip: query?.skip },
    });
  }

  getUntaggedImageCount(projectId: string, iterationId?: string): Promise<number> {
    return this.request<number>("GET", "/projects/{projectId}/images/untagged/count", { projectId }, {
      query: { iterationId },
    });
  }

  createImagesFromUrls(projectId: string, batch: ImageUrlCreateBatch): Promise<ImageCreateSummary | null> {
    return this.request<ImageCreateSummary | null>("POST", "/projects/{projectId}/images/urls", { projectId }, {
      body: batch,
    });
  }

  getIterations(projectId: string): Promise<Iteration[] | null> {
    return this.request<Iteration[] | null>("GET", "/projects/{projectId}/iterations", { projectId });
  }

  deleteIteration(projectId: string, iterationId: string): Promise<void> {
    return this.request<void>("DELETE", "/projects/{projectId}/iterations/{iterationId}", { projectId, iterationId });
  }

  getIteration(projectId: string, iterationId: string): Promise<Iteration | null> {
    return this.request<Iteration | null>("GET", "/projects/{projectId}/iterations/{iterationId}", {
      projectId,
      iterationId,
    });
  }

  updateIteration(projectId: string, iterationId: string, iteration: Iteration): Promise<Iteration | null> {
    return this.request<Iteration | null>(
      "PATCH",
      "/projects/{projectId}/iterations/{iterationId}",
      { projectId, iterationId },
      { body: iteration }
    );
  }

  getExports(projectId: string, iterationId: string): Promise<Export[] | null> {
    return this.request<Export[] | null>("GET", "/projects/{projectId}/iterations/{iterationId}/export", {
      projectId,
      iterationId,
    });
  }

  exportIteration(projectId: string, iterationId: string, platform: string, flavor?: string): Promise<Export | null> {
    return this.request<Export | null>("POST", "/projects/{projectId}/iterations/{iterationId}/export", {
      projectId,
      iterationId,
    }, { query: { platform, flavor } });
  }

  getIterationPerformance(projectId: string, iterationId: string, threshold?: number, overlapThreshold?: number): Promise<IterationPerformance | null> {
    return this.request<IterationPerformance | null>(
      "GET",
      "/projects/{projectId}/iterations/{iterationId}/performance",
      { projectId, iterationId },
      { query: { threshold, overlapThreshold } }
    );
  }

  getImagePerformances(projectId: string, iterationId: string, query?: IterationImageQuery): Promise<ImagePerformance[] | null> {
    return this.request<ImagePerformance[] | null>(
      "GET",
      "/projects/{projectId}/iterations/{iterationId}/performance/images",
      { projectId, iterationId },
      {
        query: {
          tagIds: joinIds(query?.tagIds),
          orderBy: query?.orderBy,
          take: query?.take,
          skip: query?.skip,
        },
      }
    );
  }

  getImagePerformanceCount(projectId: string, iterationId: string, tagIds?: readonly string[]): Promise<number> {
    return this.request<number>(
      "GET",
      "/projects/{projectId}/iterations/{iterationId}/performance/images/count",
      { projectId, iterationId },
      { query: { tagIds: joinIds(tagIds) } }
    );
  }

  deletePrediction(projectId: string, ids: readonly string[]): Promise<void> {
    return this.request<void>("DELETE", "/projects/{projectId}/predictions", { projectId }, {
      query: { ids: joinIds(ids) },
    });
  }

  queryPredictions(projectId: string, token: PredictionQueryToken): Promise<PredictionQueryResult | null> {
    return this.request<PredictionQueryResult | null>("POST", "/projects/{projectId}/predictions/query", { projectId }, {
      body: token,
    });
  }

  quickTestImage(projectId: string, imageData: Uint8Array | string, iterationId?: string): Promise<ImagePrediction | null> {
    const form = new FormData();
    form.append("imageData", imagePart(imageData));
    return this.request<ImagePrediction | null>("POST", "/projects/{projectId}/quicktest/image", { projectId }, {
      query: { iterationId },
      body: form,
    });
  }

  quickTestImageUrl(projectId: string, imageUrl: ImageUrl, iterationId?: string): Promise<ImagePrediction | null> {
    return this.request<ImagePrediction | null>("POST", "/projects/{projectId}/quicktest/url", { projectId }, {
      query: { iterationId },
      body: imageUrl,
    });
  }

  getTags(projectId: string, iterationId?: string): Promise<Tag[] | null> {
    return this.request<Tag[] | null>("GET", "/projects/{projectId}/tags", { projectId }, { query: { iterationId } });
  }

  createTag(projectId: string, name: string, description?: string): Promise<Tag | null> {
    return this.request<Tag | null>("POST", "/projects/{projectId}/tags", { projectId }, {
      query: { name, description },
    });
  }

  deleteTag(projectId: string, tagId: string): Promise<void> {
    return this.request<void>("DELETE", "/projects/{projectId}/tags/{tagId}", { projectId, tagId });
  }

  getTag(projectId: string, tagId: string, iterationId?: string): Promise<Tag | null> {
    return this.request<Tag | null>("GET", "/projects/{projectId}/tags/{tagId}", { projectId, tagId }, {
      query: { iterationId },
    });
  }

  updateTag(projectId: string, tagId: string, tag: Tag): Promise<Tag | null> {
    return this.request<Tag | null>("PATCH", "/projects/{projectId}/tags/{tagId}", { projectId, tagId }, { body: tag });
  }

  trainProject(projectId: string): Promise<Iteration | null> {
    return this.request<Iteration | null>("POST", "/projects/{projectId}/train", { projectId });
  }

  getImageRegionProposals(projectId: string, imageId: string): Promise<ImageRegionProposal | null> {
    return this.request<ImageRegionProposal | null>("POST", "/{projectId}/images/{imageId}/regionproposals", {
      projectId,
      imageId,
    });
  }
}

export function createClient(config: ClientConfig = {}): TrainingClient {
  return new TrainingClient(config);
}
