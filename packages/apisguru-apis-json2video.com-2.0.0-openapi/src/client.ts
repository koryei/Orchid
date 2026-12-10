/**
 * Zero-dependency TypeScript SDK for the JSON2Video API
 * (`apisguru-apis-json2video.com-2.0.0-openapi`).
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers`,
 * `AbortController` and `AbortSignal`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the JSON2Video OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/movies", operationId: "getMovies" },
  { method: "POST", path: "/movies", operationId: "newMovie" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Movie quality preset. */
export type MovieQuality = "low" | "medium" | "high";

/** Movie resolution preset. */
export type MovieResolution =
  | "sd"
  | "hd"
  | "full-hd"
  | "squared"
  | "instagram-story"
  | "instagram-feed"
  | "twitter-landscape"
  | "twitter-portrait";

/** Scene transition style understood by the renderer. */
export type TransitionStyle =
  | "fade"
  | "wipeleft"
  | "wiperight"
  | "wipeup"
  | "wipedown"
  | "slideleft"
  | "slideright"
  | "slideup"
  | "slidedown"
  | "circlecrop"
  | "rectcrop"
  | "distance"
  | "fadeblack"
  | "fadewhite"
  | "radial"
  | "smoothleft"
  | "smoothright"
  | "smoothup"
  | "smoothdown"
  | "circleopen"
  | "circleclose"
  | "vertopen"
  | "vertclose"
  | "horzopen"
  | "horzclose"
  | "dissolve"
  | "pixelize"
  | "diagtl"
  | "diagtr"
  | "diagbl"
  | "diagbr"
  | "hlslice"
  | "hrslice"
  | "vuslice"
  | "vdslice"
  | "hblur"
  | "fadegrays"
  | "wipetl"
  | "wipetr"
  | "wipebl"
  | "wipebr"
  | "squeezeh"
  | "squeezev"
  | "zoomin";

/** Pan direction of a visual element. */
export type PanDirection =
  | "left"
  | "top"
  | "right"
  | "bottom"
  | "top-left"
  | "top-right"
  | "bottom-left"
  | "bottom-right";

/** Anchor position of a visual element. */
export type ElementPosition =
  | "top-left"
  | "top-right"
  | "bottom-right"
  | "bottom-left"
  | "center-center"
  | "custom";

/** Transition between two scenes. */
export interface SceneTransition {
  readonly duration?: number;
  readonly style?: TransitionStyle;
  readonly type?: "xfade";
}

/** Properties shared by every element. */
export interface BaseElement {
  readonly cache?: boolean;
  readonly comment?: string;
  readonly duration?: number;
  readonly "extra-time"?: number;
  readonly "fade-in"?: number;
  readonly "fade-out"?: number;
  readonly start?: number;
  readonly "z-index"?: number;
}

/** Visual properties shared by image, video, text, HTML and component elements. */
export interface VisualElement {
  readonly "chroma-key"?: { readonly color: string; readonly tolerance?: number };
  readonly crop?: {
    readonly width: number;
    readonly height: number;
    readonly x?: number;
    readonly y?: number;
  };
  readonly pan?: PanDirection;
  readonly position?: ElementPosition;
  readonly rotate?: { readonly angle: number; readonly speed?: number };
  readonly scale?: { readonly width?: number; readonly height?: number };
  readonly x?: number;
  readonly y?: number;
  readonly zoom?: number;
}

/** Audio properties shared by video, audio and voice elements. */
export interface AudioElement {
  readonly muted?: boolean;
  readonly volume?: number;
}

/** Video element. */
export interface VideoElement extends BaseElement, VisualElement, AudioElement {
  readonly type: "video";
  readonly src?: string;
  readonly loop?: number;
}

/** Image element. */
export interface ImageElement extends VisualElement {
  readonly type: "image";
  readonly src?: string;
}

/** Text element rendered with one of the text styles. */
export interface TextElement extends BaseElement, VisualElement {
  readonly type: "text";
  readonly text: string;
  readonly style?: string;
  readonly settings?: Record<string, unknown>;
  readonly width?: number;
  readonly height?: number;
}

/** HTML element rendered as video or screenshot. */
export interface HtmlElement extends BaseElement, VisualElement {
  readonly type: "html";
  readonly html: string;
  readonly tailwindcss?: boolean;
  readonly width?: number;
  readonly height?: number;
}

/** Element built from a library component. */
export interface ComponentElement extends BaseElement, VisualElement {
  readonly type: "component";
  readonly component: string;
  readonly settings?: Record<string, unknown>;
  readonly width?: number;
  readonly height?: number;
}

/** Element built from a library template. */
export interface TemplateElement extends BaseElement, VisualElement {
  readonly type: "template";
  readonly template: string;
  readonly settings?: Record<string, unknown>;
  readonly width?: number;
  readonly height?: number;
}

