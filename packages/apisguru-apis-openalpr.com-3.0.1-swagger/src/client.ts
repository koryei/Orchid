/**
 * Zero-dependency TypeScript SDK for the OpenALPR CarCheck API
 * (`apisguru-apis-openalpr.com-3.0.1-swagger`).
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
  { method: "GET", path: "/config", operationId: "getConfig" },
  { method: "POST", path: "/recognize", operationId: "recognizeFile" },
  { method: "POST", path: "/recognize_bytes", operationId: "recognizeBytes" },
  { method: "POST", path: "/recognize_url", operationId: "recognizeUrl" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Binary flag (`0` | `1`) used by several OpenALPR query parameters. */
export type BinaryFlag = 0 | 1;

/** A country supported by the recognition engine. */
export interface Country {
  readonly code?: string;
  readonly name?: string;
}

/** Recognizable vehicle label groups returned by `GET /config`. */
export interface VehicleLabels {
  readonly bodytype?: readonly string[];
  readonly color?: readonly string[];
  readonly make?: readonly string[];
  readonly makemodel?: readonly string[];
  readonly orientation?: readonly string[];
  readonly year?: readonly string[];
}

/** Payload of `GET /config`. */
export interface ConfigResponse {
  readonly countries?: readonly Country[];
  readonly vehicle_labels?: VehicleLabels;
}

/** A point of the plate polygon. */
export interface Coordinate {
  readonly x?: number;
  readonly y?: number;
}

/** One plate-number candidate. */
export interface PlateCandidate {
  readonly confidence?: number;
  readonly matches_template?: number;
  readonly plate?: string;
}

/** One vehicle classification candidate. */
export interface VehicleCandidate {
  readonly confidence?: number;
  readonly name?: string;
}

/** Vehicle metadata guessed for a plate. */
export interface VehicleDetails {
  readonly body_type?: readonly VehicleCandidate[];
  readonly color?: readonly VehicleCandidate[];
  readonly make?: readonly VehicleCandidate[];
  readonly make_model?: readonly VehicleCandidate[];
  readonly orientation?: readonly VehicleCandidate[];
  readonly year?: readonly VehicleCandidate[];
}

/** Axis-aligned region of interest in the processed image. */
export interface RegionOfInterest {
  readonly height?: number;
  readonly width?: number;
  readonly x?: number;
  readonly y?: number;
}

/** Recognition details for a single plate. */
export interface PlateDetails {
  readonly candidates?: readonly PlateCandidate[];
  readonly confidence?: number;
  readonly coordinates?: readonly Coordinate[];
  readonly matches_template?: number;
  readonly plate?: string;
  readonly processing_time_ms?: number;
  readonly region?: string;
  readonly region_confidence?: number;
  readonly requested_topn?: number;
  readonly vehicle?: VehicleDetails;
  readonly vehicle_region?: RegionOfInterest;
}

/** A vehicle localized in the processed image. */
export interface VehicleFound {
  readonly details?: VehicleDetails;
  readonly height?: number;
  readonly width?: number;
  readonly x?: number;
  readonly y?: number;
}

/** Timing breakdown of a recognition request. */
export interface ProcessingTime {
  readonly plates?: number;
  readonly total?: number;
  readonly vehicles?: number;
}

/** Payload returned by every `POST /recognize*` operation. */
export interface RecognitionResult {
  readonly credit_cost?: number;
  readonly credits_monthly_total?: number;
  readonly credits_monthly_used?: number;
  readonly data_type?: "alpr_results" | "alpr_group" | "heartbeat";
  readonly epoch_time?: number;
  readonly img_height?: number;
  readonly img_width?: number;
  readonly processing_time?: ProcessingTime;
  readonly regions_of_interest?: readonly RegionOfInterest[];
  readonly results?: readonly PlateDetails[];
  readonly vehicles?: readonly VehicleFound[];
  readonly version?: number;
}

