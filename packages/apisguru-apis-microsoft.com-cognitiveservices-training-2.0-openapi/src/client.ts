/**
 * Zero-dependency TypeScript SDK for the Microsoft Custom Vision Training API (v2.0).
 *
 * Only Web Standards are used (`fetch`, `URL`, `Headers`, `AbortController`,
 * `FormData`), so the same code runs in browsers, Bun, Deno and Node 18+.
 *
 * Every operation is described once as a short row in the route table; the
 * `SDK_ENDPOINTS` manifest is derived from it so the minified bundle stays tiny.
 */

import {
  SecurityError,
  assertHeaderSafe,
  assertPathParam,
  assertSafePayload,
  normalizeBaseUrl,
  redactError,
  safeAssign,
} from "./security.js";

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

export type QueryValue = string | number | boolean | undefined | null | readonly string[];
export type QueryParams = { readonly [key: string]: QueryValue };

export interface RequestOptions {
  readonly query?: object;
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

const P = "/projects/{projectId}";
const I = P + "/images";
const N = P + "/iterations/{iterationId}";
const T = P + "/tags";
const DEFAULT_BASE_URL = "https://southcentralus.api.cognitive.microsoft.com/customvision/v2.0/Training";
const RETRYABLE = new Set<number>([429, 502, 503, 504]);
const MAX_RETRY_AFTER_MS = 2_000;

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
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

function retryDelay(retryAfter: string | null, attempt: number, baseDelayMs: number): number {
  const seconds = Number(retryAfter ?? "0");
  if (Number.isFinite(seconds) && seconds > 0) return Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
  return Math.min(baseDelayMs * 2 ** attempt, MAX_RETRY_AFTER_MS);
}

/**
 * Builds the request URL for one operation. The base origin is locked first,
 * then every path parameter is validated, and finally the resolved URL is
 * compared against the locked origin so an injected authority can never win.
 */
export function buildUrl(baseUrl: string, pathTemplate: string, pathParams?: Record<string, string>, query?: object): URL {
  const base = normalizeBaseUrl(baseUrl);
  const resolved = pathTemplate.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (!value) throw new SecurityError("missing-param", `Missing path parameter: ${key}`);
    return encodeURIComponent(assertPathParam(value, "path parameter"));
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${prefix}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
  if (url.origin !== base.origin) throw new SecurityError("origin-override", "Resolved URL escaped the configured origin");
  if (url.pathname.startsWith(prefix) === false) throw new SecurityError("path-traversal", "Resolved path escaped the base path");
  for (const [key, value] of Object.entries(query ?? {}) as Array<[string, QueryValue]>) {
    if (value === undefined || value === null) continue;
    assertHeaderSafe(key, "query parameter name");
    url.searchParams.set(key, Array.isArray(value) ? value.map(String).join(",") : String(value));
  }
  return url;
}

/**
 * One compact row per OpenAPI operation: `"METHOD path-template OperationId"`.
 * `~` expands to the shared `/projects/{projectId}` prefix.
 */
const ROWS = [
  "GET /domains GetDomains",
  "GET /domains/{domainId} GetDomain",
  "GET /projects GetProjects",
  "POST /projects CreateProject",
  "DELETE ~ DeleteProject",
  "GET ~ GetProject",
  "PATCH ~ UpdateProject",
  "DELETE ~/images DeleteImages",
  "POST ~/images CreateImagesFromData",
  "POST ~/images/files CreateImagesFromFiles",
  "GET ~/images/id GetImagesByIds",
  "POST ~/images/predictions CreateImagesFromPredictions",
  "DELETE ~/images/regions DeleteImageRegions",
  "POST ~/images/regions CreateImageRegions",
  "GET ~/images/tagged GetTaggedImages",
  "GET ~/images/tagged/count GetTaggedImageCount",
  "DELETE ~/images/tags DeleteImageTags",
  "POST ~/images/tags CreateImageTags",
  "GET ~/images/untagged GetUntaggedImages",
  "GET ~/images/untagged/count GetUntaggedImageCount",
  "POST ~/images/urls CreateImagesFromUrls",
  "GET ~/iterations GetIterations",
  "DELETE ~/iterations/{iterationId} DeleteIteration",
  "GET ~/iterations/{iterationId} GetIteration",
  "PATCH ~/iterations/{iterationId} UpdateIteration",
  "GET ~/iterations/{iterationId}/export GetExports",
  "POST ~/iterations/{iterationId}/export ExportIteration",
  "GET ~/iterations/{iterationId}/performance GetIterationPerformance",
  "GET ~/iterations/{iterationId}/performance/images GetImagePerformances",
  "GET ~/iterations/{iterationId}/performance/images/count GetImagePerformanceCount",
  "DELETE ~/predictions DeletePrediction",
  "POST ~/predictions/query QueryPredictions",
  "POST ~/quicktest/image QuickTestImage",
  "POST ~/quicktest/url QuickTestImageUrl",
  "GET ~/tags GetTags",
  "POST ~/tags CreateTag",
  "DELETE ~/tags/{tagId} DeleteTag",
  "GET ~/tags/{tagId} GetTag",
  "PATCH ~/tags/{tagId} UpdateTag",
  "POST ~/train TrainProject",
  "POST /{projectId}/images/{imageId}/regionproposals GetImageRegionProposals",
];

export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map((row) => {
  const [method, raw, operationId] = row.split(" ");
  return { method: method as HttpMethod, path: (raw ?? "").replace("~", P), operationId: operationId ?? "" };
});

export class TrainingClient {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaults: Readonly<Record<string, string>>;
  private readonly limits: readonly [number, number, number];
  private readonly secrets: readonly string[];

