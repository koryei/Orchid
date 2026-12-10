/**
 * Zero-dependency TypeScript SDK for the Microsoft Custom Vision Training API
 * v3.1 (`apisguru-apis-microsoft.com-cognitiveservices-training-3.1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `FormData`, `Blob` and
 * `AbortController`.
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
  { method: "POST", path: "/projects/{projectId}/images/suggested", operationId: "QuerySuggestedImages" },
  {
    method: "POST",
    path: "/projects/{projectId}/images/suggested/count",
    operationId: "QuerySuggestedImageCount",
  },
  { method: "GET", path: "/projects/{projectId}/images/tagged", operationId: "GetTaggedImages" },
  { method: "GET", path: "/projects/{projectId}/images/tagged/count", operationId: "GetTaggedImageCount" },
  { method: "DELETE", path: "/projects/{projectId}/images/tags", operationId: "DeleteImageTags" },
  { method: "POST", path: "/projects/{projectId}/images/tags", operationId: "CreateImageTags" },
  { method: "GET", path: "/projects/{projectId}/images/untagged", operationId: "GetUntaggedImages" },
  {
    method: "GET",
    path: "/projects/{projectId}/images/untagged/count",
    operationId: "GetUntaggedImageCount",
  },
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

/** HTTP verbs used by the API. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query string bag; arrays are serialised as comma separated values. */
export type QueryBag = Record<string, QueryValue | readonly QueryValue[]>;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Supplies a fresh credential after the previous one expired. */
export type TokenProvider = () => Promise<string>;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Classification flavour of a project. */
export type ClassificationType = "Multiclass" | "Multilabel";

/** Target platform of a trained model export. */
export type ExportPlatform = "CoreML" | "TensorFlow" | "DockerFile" | "ONNX" | "VAIDK";

/** Flavour of an export platform. */
export type ExportFlavor =
  | "Linux"
  | "Windows"
  | "ONNX10"
  | "ONNX12"
  | "ARM"
  | "TensorFlowNormal"
  | "TensorFlowLite";

/** Ordering of image listings. */
export type OrderBy = "Newest" | "Oldest";

/** Type of a tag. */
export type TagType = "Regular" | "Negative";

/** A trained-model domain. */
export interface Domain {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly enabled?: boolean;
  readonly exportable?: boolean;
}

/** Settings attached to a project. */
export interface ProjectSettings {
  readonly domainId?: string;
  readonly classificationType?: ClassificationType;
  readonly targetExportPlatforms?: readonly ExportPlatform[];
  readonly useNegativeSet?: boolean;
  readonly detectionParameters?: string;
  readonly imageProcessingSettings?: { readonly augmentationMethods?: Record<string, boolean> };
}

/** A Custom Vision project. */
export interface Project {
  readonly name: string;
  readonly description: string | null;
  readonly settings: ProjectSettings;
  readonly id?: string;
  readonly created?: string;
  readonly lastModified?: string;
  readonly thumbnailUri?: string;
  readonly drModeEnabled?: boolean;
}

/** A trained iteration of a project. */
export interface Iteration {
  readonly name: string;
  readonly id?: string;
  readonly projectId?: string;
  readonly status?: string;
  readonly created?: string;
  readonly lastModified?: string;
  readonly trainedAt?: string | null;
  readonly domainId?: string | null;
  readonly classificationType?: ClassificationType | null;
  readonly exportable?: boolean;
  readonly exportableTo?: readonly ExportPlatform[];
  readonly publishName?: string;
  readonly reservedBudgetInHours?: number;
  readonly trainingType?: string;
  readonly trainingTimeInMinutes?: number;
  readonly originalPublishResourceId?: string;
}

/** A tag inside a project. */
export interface Tag {
  readonly name: string;
  readonly description: string | null;
  readonly type: TagType;
  readonly id?: string;
  readonly imageCount?: number;
}