/** Audio element pointing at a media file. */
export interface AudioMediaElement extends BaseElement, AudioElement {
  readonly type: "audio";
  readonly src?: string;
}

/** Voice element synthesized from text. */
export interface VoiceElement extends BaseElement, AudioElement {
  readonly type: "voice";
  readonly text: string;
  readonly voice?: string;
}

/** Every element kind accepted inside a scene. */
export type SceneElement =
  | VideoElement
  | ImageElement
  | TextElement
  | HtmlElement
  | ComponentElement
  | TemplateElement
  | AudioMediaElement
  | VoiceElement;

/** Every element kind accepted directly inside a movie (adds templates). */
export type MovieElement = SceneElement | TemplateElement;

/** One scene of a movie. */
export interface Scene {
  readonly "background-color"?: string;
  readonly cache?: boolean;
  readonly comment?: string;
  readonly duration?: number;
  readonly elements?: readonly SceneElement[];
  readonly transition?: SceneTransition;
}

/** Export definition of a movie. */
export interface ExportSpec {
  readonly type?: string;
  readonly [key: string]: unknown;
}

/** Object defining the movie to be rendered. */
export interface Movie {
  readonly cache?: boolean;
  readonly comment?: string;
  readonly draft?: boolean;
  readonly elements?: readonly MovieElement[];
  readonly exports?: readonly ExportSpec[];
  readonly fps?: number;
  readonly height?: number;
  readonly quality?: MovieQuality;
  readonly resolution?: MovieResolution;
  readonly scenes: readonly Scene[];
  readonly settings?: Record<string, unknown>;
  readonly width?: number;
}

/** Response returned when a movie render job is accepted. */
export interface MovieJob {
  readonly success?: boolean;
  readonly message?: string;
  readonly project?: string;
  readonly timestamp?: string;
}

/** Response returned when querying the status of movies. */
export interface MovieStatus {
  readonly success?: boolean;
  readonly message?: string;
  readonly movie?: {
    readonly project?: string;
    readonly status?: string;
    readonly url?: string;
    readonly duration?: number;
    readonly [key: string]: unknown;
  };
  readonly [key: string]: unknown;
}

/** Query parameters accepted by `GET /movies`. */
export interface GetMoviesParams {
  readonly project?: string;
}

/** Constructor options for {@link Json2VideoClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as `x-api-key`. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Readonly<Record<string, string>>;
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
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://api.json2video.com/v2";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const MAX_DEPTH = 8;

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

function assertSafeKey(key: string): void {
  if (key === "__proto__" || key === "constructor" || key === "prototype") {
    throw new Error(`Unsafe object key: ${key}`);
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  const proto: unknown = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function sanitizePayload(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizePayload(entry, depth + 1));
  }
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = Object.create(null);
    for (const [key, entry] of Object.entries(value)) {
      assertSafeKey(key);
      out[key] = sanitizePayload(entry, depth + 1);
    }
    return out;
  }
  if (value === undefined) {
    return undefined;
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Typed client for the JSON2Video API.
 *
 * @example
 * const client = new Json2VideoClient({ apiKey: process.env.JSON2VIDEO_KEY });
 * const job = await client.createMovie({
 *   resolution: "full-hd",
 *   scenes: [{ elements: [{ type: "text", text: "Hello" }] }],
 * });
 * const status = await client.getMovies({ project: job.project });
 */
export class Json2VideoClient {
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
  buildUrl(
    path: string,
    pathParams: Readonly<Record<string, PathValue>> = {},
    query?: Readonly<Record<string, QueryValue>>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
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

  /** `GET /movies` - get the status of your movies by project ID. */
  async getMovies(params: GetMoviesParams = {}, options: RequestOptions = {}): Promise<MovieStatus> {
    return this.request<MovieStatus>("GET", "/movies", {}, { project: params.project }, undefined, options);
  }

  /** `POST /movies` - submit a new movie rendering job. */
  async createMovie(movie: Movie, options: RequestOptions = {}): Promise<MovieJob> {
    if (!Array.isArray(movie.scenes) || movie.scenes.length === 0) {
      throw new Error("A movie needs at least one scene");
    }
    const payload = sanitizePayload(movie);
    return this.request<MovieJob>("POST", "/movies", {}, undefined, payload, options);
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Readonly<Record<string, PathValue>>,
    query: Readonly<Record<string, QueryValue>> | undefined,
    body: unknown,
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
        if (this.apiKey !== undefined) {
          headers.set("x-api-key", sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text);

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

/** Convenience factory mirroring `new Json2VideoClient(options)`. */
export function createClient(options: ClientOptions = {}): Json2VideoClient {
  return new Json2VideoClient(options);
}