  constructor(config: ClientConfig = {}) {
    this.baseUrl = normalizeBaseUrl(config.baseUrl ?? DEFAULT_BASE_URL).toString().replace(/\/+$/, "");
    this.fetchImpl = config.fetch ?? ((url, init) => globalThis.fetch(url, init));
    this.limits = [config.timeoutMs ?? 15_000, Math.max(0, config.maxRetries ?? 2), config.baseDelayMs ?? 50];
    const headers: Record<string, string> = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      assertHeaderSafe(key, "header name");
      safeAssign(headers, key, assertHeaderSafe(value, "header value"));
    }
    if (config.apiKey) {
      assertHeaderSafe(config.apiKey, "Training-Key");
      headers["Training-Key"] = config.apiKey;
      this.secrets = [config.apiKey];
    } else {
      this.secrets = [];
    }
    this.defaults = headers;
  }

  /**
   * Performs one API call with timeout, retry and error handling. Path
   * parameters are taken positionally from `args` (one per `{name}` in the
   * template), followed by an optional query object and an optional body.
   * The `never` return type lets every typed method forward it without a cast.
   */
  private async call(method: HttpMethod, path: string, ...args: unknown[]): Promise<never> {
    try {
      return await this.dispatch(method, path, args);
    } catch (error) {
      throw redactError(error, this.secrets);
    }
  }

  private async dispatch(method: HttpMethod, path: string, args: unknown[]): Promise<never> {
    const keys = [...path.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? "");
    const pathParams: Record<string, string> = {};
    keys.forEach((key, index) => safeAssign(pathParams, key, String(args[index])));
    const url = buildUrl(this.baseUrl, path, pathParams, args[keys.length] as object | undefined).toString();
    const body = args[keys.length + 1];
    if (body !== undefined && typeof body === "object") assertSafePayload(body);
    const [timeoutMs, maxRetries, baseDelayMs] = this.limits;
    for (let attempt = 0; ; attempt += 1) {
      const headers = new Headers(this.defaults);
      let payload: BodyInit | undefined;
      if (body !== undefined) {
        if (
          typeof body === "object" &&
          !(body instanceof FormData) &&
          !(body instanceof Blob) &&
          !(body instanceof ArrayBuffer) &&
          !ArrayBuffer.isView(body) &&
          !(body instanceof URLSearchParams)
        ) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        } else {
          payload = body as BodyInit;
        }
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await this.fetchImpl(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        if (response.ok) return parseBody(text) as never;
        if (!RETRYABLE.has(response.status) || attempt >= maxRetries) {
          throw new ApiError(`Custom Vision request failed with status ${response.status}`, response.status, parseBody(text));
        }
        await sleep(retryDelay(response.headers.get("retry-after"), attempt, baseDelayMs));
      } catch (error) {
        if (error instanceof ApiError || attempt >= maxRetries) throw error;
        await sleep(retryDelay(null, attempt, baseDelayMs));
      } finally {
        clearTimeout(timer);
      }
    }
  }

