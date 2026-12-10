/**
 * Zero-dependency TypeScript SDK for the HERE Network Positioning API v2
 * (`apisguru-apis-here.com-positioning-2.1.1-openapi`).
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
  { method: "GET", path: "/health", operationId: "getHealth" },
  { method: "POST", path: "/locate", operationId: "postLocate" },
  { method: "GET", path: "/version", operationId: "getApiVersion" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Health status of the service. */
export interface ApiHealthStatus {
  readonly status?: string;
}

/** API and service version information. */
export interface ApiVersion {
  readonly apiVersion?: string;
  readonly serviceVersion?: string;
}

/** Detail entry of a {@link PositioningError}. */
export interface PositioningErrorDetail {
  readonly title?: string;
  readonly message?: string;
  readonly messageTemplate?: string;
  readonly messagePlaceholders?: Record<string, unknown>;
  readonly source?: string;
}

/** Error object returned by the service for failed requests. */
export interface PositioningError {
  readonly title?: string;
  readonly status?: number;
  readonly code?: string;
  readonly cause?: string;
  readonly action?: string;
  readonly correlationId?: string;
  readonly details?: readonly PositioningErrorDetail[];
}

/** Error object reported for authentication or authorization failures. */
export interface AuthError {
  readonly error?: string;
  readonly error_description?: string;
}

/** WGS-84 position estimate returned by the service. */
export interface PositionLocate {
  readonly lat: number;
  readonly lng: number;
  readonly accuracy: number;
  readonly alt?: number;
  readonly altAccuracy?: number;
}

/** Successful response wrapper of `POST /locate`. */
export interface LocateResponse {
  readonly location: PositionLocate;
}

/** CDMA serving cell local identification parameters. */
export interface CdmaLocalId {
  readonly pnOffset: number;
  readonly channel: number;
}

/** CDMA neighbour measurement. */
export interface CdmaNmr {
  readonly pnOffset: number;
  readonly channel: number;
  readonly bsid?: number;
  readonly pilotPower?: number;
}

/** CDMA measurement. */
export interface Cdma {
  readonly sid: number;
  readonly nid: number;
  readonly bsid: number;
  readonly localId?: CdmaLocalId;
  readonly nmr?: readonly CdmaNmr[];
  readonly baseLat?: number;
  readonly baseLng?: number;
  readonly pilotPower?: number;
  readonly rz?: number;
}

/** GSM serving cell local identification parameters. */
export interface GsmLocalId {
  readonly bsic: number;
  readonly bcch: number;
}

/** GSM neighbour measurement. */
export interface GsmNmr {
  readonly bsic: number;
  readonly bcch: number;
  readonly globalIdentity?: { readonly lac: number; readonly cid: number };
  readonly rxLevel?: number;
}

/** GSM measurement. */
export interface Gsm {
  readonly mcc: number;
  readonly mnc: number;
  readonly lac: number;
  readonly cid: number;
  readonly localId?: GsmLocalId;
  readonly nmr?: readonly GsmNmr[];
  readonly rxLevel?: number;
  readonly ta?: number;
}

/** LTE serving cell local identification parameters. */
export interface LteLocalId {
  readonly pci: number;
  readonly earfcn: number;
}

/** LTE neighbour measurement. */
export interface LteNmr {
  readonly pci: number;
  readonly earfcn: number;
  readonly cid?: number;
  readonly rsrp?: number;
  readonly rsrq?: number;
}

/** LTE measurement. */
export interface Lte {
  readonly mcc: number;
  readonly mnc: number;
  readonly cid: number;
  readonly localId?: LteLocalId;
  readonly nmr?: readonly LteNmr[];
  readonly rsrp?: number;
  readonly rsrq?: number;
  readonly ta?: number;
  readonly tac?: number;
}

/** WCDMA serving cell local identification parameters. */
export interface WcdmaLocalId {
  readonly uarfcndl: number;
  readonly psc: number;
}

/** WCDMA neighbour measurement. */
export interface WcdmaNmr {
  readonly uarfcndl: number;
  readonly psc: number;
  readonly cid?: number;
  readonly pathloss?: number;
  readonly rscp?: number;
}

/** WCDMA measurement. */
export interface Wcdma {
  readonly mcc: number;
  readonly mnc: number;
  readonly cid: number;
  readonly lac?: number;
  readonly localId?: WcdmaLocalId;
  readonly nmr?: readonly WcdmaNmr[];
  readonly pathloss?: number;
  readonly rscp?: number;
}

/** TD-SCDMA serving cell local identification parameters. */
export interface TdscdmaLocalId {
  readonly uarfcn: number;
  readonly cellParams: number;
}

/** TD-SCDMA neighbour measurement. */
export interface TdscdmaNmr {
  readonly uarfcn: number;
  readonly cellParams: number;
  readonly cid?: number;
  readonly pathloss?: number;
  readonly rscp?: number;
}

