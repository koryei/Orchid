/**
 * Zero-dependency TypeScript SDK for the Browshot API
 * (`apisguru-apis-browshot.com-1.17.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `FormData`, `Blob`
 * and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/account/info", operationId: "GetAccountInfo" },
  { method: "POST", path: "/batch/ceate", operationId: "CreateBatch" },
  { method: "GET", path: "/batch/info", operationId: "GetBatchInfo" },
  { method: "GET", path: "/browser/info", operationId: "GetBrowserInfo" },
  { method: "GET", path: "/browser/list", operationId: "GetBrowsersInfo" },
  { method: "GET", path: "/instance/info", operationId: "GetInstanceInfo" },
  { method: "GET", path: "/instance/list", operationId: "GetInstancesInfo" },
  { method: "GET", path: "/screenshot/create", operationId: "CreateScreenshot" },
  { method: "GET", path: "/screenshot/delete", operationId: "DeleteScreenshot" },
  { method: "GET", path: "/screenshot/host", operationId: "HostScreenshot" },
  { method: "GET", path: "/screenshot/html", operationId: "GetHTML" },
  { method: "GET", path: "/screenshot/info", operationId: "GetScreenshotInfo" },
  { method: "GET", path: "/screenshot/list", operationId: "GetMultipleScreenshotsInfo" },
  { method: "GET", path: "/screenshot/multiple", operationId: "CreateMultipleScreenshots" },
  { method: "GET", path: "/screenshot/search", operationId: "SearchScreenshot" },
  { method: "GET", path: "/screenshot/share", operationId: "ShareScreenshot" },
  { method: "GET", path: "/screenshot/thumbnail", operationId: "GetThumbnail" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter (arrays repeat the parameter). */
export type QueryValue = string | number | boolean | readonly (string | number)[] | null | undefined;

/** Screenshot processing status reported by the API. */
export type ScreenshotStatus = "in_queue" | "processing" | "finished" | "error";

/** Status filter accepted by the screenshot listing operations. */
export type ScreenshotFilterStatus = "error" | "finished" | "in_process";

/** Hosting targets supported by the API. */
export type Hosting = "s3" | "browshot";

/** Browser description returned by `/browser/*`. */
export interface Browser {
  id?: number;
  name?: string;
  javascript?: number;
  flash?: number;
  mobile?: number;
}

/** Map of browser id (or `default`) to browser description. */
export type BrowserList = Record<string, Browser | number>;

/** Rendering instance description returned by `/instance/*`. */
export interface Instance {
  id?: number;
  width?: number;
  height?: number;
  country?: string;
  load?: number;
  screenshot_cost?: number;
  type?: "public" | "shared" | "private";
  browser?: Browser;
}

/** Instances grouped by accessibility. */
export interface InstanceList {
  free?: Instance[];
  shared?: Instance[];
  private?: Instance[];
}

/** Screenshot request description returned by `/screenshot/*`. */
export interface Screenshot {
  id: number;
  status: ScreenshotStatus;
  url: string;
  instance_id: number;
  cost?: number;
  width?: number;
  height?: number;
  scale?: number;
  size?: "screen" | "page";
  error?: string;
  final_url?: string;
  screenshot_url?: string;
  shared_url?: string;
  cookie?: string;
  referer?: string;
  post_data?: string;
  script?: string;
  delay?: number;
  flash_delay?: number;
  details?: number;
  priority?: number;
}

/** Map of screenshot id (or `default`) to screenshot description. */
export type ScreenshotList = Record<string, Screenshot | number>;

/** Shortened screenshot description returned by `/screenshot/delete`. */
export interface ScreenshotShort {
  id?: number;
  status?: "ok" | "error";
}

/** Hosted screenshot or thumbnail description. */
export interface ScreenshotHost {
  id?: number;
  status?: "error" | "ok" | "in_queue";
  url?: string;
}

/** Batch request description returned by `/batch/*`. */
export interface Batch {
  id?: number;
  status?: "in_queue" | "processing" | "finished" | "error";
  count?: number;
  processed?: number;
  failed?: number;
  started?: number;
  finished?: number;
  urls?: string[];
}