/** Error payload returned for 400/401/402/403 responses. */
export interface ErrorResponse {
  readonly error?: string;
}

/** Query parameters shared by every recognition operation. */
export interface RecognizeQuery {
  /** Account secret key (defaults to the client key). */
  secretKey?: string;
  /** Training data used by the engine: `us` or `eu`. */
  country: string;
  /** Also recognize the vehicle (`1`) or not (`0`). */
  recognizeVehicle?: BinaryFlag;
  /** Return the uploaded image base64 encoded (`1`) or not (`0`). */
  returnImage?: BinaryFlag;
  /** Number of plate/vehicle candidates to return (1–1000). */
  topn?: number;
}

/** Parameters of `POST /recognize` (multipart file upload). */
export interface RecognizeFileParams extends RecognizeQuery {
  /** The image file to analyze. */
  image: Blob;
  /** Filename reported to the API for the uploaded part. */
  filename?: string;
  /** The image is already cropped to the plate/vehicle. */
  isCropped?: BinaryFlag;
}

/** Parameters of `POST /recognize_bytes` (base64 JSON body). */
export interface RecognizeBytesParams extends RecognizeQuery {
  /** Base64 encoded image bytes. */
  image: string;
}

/** Parameters of `POST /recognize_url`. */
export interface RecognizeQueryUrlParams extends RecognizeQuery {
  /** Public URL of the image to download and analyze. */
  imageUrl: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional secret key sent as the `secret_key` query parameter. */
  secretKey?: string;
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

const DEFAULT_BASE_URL = "https://api.openalpr.com/v3";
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
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the OpenALPR CarCheck API.
 *
 * @example
 * const client = new OrchidClient({ secretKey: process.env.OPENALPR_KEY });
 * const config = await client.getConfig();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly secretKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.secretKey = options.secretKey;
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /config` — countries and vehicle labels supported by the engine. */
  async getConfig(options: RequestOptions = {}): Promise<ConfigResponse> {
    return this.request<ConfigResponse>("GET", "/config", {}, {}, options);
  }

  /** `POST /recognize` — analyze an uploaded image file (multipart/form-data). */
  async recognizeFile(
    params: RecognizeFileParams,
    options: RequestOptions = {}
  ): Promise<RecognitionResult> {
    const form = new FormData();
    form.set("image", params.image, params.filename ?? "image");
    return this.request<RecognitionResult>(
      "POST",
      "/recognize",
      this.recognizeQuery(params, params.isCropped),
      { body: form },
      options
    );
  }

  /** `POST /recognize_bytes` — analyze a base64 encoded image. */
  async recognizeBytes(
    params: RecognizeBytesParams,
    options: RequestOptions = {}
  ): Promise<RecognitionResult> {
    return this.request<RecognitionResult>(
      "POST",
      "/recognize_bytes",
      this.recognizeQuery(params),
      { body: JSON.stringify(params.image), contentType: "application/json" },
      options
    );
  }

  /** `POST /recognize_url` — analyze an image the server downloads from a URL. */
  async recognizeUrl(
    params: RecognizeQueryUrlParams,
    options: RequestOptions = {}
  ): Promise<RecognitionResult> {
    return this.request<RecognitionResult>(
      "POST",
      "/recognize_url",
      { ...this.recognizeQuery(params), image_url: params.imageUrl },
      {},
      options
    );
  }

  private recognizeQuery(params: RecognizeQuery, isCropped?: BinaryFlag): Record<string, QueryValue> {
    return {
      secret_key: params.secretKey ?? this.secretKey,
      country: params.country,
      recognize_vehicle: params.recognizeVehicle,
      return_image: params.returnImage,
      topn: params.topn,
      is_cropped: isCropped,
    };
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    init: { body?: BodyInit; contentType?: string },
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
        headers.set("Accept", "application/json");
        if (init.contentType) {
          headers.set("Content-Type", init.contentType);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: init.body,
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
