/**
 * Zero-dependency TypeScript SDK for the Custom Vision Training API
 * (`apisguru-apis-microsoft.com-cognitiveservices-training-3.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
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
export type QueryValue = string | number | boolean | null | undefined | readonly (string | number)[];

/** Any JSON-serialisable request payload. */
export type JsonBody = Record<string, unknown> | readonly unknown[];

/** JSON value returned by the Custom Vision Training service. */
export type JsonPrimitive = string | number | boolean | null;

/** Recursive JSON value union used for untyped service payloads. */
export type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue };

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  /** Raw request body (JSON payload, `Blob`, `FormData`, ...). */
  readonly body?: BodyInit | null;
  /** Content type override for the request body. */
  readonly contentType?: string;
  /** Extra headers for this call only. */
  readonly headers?: Record<string, string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Training key sent through the `Training-Key` header. */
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

export const DEFAULT_BASE_URL =
  "https://southcentralus.api.cognitive.microsoft.com/customvision/v3.0/training";

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const HEADER_KEY = "Training-Key";

export function sanitizeHeaderValue(value: string): string {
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

/** Fill `{name}` path templates, rejecting traversal-shaped values. */
export function expandPath(path: string, params: Readonly<Record<string, string>> = {}): string {
  return path.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const raw = params[name];
    if (raw === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    const value = String(raw);
    if (value.includes("/") || value.includes("\\") || value.includes("..")) {
      throw new Error(`Invalid path parameter ${name}: path traversal is not allowed`);
    }
    return encodeURIComponent(value);
  });
}

function appendQuery(url: URL, query: Readonly<Record<string, QueryValue>>): void {
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      if (value.length === 0) {
        continue;
      }
      url.searchParams.set(key, value.join(","));
    } else {
      url.searchParams.set(key, String(value));
    }
  }
}

/** `GET`/`DELETE` style filter on a single iteration. */
export interface IterationParam {
  readonly iterationId?: string;
}

/** Batch of tag ids applied to a set of images. */
export interface TagIdsParams {
  readonly tagIds?: readonly string[];
}

/** Iteration plus tag filter. */
export interface IterationTagParams extends IterationParam, TagIdsParams {}

/** Pagination controls shared by image listing operations. */
export interface PagedIterationParams extends IterationParam {
  readonly orderBy?: "Newest" | "Oldest";
  readonly take?: number;
  readonly skip?: number;
}

/** Pagination plus tag filter used by tagged image listing. */
export interface PagedTagParams extends PagedIterationParams, TagIdsParams {}

/** Filters for `GET /projects/{projectId}/images/id`. */
export interface ImagesByIdsParams extends TagIdsParams {
  readonly imageIds?: readonly string[];
  readonly iterationId?: string;
}

/** Thresholds for `GET /projects/{projectId}/iterations/{iterationId}/performance`. */
export interface PerformanceParams {
  readonly threshold?: number;
  readonly overlapThreshold?: number;
}

/** Query parameters of `POST /projects`. The service requires `name`. */
export interface CreateProjectParams {
  readonly name?: string;
  readonly description?: string;
  readonly domainId?: string;
  readonly classificationType?: "Multiclass" | "Multilabel";
  readonly targetExportPlatforms?: readonly ("CoreML" | "TensorFlow" | "DockerFile" | "ONNX" | "VAIDK")[];
}

/** Query parameters of `POST /projects/{projectId}/tags`. The service requires `name`. */
export interface CreateTagParams {
  readonly name: string;
  readonly description?: string;
  readonly type?: "Regular" | "Negative";
}

/** Query parameters of `POST /projects/{projectId}/train`. */
export interface TrainParams {
  readonly trainingType?: "Regular" | "Advanced";
  readonly reservedBudgetInHours?: number;
  readonly forceTrain?: boolean;
  readonly notificationEmailAddress?: string;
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
  { method: "POST", path: "/projects/{projectId}/iterations/{iterationId}/publish", operationId: "PublishIteration" },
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
];

