/**
 * Zero-dependency TypeScript SDK for the remove.bg Background Removal API.
 * Uses only Web Standards: fetch, URL, Headers, FormData, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface ApiErrorItem {
  readonly code?: string;
  readonly title?: string;
  readonly detail?: string;
}

export interface ApiErrorBody {
  readonly errors?: readonly ApiErrorItem[];
}

export interface AccountApiLimits {
  readonly free_calls?: number;
  readonly sizes?: string;
}

export interface AccountCredits {
  readonly enterprise?: number;
  readonly payg?: number;
  readonly subscription?: number;
  readonly total?: number;
}

export interface AccountAttributes {
  readonly api?: AccountApiLimits;
  readonly credits?: AccountCredits;
}

export interface AccountInfo {
  readonly data?: { readonly attributes?: AccountAttributes };
}

export interface ImprovementProgramResponse {
  readonly id?: string;
}

export interface RemoveBgData {
  readonly result_b64?: string;
  readonly foreground_top?: number;
  readonly foreground_left?: number;
  readonly foreground_width?: number;
  readonly foreground_height?: number;
}

export interface RemoveBgJsonResponse {
  readonly data?: RemoveBgData;
}

export interface RemoveBgResultHeaders {
  readonly creditsCharged?: number;
  readonly width?: number;
  readonly height?: number;
  readonly foregroundTop?: number;
  readonly foregroundLeft?: number;
  readonly foregroundWidth?: number;
  readonly foregroundHeight?: number;
  readonly type?: string;
}

export interface JsonResult<T> {
  readonly kind: "json";
  readonly value: T;
  readonly headers: RemoveBgResultHeaders;
}

export interface BinaryResult {
  readonly kind: "image";
  readonly contentType: string;
  readonly bytes: Uint8Array;
  readonly headers: RemoveBgResultHeaders;
}

export type RemoveBgResult = JsonResult<RemoveBgJsonResponse> | BinaryResult;

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  apiKey?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

export interface ImproveImageParams {
  imageUrl?: string;
  imageFile?: Blob;
  imageFileB64?: string;
  imageFilename?: string;
  tag?: string;
  contentType?: "application/json" | "multipart/form-data" | "application/x-www-form-urlencoded";
}

export interface RemoveBackgroundParams {
  imageUrl?: string;
  imageFile?: Blob;
  imageFileB64?: string;
  bgColor?: string;
  bgImageUrl?: string;
  bgImageFile?: Blob;
  size?: "preview" | "full" | "auto" | "medium" | "hd" | "4k" | "small" | "regular";
  format?: "auto" | "png" | "jpg" | "zip";
  channels?: "rgba" | "alpha";
  type?: "auto" | "person" | "product" | "car";
  typeLevel?: "none" | "1" | "2" | "latest" | 1 | 2;
  crop?: boolean;
  cropMargin?: string;
  scale?: string;
  position?: string;
  roi?: string;
  addShadow?: boolean;
  semitransparency?: boolean;
  contentType?: "application/json" | "multipart/form-data" | "application/x-www-form-urlencoded";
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
  { method: "GET", path: "/account", operationId: "getAccount" },
  { method: "POST", path: "/improve", operationId: "improveImage" },
  { method: "POST", path: "/removebg", operationId: "removeBackground" },
];

const DEFAULT_BASE_URL = "https://api.remove.bg/v1.0";

type Scalar = string | number | boolean | undefined;

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, Scalar>): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) {
      url.searchParams.set(key, String(value));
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

function appendField(form: FormData, key: string, value: Scalar | Blob): void {
  if (value === undefined) return;
  if (value instanceof Blob) {
    form.append(key, value);
  } else {
    form.append(key, String(value));
  }
}

function compact(record: Record<string, Scalar | Blob>): Record<string, Scalar | Blob> {
  const out: Record<string, Scalar | Blob> = {};
  for (const [key, value] of Object.entries(record)) {
    if (value !== undefined) out[key] = value;
  }
  return out;
}

function toJsonBody(fields: Record<string, Scalar | Blob>): Record<string, Scalar> {
  const out: Record<string, Scalar> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (value instanceof Blob) continue;
    out[key] = value;
  }
  return out;
}

function toUrlEncodedBody(fields: Record<string, Scalar | Blob>): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(fields)) {
    if (value instanceof Blob || value === undefined) continue;
    params.set(key, String(value));
  }
  return params;
}

function toMultipartBody(fields: Record<string, Scalar | Blob>): FormData {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    appendField(form, key, value);
  }
  return form;
}

function readResultHeaders(headers: Headers): RemoveBgResultHeaders {
  const num = (name: string): number | undefined => {
    const raw = headers.get(name);
    if (raw === null || raw === "") return undefined;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : undefined;
  };
  const type = headers.get("X-Type");
  return {
    creditsCharged: num("X-Credits-Charged"),
    width: num("X-Width"),
    height: num("X-Height"),
    foregroundTop: num("X-Foreground-Top"),
    foregroundLeft: num("X-Foreground-Left"),
    foregroundWidth: num("X-Foreground-Width"),
    foregroundHeight: num("X-Foreground-Height"),
    ...(type === null ? {} : { type }),
  };
}

interface RequestOptions {
  query?: Record<string, Scalar>;
  fields?: Record<string, Scalar | Blob>;
  contentType?: "application/json" | "multipart/form-data" | "application/x-www-form-urlencoded";
  accept?: string;
}

export class RemoveBgClient {
  private readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  private async send(method: string, path: string, options: RequestOptions): Promise<Response> {
    const url = buildUrl(this.baseUrl, path, options.query ?? {});
    const fields = options.fields;
    let body: BodyInit | undefined;
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    if (this.apiKey !== undefined && this.apiKey !== "") {
      headers.set("X-API-Key", sanitizeHeaderValue(this.apiKey));
    }
    if (options.accept !== undefined) {
      headers.set("Accept", sanitizeHeaderValue(options.accept));
    }
    if (fields !== undefined) {
      const contentType = options.contentType ?? "multipart/form-data";
      if (contentType === "application/json") {
        headers.set("Content-Type", "application/json");
        body = JSON.stringify(toJsonBody(fields));
      } else if (contentType === "application/x-www-form-urlencoded") {
        headers.set("Content-Type", "application/x-www-form-urlencoded");
        body = toUrlEncodedBody(fields).toString();
      } else {
        body = toMultipartBody(fields);
      }
    }

    let lastError: unknown = new Error("Request failed");
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        if (response.ok) {
          return response;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        const text = await response.text();
        let parsed: unknown = text;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            parsed = text;
          }
        }
        const error = new ApiError(`HTTP ${response.status}`, response.status, parsed);
        if (retryable && attempt < this.maxRetries) {
          lastError = error;
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw error;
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

  private async sendJson<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const response = await this.send(method, path, { ...options, accept: "application/json" });
    const text = await response.text();
    if (text.length === 0) return {} as T;
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
    }
  }

  /** Fetch credit balance and free API calls. (GET /account) */
  async getAccount(): Promise<AccountInfo> {
    return this.sendJson<AccountInfo>("GET", "/account");
  }

  /** Submit an image to the remove.bg Improvement program. (POST /improve) */
  async improveImage(params: ImproveImageParams): Promise<ImprovementProgramResponse> {
    const fields = compact({
      image_url: params.imageUrl,
      image_file: params.imageFile,
      image_file_b64: params.imageFileB64,
      image_filename: params.imageFilename,
      tag: params.tag,
    });
    return this.sendJson<ImprovementProgramResponse>("POST", "/improve", {
      fields,
      contentType: params.contentType,
    });
  }

  /** Remove the background of an image. (POST /removebg) */
  async removeBackground(params: RemoveBackgroundParams): Promise<RemoveBgResult> {
    const fields = compact({
      image_url: params.imageUrl,
      image_file: params.imageFile,
      image_file_b64: params.imageFileB64,
      bg_color: params.bgColor,
      bg_image_url: params.bgImageUrl,
      bg_image_file: params.bgImageFile,
      size: params.size,
      format: params.format,
      channels: params.channels,
      type: params.type,
      type_level: params.typeLevel === undefined ? undefined : String(params.typeLevel),
      crop: params.crop,
      crop_margin: params.cropMargin,
      scale: params.scale,
      position: params.position,
      roi: params.roi,
      add_shadow: params.addShadow,
      semitransparency: params.semitransparency,
    });
    const response = await this.send("POST", "/removebg", {
      fields,
      contentType: params.contentType,
      accept: "*/*",
    });
    const headers = readResultHeaders(response.headers);
    const contentType = response.headers.get("Content-Type") ?? "";
    if (contentType.includes("json")) {
      const text = await response.text();
      if (text.length === 0) {
        return { kind: "json", value: {}, headers };
      }
      try {
        return { kind: "json", value: JSON.parse(text) as RemoveBgJsonResponse, headers };
      } catch {
        throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
      }
    }
    const buffer = await response.arrayBuffer();
    return {
      kind: "image",
      contentType,
      bytes: new Uint8Array(buffer),
      headers,
    };
  }
}

export function createClient(options: ClientOptions = {}): RemoveBgClient {
  return new RemoveBgClient(options);
}