/** TD-SCDMA measurement. */
export interface Tdscdma {
  readonly mcc: number;
  readonly mnc: number;
  readonly cid: number;
  readonly lac?: number;
  readonly localId?: TdscdmaLocalId;
  readonly nmr?: readonly TdscdmaNmr[];
  readonly pathloss?: number;
  readonly rscp?: number;
  readonly ta?: number;
}

/** WLAN access position. */
export interface WlanLocate {
  readonly mac: string;
  readonly rss?: number;
}

/** Client (device / app) information. */
export interface ClientInfo {
  readonly manufacturer: string;
  readonly model: string;
  readonly name: string;
  readonly version: string;
  readonly firmware?: string;
  readonly platform?: string;
}

/** Request body of `POST /locate`. At least one measurement source is required. */
export interface LocateRequest {
  readonly gsm?: readonly Gsm[];
  readonly wcdma?: readonly Wcdma[];
  readonly tdscdma?: readonly Tdscdma[];
  readonly lte?: readonly Lte[];
  readonly cdma?: readonly Cdma[];
  readonly wlan?: readonly WlanLocate[];
  readonly client?: ClientInfo;
}

/** Acceptable fallback options for cell and WLAN positioning. */
export type FallbackOption = "any" | "area" | "singleWifi";

/** Additional data fields the service may include in the response. */
export type DesiredField = "altitude";

/** Query/header parameters accepted by `POST /locate`. */
export interface LocateParams {
  /** Confidence level in percent for the accuracy radius (50-99, default 68). */
  readonly confidence?: number;
  /** Indicates that the request body is gzip-encoded. */
  readonly contentEncoding?: "gzip";
  /** Fallback options for cell and WLAN positioning. */
  readonly fallback?: readonly FallbackOption[];
  /** Additional data fields to include in the response if available. */
  readonly desired?: readonly DesiredField[];
  /** Additional data fields required in the response. */
  readonly required?: readonly DesiredField[];
  /** Request correlation ID echoed in the response. */
  readonly requestId?: string;
  /** Correlation ID used within HERE services. */
  readonly correlationId?: string;
}

/** Constructor options for {@link PositioningClient}. */
export interface ClientOptions {
  /** API root, defaults to the production server of the OpenAPI document. */
  baseUrl?: string;
  /** HERE API key sent as the `apiKey` query parameter. */
  apiKey?: string;
  /** HERE bearer token sent in the `Authorization` header. */
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://positioning.hereapi.com/v2";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function joinList(value: readonly string[] | undefined): string | undefined {
  return value && value.length > 0 ? value.join(",") : undefined;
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
 * Typed client for the HERE Network Positioning API v2.
 *
 * @example
 * const client = new PositioningClient({ apiKey: process.env.HERE_API_KEY });
 * const health = await client.getHealth();
 */
export class PositioningClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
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
    if (this.apiKey !== undefined && this.apiKey.length > 0) {
      url.searchParams.set("apiKey", this.apiKey);
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /health` — tests basic health of the service. */
  async getHealth(options: RequestOptions = {}): Promise<ApiHealthStatus> {
    return this.request<ApiHealthStatus>("GET", "/health", {}, undefined, options);
  }

  /** `GET /version` — retrieves API specification version information. */
  async getApiVersion(options: RequestOptions = {}): Promise<ApiVersion> {
    return this.request<ApiVersion>("GET", "/version", {}, undefined, options);
  }

  /** `POST /locate` — request WGS-84 geocoordinates from radio measurements. */
  async postLocate(
    body: LocateRequest,
    params: LocateParams = {},
    options: RequestOptions = {}
  ): Promise<LocateResponse> {
    if (typeof body !== "object" || body === null) {
      throw new Error("locate request body must be an object");
    }
    const query: Record<string, QueryValue> = {};
    if (params.confidence !== undefined) {
      if (!Number.isInteger(params.confidence) || params.confidence < 50 || params.confidence > 99) {
        throw new Error("confidence must be an integer between 50 and 99");
      }
      query.confidence = params.confidence;
    }
    query.fallback = joinList(params.fallback);
    query.desired = joinList(params.desired);
    query.required = joinList(params.required);

    const extraHeaders: Record<string, string> = {};
    if (params.contentEncoding !== undefined) {
      extraHeaders["Content-Encoding"] = params.contentEncoding;
    }
    if (params.requestId !== undefined) {
      extraHeaders["X-Request-ID"] = sanitizeHeaderValue(params.requestId);
    }
    if (params.correlationId !== undefined) {
      extraHeaders["X-Correlation-ID"] = sanitizeHeaderValue(params.correlationId);
    }
    return this.request<LocateResponse>("POST", "/locate", query, body, options, extraHeaders);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    extraHeaders: Record<string, string> = {}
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
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined && this.accessToken.length > 0) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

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

/** Convenience factory mirroring `new PositioningClient(options)`. */
export function createClient(options: ClientOptions = {}): PositioningClient {
  return new PositioningClient(options);
}
