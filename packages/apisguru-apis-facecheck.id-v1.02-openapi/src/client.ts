/**
 * Zero-dependency TypeScript SDK for the FaceCheck.ID facial recognition
 * reverse image face search API (`apisguru-apis-facecheck.id-v1.02-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `FormData`, `Blob` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/api/delete_pic", operationId: "post_api_delete_pic" },
  { method: "POST", path: "/api/info", operationId: "post_api_info" },
  { method: "POST", path: "/api/search", operationId: "post_api_search" },
  { method: "POST", path: "/api/upload_pic", operationId: "post_api_upload_pic" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** One source image attached to a search request. */
export interface InputImage {
  readonly base64?: string | null;
  readonly id_pic?: string | null;
  readonly svg_anim?: string | null;
  readonly url_source?: string | null;
}

/** A single match returned by a face search. */
export interface SearchItem {
  readonly base64?: string | null;
  readonly group?: number;
  readonly guid?: string | null;
  readonly index?: number;
  readonly indexDB?: number;
  readonly score?: number;
  readonly seen?: number | null;
  readonly url?: string | null;
}

/** Aggregate search results embedded in {@link BrowserJsonResponse}. */
export interface SearchResults {
  readonly demo?: boolean | null;
  readonly face_per_sec?: number | null;
  readonly freeRam?: number | null;
  readonly images_in_bundle?: number;
  readonly items?: readonly SearchItem[] | null;
  readonly max_score?: number;
  readonly performance?: string | null;
  readonly scaned_till_index?: number;
  readonly searchedFaces?: number | null;
  readonly tookSeconds?: number | null;
  readonly tookSecondsDownload?: number | null;
  readonly tookSecondsQueue?: number | null;
}

/** Envelope returned by delete_pic, search and upload_pic. */
export interface BrowserJsonResponse {
  readonly code?: string | null;
  readonly error?: string | null;
  readonly hasEmptyImages?: boolean;
  readonly id_search?: string | null;
  readonly input?: readonly InputImage[] | null;
  readonly message?: string | null;
  readonly output?: SearchResults;
  readonly progress?: number | null;
}

/** Payload of the account information endpoint. */
export interface InfoResponse {
  readonly faces?: number | null;
  readonly has_credits_to_search?: boolean;
  readonly is_online?: boolean;
  readonly remaining_credits?: number;
}

/** Body accepted by `POST /api/search`. */
export interface SearchData {
  /** true = searches only the first 100,000 faces, good for testing/debugging. */
  readonly demo?: boolean | null;
  /** Captcha identifier (captcha is not used). */
  readonly id_captcha?: string | null;
  /** Identifier of an existing search. */
  readonly id_search?: string | null;
  /** true = don't submit a new search. */
  readonly status_only?: boolean | null;
  /** true = return immediately with a progress. False waits until search is finished. */
  readonly with_progress?: boolean | null;
}

/** Binary payload accepted by `POST /api/upload_pic`. */
export type UploadPart = string | Blob | Uint8Array;

/** Constructor options for {@link FaceCheckClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://facecheck.id`. */
  baseUrl?: string;
  /** JWT bearer token sent as `Authorization: Bearer <token>`. */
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

/** Options shared by the two query-parameter endpoints. */
export interface DeletePicParams {
  readonly id_search?: string;
  readonly id_pic?: string;
}

/** Options for `POST /api/upload_pic` (multipart/form-data). */
export interface UploadPicParams {
  readonly id_search?: string;
  readonly images?: readonly UploadPart[];
}

const DEFAULT_BASE_URL = "https://facecheck.id";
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

function toBlobPart(part: UploadPart): Blob | string {
  if (typeof part === "string" || part instanceof Blob) {
    return part;
  }
  return new Blob([new Uint8Array(part)]);
}

/**
 * Typed client for the FaceCheck.ID API.
 *
 * @example
 * const client = new FaceCheckClient({ apiKey: process.env.FACECHECK_TOKEN });
 * const info = await client.getInfo();
 */
export class FaceCheckClient {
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
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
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

  /** `POST /api/delete_pic` — remove an image from a search request. */
  async deletePic(
    params: DeletePicParams = {},
    options: RequestOptions = {}
  ): Promise<BrowserJsonResponse> {
    return this.request<BrowserJsonResponse>(
      "/api/delete_pic",
      { id_search: params.id_search, id_pic: params.id_pic },
      undefined,
      options
    );
  }

  /** `POST /api/info` — remaining credits, engine status and indexed faces. */
  async getInfo(options: RequestOptions = {}): Promise<InfoResponse> {
    return this.request<InfoResponse>("/api/info", undefined, undefined, options);
  }

  /** `POST /api/search` — submit or poll a face search. */
  async search(data: SearchData = {}, options: RequestOptions = {}): Promise<BrowserJsonResponse> {
    return this.request<BrowserJsonResponse>("/api/search", undefined, { kind: "json", data }, options);
  }

  /** `POST /api/upload_pic` — upload images for an existing search. */
  async uploadPic(
    params: UploadPicParams = {},
    options: RequestOptions = {}
  ): Promise<BrowserJsonResponse> {
    const form = new FormData();
    if (params.id_search !== undefined) {
      form.set("id_search", params.id_search);
    }
    for (const image of params.images ?? []) {
      form.append("images", toBlobPart(image));
    }
    return this.request<BrowserJsonResponse>("/api/upload_pic", undefined, { kind: "form", form }, options);
  }

  private async request<T>(
    path: string,
    query: Record<string, QueryValue> | undefined,
    body: { kind: "json"; data: unknown } | { kind: "form"; form: FormData } | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);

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
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.apiKey)}`);
        }
        headers.set("Accept", "application/json");
        let payload: string | FormData | undefined;
        if (body?.kind === "json") {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body.data);
        } else if (body?.kind === "form") {
          payload = body.form;
        }

        const response = await this.fetchFn(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for POST ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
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

    throw new Error(`Request failed: POST ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new FaceCheckClient(options)`. */
export function createClient(options: ClientOptions = {}): FaceCheckClient {
  return new FaceCheckClient(options);
}
