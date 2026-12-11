/**
 * Zero-dependency TypeScript SDK for the Custom Vision Training API
 * (`apisguru-apis-microsoft.com-cognitiveservices-training-3.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is one row of {@link ROUTES}: `[METHOD, path, operationId]`,
 * and every typed method funnels through one retrying request function.
 *
 * All untrusted input (path parameters, header names/values, JSON payloads and
 * query keys) is validated by the helpers of `./security` before it reaches the
 * network, and error messages are scrubbed of credential-shaped fragments.
 */
import {
  assertHeaderName,
  assertSafeJson,
  assertSafePathParam,
  redactCredentials,
  redactSecret,
  sanitizeHeaderValue,
} from "./security";

export { sanitizeHeaderValue } from "./security";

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

/** Path parameters keyed by template name. */
export type PathParams = Readonly<Record<string, string>>;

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
  readonly timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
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
const UNSAFE_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);

/** Fill `{name}` path templates, rejecting traversal-shaped values. */
export function expandPath(path: string, params: PathParams = {}): string {
  return path.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const raw = params[name];
    if (raw === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return assertSafePathParam(name, String(raw));
  });
}

/**
 * Every operation of the OpenAPI document, as `[METHOD, path, operationId]`.
 * `SDK_ENDPOINTS` and the MCP tool catalogue are both derived from this table.
 */
export const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", "/domains", "GetDomains"],
  ["GET", "/domains/{domainId}", "GetDomain"],
  ["GET", "/projects", "GetProjects"],
  ["POST", "/projects", "CreateProject"],
  ["DELETE", "/projects/{projectId}", "DeleteProject"],
  ["GET", "/projects/{projectId}", "GetProject"],
  ["PATCH", "/projects/{projectId}", "UpdateProject"],
  ["DELETE", "/projects/{projectId}/images", "DeleteImages"],
  ["POST", "/projects/{projectId}/images", "CreateImagesFromData"],
  ["POST", "/projects/{projectId}/images/files", "CreateImagesFromFiles"],
  ["GET", "/projects/{projectId}/images/id", "GetImagesByIds"],
  ["POST", "/projects/{projectId}/images/predictions", "CreateImagesFromPredictions"],
  ["DELETE", "/projects/{projectId}/images/regions", "DeleteImageRegions"],
  ["POST", "/projects/{projectId}/images/regions", "CreateImageRegions"],
  ["GET", "/projects/{projectId}/images/tagged", "GetTaggedImages"],
  ["GET", "/projects/{projectId}/images/tagged/count", "GetTaggedImageCount"],
  ["DELETE", "/projects/{projectId}/images/tags", "DeleteImageTags"],
  ["POST", "/projects/{projectId}/images/tags", "CreateImageTags"],
  ["GET", "/projects/{projectId}/images/untagged", "GetUntaggedImages"],
  ["GET", "/projects/{projectId}/images/untagged/count", "GetUntaggedImageCount"],
  ["POST", "/projects/{projectId}/images/urls", "CreateImagesFromUrls"],
  ["POST", "/projects/{projectId}/images/{imageId}/regionproposals", "GetImageRegionProposals"],
  ["GET", "/projects/{projectId}/iterations", "GetIterations"],
  ["DELETE", "/projects/{projectId}/iterations/{iterationId}", "DeleteIteration"],
  ["GET", "/projects/{projectId}/iterations/{iterationId}", "GetIteration"],
  ["PATCH", "/projects/{projectId}/iterations/{iterationId}", "UpdateIteration"],
  ["GET", "/projects/{projectId}/iterations/{iterationId}/export", "GetExports"],
  ["POST", "/projects/{projectId}/iterations/{iterationId}/export", "ExportIteration"],
  ["GET", "/projects/{projectId}/iterations/{iterationId}/performance", "GetIterationPerformance"],
  ["GET", "/projects/{projectId}/iterations/{iterationId}/performance/images", "GetImagePerformances"],
  ["GET", "/projects/{projectId}/iterations/{iterationId}/performance/images/count", "GetImagePerformanceCount"],
  ["DELETE", "/projects/{projectId}/iterations/{iterationId}/publish", "UnpublishIteration"],
  ["POST", "/projects/{projectId}/iterations/{iterationId}/publish", "PublishIteration"],
  ["DELETE", "/projects/{projectId}/predictions", "DeletePrediction"],
  ["POST", "/projects/{projectId}/predictions/query", "QueryPredictions"],
  ["POST", "/projects/{projectId}/quicktest/image", "QuickTestImage"],
  ["POST", "/projects/{projectId}/quicktest/url", "QuickTestImageUrl"],
  ["GET", "/projects/{projectId}/tags", "GetTags"],
  ["POST", "/projects/{projectId}/tags", "CreateTag"],
  ["DELETE", "/projects/{projectId}/tags/{tagId}", "DeleteTag"],
  ["GET", "/projects/{projectId}/tags/{tagId}", "GetTag"],
  ["PATCH", "/projects/{projectId}/tags/{tagId}", "UpdateTag"],
  ["POST", "/projects/{projectId}/train", "TrainProject"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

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

function appendQuery(url: URL, query: Readonly<Record<string, QueryValue>>): void {
  for (const [key, value] of Object.entries(query)) {
    if (UNSAFE_KEYS.has(key)) {
      throw new Error(`Invalid query parameter: unsafe key ${key}`);
    }
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      if (value.length === 0) {
        continue;
      }
      url.searchParams.set(key, value.map((entry) => sanitizeHeaderValue(String(entry))).join(","));
    } else {
      url.searchParams.set(key, sanitizeHeaderValue(String(value)));
    }
  }
}

