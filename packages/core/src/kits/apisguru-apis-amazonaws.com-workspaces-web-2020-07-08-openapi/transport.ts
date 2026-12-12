import { ApiError } from "./errors";
import type {
  ClientOptions,
  FetchLike,
  PathParam,
  QueryValue,
  RequestOptions,
} from "./types";

/** Per-send options of the generic transport. */
export interface SendOptions {
  readonly pathParams?: Readonly<Record<string, PathParam>>;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: unknown;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
}

/** Default AWS region used when none is configured. */
export const DEFAULT_REGION = "us-east-1";

const RETRYABLE = new Set<number>([429, 500, 502, 503, 504]);
const CTRL = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/;
const UNSAFE = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const SECRETS = /(Authorization|X-Amz-Security-Token|X-Amz-Credential)(\s*[:=]\s*)\S+/gi;
const KEY_ID = /\b(AKIA|ASIA)[A-Z0-9]{12,}\b/g;
const BEARER = /\bBearer\s+[A-Za-z0-9._~+/=-]+/gi;

/** Rejects header values that would split the header block. */
export function headerValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CTRL.test(value)) {
    throw new Error("Bad character in header value");
  }
  return value;
}

/** Rejects header names that are not RFC 7230 tokens. */
export function headerName(name: string): string {
  if (/[\s\r\n]/.test(name) || !HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 32)}`);
  }
  return name;
}

/** Percent-decodes a value repeatedly until it stops changing. */
export function decodeFully(value: string): string {
  let current = value;
  for (let pass = 0; pass < 3; pass += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

/** Encodes one path segment, refusing empty, control and traversal values. */
export function pathSegment(value: PathParam): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (CTRL.test(raw)) {
    throw new Error("Bad character in path parameter");
  }
  if (
    raw.startsWith(".") ||
    raw.includes("..") ||
    raw.includes("\\") ||
    decodeFully(raw).split(/[/\\]/).some((part) => part === "..")
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/** Rebuilds a JSON value as plain data, dropping prototype-polluting keys. */
export function sanitizeBody(value: unknown, depth = 0): unknown {
  if (depth > 16) {
    throw new Error("Request body nesting too deep");
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeBody(item, depth + 1));
  }
  const source = value as Record<string, unknown>;
  const target: Record<string, unknown> = {};
  for (const key of Object.keys(source)) {
    if (!UNSAFE.has(key)) {
      target[key] = sanitizeBody(source[key], depth + 1);
    }
  }
  return target;
}

/** Masks credentials that could leak through an error message. */
export function redactSecrets(text: string): string {
  return text
    .replace(SECRETS, "$1$2[REDACTED]")
    .replace(KEY_ID, "[REDACTED]")
    .replace(BEARER, "Bearer [REDACTED]");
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

function errorCode(body: unknown): string {
  const record = (body ?? {}) as Record<string, unknown>;
  const value = record.__type ?? record.code ?? record.Code;
  return typeof value === "string" ? value : "";
}

/** Base client holding every hard part of the request path. */
export class HardenedAwsClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly getAuthHeader:
    | (() => string | undefined | Promise<string | undefined>)
    | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private authInFlight: Promise<string | undefined> | null = null;

  constructor(service: string, options: ClientOptions = {}) {
    this.region = options.region ?? DEFAULT_REGION;
    this.baseUrl = options.baseUrl ?? `https://${service}.${this.region}.amazonaws.com`;
    this.headers = options.headers ?? {};
    this.getAuthHeader = options.getAuthHeader;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Builds a same-origin URL for a known endpoint path. */
  buildUrl(
    pathTemplate: string,
    pathParams: Readonly<Record<string, PathParam>> = {},
    query: Readonly<Record<string, QueryValue>> = {}
  ): URL {
    const origin = new URL(this.baseUrl);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    if (origin.username || origin.password) {
      throw new Error("Credentials in base URL are not allowed");
    }
    if (/^[a-z][a-z0-9+.-]*:/i.test(pathTemplate) || pathTemplate.startsWith("//")) {
      throw new Error(`Unsafe path template: ${pathTemplate}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return pathSegment(value);
    });
    const hashIndex = resolved.indexOf("#");
    const pathPart = hashIndex >= 0 ? resolved.slice(0, hashIndex) : resolved;
    const hashPart = hashIndex >= 0 ? resolved.slice(hashIndex + 1) : "";
    if (pathPart.includes("\\") || decodeFully(pathPart).split("/").includes("..")) {
      throw new Error(`Unsafe path template: ${pathTemplate}`);
    }
    const url = new URL(origin.origin);
    url.pathname = `${origin.pathname.replace(/\/+$/, "")}${pathPart.startsWith("/") ? pathPart : `/${pathPart}`}`;
    if (hashPart.length > 0) {
      url.hash = hashPart;
    }
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (UNSAFE.has(key)) {
        throw new Error(`Unsafe query parameter name: ${key}`);
      }
      for (const item of Array.isArray(value) ? value.map(String) : [String(value)]) {
        if (CTRL.test(key) || CTRL.test(item)) {
          throw new Error("Bad character in query parameter");
        }
        url.searchParams.append(key, item);
      }
    }
    return url;
  }

  /** Resolves the Authorization header, sharing one refresh between callers. */
  async authHeader(): Promise<string | undefined> {
    if (!this.getAuthHeader) {
      return undefined;
    }
    if (!this.authInFlight) {
      this.authInFlight = Promise.resolve()
        .then(() => this.getAuthHeader?.())
        .finally(() => {
          this.authInFlight = null;
        });
    }
    return this.authInFlight;
  }

  /** Sends one request with timeout, retry and abort forwarding. */
  async send<T>(method: string, path: string, init: SendOptions = {}): Promise<T> {
    const url = this.buildUrl(path, init.pathParams, init.query);
    const payload = init.body === undefined ? undefined : JSON.stringify(sanitizeBody(init.body));
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        const merged: Record<string, string> = { ...this.headers, ...(init.headers ?? {}) };
        for (const key of Object.keys(merged)) {
          if (UNSAFE.has(key)) {
            throw new Error(`Unsafe header name: ${key}`);
          }
          const value = merged[key];
          if (value === undefined) {
            continue;
          }
          headers.set(headerName(key), headerValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const auth = await this.authHeader();
        if (auth) {
          headers.set("Authorization", headerValue(auth));
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const code = errorCode(parsed);
        throw new ApiError(
          redactSecrets(
            `${method} ${path} failed with HTTP ${response.status}${code ? ` (${code})` : ""}`
          ),
          response.status,
          parsed,
          code
        );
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
        init.signal?.removeEventListener("abort", forwardAbort);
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

export type { RequestOptions };