/**
 * Typed client for the Custom Vision Training API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.TRAINING_KEY });
 * const domains = await client.getDomains();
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
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query ?? {});
    return url;
  }

  /** `GET /domains` */
  async getDomains(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/domains", {}, options);
  }

  /** `GET /domains/{domainId}` */
  async getDomain(domainId: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", expandPath("/domains/{domainId}", { domainId }), {}, options);
  }

  /** `GET /projects` */
  async getProjects(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/projects", {}, options);
  }

  /** `POST /projects` */
  async createProject(params: CreateProjectParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    const query = {
      name: params.name,
      description: params.description,
      domainId: params.domainId,
      classificationType: params.classificationType,
      targetExportPlatforms: params.targetExportPlatforms,
    };
    return this.request<JsonValue>("POST", "/projects", query, options);
  }

  /** `GET /projects/{projectId}` */
  async getProject(projectId: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", expandPath("/projects/{projectId}", { projectId }), {}, options);
  }

  /** `PATCH /projects/{projectId}` */
  async updateProject(projectId: string, project: JsonBody, options: RequestOptions = {}): Promise<JsonValue> {
    const path = expandPath("/projects/{projectId}", { projectId });
    return this.request<JsonValue>("PATCH", path, {}, this.withJson(options, project));
  }

  /** `DELETE /projects/{projectId}` */
  async deleteProject(projectId: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("DELETE", expandPath("/projects/{projectId}", { projectId }), {}, options);
  }

  /** `DELETE /projects/{projectId}/images` */
  async deleteImages(
    projectId: string,
    imageIds: readonly string[],
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    const path = expandPath("/projects/{projectId}/images", { projectId });
    return this.request<JsonValue>("DELETE", path, { imageIds }, options);
  }

  /** `POST /projects/{projectId}/images` (multipart/form-data) */
  async createImagesFromData(
    projectId: string,
    imageData: Blob,
    params: TagIdsParams = {},
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    const path = expandPath("/projects/{projectId}/images", { projectId });
    const form = new FormData();
    form.set("imageData", imageData);
    return this.request<JsonValue>("POST", path, { tagIds: params.tagIds }, { ...options, body: form });
  }

  /** `POST /projects/{projectId}/images/files` */
  async createImagesFromFiles(projectId: string, batch: JsonBody, options: RequestOptions = {}): Promise<JsonValue> {
    const path = expandPath("/projects/{projectId}/images/files", { projectId });
    return this.request<JsonValue>("POST", path, {}, this.withJson(options, batch));
  }

  /** `GET /projects/{projectId}/images/id` */
  async getImagesByIds(
    projectId: string,
    params: ImagesByIdsParams = {},
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    const path = expandPath("/projects/{projectId}/images/id", { projectId });
    return this.request<JsonValue>(
      "GET",
      path,
      { imageIds: params.imageIds, iterationId: params.iterationId },
      options
    );
  }

  /** `POST /projects/{projectId}/images/predictions` */
  async createImagesFromPredictions(
    projectId: string,
    batch: JsonBody,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    const path = expandPath("/projects/{projectId}/images/predictions", { projectId });
    return this.request<JsonValue>("POST", path, {}, this.withJson(options, batch));
  }

  /** `DELETE /projects/{projectId}/images/regions` */
  async deleteImageRegions(
    projectId: string,
    regionIds: readonly string[],
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    const path = expandPath("/projects/{projectId}/images/regions", { projectId });
    return this.request<JsonValue>("DELETE", path, { regionIds }, options);
  }

  /** `POST /projects/{projectId}/images/regions` */
  async createImageRegions(projectId: string, batch: JsonBody, options: RequestOptions = {}): Promise<JsonValue> {
    const path = expandPath("/projects/{projectId}/images/regions", { projectId });
    return this.request<JsonValue>("POST", path, {}, this.withJson(options, batch));
  }

  /** `GET /projects/{projectId}/images/tagged` */
  async getTaggedImages(
    projectId: string,
    params: PagedTagParams = {},
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    const path = expandPath("/projects/{projectId}/images/tagged", { projectId });
    const query = {
      iterationId: params.iterationId,
      tagIds: params.tagIds,
      orderBy: params.orderBy,
      take: params.take,
      skip: params.skip,
    };
    return this.request<JsonValue>("GET", path, query, options);
  }

  /** `GET /projects/{projectId}/images/tagged/count` */
  async getTaggedImageCount(
    projectId: string,
    params: IterationTagParams = {},
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    const path = expandPath("/projects/{projectId}/images/tagged/count", { projectId });
    return this.request<JsonValue>("GET", path, { iterationId: params.iterationId, tagIds: params.tagIds }, options);
  }

  /** `DELETE /projects/{projectId}/images/tags` */
  async deleteImageTags(
    projectId: string,
    imageIds: readonly string[],
    tagIds: readonly string[],
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    const path = expandPath("/projects/{projectId}/images/tags", { projectId });
    return this.request<JsonValue>("DELETE", path, { imageIds, tagIds }, options);
  }

  /** `POST /projects/{projectId}/images/tags` */
  async createImageTags(projectId: string, batch: JsonBody, options: RequestOptions = {}): Promise<JsonValue> {
    const path = expandPath("/projects/{projectId}/images/tags", { projectId });
    return this.request<JsonValue>("POST", path, {}, this.withJson(options, batch));
  }

  /** `GET /projects/{projectId}/images/untagged` */
  async getUntaggedImages(
    projectId: string,
    params: PagedIterationParams = {},
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    const path = expandPath("/projects/{projectId}/images/untagged", { projectId });
    const query = {
      iterationId: params.iterationId,
      orderBy: params.orderBy,
      take: params.take,
      skip: params.skip,
    };
    return this.request<JsonValue>("GET", path, query, options);
  }

  /** `GET /projects/{projectId}/images/untagged/count` */
  async getUntaggedImageCount(
    projectId: string,
    params: IterationParam = {},
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    const path = expandPath("/projects/{projectId}/images/untagged/count", { projectId });
    return this.request<JsonValue>("GET", path, { iterationId: params.iterationId }, options);
  }

  /** `POST /projects/{projectId}/images/urls` */
  async createImagesFromUrls(projectId: string, batch: JsonBody, options: RequestOptions = {}): Promise<JsonValue> {
    const path = expandPath("/projects/{projectId}/images/urls", { projectId });
    return this.request<JsonValue>("POST", path, {}, this.withJson(options, batch));
  }

  /** `POST /projects/{projectId}/images/{imageId}/regionproposals` */
  async getImageRegionProposals(
    projectId: string,
    imageId: string,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    const path = expandPath("/projects/{projectId}/images/{imageId}/regionproposals", { projectId, imageId });
    return this.request<JsonValue>("POST", path, {}, options);
  }

  /** `GET /projects/{projectId}/iterations` */
  async getIterations(projectId: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", expandPath("/projects/{projectId}/iterations", { projectId }), {}, options);
  }

  /** `GET /projects/{projectId}/iterations/{iterationId}` */
  async getIteration(projectId: string, iterationId: string, options: RequestOptions = {}): Promise<JsonValue> {
    const path = expandPath("/projects/{projectId}/iterations/{iterationId}", { projectId, iterationId });
    return this.request<JsonValue>("GET", path, {}, options);
  }

  /** `PATCH /projects/{projectId}/iterations/{iterationId}` */
  async updateIteration(
    projectId: string,
    iterationId: string,
    iteration: JsonBody,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    const path = expandPath("/projects/{projectId}/iterations/{iterationId}", { projectId, iterationId });
    return this.request<JsonValue>("PATCH", path, {}, this.withJson(options, iteration));
  }

  /** `DELETE /projects/{projectId}/iterations/{iterationId}` */
  async deleteIteration(projectId: string, iterationId: string, options: RequestOptions = {}): Promise<JsonValue> {
    const path = expandPath("/projects/{projectId}/iterations/{iterationId}", { projectId, iterationId });
    return this.request<JsonValue>("DELETE", path, {}, options);
  }

  /** `GET /projects/{projectId}/iterations/{iterationId}/export` */
  async getExports(projectId: string, iterationId: string, options: RequestOptions = {}): Promise<JsonValue> {
    const path = expandPath("/projects/{projectId}/iterations/{iterationId}/export", { projectId, iterationId });
    return this.request<JsonValue>("GET", path, {}, options);
  }

  /** `POST /projects/{projectId}/iterations/{iterationId}/export` */
  async exportIteration(
    projectId: string,
    iterationId: string,
    platform: string,
    flavor?: string,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    const path = expandPath("/projects/{projectId}/iterations/{iterationId}/export", { projectId, iterationId });
    return this.request<JsonValue>("POST", path, { platform, flavor }, options);
  }

  /** `GET /projects/{projectId}/iterations/{iterationId}/performance` */
  async getIterationPerformance(
    projectId: string,
    iterationId: string,
    params: PerformanceParams = {},
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    const path = expandPath("/projects/{projectId}/iterations/{iterationId}/performance", {
      projectId,
      iterationId,
    });
    return this.request<JsonValue>(
      "GET",
      path,
      { threshold: params.threshold, overlapThreshold: params.overlapThreshold },
      options
    );
  }

  /** `GET /projects/{projectId}/iterations/{iterationId}/performance/images` */
  async getImagePerformances(
    projectId: string,
    iterationId: string,
    params: PagedTagParams = {},
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    const path = expandPath("/projects/{projectId}/iterations/{iterationId}/performance/images", {
      projectId,
      iterationId,
    });
    const query = {
      tagIds: params.tagIds,
      orderBy: params.orderBy,
      take: params.take,
      skip: params.skip,
    };
    return this.request<JsonValue>("GET", path, query, options);
  }

  /** `GET /projects/{projectId}/iterations/{iterationId}/performance/images/count` */
  async getImagePerformanceCount(
    projectId: string,
    iterationId: string,
    tagIds?: readonly string[],
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    const path = expandPath("/projects/{projectId}/iterations/{iterationId}/performance/images/count", {
      projectId,
      iterationId,
    });
    return this.request<JsonValue>("GET", path, { tagIds }, options);
  }

  /** `POST /projects/{projectId}/iterations/{iterationId}/publish` */
  async publishIteration(
    projectId: string,
    iterationId: string,
    publishName: string,
    predictionId: string,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    const path = expandPath("/projects/{projectId}/iterations/{iterationId}/publish", { projectId, iterationId });
    return this.request<JsonValue>("POST", path, { publishName, predictionId }, options);
  }

  /** `DELETE /projects/{projectId}/iterations/{iterationId}/publish` */
  async unpublishIteration(projectId: string, iterationId: string, options: RequestOptions = {}): Promise<JsonValue> {
    const path = expandPath("/projects/{projectId}/iterations/{iterationId}/publish", { projectId, iterationId });
    return this.request<JsonValue>("DELETE", path, {}, options);
  }

  /** `DELETE /projects/{projectId}/predictions` */
  async deletePrediction(projectId: string, ids: readonly string[], options: RequestOptions = {}): Promise<JsonValue> {
    const path = expandPath("/projects/{projectId}/predictions", { projectId });
    return this.request<JsonValue>("DELETE", path, { ids }, options);
  }

  /** `POST /projects/{projectId}/predictions/query` */
  async queryPredictions(projectId: string, token: JsonBody, options: RequestOptions = {}): Promise<JsonValue> {
    const path = expandPath("/projects/{projectId}/predictions/query", { projectId });
    return this.request<JsonValue>("POST", path, {}, this.withJson(options, token));
  }

  /** `POST /projects/{projectId}/quicktest/image` (multipart/form-data) */
  async quickTestImage(
    projectId: string,
    imageData: Blob,
    params: IterationParam = {},
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    const path = expandPath("/projects/{projectId}/quicktest/image", { projectId });
    const form = new FormData();
    form.set("imageData", imageData);
    return this.request<JsonValue>("POST", path, { iterationId: params.iterationId }, { ...options, body: form });
  }

  /** `POST /projects/{projectId}/quicktest/url` */
  async quickTestImageUrl(
    projectId: string,
    imageUrl: JsonBody,
    params: IterationParam = {},
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    const path = expandPath("/projects/{projectId}/quicktest/url", { projectId });
    return this.request<JsonValue>("POST", path, { iterationId: params.iterationId }, this.withJson(options, imageUrl));
  }

  /** `GET /projects/{projectId}/tags` */
  async getTags(projectId: string, params: IterationParam = {}, options: RequestOptions = {}): Promise<JsonValue> {
    const path = expandPath("/projects/{projectId}/tags", { projectId });
    return this.request<JsonValue>("GET", path, { iterationId: params.iterationId }, options);
  }

  /** `POST /projects/{projectId}/tags` */
  async createTag(projectId: string, params: CreateTagParams, options: RequestOptions = {}): Promise<JsonValue> {
    const path = expandPath("/projects/{projectId}/tags", { projectId });
    const query = { name: params.name, description: params.description, type: params.type };
    return this.request<JsonValue>("POST", path, query, options);
  }

  /** `GET /projects/{projectId}/tags/{tagId}` */
  async getTag(
    projectId: string,
    tagId: string,
    params: IterationParam = {},
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    const path = expandPath("/projects/{projectId}/tags/{tagId}", { projectId, tagId });
    return this.request<JsonValue>("GET", path, { iterationId: params.iterationId }, options);
  }

  /** `PATCH /projects/{projectId}/tags/{tagId}` */
  async updateTag(projectId: string, tagId: string, tag: JsonBody, options: RequestOptions = {}): Promise<JsonValue> {
    const path = expandPath("/projects/{projectId}/tags/{tagId}", { projectId, tagId });
    return this.request<JsonValue>("PATCH", path, {}, this.withJson(options, tag));
  }

  /** `DELETE /projects/{projectId}/tags/{tagId}` */
  async deleteTag(projectId: string, tagId: string, options: RequestOptions = {}): Promise<JsonValue> {
    const path = expandPath("/projects/{projectId}/tags/{tagId}", { projectId, tagId });
    return this.request<JsonValue>("DELETE", path, {}, options);
  }

  /** `POST /projects/{projectId}/train` */
  async trainProject(projectId: string, params: TrainParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    const path = expandPath("/projects/{projectId}/train", { projectId });
    const query = {
      trainingType: params.trainingType,
      reservedBudgetInHours: params.reservedBudgetInHours,
      forceTrain: params.forceTrain,
      notificationEmailAddress: params.notificationEmailAddress,
    };
    return this.request<JsonValue>("POST", path, query, options);
  }

  private withJson(options: RequestOptions, payload: JsonBody): RequestOptions {
    return { ...options, body: JSON.stringify(payload), contentType: "application/json" };
  }

  /** Perform one HTTP request for an endpoint of this API. */
  private async request<T>(
    method: string,
    path: string,
    query: Readonly<Record<string, QueryValue>>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.apiKey !== undefined && !headers.has(HEADER_KEY)) {
          headers.set(HEADER_KEY, sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json");
        const isForm = options.body instanceof FormData;
        if (options.contentType !== undefined && options.body !== undefined && !isForm) {
          headers.set("Content-Type", options.contentType);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined && options.body !== null) {
          init.body = options.body;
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