  getDomains(): Promise<Domain[] | null> {
    return this.call("GET", "/domains");
  }

  getDomain(domainId: string): Promise<Domain | null> {
    return this.call("GET", "/domains/{domainId}", domainId);
  }

  getProjects(): Promise<Project[] | null> {
    return this.call("GET", "/projects");
  }

  createProject(params: CreateProjectParams): Promise<Project | null> {
    return this.call("POST", "/projects", params);
  }

  deleteProject(projectId: string): Promise<void> {
    return this.call("DELETE", P, projectId);
  }

  getProject(projectId: string): Promise<Project | null> {
    return this.call("GET", P, projectId);
  }

  updateProject(projectId: string, project: Project): Promise<Project | null> {
    return this.call("PATCH", P, projectId, undefined, project);
  }

  deleteImages(projectId: string, imageIds: readonly string[]): Promise<void> {
    return this.call("DELETE", I, projectId, { imageIds });
  }

  createImagesFromData(
    projectId: string,
    imageData: Uint8Array | string,
    tagIds?: readonly string[]
  ): Promise<ImageCreateSummary | null> {
    const form = new FormData();
    form.append("imageData", imagePart(imageData));
    return this.call("POST", I, projectId, { tagIds }, form);
  }

  createImagesFromFiles(projectId: string, batch: ImageFileCreateBatch): Promise<ImageCreateSummary | null> {
    return this.call("POST", I + "/files", projectId, undefined, batch);
  }

  getImagesByIds(projectId: string, imageIds?: readonly string[], iterationId?: string): Promise<Image[] | null> {
    return this.call("GET", I + "/id", projectId, { imageIds, iterationId });
  }

  createImagesFromPredictions(projectId: string, batch: ImageIdCreateBatch): Promise<ImageCreateSummary | null> {
    return this.call("POST", I + "/predictions", projectId, undefined, batch);
  }

  deleteImageRegions(projectId: string, regionIds: readonly string[]): Promise<void> {
    return this.call("DELETE", I + "/regions", projectId, { regionIds });
  }

  createImageRegions(projectId: string, batch: ImageRegionCreateBatch): Promise<ImageRegionCreateSummary | null> {
    return this.call("POST", I + "/regions", projectId, undefined, batch);
  }

  getTaggedImages(projectId: string, query?: IterationImageQuery): Promise<Image[] | null> {
    return this.call("GET", I + "/tagged", projectId, query);
  }

  getTaggedImageCount(projectId: string, iterationId?: string, tagIds?: readonly string[]): Promise<number> {
    return this.call("GET", I + "/tagged/count", projectId, { iterationId, tagIds });
  }

  deleteImageTags(projectId: string, imageIds: readonly string[], tagIds: readonly string[]): Promise<void> {
    return this.call("DELETE", I + "/tags", projectId, { imageIds, tagIds });
  }

  createImageTags(projectId: string, batch: ImageTagCreateBatch): Promise<ImageTagCreateSummary | null> {
    return this.call("POST", I + "/tags", projectId, undefined, batch);
  }

  getUntaggedImages(projectId: string, query?: Omit<IterationImageQuery, "tagIds">): Promise<Image[] | null> {
    return this.call("GET", I + "/untagged", projectId, query);
  }

  getUntaggedImageCount(projectId: string, iterationId?: string): Promise<number> {
    return this.call("GET", I + "/untagged/count", projectId, { iterationId });
  }

