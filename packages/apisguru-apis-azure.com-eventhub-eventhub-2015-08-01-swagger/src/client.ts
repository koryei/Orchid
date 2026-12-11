/**
 * Zero-dependency TypeScript SDK for the Azure Event Hubs management plane.
 *
 * Every operation is described once in {@link ROUTES}; the client exposes one
 * lazily installed method per operation plus a generic `call` dispatcher, so
 * the bundle stays tiny while endpoint parity stays complete. Only Web
 * Standards are used at runtime: `fetch`, `URL`, `Headers`, `AbortController`.
 */
import { ROUTE_BY_ID, SDK_ENDPOINTS, methodName } from "./endpoints";
import type {
  ClientOptions,
  FetchLike,
  OperationMethods,
  QueryValue,
  RequestOptions,
} from "./types";

export * from "./types";
export { SDK_ENDPOINTS, ROUTES, ROUTE_BY_ID, methodName } from "./endpoints";

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2015-08-01";
const MAX_BYTES = 4_194_304;
const MAX_DEPTH = 64;
const PARAM = /\{([^}]+)\}/g;
const RETRYABLE = new Set<number>([429, 502, 503, 504]);
const METHODS = new Set<string>(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"]);
const FORBIDDEN_HEADERS = new Set<string>([
  "host",
  "content-length",
  "connection",
  "transfer-encoding",
  "upgrade",
  "expect",
  "proxy-authorization",
]);
const POLLUTION_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const SECRETS: readonly RegExp[] = [
  /(bearer\s+)[^\s,;"']+/gi,
  /(authorization["'\s]*[:=]\s*["']?)[^"',;\s]+/gi,
  /(sharedaccesskey=)[^&;\s]+/gi,
  /("(?:primary|secondary)(?:Key|ConnectionString)"\s*:\s*")[^"]*/gi,
];

/** Remove credentials from free-form text before it reaches an error or a log. */
export function redact(text: string): string {
  let out = text;
  for (const pattern of SECRETS) {
    out = out.replace(pattern, "$1[redacted]");
  }
  return out;
}

function redactBody(body: unknown): unknown {
  if (body === undefined) {
    return undefined;
  }
  const text = typeof body === "string" ? body : JSON.stringify(body);
  const redacted = redact(text);
  try {
    return parseJson(redacted);
  } catch {
    return redacted;
  }
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redact(String(message)));
    this.name = "ApiError";
    this.status = status;
    this.body = redactBody(body);
  }
}

function headerValue(value: string, label: string): string {
  if (/[\r\n\0]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in header value: ${label}`);
  }
  return value;
}

function headerName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${redact(name)}`);
  }
  if (FORBIDDEN_HEADERS.has(name.toLowerCase())) {
    throw new Error(`Forbidden header: ${name}`);
  }
  return name;
}

/**
 * Normalise a path parameter and reject traversal, separators and control
 * characters (including percent-encoded and double-encoded forms).
 */
function segment(value: unknown, label: string): string {
  const raw =
    typeof value === "string" ? value : value === undefined || value === null ? "" : String(value);
  if (raw.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  let decoded = raw;
  for (let round = 0; round < 3; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      break;
    }
    if (next === decoded) {
      break;
    }
    decoded = next;
  }
  if (
    decoded.includes("..") ||
    decoded.includes("/") ||
    decoded.includes("\\") ||
    /[\u0000-\u001f\u007f]/.test(decoded)
  ) {
    throw new Error(`Unsafe path parameter: ${label}`);
  }
  return encodeURIComponent(raw);
}

function queryKey(key: string): string {
  if (POLLUTION_KEYS.has(key)) {
    throw new Error(`Forbidden query parameter: ${key}`);
  }
  if (/[\r\n\0]/.test(key)) {
    throw new Error("Invalid CRLF sequence in query parameter name");
  }
  return key;
}

function assertShallow(value: unknown, label: string): void {
  const stack: { value: unknown; depth: number }[] = [{ value, depth: 0 }];
  while (stack.length > 0) {
    const item = stack.pop();
    if (!item) {
      break;
    }
    if (item.depth > MAX_DEPTH) {
      throw new Error(`${label} nesting exceeds ${MAX_DEPTH} levels`);
    }
    const current = item.value;
    if (Array.isArray(current)) {
      for (const entry of current) {
        stack.push({ value: entry, depth: item.depth + 1 });
      }
    } else if (current !== null && typeof current === "object") {
      for (const entry of Object.values(current)) {
        stack.push({ value: entry, depth: item.depth + 1 });
      }
    }
  }
}

/** JSON reviver that drops prototype-polluting keys. */
function dropPolluting(key: string, value: unknown): unknown {
  return POLLUTION_KEYS.has(key) ? undefined : value;
}

function parseJson(text: string): unknown {
  return JSON.parse(text, dropPolluting);
}

/** Serialise a request body without prototype-polluting keys or deep nesting. */
function serialize(body: unknown): string {
  assertShallow(body, "Request body");
  const text = JSON.stringify(body);
  if (text === undefined) {
    return "null";
  }
  return JSON.stringify(parseJson(text));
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
    return parseJson(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, redact(text));
    }
    return redact(text);
  }
}

