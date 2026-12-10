/**
 * Zero-dependency TypeScript SDK for the Fun Generators UUID Generation API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface UuidEntry {
  uuid?: string;
  version?: number;
  is_valid?: boolean;
}

export interface UuidCopyright {
  year?: string;
  url?: string;
}

export interface UuidContents {
  uuid?: UuidEntry[];
  copyright?: UuidCopyright;
}

export interface UuidSuccess {
  total?: number;
}

export interface UuidResponse {
  success?: UuidSuccess;
  contents?: UuidContents;
}

export interface UuidErrorDetail {
  code?: number;
  message?: string;
}

export interface UuidErrorResponse {
  error?: UuidErrorDetail;
}

export interface GenerateParams {
  count?: number;
}

export interface VersionedGenerateParams extends GenerateParams {
  version: number;
  type?: string;
  text?: string;
}

export interface ParseParams {
  uuidstr: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  apiKey?: string;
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

export const DEFAULT_BASE_URL = "https://api.fungenerators.com";

export const API_KEY_HEADER = "X-Fungenerators-Api-Secret";

export const UUID_TYPES = ["dns", "url", "oid", "x500", "nil"] as const;

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: "/uuid",
    operationId: "get_uuid_uuid_get",
  },
  {
    method: "POST",
    path: "/uuid",
    operationId: "parse_uuid_uuid_post",
  },
  {
    method: "GET",
    path: "/uuid/version/{version}",
    operationId: "get_uuid_by_version_uuid_version__version__get",
  },
];

export function assertCount(count: number | undefined): number | undefined {
  if (count === undefined) return undefined;
  if (typeof count !== "number" || !Number.isInteger(count)) {
    throw new Error("count must be an integer");
  }
  if (count < 1 || count > 100) {
    throw new Error("count must be between 1 and 100");
  }
  return count;
}

export function assertVersion(version: number): number {
  if (typeof version !== "number" || !Number.isInteger(version)) {
    throw new Error("version must be an integer");
  }
  if (version < 0 || version > 5) {
    throw new Error("version must be between 0 and 5");
  }
  return version;
}

export function assertUuidString(uuidstr: string): string {
  if (typeof uuidstr !== "string" || uuidstr.trim().length === 0) {
    throw new Error("uuidstr must be a non-empty string");
  }
  return uuidstr;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

export class UuidClient {
  private readonly apiKey: string | undefined;
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.apiKey = options.apiKey;
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | undefined>
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    const apiKey = this.apiKey;
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      headers.set("accept", "application/json");
      if (method !== "GET" && method !== "HEAD") {
        headers.set("content-type", "application/json");
      }
      if (apiKey !== undefined && apiKey !== "") {
        headers.set(API_KEY_HEADER, sanitizeHeaderValue(apiKey));
      }
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (isRetryableStatus(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait =
            retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Generate random UUIDs (GET /uuid). */
  async generateUuid(params: GenerateParams = {}): Promise<UuidResponse> {
    const count = assertCount(params.count);
    return this.request<UuidResponse>("GET", "/uuid", {
      count: count === undefined ? undefined : String(count),
    });
  }

  /** Parse a UUID string, returning validity and version details (POST /uuid). */
  async parseUuid(params: ParseParams): Promise<UuidResponse> {
    const uuidstr = assertUuidString(params.uuidstr);
    return this.request<UuidResponse>("POST", "/uuid", { uuidstr });
  }

  /** Generate UUIDs of a specific spec version (GET /uuid/version/{version}). */
  async generateUuidByVersion(params: VersionedGenerateParams): Promise<UuidResponse> {
    const version = assertVersion(params.version);
    const count = assertCount(params.count);
    return this.request<UuidResponse>("GET", `/uuid/version/${version}`, {
      count: count === undefined ? undefined : String(count),
      type: params.type,
      text: params.text,
    });
  }
}

export function createClient(options: ClientOptions = {}): UuidClient {
  return new UuidClient(options);
}
