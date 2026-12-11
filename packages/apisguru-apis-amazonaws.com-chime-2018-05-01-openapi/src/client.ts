import { ENDPOINT_ROWS } from "./endpoints";

/** One OpenAPI operation exposed by the SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Every OpenAPI operation of the Amazon Chime API, in spec order. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

const BY_OPERATION: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

/** Looks up one operation by its OpenAPI operation id. */
export function findEndpoint(operationId: string): EndpointSpec | undefined {
  return BY_OPERATION.get(operationId);
}

/** Path placeholders of an endpoint, e.g. `["accountId", "userId"]`. */
export function endpointPathParams(endpoint: EndpointSpec): readonly string[] {
  const names: string[] = [];
  for (const match of endpoint.path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Constructor options for {@link ChimeClient}. */
export interface ChimeSdkConfig {
  baseUrl: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
  accessKeyId?: string;
  sessionToken?: string;
}

/** Per-call options. */
export interface CallOptions {
  path?: Readonly<Record<string, string | number>>;
  query?: Readonly<Record<string, string | number | boolean | undefined>>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export const DEFAULT_CHIME_BASE_URL = "https://service.chime.aws.amazon.com";

const PATH_PARAM = /\{([^}]+)\}/g;
const RETRYABLE: ReadonlySet<number> = new Set([429, 500, 502, 503, 504]);

/** Rejects CRLF injection in header values. */
export function sanitizeHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Expands `{name}` placeholders, rejecting traversal and separators. */
export function expandPath(template: string, params: Readonly<Record<string, string | number>>): string {
  return template.replace(PATH_PARAM, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    const raw = String(value);
    if (raw.length === 0 || raw === "." || raw === ".." || raw.includes("/") || raw.includes("\\")) {
      throw new Error(`Invalid path parameter: ${name}`);
    }
    return encodeURIComponent(raw);
  });
}

/** Appends query parameters before any fragment, dropping empty values. */
export function appendQuery(
  path: string,
  query: Readonly<Record<string, string | number | boolean | undefined>> = {}
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === "") {
      continue;
    }
    search.append(key, String(value));
  }
  const qs = search.toString();
  if (qs.length === 0) {
    return path;
  }
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const separator = head.includes("?") ? "&" : "?";
  return `${head}${separator}${qs}${tail}`;
}

/** Joins the base URL with an endpoint path, refusing foreign origins (SSRF). */
export function buildUrl(baseUrl: string, path: string): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  return url;
}

/** Bounded backoff honouring a `Retry-After` header. */
export function retryDelay(retryAfter: string | null, attempt: number, baseDelayMs: number): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Decodes a JSON body, preserving non-JSON payloads as text. */
export function decodeBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Error carrying the HTTP status and the decoded response body. */
export class ChimeApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ChimeApiError";
    this.status = status;
    this.body = body;
  }
}

/**
 * Zero-dependency Amazon Chime SDK client built on `fetch`, `URL`, `Headers`
 * and `AbortController`.
 */
export class ChimeClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly accessKeyId: string | undefined;
  private readonly sessionToken: string | undefined;

  constructor(config: ChimeSdkConfig) {
    this.baseUrl = config.baseUrl.endsWith("/") ? config.baseUrl.slice(0, -1) : config.baseUrl;
    this.headers = config.headers ?? {};
    this.timeoutMs = config.timeoutMs ?? 30_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;
    this.fetchFn = config.fetch ?? globalThis.fetch;
    this.accessKeyId = config.accessKeyId;
    this.sessionToken = config.sessionToken;
  }

  /** Executes an operation by its OpenAPI operation id. */
  async call(operationId: string, options: CallOptions = {}): Promise<unknown> {
    const endpoint = findEndpoint(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request(endpoint.method, endpoint.path, options);
  }

  /** Executes a request against a method + path template pair. */
  async request(method: string, pathTemplate: string, options: CallOptions = {}): Promise<unknown> {
    const expanded = expandPath(pathTemplate, options.path ?? {});
    const withQuery = appendQuery(expanded, options.query);
    const url = buildUrl(this.baseUrl, withQuery);
    const upperMethod = method.toUpperCase();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => {
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => {
        controller.abort();
      };
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...(options.headers ?? {}) })) {
          headers.set(key, sanitizeHeader(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessKeyId) {
          headers.set("X-Amz-Access-Key-Id", sanitizeHeader(this.accessKeyId));
        }
        if (this.sessionToken) {
          headers.set("X-Amz-Security-Token", sanitizeHeader(this.sessionToken));
        }
        const init: RequestInit = { method: upperMethod, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const data = decodeBody(text);
        if (response.ok) {
          return data;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await delay(retryDelay(response.headers.get("Retry-After"), attempt, this.baseDelayMs));
          continue;
        }
        throw new ChimeApiError(`HTTP ${response.status} for ${upperMethod} ${withQuery}`, response.status, data);
      } catch (error) {
        if (error instanceof ChimeApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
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
    throw new Error(`Request failed: ${upperMethod} ${withQuery}`);
  }
}

/** Operation ids available on the client. */
export const CHIME_OPERATION_IDS: readonly string[] = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