/**
 * Client for the Azure Event Hubs management plane.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const namespaces = await client.call("Namespaces_ListBySubscription", { subscriptionId: sub });
 */
class OrchidClientBase {
  readonly baseUrl: string;
  private readonly origin: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxResponseBytes: number;
  private readonly fetchFn: FetchLike;
  private tokenRefresh: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    const base = (options.baseUrl ?? BASE_URL).replace(/\/+$/, "");
    const parsed = new URL(base);
    if (parsed.username !== "" || parsed.password !== "") {
      throw new Error("Credentials in base URL are not allowed");
    }
    this.baseUrl = base;
    this.origin = parsed.origin;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.accessToken = options.accessToken;
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    for (const [name, value] of Object.entries(this.headers)) {
      headerName(name);
      headerValue(value, name);
    }
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxResponseBytes = options.maxResponseBytes ?? MAX_BYTES;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const bag = this as unknown as Record<string, unknown>;
    for (const endpoint of SDK_ENDPOINTS) {
      bag[methodName(endpoint.operationId)] = (
        input: Record<string, unknown> = {},
        callOptions: RequestOptions = {}
      ): Promise<unknown> => this.call(endpoint.operationId, input, callOptions);
    }
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * Rejects protocol downgrades, host/origin overrides, userinfo, backslash
   * normalisation tricks and traversal segments so a hostile path parameter
   * can never redirect a request to another host.
   */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (/[\r\n\0]/.test(path) || path.includes("\\") || path.includes("//")) {
      throw new Error("Invalid endpoint path (SSRF blocked)");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    for (const part of relative.split("/")) {
      const lower = part.toLowerCase();
      if (lower === "." || lower === ".." || lower.includes("%2e") || lower.includes("%2f")) {
        throw new Error("Path traversal segment rejected");
      }
    }
    const url = new URL(`${this.baseUrl}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("Credentials in URL are not allowed");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(queryKey(key), String(value));
      }
    }
    return url;
  }

  /**
   * Dispatch one OpenAPI operation by id. Path placeholders are filled from
   * `input`, `input.body` becomes the JSON payload and `input.apiVersion`
   * overrides the default `api-version` query parameter.
   */
  async call<T>(
    operationId: string,
    input: Record<string, unknown> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const endpoint = ROUTE_BY_ID.get(operationId);
    if (endpoint === undefined) {
      throw new Error(`Unknown operation: ${redact(operationId)}`);
    }
    const path = endpoint.path.replace(PARAM, (_match, name: string) => segment(input[name], name));
    const version = input.apiVersion;
    return this.request<T>(
      endpoint.method,
      path,
      { "api-version": typeof version === "string" ? version : this.apiVersion },
      input.body,
      options
    );
  }

  /**
   * Resolve the bearer token. Concurrent callers share one in-flight refresh
   * promise so a rotating OAuth token is fetched exactly once per race.
   */
  private bearerToken(): Promise<string | undefined> | string | undefined {
    if (this.tokenProvider === undefined) {
      return this.accessToken;
    }
    if (this.tokenRefresh === null) {
      this.tokenRefresh = this.tokenProvider().finally(() => {
        this.tokenRefresh = null;
      });
    }
    return this.tokenRefresh;
  }

  private async readCapped(response: Response): Promise<string> {
    const declared = response.headers.get("Content-Length");
    if (declared !== null && Number(declared) > this.maxResponseBytes) {
      throw new ApiError("Response body exceeds size limit", response.status, undefined);
    }
    if (response.body === null) {
      return "";
    }
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      if (value) {
        total += value.byteLength;
        if (total > this.maxResponseBytes) {
          await reader.cancel();
          throw new ApiError("Response body exceeds size limit", response.status, undefined);
        }
        chunks.push(value);
      }
    }
    const merged = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return new TextDecoder().decode(merged);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const verb = method.toUpperCase();
    if (!METHODS.has(verb)) {
      throw new Error(`Unsupported HTTP method: ${redact(method)}`);
    }
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : serialize(body);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(headerName(key), headerValue(value, key));
        }
        headers.set("Accept", "application/json");
        const token = await this.bearerToken();
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${headerValue(token, "authorization")}`);
        }
        const init: RequestInit = { method: verb, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await this.readCapped(response), response.ok, response.status);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${verb} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Constructor shape of {@link OrchidClient}, usable with `new`. */
interface OrchidClientCtor {
  new (options?: ClientOptions): OrchidClient;
}

/** Client instance type: the base client plus one typed method per operation. */
export type OrchidClient = OrchidClientBase & OperationMethods;

/**
 * Typed client for the Azure Event Hubs management plane. One method per
 * OpenAPI operation is installed from the route table at construction time.
 */
export const OrchidClient: OrchidClientCtor = OrchidClientBase as unknown as OrchidClientCtor;

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClientBase(options) as unknown as OrchidClient;
}
