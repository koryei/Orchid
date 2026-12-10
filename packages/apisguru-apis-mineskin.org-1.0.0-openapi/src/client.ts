/**
 * Zero-dependency TypeScript SDK for the MineSkin API
 * (`apisguru-apis-mineskin.org-1.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `FormData` and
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
  { method: "POST", path: "/generate/upload", operationId: "generateFromUpload" },
  { method: "POST", path: "/generate/url", operationId: "generateFromUrl" },
  { method: "POST", path: "/generate/user", operationId: "generateFromUser" },
  { method: "GET", path: "/get/delay", operationId: "getDelay" },
  { method: "GET", path: "/get/id/{id}", operationId: "getSkinById" },
  { method: "GET", path: "/get/list/{page}", operationId: "listSkins" },
  { method: "GET", path: "/get/uuid/{uuid}", operationId: "getSkinByUuid" },
  { method: "GET", path: "/validate/name/{name}", operationId: "validateName" },
  { method: "GET", path: "/validate/uuid/{uuid}", operationId: "validateUuid" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Visibility of a generated skin: 0 public, 1 private. */
export type SkinVisibility = 0 | 1;

/** Skin variant. */
export type SkinVariant = "classic" | "slim";

/** Shared generation options (all optional). */
export interface GenerateOptions {
  /** Deprecated legacy model selector. */
  readonly model?: "steve" | "slim";
  /** Skin name, at most 20 characters. */
  readonly name?: string;
  /** Skin variant, auto-detected from the image when omitted. */
  readonly variant?: SkinVariant;
  /** 0 for public (default), 1 for private. */
  readonly visibility?: SkinVisibility;
}

/** Texture payload of a generated skin. */
export interface TextureInfo {
  readonly signature?: string;
  readonly url?: string;
  readonly value?: string;
}

/** Skin data block. */
export interface SkinData {
  readonly texture?: TextureInfo;
  readonly uuid?: string;
}

/** Full information about one skin. */
export interface SkinInfo {
  readonly account?: number;
  /** Deprecated numeric account identifier. */
  readonly accountId?: number;
  readonly data: SkinData;
  readonly duration?: number;
  readonly id: number;
  readonly idStr?: string;
  /** Deprecated model name. */
  readonly model: "slim" | "steve" | "unknown";
  readonly name?: string;
  readonly "private"?: boolean;
  readonly server?: string;
  readonly timestamp?: number;
  readonly uuid?: string;
  readonly variant?: SkinVariant;
  readonly views?: number;
}

/** Result of a generation request. */
export interface GeneratedSkin extends SkinInfo {
  readonly duplicate?: boolean;
  readonly nextRequest?: number;
}

/** Compact skin entry used by the paginated listing. */
export interface PartialSkinInfo {
  readonly id: number;
  readonly name: string;
  readonly time: number;
  readonly url: string;
}

/** One page of the skin listing. */
export interface SkinPage {
  readonly amount: number;
  readonly index: number;
  readonly total: number;
}

/** Response of `GET /get/list/{page}`. */
export interface SkinList {
  readonly filter?: string;
  readonly page: SkinPage;
  readonly skins: readonly PartialSkinInfo[];
}

/** Response of `GET /get/delay`. */
export interface DelayInfo {
  readonly delay?: number;
  readonly next?: number;
  readonly nextRelative?: number;
}

/** Response of the validation endpoints. */
export interface UserValidation {
  readonly name?: string;
  readonly uuid?: string;
  readonly valid: boolean;
}

/** Response body returned on errors. */
export interface ErrorResponse {
  readonly error: string;
  readonly errorCode?: string;
}

/** Response body returned when the client is rate limited. */
export interface RateLimitResponse {
  readonly delay?: number;
  readonly error: string;
  readonly nextRequest?: number;
}

/** Constructor options for {@link MineSkinClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://api.mineskin.org`. */
  baseUrl?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Sent as the `User-Agent` header (required by the API). */
  userAgent?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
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

/** File payload accepted by `POST /generate/upload`. */
export type SkinFile = Blob | string;

/** Error thrown for non-2xx responses or malformed payloads. */
export class MineSkinError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly errorCode: string | undefined;

  constructor(message: string, status: number, body: unknown, errorCode?: string) {
    super(message);
    this.name = "MineSkinError";
    this.status = status;
    this.body = body;
    this.errorCode = errorCode;
  }
}

const DEFAULT_BASE_URL = "https://api.mineskin.org";
const DEFAULT_USER_AGENT = "orchid-mineskin-sdk/1.0.0";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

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
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f|%5c/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new MineSkinError("Malformed JSON response", status, text);
    }
    return text;
  }
}

function errorMessage(body: unknown, status: number): { message: string; code: string | undefined } {
  if (body && typeof body === "object") {
    const record = body as Record<string, unknown>;
    const message = typeof record.error === "string" ? record.error : `HTTP ${status}`;
    const code = typeof record.errorCode === "string" ? record.errorCode : undefined;
    return { message, code };
  }
  return { message: `HTTP ${status}`, code: undefined };
}

