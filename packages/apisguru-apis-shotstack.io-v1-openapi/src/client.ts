/**
 * Zero-dependency TypeScript SDK for the Shotstack video editing API
 * (`apisguru-apis-shotstack.io-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/assets/render/{id}", operationId: "getAssetByRenderId" },
  { method: "DELETE", path: "/assets/{id}", operationId: "deleteAsset" },
  { method: "GET", path: "/assets/{id}", operationId: "getAsset" },
  { method: "POST", path: "/render", operationId: "postRender" },
  { method: "GET", path: "/render/{id}", operationId: "getRender" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** A point on the timeline expressed in seconds. */
export interface Range {
  readonly start?: number;
  readonly length?: number;
}

/** Crop amounts relative to the asset size, each between 0 and 1. */
export interface Crop {
  readonly top?: number;
  readonly bottom?: number;
  readonly left?: number;
  readonly right?: number;
}

/** Horizontal and vertical offsets, each between -1 and 1. */
export interface Offset {
  readonly x?: number;
  readonly y?: number;
}

/** A custom output size in pixels. */
export interface Size {
  readonly width?: number;
  readonly height?: number;
}

/** In and out transitions applied to a clip. */
export interface Transition {
  readonly in?: string;
  readonly out?: string;
}

/** Base fields shared by every clip asset. */
export interface BaseAsset {
  readonly type: string;
  readonly trim?: number;
}

/** Video clip asset. */
export interface VideoAsset extends BaseAsset {
  readonly src: string;
  readonly volume?: number;
  readonly crop?: Crop;
}

/** Image clip asset. */
export interface ImageAsset extends BaseAsset {
  readonly src: string;
  readonly crop?: Crop;
}

/** Title clip asset. */
export interface TitleAsset extends BaseAsset {
  readonly text: string;
  readonly style?: string;
  readonly color?: string;
  readonly size?: string;
  readonly background?: string;
  readonly position?: string;
  readonly offset?: Offset;
}

/** HTML clip asset. */
export interface HtmlAsset extends BaseAsset {
  readonly html: string;
  readonly css?: string;
  readonly width?: number;
  readonly height?: number;
  readonly background?: string;
  readonly position?: string;
}

/** Audio clip asset. */
export interface AudioAsset extends BaseAsset {
  readonly src: string;
  readonly volume?: number;
  readonly effect?: string;
}

/** Luma matte clip asset. */
export interface LumaAsset extends BaseAsset {
  readonly src: string;
}

/** Any asset a clip may display. */
export type ClipAsset =
  | VideoAsset
  | ImageAsset
  | TitleAsset
  | HtmlAsset
  | AudioAsset
  | LumaAsset;

/** A timed segment of the timeline. */
export interface Clip {
  readonly asset: ClipAsset;
  readonly start: number;
  readonly length: number;
  readonly effect?: string;
  readonly filter?: string;
  readonly fit?: string;
  readonly offset?: Offset;
  readonly opacity?: number;
  readonly position?: string;
  readonly scale?: number;
  readonly transition?: Transition;
}

/** A layer of clips. */
export interface Track {
  readonly clips: readonly Clip[];
}

/** A custom font available to HTML assets. */
export interface Font {
  readonly src: string;
}

/** Background audio for the whole timeline. */
export interface Soundtrack {
  readonly src: string;
  readonly effect?: string;
  readonly volume?: number;
}

/** The timeline contents of an edit. */
export interface Timeline {
  readonly tracks: readonly Track[];
  readonly background?: string;
  readonly cache?: boolean;
  readonly fonts?: readonly Font[];
  readonly soundtrack?: Soundtrack;
}

/** Shotstack hosting destination. */
export interface ShotstackDestination {
  readonly provider: string;
  readonly exclude?: boolean;
}

/** Poster image capture point. */
export interface Poster {
  readonly capture: number;
}

/** Thumbnail image capture point and scale. */
export interface Thumbnail {
  readonly capture: number;
  readonly scale: number;
}

/** Output format, dimensions and derived assets. */
export interface Output {
  readonly format: string;
  readonly aspectRatio?: string;
  readonly destinations?: readonly ShotstackDestination[];
  readonly fps?: number;
  readonly poster?: Poster;
  readonly quality?: string;
  readonly range?: Range;
  readonly resolution?: string;
  readonly scaleTo?: string;
  readonly size?: Size;
  readonly thumbnail?: Thumbnail;
}