function withJson(options: RequestOptions, payload: JsonBody): RequestOptions {
  assertSafeJson(payload);
  return { ...options, body: JSON.stringify(payload), contentType: "application/json" };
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
    const baseUrl = new URL(base);
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("URL credentials are not allowed (SSRF blocked)");
    }
    appendQuery(url, query ?? {});
    return url;
  }

  /** `GET /domains` */
  getDomains(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/domains", {}, {}, options);
  }

  /** `GET /domains/{domainId}` */
  getDomain(domainId: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/domains/{domainId}", { domainId }, {}, options);
  }

  /** `GET /projects` */
  getProjects(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/projects", {}, {}, options);
  }

  /** `POST /projects` */
  createProject(params: CreateProjectParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("POST", "/projects", {}, { ...params }, options);
  }

  /** `GET /projects/{projectId}` */
  getProject(projectId: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/projects/{projectId}", { projectId }, {}, options);
  }

  /** `PATCH /projects/{projectId}` */
  updateProject(projectId: string, project: JsonBody, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("PATCH", "/projects/{projectId}", { projectId }, {}, withJson(options, project));
  }

  /** `DELETE /projects/{projectId}` */
  deleteProject(projectId: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("DELETE", "/projects/{projectId}", { projectId }, {}, options);
  }

  /** `DELETE /projects/{projectId}/images` */
  deleteImages(projectId: string, imageIds: readonly string[], options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("DELETE", "/projects/{projectId}/images", { projectId }, { imageIds }, options);
  }

  /** `POST /projects/{projectId}/images` (multipart/form-data) */
  createImagesFromData(
    projectId: string,
    imageData: Blob,
    params: TagIdsParams = {},
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    const form = new FormData();
    form.set("imageData", imageData);
    const query = { tagIds: params.tagIds };
    return this.request("POST", "/projects/{projectId}/images", { projectId }, query, { ...options, body: form });
  }

  /** `POST /projects/{projectId}/images/files` */
  createImagesFromFiles(projectId: string, batch: JsonBody, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("POST", "/projects/{projectId}/images/files", { projectId }, {}, withJson(options, batch));
  }

  /** `GET /projects/{projectId}/images/id` */
  getImagesByIds(projectId: string, params: ImagesByIdsParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    const query = { imageIds: params.imageIds, iterationId: params.iterationId };
    return this.request("GET", "/projects/{projectId}/images/id", { projectId }, query, options);
  }

  /** `POST /projects/{projectId}/images/predictions` */
  createImagesFromPredictions(projectId: string, batch: JsonBody, options: RequestOptions = {}): Promise<JsonValue> {
    const path = "/projects/{projectId}/images/predictions";
    return this.request("POST", path, { projectId }, {}, withJson(options, batch));
  }

  /** `DELETE /projects/{projectId}/images/regions` */
  deleteImageRegions(projectId: string, regionIds: readonly string[], options: RequestOptions = {}): Promise<JsonValue> {
    const path = "/projects/{projectId}/images/regions";
    return this.request("DELETE", path, { projectId }, { regionIds }, options);
  }

  /** `POST /projects/{projectId}/images/regions` */
  createImageRegions(projectId: string, batch: JsonBody, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("POST", "/projects/{projectId}/images/regions", { projectId }, {}, withJson(options, batch));
  }

  /** `GET /projects/{projectId}/images/tagged` */
  getTaggedImages(projectId: string, params: PagedTagParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/projects/{projectId}/images/tagged", { projectId }, { ...params }, options);
  }

  /** `GET /projects/{projectId}/images/tagged/count` */
  getTaggedImageCount(
    projectId: string,
    params: IterationTagParams = {},
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    const path = "/projects/{projectId}/images/tagged/count";
    return this.request("GET", path, { projectId }, { ...params }, options);
  }

  /** `DELETE /projects/{projectId}/images/tags` */
  deleteImageTags(
    projectId: string,
    imageIds: readonly string[],
    tagIds: readonly string[],
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("DELETE", "/projects/{projectId}/images/tags", { projectId }, { imageIds, tagIds }, options);
  }

  /** `POST /projects/{projectId}/images/tags` */
  createImageTags(projectId: string, batch: JsonBody, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("POST", "/projects/{projectId}/images/tags", { projectId }, {}, withJson(options, batch));
  }

  /** `GET /projects/{projectId}/images/untagged` */
  getUntaggedImages(
    projectId: string,
    params: PagedIterationParams = {},
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/projects/{projectId}/images/untagged", { projectId }, { ...params }, options);
  }

  /** `GET /projects/{projectId}/images/untagged/count` */
  getUntaggedImageCount(
    projectId: string,
    params: IterationParam = {},
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    const path = "/projects/{projectId}/images/untagged/count";
    return this.request("GET", path, { projectId }, { ...params }, options);
  }

  /** `POST /projects/{projectId}/images/urls` */
  createImagesFromUrls(projectId: string, batch: JsonBody, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("POST", "/projects/{projectId}/images/urls", { projectId }, {}, withJson(options, batch));
  }

  /** `POST /projects/{projectId}/images/{imageId}/regionproposals` */
  getImageRegionProposals(projectId: string, imageId: string, options: RequestOptions = {}): Promise<JsonValue> {
    const path = "/projects/{projectId}/images/{imageId}/regionproposals";
    return this.request("POST", path, { projectId, imageId }, {}, options);
  }

  /** `GET /projects/{projectId}/iterations` */
  getIterations(projectId: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/projects/{projectId}/iterations", { projectId }, {}, options);
  }

  /** `GET /projects/{projectId}/iterations/{iterationId}` */
  getIteration(projectId: string, iterationId: string, options: RequestOptions = {}): Promise<JsonValue> {
    const path = "/projects/{projectId}/iterations/{iterationId}";
    return this.request("GET", path, { projectId, iterationId }, {}, options);
  }

  /** `PATCH /projects/{projectId}/iterations/{iterationId}` */
  updateIteration(
    projectId: string,
    iterationId: string,
    iteration: JsonBody,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    const path = "/projects/{projectId}/iterations/{iterationId}";
    return this.request("PATCH", path, { projectId, iterationId }, {}, withJson(options, iteration));
  }

  /** `DELETE /projects/{projectId}/iterations/{iterationId}` */
  deleteIteration(projectId: string, iterationId: string, options: RequestOptions = {}): Promise<JsonValue> {
    const path = "/projects/{projectId}/iterations/{iterationId}";
    return this.request("DELETE", path, { projectId, iterationId }, {}, options);
  }

  /** `GET /projects/{projectId}/iterations/{iterationId}/export` */
  getExports(projectId: string, iterationId: string, options: RequestOptions = {}): Promise<JsonValue> {
    const path = "/projects/{projectId}/iterations/{iterationId}/export";
    return this.request("GET", path, { projectId, iterationId }, {}, options);
  }

  /** `POST /projects/{projectId}/iterations/{iterationId}/export` */
  exportIteration(
    projectId: string,
    iterationId: string,
    platform: string,
    flavor?: string,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    const path = "/projects/{projectId}/iterations/{iterationId}/export";
    return this.request("POST", path, { projectId, iterationId }, { platform, flavor }, options);
  }

  /** `GET /projects/{projectId}/iterations/{iterationId}/performance` */
  getIterationPerformance(
    projectId: string,
    iterationId: string,
    params: PerformanceParams = {},
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    const path = "/projects/{projectId}/iterations/{iterationId}/performance";
    return this.request("GET", path, { projectId, iterationId }, { ...params }, options);
  }

  /** `GET /projects/{projectId}/iterations/{iterationId}/performance/images` */
  getImagePerformances(
    projectId: string,
    iterationId: string,
    params: PagedTagParams = {},
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    const path = "/projects/{projectId}/iterations/{iterationId}/performance/images";
    return this.request("GET", path, { projectId, iterationId }, { ...params }, options);
  }

  /** `GET /projects/{projectId}/iterations/{iterationId}/performance/images/count` */
  getImagePerformanceCount(
    projectId: string,
    iterationId: string,
    tagIds?: readonly string[],
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    const path = "/projects/{projectId}/iterations/{iterationId}/performance/images/count";
    return this.request("GET", path, { projectId, iterationId }, { tagIds }, options);
  }

  /** `POST /projects/{projectId}/iterations/{iterationId}/publish` */
  publishIteration(
    projectId: string,
    iterationId: string,
    publishName: string,
    predictionId: string,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    const path = "/projects/{projectId}/iterations/{iterationId}/publish";
    return this.request("POST", path, { projectId, iterationId }, { publishName, predictionId }, options);
  }

  /** `DELETE /projects/{projectId}/iterations/{iterationId}/publish` */
  unpublishIteration(projectId: string, iterationId: string, options: RequestOptions = {}): Promise<JsonValue> {
    const path = "/projects/{projectId}/iterations/{iterationId}/publish";
    return this.request("DELETE", path, { projectId, iterationId }, {}, options);
  }

  /** `DELETE /projects/{projectId}/predictions` */
  deletePrediction(projectId: string, ids: readonly string[], options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("DELETE", "/projects/{projectId}/predictions", { projectId }, { ids }, options);
  }

  /** `POST /projects/{projectId}/predictions/query` */
  queryPredictions(projectId: string, token: JsonBody, options: RequestOptions = {}): Promise<JsonValue> {
    const path = "/projects/{projectId}/predictions/query";
    return this.request("POST", path, { projectId }, {}, withJson(options, token));
  }

  /** `POST /projects/{projectId}/quicktest/image` (multipart/form-data) */
  quickTestImage(
    projectId: string,
    imageData: Blob,
    params: IterationParam = {},
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    const form = new FormData();
    form.set("imageData", imageData);
    const query = { iterationId: params.iterationId };
    const path = "/projects/{projectId}/quicktest/image";
    return this.request("POST", path, { projectId }, query, { ...options, body: form });
  }

  /** `POST /projects/{projectId}/quicktest/url` */
  quickTestImageUrl(
    projectId: string,
    imageUrl: JsonBody,
    params: IterationParam = {},
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    const query = { iterationId: params.iterationId };
    const path = "/projects/{projectId}/quicktest/url";
    return this.request("POST", path, { projectId }, query, withJson(options, imageUrl));
  }

  /** `GET /projects/{projectId}/tags` */
  getTags(projectId: string, params: IterationParam = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/projects/{projectId}/tags", { projectId }, { ...params }, options);
  }

  /** `POST /projects/{projectId}/tags` */
  createTag(projectId: string, params: CreateTagParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("POST", "/projects/{projectId}/tags", { projectId }, { ...params }, options);
  }

  /** `GET /projects/{projectId}/tags/{tagId}` */
  getTag(
    projectId: string,
    tagId: string,
    params: IterationParam = {},
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/projects/{projectId}/tags/{tagId}", { projectId, tagId }, { ...params }, options);
  }

  /** `PATCH /projects/{projectId}/tags/{tagId}` */
  updateTag(projectId: string, tagId: string, tag: JsonBody, options: RequestOptions = {}): Promise<JsonValue> {
    const path = "/projects/{projectId}/tags/{tagId}";
    return this.request("PATCH", path, { projectId, tagId }, {}, withJson(options, tag));
  }

  /** `DELETE /projects/{projectId}/tags/{tagId}` */
  deleteTag(projectId: string, tagId: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("DELETE", "/projects/{projectId}/tags/{tagId}", { projectId, tagId }, {}, options);
  }

  /** `POST /projects/{projectId}/train` */
  trainProject(projectId: string, params: TrainParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("POST", "/projects/{projectId}/train", { projectId }, { ...params }, options);
  }

  /** Perform one HTTP request, retrying 429/502/503/504 and network failures. */
  private async request<T>(
    method: string,
    template: string,
    params: PathParams,
    query: Readonly<Record<string, QueryValue>>,
    options: RequestOptions
  ): Promise<T> {
    const path = expandPath(template, params);
    const url = this.buildUrl(path, query);
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(assertHeaderName(key), sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(assertHeaderName(key), sanitizeHeaderValue(value));
        }
        if (this.apiKey !== undefined && !headers.has(HEADER_KEY)) {
          headers.set(HEADER_KEY, sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json");
        if (options.contentType !== undefined && options.body !== undefined && !(options.body instanceof FormData)) {
          headers.set("Content-Type", sanitizeHeaderValue(options.contentType));
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined && options.body !== null) {
          init.body = options.body;
        }
        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);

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
        if (attempt >= this.maxRetries) {
          throw this.scrub(error);
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  /** Remove the credential from a transport error before it escapes. */
  private scrub(error: unknown): Error {
    const message = error instanceof Error ? error.message : "Request failed";
    return new Error(redactSecret(redactCredentials(message), this.apiKey));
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