function appendOptions(target: URLSearchParams | FormData, options: GenerateOptions): void {
  for (const [key, value] of Object.entries(options)) {
    if (value === undefined) {
      continue;
    }
    target.set(key, String(value));
  }
}

/**
 * Typed client for the MineSkin API.
 *
 * @example
 * const client = new MineSkinClient({ apiKey: "public", userAgent: "MyApp/1.0" });
 * const delay = await client.getDelay();
 */
export class MineSkinClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly userAgent: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.userAgent = options.userAgent ?? DEFAULT_USER_AGENT;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams: Record<string, PathValue> = {}): URL {
    const base = new URL(this.baseUrl);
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
    if (this.apiKey !== undefined && this.apiKey.length > 0) {
      url.searchParams.set("key", this.apiKey);
    }
    return url;
  }

  /** `POST /generate/upload` - generate a skin from an uploaded file. */
  async generateFromUpload(
    file: SkinFile,
    options: GenerateOptions & RequestOptions = {}
  ): Promise<GeneratedSkin> {
    let body: BodyInit;
    let contentType: string | undefined;
    if (typeof file === "string") {
      const form = new URLSearchParams();
      form.set("file", file);
      appendOptions(form, options);
      body = form.toString();
      contentType = "application/x-www-form-urlencoded";
    } else {
      const form = new FormData();
      form.set("file", file);
      appendOptions(form, options);
      body = form;
    }
    return this.request<GeneratedSkin>("POST", "/generate/upload", {}, undefined, body, options, contentType);
  }

  /** `POST /generate/url` - generate a skin from an image URL. */
  async generateFromUrl(
    url: string,
    options: GenerateOptions & RequestOptions = {}
  ): Promise<GeneratedSkin> {
    return this.request<GeneratedSkin>(
      "POST",
      "/generate/url",
      {},
      { url, ...options },
      undefined,
      options
    );
  }

  /** `POST /generate/user` - generate a skin from a Minecraft account UUID. */
  async generateFromUser(
    uuid: string,
    options: GenerateOptions & RequestOptions = {}
  ): Promise<GeneratedSkin> {
    return this.request<GeneratedSkin>(
      "POST",
      "/generate/user",
      {},
      { uuid, ...options },
      undefined,
      options
    );
  }

  /** `GET /get/delay` - current delay info for the requesting client. */
  async getDelay(options: RequestOptions = {}): Promise<DelayInfo> {
    return this.request<DelayInfo>("GET", "/get/delay", {}, undefined, undefined, options);
  }

  /** `GET /get/id/{id}` - look up a skin by numeric id (deprecated). */
  async getSkinById(id: number, options: RequestOptions = {}): Promise<SkinInfo> {
    return this.request<SkinInfo>("GET", "/get/id/{id}", { id }, undefined, undefined, options);
  }

  /** `GET /get/list/{page}` - paginated skin listing. */
  async listSkins(page: number, options: RequestOptions = {}): Promise<SkinList> {
    return this.request<SkinList>("GET", "/get/list/{page}", { page }, undefined, undefined, options);
  }

  /** `GET /get/uuid/{uuid}` - look up a skin by UUID. */
  async getSkinByUuid(uuid: string, options: RequestOptions = {}): Promise<SkinInfo> {
    return this.request<SkinInfo>("GET", "/get/uuid/{uuid}", { uuid }, undefined, undefined, options);
  }

  /** `GET /validate/name/{name}` - validate a Minecraft user name. */
  async validateName(name: string, options: RequestOptions = {}): Promise<UserValidation> {
    return this.request<UserValidation>(
      "GET",
      "/validate/name/{name}",
      { name },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /validate/uuid/{uuid}` - validate a Minecraft account UUID. */
  async validateUuid(uuid: string, options: RequestOptions = {}): Promise<UserValidation> {
    return this.request<UserValidation>(
      "GET",
      "/validate/uuid/{uuid}",
      { uuid },
      undefined,
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    jsonBody: Record<string, unknown> | undefined,
    formBody: BodyInit | undefined,
    options: RequestOptions,
    formContentType?: string
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams);
    let body: BodyInit | undefined = formBody;
    let contentType: string | undefined = formContentType;
    if (jsonBody !== undefined) {
      const cleaned: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(jsonBody)) {
        if (value !== undefined) {
          cleaned[key] = value;
        }
      }
      body = JSON.stringify(cleaned);
      contentType = "application/json";
    }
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
        headers.set("User-Agent", sanitizeHeaderValue(this.userAgent));
        headers.set("Accept", "application/json");
        if (contentType !== undefined) {
          headers.set("Content-Type", contentType);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const { message, code } = errorMessage(parsed, response.status);
        throw new MineSkinError(
          `${message} (${method} ${path} -> ${response.status})`,
          response.status,
          parsed,
          code
        );
      } catch (error) {
        if (error instanceof MineSkinError) {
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

/** Convenience factory mirroring `new MineSkinClient(options)`. */
export function createClient(options: ClientOptions = {}): MineSkinClient {
  return new MineSkinClient(options);
}