/** A complete edit submitted for rendering. */
export interface Edit {
  readonly timeline: Timeline;
  readonly output: Output;
  readonly callback?: string;
  readonly disk?: string;
}

/** Render task queued acknowledgement payload. */
export interface QueuedResponseData {
  readonly id: string;
  readonly message: string;
}

/** Response returned when a render is queued. */
export interface QueuedResponse {
  readonly success: boolean;
  readonly message: string;
  readonly response: QueuedResponseData;
}

/** Render task status payload. */
export interface RenderResponseData {
  readonly status: string;
  readonly id: string;
  readonly owner: string;
  readonly data: Edit;
  readonly created: string;
  readonly updated: string;
  readonly duration?: number;
  readonly error?: string;
  readonly plan?: string;
  readonly poster?: string;
  readonly renderTime?: number;
  readonly thumbnail?: string;
  readonly url?: string;
}

/** Response returned when polling render status. */
export interface RenderResponse {
  readonly success: boolean;
  readonly message: string;
  readonly response: RenderResponseData;
}

/** Attributes of a hosted asset. */
export interface AssetResponseAttributes {
  readonly id?: string;
  readonly owner?: string;
  readonly region?: string;
  readonly renderId?: string;
  readonly status?: string;
  readonly filename?: string;
  readonly url?: string;
  readonly created?: string;
  readonly updated?: string;
}

/** One asset resource. */
export interface AssetResponseData {
  readonly type?: string;
  readonly attributes?: AssetResponseAttributes;
}

/** Response returned when fetching a single asset. */
export interface AssetResponse {
  readonly data?: AssetResponseData;
}

/** Response returned when fetching assets by render id. */
export interface AssetRenderResponse {
  readonly data?: readonly AssetResponseData[];
}

/** Constructor options for {@link ShotstackClient}. */
export interface ClientOptions {
  /** Edit API root, defaults to `https://api.shotstack.io/v1`. */
  baseUrl?: string;
  /** Serve API root, defaults to `https://api.shotstack.io/serve/v1`. */
  serveUrl?: string;
  /** API key sent as the `x-api-key` header. */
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

const DEFAULT_BASE_URL = "https://api.shotstack.io/v1";
const DEFAULT_SERVE_URL = "https://api.shotstack.io/serve/v1";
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

/**
 * Typed client for the Shotstack Edit and Serve APIs.
 *
 * @example
 * const client = new ShotstackClient({ apiKey: process.env.SHOTSTACK_KEY });
 * const queued = await client.postRender({ timeline, output });
 */
export class ShotstackClient {
  readonly baseUrl: string;
  readonly serveUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.serveUrl = options.serveUrl ?? DEFAULT_SERVE_URL;
    const headers: Record<string, string> = { ...(options.headers ?? {}) };
    if (options.apiKey !== undefined) {
      headers["x-api-key"] = options.apiKey;
    }
    this.headers = headers;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** The API root that serves a given OpenAPI path (assets live on the Serve API). */
  baseFor(path: string): string {
    return path.startsWith("/assets") ? this.serveUrl : this.baseUrl;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseFor(path));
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /assets/render/{id}` - look up the assets produced by one render. */
  async getAssetByRenderId(id: string, options: RequestOptions = {}): Promise<AssetRenderResponse> {
    return this.request<AssetRenderResponse>("GET", "/assets/render/{id}", { id }, options);
  }

  /** `DELETE /assets/{id}` - delete a hosted asset by its asset id. */
  async deleteAsset(id: string, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", "/assets/{id}", { id }, options);
  }

  /** `GET /assets/{id}` - fetch a hosted asset by its asset id. */
  async getAsset(id: string, options: RequestOptions = {}): Promise<AssetResponse> {
    return this.request<AssetResponse>("GET", "/assets/{id}", { id }, options);
  }

  /** `POST /render` - queue a video, image or audio edit for rendering. */
  async postRender(edit: Edit, options: RequestOptions = {}): Promise<QueuedResponse> {
    return this.request<QueuedResponse>("POST", "/render", {}, options, edit);
  }

  /** `GET /render/{id}` - poll the status and output of a render. */
  async getRender(id: string, options: RequestOptions = {}): Promise<RenderResponse> {
    return this.request<RenderResponse>("GET", "/render/{id}", { id }, options);
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams);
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
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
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

/** Convenience factory mirroring `new ShotstackClient(options)`. */
export function createClient(options: ClientOptions = {}): ShotstackClient {
  return new ShotstackClient(options);
}
