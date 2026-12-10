/**
 * Zero-dependency TypeScript SDK for the WMATA Real-Time Rail Predictions API
 * (`apisguru-apis-wmata.com-rail-realtime-1.0-swagger`).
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
  { method: "GET", path: "/GetPrediction/{StationCodes}", operationId: "547636a6f918230da8553640" },
  { method: "GET", path: "/json/GetPrediction/{StationCodes}", operationId: "547636a6f918230da855363f" },
];

/** Station codes accepted by the prediction endpoints. */
export const STATION_CODE_ALL = "All";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A single train prediction entry (`AIMPredictionTrainInfo`). */
export interface TrainPrediction {
  readonly Car: string | null;
  readonly Destination: string | null;
  readonly DestinationCode: string | null;
  readonly DestinationName: string | null;
  readonly Group: string | null;
  readonly Line: string | null;
  readonly LocationCode: string | null;
  readonly LocationName: string | null;
  readonly Min: string | null;
}

/** JSON envelope returned by `GET /json/GetPrediction/{StationCodes}`. */
export interface PredictionResponse {
  readonly Trains: readonly TrainPrediction[];
}

/** Parameters accepted by the prediction methods. */
export interface PredictionParams {
  /** Comma-separated station codes, or `All` for every station. */
  stationCodes: string;
  /** Per-call API key overriding the client key. */
  apiKey?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the secure server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `api_key` header (and query fallback). */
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

const DEFAULT_BASE_URL = "https://api.wmata.com/StationPrediction.svc";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathSegment(value: string): string {
  return encodeURIComponent(value).replace(/%2C/gi, ",");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseJson(text: string, ok: boolean): unknown {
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
 * Typed client for the WMATA Real-Time Rail Predictions API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.WMATA_API_KEY });
 * const next = await client.getPredictionJson({ stationCodes: "All" });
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

  /** `GET /GetPrediction/{StationCodes}` — next trains as XML. */
  async getPrediction(params: PredictionParams, options: RequestOptions = {}): Promise<string> {
    return this.requestText("GET", this.predictionPath("", params.stationCodes), params.apiKey, options);
  }

  /** `GET /json/GetPrediction/{StationCodes}` — next trains as JSON. */
  async getPredictionJson(
    params: PredictionParams,
    options: RequestOptions = {}
  ): Promise<PredictionResponse> {
    return this.request<PredictionResponse>(
      "GET",
      this.predictionPath("/json", params.stationCodes),
      {},
      params.apiKey,
      options
    );
  }

  private predictionPath(prefix: string, stationCodes: string): string {
    const codes = stationCodes.trim();
    if (codes.length === 0) {
      throw new Error("stationCodes must not be empty");
    }
    return `${prefix}/GetPrediction/${encodePathSegment(codes)}`;
  }

  private async requestText(
    method: string,
    path: string,
    apiKey: string | undefined,
    options: RequestOptions
  ): Promise<string> {
    const response = await this.dispatch(method, path, {}, apiKey, options, "text/xml");
    return response.text;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    apiKey: string | undefined,
    options: RequestOptions
  ): Promise<T> {
    const response = await this.dispatch(method, path, query, apiKey, options, "application/json");
    return parseJson(response.text, true) as T;
  }

  private async dispatch(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    apiKey: string | undefined,
    options: RequestOptions,
    accept: string
  ): Promise<{ status: number; text: string }> {
    const url = this.buildUrl(path, { ...query, api_key: apiKey ?? this.apiKey });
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
        const key = apiKey ?? this.apiKey;
        if (key !== undefined && key.length > 0) {
          headers.set("api_key", sanitizeHeaderValue(key));
        }
        headers.set("Accept", accept);

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();

        if (response.ok) {
          return { status: response.status, text };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, text);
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