/** Region annotation expressed in normalised coordinates. */
export interface Region {
  readonly tagId: string;
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** Axis-aligned bounding box. */
export interface BoundingBox {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** A single prediction returned by the prediction endpoints. */
export interface Prediction {
  readonly tagId?: string;
  readonly tagName?: string | null;
  readonly probability?: number;
  readonly boundingBox?: BoundingBox;
}

/** Image tag association. */
export interface ImageTag {
  readonly tagId?: string;
  readonly tagName?: string;
  readonly created?: string;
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
  readonly regions?: readonly Region[];
}

/** Result of a batch image upload. */
export interface ImageCreateSummary {
  readonly isBatchSuccessful?: boolean;
  readonly images?: readonly {
    readonly sourceUrl?: string;
    readonly status?: string;
    readonly image?: Image;
  }[];
}

/** Result of creating image regions. */
export interface ImageRegionCreateSummary {
  readonly created?: readonly unknown[];
  readonly duplicated?: readonly unknown[];
  readonly exceeded?: readonly unknown[];
}

/** Result of creating image tags. */
export interface ImageTagCreateSummary {
  readonly created?: readonly unknown[];
  readonly duplicated?: readonly unknown[];
  readonly exceeded?: readonly unknown[];
}

/** An export of a trained iteration. */
export interface Export {
  readonly platform?: ExportPlatform;
  readonly status?: string;
  readonly downloadUri?: string;
  readonly flavor?: ExportFlavor | null;
  readonly newerVersionAvailable?: boolean;
}

/** Detailed performance of a trained iteration. */
export interface IterationPerformance {
  readonly precision?: number;
  readonly precisionStdDeviation?: number;
  readonly recall?: number;
  readonly recallStdDeviation?: number;
  readonly averagePrecision?: number | null;
  readonly perTagPerformance?: readonly {
    readonly id?: string;
    readonly name?: string;
    readonly precision?: number;
    readonly recall?: number;
  }[];
}

/** Per-image performance entry. */
export interface ImagePerformance {
  readonly id?: string;
  readonly created?: string;
  readonly width?: number;
  readonly height?: number;
  readonly imageUri?: string;
  readonly thumbnailUri?: string;
  readonly predictions?: readonly Prediction[];
  readonly tags?: readonly ImageTag[];
  readonly regions?: readonly Region[];
}

/** Result of a quick test or region proposal request. */
export interface ImagePrediction {
  readonly id?: string;
  readonly project?: string;
  readonly iteration?: string;
  readonly created?: string;
  readonly predictions?: readonly Prediction[];
}

/** Region proposals for one image. */
export interface ImageRegionProposal {
  readonly projectId?: string;
  readonly imageId?: string;
  readonly proposals?: readonly {
    readonly confidence?: number;
    readonly boundingBox?: BoundingBox;
  }[];
}

/** Token used to page through stored predictions. */
export interface PredictionQueryToken {
  readonly session?: string;
  readonly continuation?: string;
  readonly maxCount?: number;
  readonly orderBy?: OrderBy | "Suggested";
  readonly tags?: readonly {
    readonly id?: string;
    readonly minThreshold?: number;
    readonly maxThreshold?: number;
  }[];
  readonly iterationId?: string | null;
  readonly startTime?: string | null;
  readonly endTime?: string | null;
  readonly application?: string;
}

/** Paged stored predictions. */
export interface PredictionQueryResult {
  readonly results?: readonly ImagePerformance[];
  readonly token?: PredictionQueryToken;
}

/** Token used to page through suggested tags and regions. */
export interface SuggestedTagAndRegionQueryToken {
  readonly tagIds?: readonly string[];
  readonly threshold?: number;
  readonly session?: string;
  readonly continuation?: string;
  readonly maxCount?: number;
  readonly sortBy?: "UncertaintyAscending" | "UncertaintyDescending";
}

/** Paged suggested tags and regions. */
export interface SuggestedTagAndRegionQuery {
  readonly results?: readonly {
    readonly id?: string;
    readonly project?: string;
    readonly iteration?: string;
    readonly created?: string;
    readonly predictions?: readonly Prediction[];
    readonly predictionUncertainty?: number;
  }[];
  readonly token?: SuggestedTagAndRegionQueryToken;
}

/** Constructor options for {@link TrainingClient}. */
export interface ClientOptions {
  /** Service root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Value for the required `Training-Key` header. */
  apiKey?: string;
  /** Refreshes {@link ClientOptions.apiKey} once on `401` (single-flight). */
  tokenProvider?: TokenProvider;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 401 refreshes, 429/502/503/504 and network failures (default 2). */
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
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL =
  "https://southcentralus.api.cognitive.microsoft.com/customvision/v3.1/training";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Keys that can rewrite an object prototype when merged. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "prototype"]);

/** Maximum accepted length of a single path parameter. */
const MAX_PATH_PARAM_LENGTH = 512;

/** Maximum accepted depth of a JSON request body. */
const MAX_BODY_DEPTH = 32;

const TOKEN_PATTERNS: readonly RegExp[] = [
  /(Training-Key["']?\s*[:=]\s*["']?)[^"'\s,}]+/gi,
  /\b(Bearer)\s+[A-Za-z0-9._~+/=-]+/gi,
  /\b(api[_-]?key["']?\s*[:=]\s*["']?)[^"'\s,}]+/gi,
];

/**
 * Remove credentials from a message before it can reach a log or an MCP tool
 * result.
 */
export function redactSecrets(message: string, secret?: string): string {
  let out = message;
  if (secret && secret.length >= 4) {
    out = out.split(secret).join("[redacted]");
  }
  for (const pattern of TOKEN_PATTERNS) {
    out = out.replace(pattern, "$1[redacted]");
  }
  return out;
}

function redactValue(value: unknown, secret: string | undefined, depth = 0): unknown {
  if (depth > MAX_BODY_DEPTH) {
    return "[truncated]";
  }
  if (typeof value === "string") {
    return redactSecrets(value, secret);
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, secret, depth + 1));
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      if (FORBIDDEN_KEYS.has(key)) {
        continue;
      }
      out[key] = redactValue(item, secret, depth + 1);
    }
    return out;
  }
  return value;
}

