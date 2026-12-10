/**
 * Zero-dependency TypeScript SDK for the AIception Interactive API
 * (`apisguru-apis-aiception.com-1.0.0-swagger`).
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
  { method: "POST", path: "/adult_content", operationId: "post_adult_content" },
  { method: "GET", path: "/adult_content/{taskId}", operationId: "get_adult_content" },
  { method: "POST", path: "/artistic_image", operationId: "post_artistic_image" },
  { method: "GET", path: "/artistic_image/{taskId}", operationId: "get_artistic_image" },
  { method: "POST", path: "/detect_object", operationId: "post_detect_object" },
  { method: "GET", path: "/detect_object/{taskId}", operationId: "get_detect_object" },
  { method: "POST", path: "/face", operationId: "post_face" },
  { method: "GET", path: "/face/{taskId}", operationId: "get_face" },
  { method: "POST", path: "/face_age", operationId: "post_face_age" },
  { method: "GET", path: "/face_age/{taskId}", operationId: "get_face_age" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A task created by one of the POST endpoints. */
export interface Task {
  readonly answer?: number;
  readonly image_url: string;
  readonly this_url?: string;
}

/** Body of the shared `Body` request body (`image_url`, optional `async`). */
export interface ImageTaskParams {
  image_url: string;
  async?: boolean;
}

/** Body of `POST /artistic_image`. */
export interface ArtisticImageParams {
  image_url: string;
  style_url: string;
  async?: boolean;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Basic-auth username (the API user). */
  username?: string;
  /** Basic-auth password (the API key). */
  password?: string;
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

const DEFAULT_BASE_URL = "https://aiception.com/api/v2.1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function encodeBasic(username: string, password: string): string {
  const bytes = new TextEncoder().encode(`${username}:${password}`);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return `Basic ${btoa(binary)}`;
}

function encodePathSegment(value: string): string {
  return encodeURIComponent(value).replace(/%2F/gi, "%252F");
}

/**
 * Typed client for the AIception Interactive vision/creative/language API.
 *
 * @example
 * const client = new OrchidClient({ username: "user", password: process.env.API_KEY });
 * const task = await client.createFaceTask({ image_url: "https://example.test/a.jpg" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly authorization: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.authorization =
      options.username !== undefined && options.password !== undefined
        ? encodeBasic(options.username, options.password)
        : undefined;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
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
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /adult_content` — nudity / sexual content detector task. */
  createAdultContentTask(params: ImageTaskParams, options: RequestOptions = {}): Promise<Task> {
    return this.request<Task>("POST", "/adult_content", params, options);
  }

  /** `GET /adult_content/{taskId}` — fetch an adult_content task. */
  getAdultContentTask(taskId: string, options: RequestOptions = {}): Promise<Task> {
    return this.request<Task>("GET", `/adult_content/${encodePathSegment(taskId)}`, undefined, options);
  }

  /** `POST /artistic_image` — stylize an image with a style reference image. */
  createArtisticImage(params: ArtisticImageParams, options: RequestOptions = {}): Promise<Task> {
    return this.request<Task>("POST", "/artistic_image", params, options);
  }

  /** `GET /artistic_image/{taskId}` — fetch an artistic_image task. */
  getArtisticImage(taskId: string, options: RequestOptions = {}): Promise<Task> {
    return this.request<Task>("GET", `/artistic_image/${encodePathSegment(taskId)}`, undefined, options);
  }

  /** `POST /detect_object` — object recognition task. */
  createDetectObjectTask(params: ImageTaskParams, options: RequestOptions = {}): Promise<Task> {
    return this.request<Task>("POST", "/detect_object", params, options);
  }

  /** `GET /detect_object/{taskId}` — fetch a detect_object task. */
  getDetectObjectTask(taskId: string, options: RequestOptions = {}): Promise<Task> {
    return this.request<Task>("GET", `/detect_object/${encodePathSegment(taskId)}`, undefined, options);
  }

  /** `POST /face` — face location detection task. */
  createFaceTask(params: ImageTaskParams, options: RequestOptions = {}): Promise<Task> {
    return this.request<Task>("POST", "/face", params, options);
  }

  /** `GET /face/{taskId}` — fetch a face task. */
  getFaceTask(taskId: string, options: RequestOptions = {}): Promise<Task> {
    return this.request<Task>("GET", `/face/${encodePathSegment(taskId)}`, undefined, options);
  }

  /** `POST /face_age` — face age approximation task. */
  createFaceAgeTask(params: ImageTaskParams, options: RequestOptions = {}): Promise<Task> {
    return this.request<Task>("POST", "/face_age", params, options);
  }

  /** `GET /face_age/{taskId}` — fetch a face_age task. */
  getFaceAgeTask(taskId: string, options: RequestOptions = {}): Promise<Task> {
    return this.request<Task>("GET", `/face_age/${encodePathSegment(taskId)}`, undefined, options);
  }

  private async request<T>(
    method: string,
    path: string,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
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
        if (this.authorization !== undefined) {
          headers.set("Authorization", this.authorization);
        }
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
