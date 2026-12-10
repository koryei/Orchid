/**
 * Zero-dependency TypeScript SDK for the OpenCage Geocoder API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface LatLng {
  lat?: number;
  lng?: number;
}

export interface ResultBounds {
  northeast?: LatLng;
  southwest?: LatLng;
}

export interface GeocodeResult {
  annotations?: Record<string, unknown>;
  bounds?: ResultBounds;
  components?: Record<string, unknown>;
  confidence?: number;
  formatted?: string;
  geometry?: LatLng;
}

export interface ResponseStatus {
  code?: number;
  message?: string;
}

export interface RateInfo {
  limit?: number;
  remaining?: number;
  reset?: number;
}

export interface ResponseTimestamp {
  created_http?: string;
  created_unix?: number;
}

export interface ResponseLicense {
  name?: string;
  url?: string;
}

export interface StayInformed {
  blog?: string;
  twitter?: string;
}

export interface GeocodeResponse {
  documentation?: string;
  licenses?: ResponseLicense[];
  rate?: RateInfo;
  results?: GeocodeResult[];
  status?: ResponseStatus;
  stay_informed?: StayInformed;
  thanks?: string;
  timestamp?: ResponseTimestamp;
  total_results?: number;
}

/**
 * A parsed JSON response, or the raw body when the requested format is not
 * JSON ('xml' and 'map' are plain text documents).
 */
export type GeocodePayload = GeocodeResponse | string;

/** Documented response formats: 'json', 'xml' or 'map'. */
export type ResponseFormat = "json" | "xml" | "map";

export interface GeocodeParams {
  version?: number;
  format?: string;
  q: string;
  key: string;
  abbrv?: boolean;
  address_only?: boolean;
  add_request?: boolean;
  bounds?: string;
  countrycode?: string;
  jsonp?: string;
  language?: string;
  limit?: number;
  min_confidence?: number;
  no_annotations?: boolean;
  no_dedupe?: boolean;
  no_record?: boolean;
  pretty?: boolean;
  proximity?: string;
  roadinfo?: boolean;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/v{version}/{format}", operationId: "geocode" },
];

const DEFAULT_BASE_URL = "https://api.opencagedata.com/geocode";
const PATH_PARAM = /\{([^}]+)\}/g;
const RESPONSE_FORMATS = ["json", "xml", "map"];

type QueryValue = string | number | boolean | undefined;
type ParsedBody = { kind: "json" | "text" | "empty" | "invalid"; value: unknown };

function assertHttpUrl(value: string): URL {
  const url = new URL(value);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(PATH_PARAM, (_match: string, name: string) => {
    const value = values[name];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function buildUrl(baseUrl: string, path: string, query: Record<string, QueryValue>): string {
  const base = assertHttpUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch");
  }
  for (const [name, value] of Object.entries(query)) {
    if (value === undefined || value === "") continue;
    url.searchParams.set(name, typeof value === "string" ? value : String(value));
  }
  return url.toString();
}

function sanitizeHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function parseBody(text: string, contentType: string): ParsedBody {
  if (text.length === 0) return { kind: "empty", value: undefined };
  try {
    return { kind: "json", value: JSON.parse(text) };
  } catch {
    const wrapped = /^[\w$.]+\(([\s\S]*)\)\s*;?\s*$/.exec(text);
    const inner = wrapped?.[1];
    if (inner !== undefined) {
      try {
        return { kind: "json", value: JSON.parse(inner) };
      } catch {
        return { kind: "invalid", value: text };
      }
    }
    if (contentType.includes("json")) {
      return { kind: "invalid", value: text };
    }
    return { kind: "text", value: text };
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function checkVersion(version: number): string {
  if (!Number.isInteger(version) || version < 1) {
    throw new Error("version must be a positive integer");
  }
  return String(version);
}

function checkFormat(format: string): string {
  if (!RESPONSE_FORMATS.includes(format)) {
    throw new Error(`format must be one of: ${RESPONSE_FORMATS.join(", ")}`);
  }
  return format;
}

export class OpenCageClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(path: string, query: Record<string, QueryValue>): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    for (let attempt = 0; ; attempt++) {
      const headers = new Headers();
      for (const [name, value] of Object.entries(this.headers)) {
        headers.set(name, sanitizeHeader(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method: "GET", headers, signal: controller.signal });
        const body = parseBody(await response.text(), response.headers.get("Content-Type") ?? "");
        if (response.ok) {
          if (body.kind === "invalid") {
            throw new ApiError(`Malformed JSON response (${response.status})`, response.status, body.value);
          }
          return body.value as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, body.value);
      } catch (error) {
        if (error instanceof ApiError && !(error.status >= 500 || error.status === 429)) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await delay(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
      }
    }
  }

  /** Geocode a query or reverse geocode a lat,lng pair (GET /v{version}/{format}). */
  async geocode(params: GeocodeParams): Promise<GeocodePayload> {
    if (!params.key) {
      throw new Error("key is required");
    }
    if (!params.q) {
      throw new Error("q is required");
    }
    const version = checkVersion(params.version ?? 1);
    const format = checkFormat(params.format ?? "json");
    const path = fillPath("/v{version}/{format}", { version, format });
    return this.request<GeocodePayload>(path, {
      q: params.q,
      key: params.key,
      abbrv: params.abbrv,
      address_only: params.address_only,
      add_request: params.add_request,
      bounds: params.bounds,
      countrycode: params.countrycode,
      jsonp: params.jsonp,
      language: params.language,
      limit: params.limit,
      min_confidence: params.min_confidence,
      no_annotations: params.no_annotations,
      no_dedupe: params.no_dedupe,
      no_record: params.no_record,
      pretty: params.pretty,
      proximity: params.proximity,
      roadinfo: params.roadinfo,
    });
  }
}

export function createClient(options: ClientOptions = {}): OpenCageClient {
  return new OpenCageClient(options);
}