function sanitizeHeaderName(name: string): string {
  if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  const lower = name.toLowerCase();
  if (FORBIDDEN_KEYS.has(lower) || lower === "constructor") {
    throw new Error("Unsafe header name");
  }
  return name;
}

function sanitizeHeader(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Reject traversal, encoded separators, double encoding and control characters
 * before a path parameter is interpolated into a URL.
 */
function sanitizePathParam(value: string): string {
  if (value.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (value.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error("Path parameter too long");
  }
  let decoded = value;
  for (let pass = 0; pass < 3; pass += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      throw new Error("Malformed path parameter encoding");
    }
    if (next === decoded) {
      break;
    }
    decoded = next;
  }
  if (decoded.includes("..") || /[/\\]/.test(decoded) || /[\u0000-\u001f\u007f]/.test(decoded)) {
    throw new Error("Unsafe path parameter");
  }
  return encodeURIComponent(value);
}

function sanitizeQueryKey(key: string): string {
  if (!/^[A-Za-z0-9_.-]+$/.test(key)) {
    throw new Error("Unsafe query parameter name");
  }
  if (FORBIDDEN_KEYS.has(key) || key === "constructor") {
    throw new Error("Unsafe query parameter name");
  }
  return key;
}

function sanitizeQueryValue(value: string): string {
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error("Unsafe query parameter value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Parse JSON while dropping keys that could poison a prototype when the result
 * is later merged into another object.
 */
function parseJsonSafe(text: string): unknown {
  return JSON.parse(text, (key: string, value: unknown) => (FORBIDDEN_KEYS.has(key) ? undefined : value));
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return parseJsonSafe(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function isRawBody(body: unknown): body is BodyInit {
  return (
    typeof body === "string" ||
    body instanceof FormData ||
    body instanceof Blob ||
    body instanceof URLSearchParams ||
    body instanceof ArrayBuffer
  );
}

/**
 * Walk a JSON body and reject prototype-polluting keys or absurd nesting before
 * it is serialised.
 */
function assertSafeJson(value: unknown, depth = 0): void {
  if (depth > MAX_BODY_DEPTH) {
    throw new Error("Request body nesting too deep");
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafeJson(item, depth + 1);
    }
    return;
  }
  if (value && typeof value === "object" && !isRawBody(value)) {
    for (const [key, item] of Object.entries(value)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error("Unsafe object key in request body");
      }
      assertSafeJson(item, depth + 1);
    }
  }
}

/** Image listing query shared by the tagged/untagged/performance endpoints. */
export interface ImageQuery {
  iterationId?: string;
  tagIds?: readonly string[];
  orderBy?: OrderBy;
  take?: number;
  skip?: number;
  readonly [key: string]: QueryValue | readonly QueryValue[] | undefined;
}

/**
 * Typed client for the Custom Vision Training API v3.1.
 *
 * Every path parameter, query key/value, header and JSON body is validated
 * before it can reach the network, and credentials are refreshed once from a
 * single shared promise so concurrent `401`s never stampede the token endpoint.
 *
 * @example
 * const client = new TrainingClient({ apiKey: "training-key" });
 * const projects = await client.getProjects();
 */
export class TrainingClient {
  readonly baseUrl: string;
  private headers: Record<string, string>;
  private readonly tokenProvider: TokenProvider | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private refreshInFlight: Promise<string> | null = null;
  private tokenGeneration = 0;

  constructor(options: ClientOptions = {}) {
    const base = new URL(options.baseUrl ?? DEFAULT_BASE_URL);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    const headers: Record<string, string> = {};
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      headers[sanitizeHeaderName(key)] = value;
    }
    if (options.apiKey) {
      headers["Training-Key"] = options.apiKey;
    }
    this.headers = headers;
    this.tokenProvider = options.tokenProvider;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams: Record<string, string> = {}, query?: QueryBag): URL {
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
    if (/[?#]/.test(resolved)) {
      throw new Error("Unsafe endpoint path");
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, raw] of Object.entries(query ?? {})) {
      if (raw === undefined || raw === null || raw === "") {
        continue;
      }
      const name = sanitizeQueryKey(key);
      const entries: readonly QueryValue[] = Array.isArray(raw) ? raw : [raw as QueryValue];
      const joined = entries
        .filter((entry) => entry !== undefined && entry !== null)
        .map((entry) => String(entry))
        .join(",");
      if (joined.length === 0) {
        continue;
      }
      url.searchParams.set(name, sanitizeQueryValue(joined));
    }
    return url;
  }

  /** Execute any operation of the API by verb and templated path. */
  async invoke<T>(
    method: HttpMethod,
    path: string,
    pathParams: Record<string, string> = {},
    query?: QueryBag,
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
    if (!isRawBody(body) && body !== undefined) {
      assertSafeJson(body);
    }
    let lastError: unknown = null;
    let refreshAttempted = false;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeader(value));
        }
        headers.set("Accept", "application/json");
        let payload: BodyInit | undefined;
        if (isRawBody(body)) {
          payload = body;
        } else if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const secret = this.headers["Training-Key"];
        const generation = this.tokenGeneration;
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
        if (response.status === 401 && !refreshAttempted && this.tokenProvider) {
          refreshAttempted = true;
          await this.ensureFreshToken(generation);
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const detail = typeof parsed === "string" ? parsed.slice(0, 200) : "";
        const message = redactSecrets(
          `HTTP ${response.status} for ${method} ${path}${detail ? `: ${detail}` : ""}`,
          secret
        );
        throw new ApiError(message, response.status, redactValue(parsed, secret));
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

  /**
   * Make sure the credential observed at `generation` is refreshed exactly once
   * across concurrent callers: the first caller performs the exchange, everyone
   * else awaits the same in-flight promise or simply retries with the token the
   * winner already installed.
   */
  private async ensureFreshToken(generation: number): Promise<void> {
    if (this.refreshInFlight) {
      await this.refreshInFlight;
      return;
    }
    if (generation !== this.tokenGeneration) {
      return;
    }
    const provider = this.tokenProvider;
    if (!provider) {
      return;
    }
    this.tokenGeneration += 1;
    this.refreshInFlight = (async () => {
      try {
        const token = await provider();
        this.headers["Training-Key"] = sanitizeHeader(token);
        return token;
      } finally {
        this.refreshInFlight = null;
      }
    })();
    await this.refreshInFlight;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** `GET /domains` — get a list of the available domains. */
  getDomains(options: RequestOptions = {}): Promise<Domain[]> {
    return this.invoke("GET", "/domains", {}, undefined, undefined, options);
  }

  /** `GET /domains/{domainId}` — get information about a specific domain. */
  getDomain(domainId: string, options: RequestOptions = {}): Promise<Domain> {
    return this.invoke("GET", "/domains/{domainId}", { domainId }, undefined, undefined, options);
  }

  /** `GET /projects` — get your projects. */
  getProjects(options: RequestOptions = {}): Promise<Project[]> {
    return this.invoke("GET", "/projects", {}, undefined, undefined, options);
  }

  /** `POST /projects` — create a project. */
  createProject(
    query: {
      name: string;
      description?: string;
      domainId?: string;
      classificationType?: ClassificationType;
      targetExportPlatforms?: readonly ExportPlatform[];
    },
    options: RequestOptions = {}
  ): Promise<Project> {
    return this.invoke("POST", "/projects", {}, query, undefined, options);
  }

  /** `DELETE /projects/{projectId}` — delete a specific project. */
  deleteProject(projectId: string, options: RequestOptions = {}): Promise<void> {
    return this.invoke("DELETE", "/projects/{projectId}", { projectId }, undefined, undefined, options);
  }

  /** `GET /projects/{projectId}` — get a specific project. */
  getProject(projectId: string, options: RequestOptions = {}): Promise<Project> {
    return this.invoke("GET", "/projects/{projectId}", { projectId }, undefined, undefined, options);
  }

  /** `PATCH /projects/{projectId}` — update a specific project. */
  updateProject(projectId: string, project: Project, options: RequestOptions = {}): Promise<Project> {
    return this.invoke("PATCH", "/projects/{projectId}", { projectId }, undefined, project, options);
  }

  /** `DELETE /projects/{projectId}/images` — delete images from the training set. */
  deleteImages(
    projectId: string,
    query: { imageIds?: readonly string[]; allImages?: boolean; allIterations?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.invoke("DELETE", "/projects/{projectId}/images", { projectId }, query, undefined, options);
  }

  /** `POST /projects/{projectId}/images` — add images from binary data. */
  createImagesFromData(
    projectId: string,
    imageData: Blob | FormData,
    query: { tagIds?: readonly string[] } = {},
    options: RequestOptions = {}
  ): Promise<ImageCreateSummary> {
    let payload: Blob | FormData = imageData;
    if (!(imageData instanceof FormData)) {
      const form = new FormData();
      form.append("imageData", imageData, "image");
      payload = form;
    }
    return this.invoke("POST", "/projects/{projectId}/images", { projectId }, query, payload, options);
  }

  /** `POST /projects/{projectId}/images/files` — add a batch of image files. */
  createImagesFromFiles(
    projectId: string,
    batch: unknown,
    options: RequestOptions = {}
  ): Promise<ImageCreateSummary> {
    return this.invoke("POST", "/projects/{projectId}/images/files", { projectId }, undefined, batch, options);
  }

  /** `GET /projects/{projectId}/images/id` — get images by id. */
  getImagesByIds(
    projectId: string,
    query: { imageIds?: readonly string[]; iterationId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Image[]> {
    return this.invoke("GET", "/projects/{projectId}/images/id", { projectId }, query, undefined, options);
  }

  /** `POST /projects/{projectId}/images/predictions` — add predicted images. */
  createImagesFromPredictions(
    projectId: string,
    batch: unknown,
    options: RequestOptions = {}
  ): Promise<ImageCreateSummary> {
    return this.invoke(
      "POST",
      "/projects/{projectId}/images/predictions",
      { projectId },
      undefined,
      batch,
      options
    );
  }

  /** `DELETE /projects/{projectId}/images/regions` — delete a set of image regions. */
  deleteImageRegions(
    projectId: string,
    regionIds: readonly string[],
    options: RequestOptions = {}
  ): Promise<void> {
    return this.invoke(
      "DELETE",
      "/projects/{projectId}/images/regions",
      { projectId },
      { regionIds },
      undefined,
      options
    );
  }

  /** `POST /projects/{projectId}/images/regions` — create a set of image regions. */
  createImageRegions(
    projectId: string,
    batch: unknown,
    options: RequestOptions = {}
  ): Promise<ImageRegionCreateSummary> {
    return this.invoke("POST", "/projects/{projectId}/images/regions", { projectId }, undefined, batch, options);
  }

  /** `POST /projects/{projectId}/images/suggested` — query suggested images. */
  querySuggestedImages(
    projectId: string,
    iterationId: string,
    token: SuggestedTagAndRegionQueryToken,
    options: RequestOptions = {}
  ): Promise<SuggestedTagAndRegionQuery> {
    return this.invoke(
      "POST",
      "/projects/{projectId}/images/suggested",
      { projectId },
      { iterationId },
      token,
      options
    );
  }

  /** `POST /projects/{projectId}/images/suggested/count` — count suggested images. */
  querySuggestedImageCount(
    projectId: string,
    iterationId: string,
    filter: { tagIds?: readonly string[]; threshold?: number },
    options: RequestOptions = {}
  ): Promise<Record<string, number>> {
    return this.invoke(
      "POST",
      "/projects/{projectId}/images/suggested/count",
      { projectId },
      { iterationId },
      filter,
      options
    );
  }

  /** `GET /projects/{projectId}/images/tagged` — get tagged images. */
  getTaggedImages(projectId: string, query: ImageQuery = {}, options: RequestOptions = {}): Promise<Image[]> {
    return this.invoke("GET", "/projects/{projectId}/images/tagged", { projectId }, query, undefined, options);
  }

  /** `GET /projects/{projectId}/images/tagged/count` — count tagged images. */
  getTaggedImageCount(
    projectId: string,
    query: { iterationId?: string; tagIds?: readonly string[] } = {},
    options: RequestOptions = {}
  ): Promise<number> {
    return this.invoke(
      "GET",
      "/projects/{projectId}/images/tagged/count",
      { projectId },
      query,
      undefined,
      options
    );
  }

  /** `DELETE /projects/{projectId}/images/tags` — remove tags from images. */
  deleteImageTags(
    projectId: string,
    imageIds: readonly string[],
    tagIds: readonly string[],
    options: RequestOptions = {}
  ): Promise<void> {
    return this.invoke(
      "DELETE",
      "/projects/{projectId}/images/tags",
      { projectId },
      { imageIds, tagIds },
      undefined,
      options
    );
  }

  /** `POST /projects/{projectId}/images/tags` — associate images with tags. */
  createImageTags(
    projectId: string,
    batch: unknown,
    options: RequestOptions = {}
  ): Promise<ImageTagCreateSummary> {
    return this.invoke("POST", "/projects/{projectId}/images/tags", { projectId }, undefined, batch, options);
  }

  /** `GET /projects/{projectId}/images/untagged` — get untagged images. */
  getUntaggedImages(
    projectId: string,
    query: Omit<ImageQuery, "tagIds"> = {},
    options: RequestOptions = {}
  ): Promise<Image[]> {
    return this.invoke("GET", "/projects/{projectId}/images/untagged", { projectId }, query, undefined, options);
  }

  /** `GET /projects/{projectId}/images/untagged/count` — count untagged images. */
  getUntaggedImageCount(
    projectId: string,
    query: { iterationId?: string } = {},
    options: RequestOptions = {}
  ): Promise<number> {
    return this.invoke(
      "GET",
      "/projects/{projectId}/images/untagged/count",
      { projectId },
      query,
      undefined,
      options
    );
  }

  /** `POST /projects/{projectId}/images/urls` — add images from urls. */
  createImagesFromUrls(
    projectId: string,
    batch: unknown,
    options: RequestOptions = {}
  ): Promise<ImageCreateSummary> {
    return this.invoke("POST", "/projects/{projectId}/images/urls", { projectId }, undefined, batch, options);
  }

  /** `POST /projects/{projectId}/images/{imageId}/regionproposals` — region proposals for an image. */
  getImageRegionProposals(
    projectId: string,
    imageId: string,
    options: RequestOptions = {}
  ): Promise<ImageRegionProposal> {
    return this.invoke(
      "POST",
      "/projects/{projectId}/images/{imageId}/regionproposals",
      { projectId, imageId },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /projects/{projectId}/iterations` — get iterations for the project. */
  getIterations(projectId: string, options: RequestOptions = {}): Promise<Iteration[]> {
    return this.invoke("GET", "/projects/{projectId}/iterations", { projectId }, undefined, undefined, options);
  }

  /** `DELETE /projects/{projectId}/iterations/{iterationId}` — delete an iteration. */
  deleteIteration(projectId: string, iterationId: string, options: RequestOptions = {}): Promise<void> {
    return this.invoke(
      "DELETE",
      "/projects/{projectId}/iterations/{iterationId}",
      { projectId, iterationId },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /projects/{projectId}/iterations/{iterationId}` — get an iteration. */
  getIteration(projectId: string, iterationId: string, options: RequestOptions = {}): Promise<Iteration> {
    return this.invoke(
      "GET",
      "/projects/{projectId}/iterations/{iterationId}",
      { projectId, iterationId },
      undefined,
      undefined,
      options
    );
  }

  /** `PATCH /projects/{projectId}/iterations/{iterationId}` — update an iteration. */
  updateIteration(
    projectId: string,
    iterationId: string,
    iteration: Iteration,
    options: RequestOptions = {}
  ): Promise<Iteration> {
    return this.invoke(
      "PATCH",
      "/projects/{projectId}/iterations/{iterationId}",
      { projectId, iterationId },
      undefined,
      iteration,
      options
    );
  }

  /** `GET /projects/{projectId}/iterations/{iterationId}/export` — list exports. */
  getExports(projectId: string, iterationId: string, options: RequestOptions = {}): Promise<Export[]> {
    return this.invoke(
      "GET",
      "/projects/{projectId}/iterations/{iterationId}/export",
      { projectId, iterationId },
      undefined,
      undefined,
      options
    );
  }

  /** `POST /projects/{projectId}/iterations/{iterationId}/export` — export an iteration. */
  exportIteration(
    projectId: string,
    iterationId: string,
    query: { platform: ExportPlatform; flavor?: ExportFlavor },
    options: RequestOptions = {}
  ): Promise<Export> {
    return this.invoke(
      "POST",
      "/projects/{projectId}/iterations/{iterationId}/export",
      { projectId, iterationId },
      query,
      undefined,
      options
    );
  }

  /** `GET /projects/{projectId}/iterations/{iterationId}/performance` — iteration performance. */
  getIterationPerformance(
    projectId: string,
    iterationId: string,
    query: { threshold?: number; overlapThreshold?: number } = {},
    options: RequestOptions = {}
  ): Promise<IterationPerformance> {
    return this.invoke(
      "GET",
      "/projects/{projectId}/iterations/{iterationId}/performance",
      { projectId, iterationId },
      query,
      undefined,
      options
    );
  }

  /** `GET /projects/{projectId}/iterations/{iterationId}/performance/images`. */
  getImagePerformances(
    projectId: string,
    iterationId: string,
    query: ImageQuery = {},
    options: RequestOptions = {}
  ): Promise<ImagePerformance[]> {
    return this.invoke(
      "GET",
      "/projects/{projectId}/iterations/{iterationId}/performance/images",
      { projectId, iterationId },
      query,
      undefined,
      options
    );
  }

  /** `GET /projects/{projectId}/iterations/{iterationId}/performance/images/count`. */
  getImagePerformanceCount(
    projectId: string,
    iterationId: string,
    query: { tagIds?: readonly string[] } = {},
    options: RequestOptions = {}
  ): Promise<number> {
    return this.invoke(
      "GET",
      "/projects/{projectId}/iterations/{iterationId}/performance/images/count",
      { projectId, iterationId },
      query,
      undefined,
      options
    );
  }

  /** `DELETE /projects/{projectId}/iterations/{iterationId}/publish` — unpublish an iteration. */
  unpublishIteration(projectId: string, iterationId: string, options: RequestOptions = {}): Promise<void> {
    return this.invoke(
      "DELETE",
      "/projects/{projectId}/iterations/{iterationId}/publish",
      { projectId, iterationId },
      undefined,
      undefined,
      options
    );
  }

  /** `POST /projects/{projectId}/iterations/{iterationId}/publish` — publish an iteration. */
  publishIteration(
    projectId: string,
    iterationId: string,
    query: { publishName: string; predictionId: string },
    options: RequestOptions = {}
  ): Promise<boolean> {
    return this.invoke(
      "POST",
      "/projects/{projectId}/iterations/{iterationId}/publish",
      { projectId, iterationId },
      query,
      undefined,
      options
    );
  }

  /** `DELETE /projects/{projectId}/predictions` — delete predicted images. */
  deletePrediction(projectId: string, ids: readonly string[], options: RequestOptions = {}): Promise<void> {
    return this.invoke("DELETE", "/projects/{projectId}/predictions", { projectId }, { ids }, undefined, options);
  }

  /** `POST /projects/{projectId}/predictions/query` — query stored predictions. */
  queryPredictions(
    projectId: string,
    token: PredictionQueryToken,
    options: RequestOptions = {}
  ): Promise<PredictionQueryResult> {
    return this.invoke(
      "POST",
      "/projects/{projectId}/predictions/query",
      { projectId },
      undefined,
      token,
      options
    );
  }

  /** `POST /projects/{projectId}/quicktest/image` — quick test an image. */
  quickTestImage(
    projectId: string,
    imageData: Blob | FormData,
    query: { iterationId?: string; store?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<ImagePrediction> {
    let payload: Blob | FormData = imageData;
    if (!(imageData instanceof FormData)) {
      const form = new FormData();
      form.append("imageData", imageData, "image");
      payload = form;
    }
    return this.invoke("POST", "/projects/{projectId}/quicktest/image", { projectId }, query, payload, options);
  }

  /** `POST /projects/{projectId}/quicktest/url` — quick test an image url. */
  quickTestImageUrl(
    projectId: string,
    imageUrl: { url: string },
    query: { iterationId?: string; store?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<ImagePrediction> {
    return this.invoke(
      "POST",
      "/projects/{projectId}/quicktest/url",
      { projectId },
      query,
      imageUrl,
      options
    );
  }

  /** `GET /projects/{projectId}/tags` — get the tags of a project. */
  getTags(
    projectId: string,
    query: { iterationId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Tag[]> {
    return this.invoke("GET", "/projects/{projectId}/tags", { projectId }, query, undefined, options);
  }

  /** `POST /projects/{projectId}/tags` — create a tag. */
  createTag(
    projectId: string,
    query: { name: string; description?: string; type?: TagType },
    options: RequestOptions = {}
  ): Promise<Tag> {
    return this.invoke("POST", "/projects/{projectId}/tags", { projectId }, query, undefined, options);
  }

  /** `DELETE /projects/{projectId}/tags/{tagId}` — delete a tag. */
  deleteTag(projectId: string, tagId: string, options: RequestOptions = {}): Promise<void> {
    return this.invoke(
      "DELETE",
      "/projects/{projectId}/tags/{tagId}",
      { projectId, tagId },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /projects/{projectId}/tags/{tagId}` — get a tag. */
  getTag(
    projectId: string,
    tagId: string,
    query: { iterationId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Tag> {
    return this.invoke(
      "GET",
      "/projects/{projectId}/tags/{tagId}",
      { projectId, tagId },
      query,
      undefined,
      options
    );
  }

  /** `PATCH /projects/{projectId}/tags/{tagId}` — update a tag. */
  updateTag(projectId: string, tagId: string, tag: Tag, options: RequestOptions = {}): Promise<Tag> {
    return this.invoke("PATCH", "/projects/{projectId}/tags/{tagId}", { projectId, tagId }, undefined, tag, options);
  }

  /** `POST /projects/{projectId}/tagsandregions/suggestions` — suggest tags and regions. */
  suggestTagsAndRegions(
    projectId: string,
    iterationId: string,
    imageIds: readonly string[],
    options: RequestOptions = {}
  ): Promise<readonly unknown[]> {
    return this.invoke(
      "POST",
      "/projects/{projectId}/tagsandregions/suggestions",
      { projectId },
      { iterationId, imageIds },
      undefined,
      options
    );
  }

  /** `POST /projects/{projectId}/train` — queue a project for training. */
  trainProject(
    projectId: string,
    query: {
      trainingType?: "Regular" | "Advanced";
      reservedBudgetInHours?: number;
      forceTrain?: boolean;
      notificationEmailAddress?: string;
    } = {},
    options: RequestOptions = {}
  ): Promise<Iteration> {
    return this.invoke("POST", "/projects/{projectId}/train", { projectId }, query, undefined, options);
  }
}

/** Convenience factory mirroring `new TrainingClient(options)`. */
export function createClient(options: ClientOptions = {}): TrainingClient {
  return new TrainingClient(options);
}