  createImagesFromUrls(projectId: string, batch: ImageUrlCreateBatch): Promise<ImageCreateSummary | null> {
    return this.call("POST", I + "/urls", projectId, undefined, batch);
  }

  getIterations(projectId: string): Promise<Iteration[] | null> {
    return this.call("GET", P + "/iterations", projectId);
  }

  deleteIteration(projectId: string, iterationId: string): Promise<void> {
    return this.call("DELETE", N, projectId, iterationId);
  }

  getIteration(projectId: string, iterationId: string): Promise<Iteration | null> {
    return this.call("GET", N, projectId, iterationId);
  }

  updateIteration(projectId: string, iterationId: string, iteration: Iteration): Promise<Iteration | null> {
    return this.call("PATCH", N, projectId, iterationId, undefined, iteration);
  }

  getExports(projectId: string, iterationId: string): Promise<Export[] | null> {
    return this.call("GET", N + "/export", projectId, iterationId);
  }

  exportIteration(projectId: string, iterationId: string, platform: string, flavor?: string): Promise<Export | null> {
    return this.call("POST", N + "/export", projectId, iterationId, { platform, flavor });
  }

  getIterationPerformance(
    projectId: string,
    iterationId: string,
    threshold?: number,
    overlapThreshold?: number
  ): Promise<IterationPerformance | null> {
    return this.call("GET", N + "/performance", projectId, iterationId, { threshold, overlapThreshold });
  }

  getImagePerformances(
    projectId: string,
    iterationId: string,
    query?: IterationImageQuery
  ): Promise<ImagePerformance[] | null> {
    return this.call("GET", N + "/performance/images", projectId, iterationId, query);
  }

  getImagePerformanceCount(projectId: string, iterationId: string, tagIds?: readonly string[]): Promise<number> {
    return this.call("GET", N + "/performance/images/count", projectId, iterationId, { tagIds });
  }

  deletePrediction(projectId: string, ids: readonly string[]): Promise<void> {
    return this.call("DELETE", P + "/predictions", projectId, { ids });
  }

  queryPredictions(projectId: string, token: PredictionQueryToken): Promise<PredictionQueryResult | null> {
    return this.call("POST", P + "/predictions/query", projectId, undefined, token);
  }

  quickTestImage(projectId: string, imageData: Uint8Array | string, iterationId?: string): Promise<ImagePrediction | null> {
    const form = new FormData();
    form.append("imageData", imagePart(imageData));
    return this.call("POST", P + "/quicktest/image", projectId, { iterationId }, form);
  }

  quickTestImageUrl(projectId: string, imageUrl: ImageUrl, iterationId?: string): Promise<ImagePrediction | null> {
    return this.call("POST", P + "/quicktest/url", projectId, { iterationId }, imageUrl);
  }

  getTags(projectId: string, iterationId?: string): Promise<Tag[] | null> {
    return this.call("GET", T, projectId, { iterationId });
  }

  createTag(projectId: string, name: string, description?: string): Promise<Tag | null> {
    return this.call("POST", T, projectId, { name, description });
  }

  deleteTag(projectId: string, tagId: string): Promise<void> {
    return this.call("DELETE", T + "/{tagId}", projectId, tagId);
  }

  getTag(projectId: string, tagId: string, iterationId?: string): Promise<Tag | null> {
    return this.call("GET", T + "/{tagId}", projectId, tagId, { iterationId });
  }

  updateTag(projectId: string, tagId: string, tag: Tag): Promise<Tag | null> {
    return this.call("PATCH", T + "/{tagId}", projectId, tagId, undefined, tag);
  }

  trainProject(projectId: string): Promise<Iteration | null> {
    return this.call("POST", P + "/train", projectId);
  }

  getImageRegionProposals(projectId: string, imageId: string): Promise<ImageRegionProposal | null> {
    return this.call("POST", "/{projectId}/images/{imageId}/regionproposals", projectId, imageId);
  }
}

export function createClient(config: ClientConfig = {}): TrainingClient {
  return new TrainingClient(config);
}