/** Account description returned by `/account/info`. */
export interface Account {
  balance: number;
  free_screenshots_left: number;
  private_instances: number;
  hosting_browshot: number;
  browsers?: Browser[];
  instances?: Instance[];
  screenshots?: Screenshot[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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

/** Per-call API key override. */
export interface ApiKeyOption {
  apiKey?: string;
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

/** Options shared by every screenshot-creating operation. */
export interface PageOptions {
  size?: "screen" | "page";
  cache?: number;
  delay?: number;
  flashDelay?: number;
  screenWidth?: number;
  screenHeight?: number;
  priority?: number;
  referer?: string;
  postData?: string;
  cookie?: string;
  script?: string;
  details?: number;
  html?: number;
  maxWait?: number;
  headers?: string;
}

/** Hosting options shared by screenshot and batch operations. */
export interface HostingOptions {
  hosting?: Hosting;
  hostingHeight?: number;
  hostingWidth?: number;
  hostingScale?: number;
  hostingBucket?: string;
  hostingFile?: string;
  hostingHeaders?: string;
}

/** Parameters of {@link OrchidClient.createScreenshot}. */
export interface CreateScreenshotParams extends PageOptions, HostingOptions, ApiKeyOption {
  url: string;
  instanceId: number;
  shots?: number;
  shotInterval?: number;
}

/** Parameters of {@link OrchidClient.createMultipleScreenshots}. */
export interface CreateMultipleScreenshotsParams extends PageOptions, HostingOptions, ApiKeyOption {
  url: string | readonly string[];
  instanceId: number | readonly number[];
}

/** Parameters of {@link OrchidClient.createBatch}. */
export interface CreateBatchParams extends PageOptions, HostingOptions, ApiKeyOption {
  instanceId: number;
  file?: string | Blob;
  name?: string;
  width?: number;
  height?: number;
  format?: "png" | "jpeg";
}

/** Parameters of {@link OrchidClient.hostScreenshot}. */
export interface HostScreenshotParams extends ApiKeyOption {
  id: number;
  hosting: Hosting;
  width?: number;
  height?: number;
  scale?: number;
  bucket?: string;
  file?: string;
  headers?: string;
}

/** Parameters of {@link OrchidClient.getThumbnail}. */
export interface ThumbnailParams extends ApiKeyOption {
  id: number;
  width?: number;
  height?: number;
  scale?: number;
  zoom?: number;
  ratio?: "fit" | "fill";
  left?: number;
  right?: number;
  top?: number;
  bottom?: number;
  format?: "png" | "jpeg";
  shot?: number;
  quality?: number;
}

/** Filter accepted by the screenshot listing operations. */
export interface ScreenshotListParams {
  limit?: number;
  status?: ScreenshotFilterStatus;
}

const DEFAULT_BASE_URL = "https://api.browshot.com/api/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const PARAM_MAP: Record<string, string> = {
  id: "id",
  url: "url",
  instanceId: "instance_id",
  size: "size",
  cache: "cache",
  delay: "delay",
  flashDelay: "flash_delay",
  screenWidth: "screen_width",
  screenHeight: "screen_height",
  priority: "priority",
  referer: "referer",
  postData: "post_data",
  cookie: "cookie",
  script: "script",
  details: "details",
  html: "html",
  maxWait: "max_wait",
  headers: "headers",
  shots: "shots",
  shotInterval: "shot_interval",
  hosting: "hosting",
  hostingHeight: "hosting_height",
  hostingWidth: "hosting_width",
  hostingScale: "hosting_scale",
  hostingBucket: "hosting_bucket",
  hostingFile: "hosting_file",
  hostingHeaders: "hosting_headers",
  data: "data",
  width: "width",
  height: "height",
  scale: "scale",
  bucket: "bucket",
  file: "file",
  limit: "limit",
  status: "status",
  note: "note",
  zoom: "zoom",
  ratio: "ratio",
  left: "left",
  right: "right",
  top: "top",
  bottom: "bottom",
  format: "format",
  shot: "shot",
  quality: "quality",
  key: "key",
};

const HOSTING_KEYS = new Set([
  "hosting",
  "hosting_height",
  "hosting_width",
  "hosting_scale",
  "hosting_bucket",
  "hosting_file",
  "hosting_headers",
]);

type ResponseKind = "json" | "text" | "blob";

function toQuery(params: object): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(params)) {
    const target = PARAM_MAP[key];
    if (target === undefined || value === undefined || value === null || value === "") {
      continue;
    }
    out[target] = value as QueryValue;
  }
  return out;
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

function parseErrorBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

async function decode(response: Response, kind: ResponseKind): Promise<unknown> {
  if (kind === "blob") {
    return response.blob();
  }
  const text = await response.text();
  if (kind === "text") {
    return text;
  }
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError("Malformed JSON response", response.status, text);
  }
}

/**
 * Typed client for the Browshot API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.BROWSHOT_KEY });
 * const browsers = await client.listBrowsers();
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value as readonly (string | number)[]) {
          url.searchParams.append(key, String(item));
        }
        continue;
      }
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** `GET /account/info` — account balance, instances and browsers. */
  async getAccountInfo(details?: number, options: RequestOptions = {}): Promise<Account> {
    return this.send<Account>("GET", "/account/info", toQuery({ details }), "json", options);
  }

  /** `POST /batch/ceate` — request thousands of screenshots from a URL list file. */
  async createBatch(params: CreateBatchParams, options: RequestOptions = {}): Promise<Batch[]> {
    const { instanceId, file, name, size, width, height, format, ...rest } = params;
    const form = new FormData();
    form.set("instance_id", String(instanceId));
    if (file !== undefined) {
      form.set("file", typeof file === "string" ? new Blob([file], { type: "text/plain" }) : file);
    }
    const bodyFields: Record<string, string | number | undefined> = { name, size, width, height, format };
    for (const [key, value] of Object.entries(bodyFields)) {
      if (value !== undefined) {
        form.set(key, String(value));
      }
    }
    const mapped = toQuery(rest);
    const query: Record<string, QueryValue> = {};
    for (const [key, value] of Object.entries(mapped)) {
      if (HOSTING_KEYS.has(key)) {
        query[key] = value;
      } else {
        form.set(key, String(value));
      }
    }
    return this.send<Batch[]>("POST", "/batch/ceate", query, "json", options, form);
  }

  /** `GET /batch/info` — status of a batch. */
  async getBatchInfo(id: number, options: RequestOptions = {}): Promise<Batch> {
    return this.send<Batch>("GET", "/batch/info", toQuery({ id }), "json", options);
  }

  /** `GET /browser/info` — description of one browser. */
  async getBrowserInfo(id: number, options: RequestOptions = {}): Promise<Browser> {
    return this.send<Browser>("GET", "/browser/info", toQuery({ id }), "json", options);
  }

  /** `GET /browser/list` — every available browser. */
  async listBrowsers(options: RequestOptions = {}): Promise<BrowserList> {
    return this.send<BrowserList>("GET", "/browser/list", {}, "json", options);
  }

  /** `GET /instance/info` — description of one rendering instance. */
  async getInstanceInfo(id: number, options: RequestOptions = {}): Promise<Instance> {
    return this.send<Instance>("GET", "/instance/info", toQuery({ id }), "json", options);
  }

  /** `GET /instance/list` — every available rendering instance. */
  async listInstances(options: RequestOptions = {}): Promise<InstanceList> {
    return this.send<InstanceList>("GET", "/instance/list", {}, "json", options);
  }

  /** `GET /screenshot/create` — request one screenshot. */
  async createScreenshot(params: CreateScreenshotParams, options: RequestOptions = {}): Promise<Screenshot> {
    return this.send<Screenshot>("GET", "/screenshot/create", toQuery(params), "json", options);
  }

  /** `GET /screenshot/delete` — remove screenshot data. */
  async deleteScreenshot(id: number, data?: string, options: RequestOptions = {}): Promise<ScreenshotShort[]> {
    return this.send<ScreenshotShort[]>("GET", "/screenshot/delete", toQuery({ id, data }), "json", options);
  }

  /** `GET /screenshot/host` — host a screenshot on S3 or Browshot. */
  async hostScreenshot(params: HostScreenshotParams, options: RequestOptions = {}): Promise<ScreenshotHost[]> {
    return this.send<ScreenshotHost[]>("GET", "/screenshot/host", toQuery(params), "json", options);
  }

  /** `GET /screenshot/html` — rendered HTML of a screenshot request. */
  async getHtml(id: number, options: RequestOptions = {}): Promise<string> {
    return this.send<string>("GET", "/screenshot/html", toQuery({ id }), "text", options);
  }

  /** `GET /screenshot/info` — status of one screenshot request. */
  async getScreenshotInfo(id: number, details?: number, options: RequestOptions = {}): Promise<Screenshot[]> {
    return this.send<Screenshot[]>("GET", "/screenshot/info", toQuery({ id, details }), "json", options);
  }

  /** `GET /screenshot/list` — the last screenshot requests. */
  async listScreenshots(params: ScreenshotListParams = {}, options: RequestOptions = {}): Promise<ScreenshotList[]> {
    return this.send<ScreenshotList[]>("GET", "/screenshot/list", toQuery(params), "json", options);
  }

  /** `GET /screenshot/multiple` — request several screenshots at once. */
  async createMultipleScreenshots(
    params: CreateMultipleScreenshotsParams,
    options: RequestOptions = {}
  ): Promise<ScreenshotList> {
    return this.send<ScreenshotList>("GET", "/screenshot/multiple", toQuery(params), "json", options);
  }

  /** `GET /screenshot/search` — screenshots taken for a URL prefix. */
  async searchScreenshots(
    params: { url: string } & ScreenshotListParams & ApiKeyOption,
    options: RequestOptions = {}
  ): Promise<ScreenshotList[]> {
    return this.send<ScreenshotList[]>("GET", "/screenshot/search", toQuery(params), "json", options);
  }

  /** `GET /screenshot/share` — publish a screenshot with an optional note. */
  async shareScreenshot(id: number, note?: string, options: RequestOptions = {}): Promise<ScreenshotHost[]> {
    return this.send<ScreenshotHost[]>("GET", "/screenshot/share", toQuery({ id, note }), "json", options);
  }

  /** `GET /screenshot/thumbnail` — PNG/JPEG thumbnail of a screenshot. */
  async getThumbnail(params: ThumbnailParams, options: RequestOptions = {}): Promise<Blob> {
    return this.send<Blob>("GET", "/screenshot/thumbnail", toQuery(params), "blob", options);
  }

  private async send<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    kind: ResponseKind,
    options: RequestOptions,
    body?: FormData
  ): Promise<T> {
    const url = this.buildUrl(path, query.key === undefined ? { ...query, key: this.apiKey } : query);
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
        headers.set("Accept", kind === "json" ? "application/json" : "*/*");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal, body });
        if (response.ok) {
          return (await decode(response, kind)) as T;
        }
        const text = await response.text();
        const parsed = parseErrorBody(text);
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
