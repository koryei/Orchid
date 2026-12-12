/**
 * Table-driven client for the Azure VirtualWAN management API.
 *
 * One generic request engine serves every operation: the route table is the
 * single source of truth for the exported endpoint manifest and for the typed
 * method surface, which is installed on the prototype at load time. Inputs are
 * validated against SSRF, path traversal, prototype pollution, CRLF header
 * injection and unbounded payloads.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { ROUTES, VIRTUAL_WAN_ENDPOINTS, type Row } from "./endpoints";
import type { ApiSurface } from "./api";
import type { ClientOptions, EndpointSpec, FetchLike, QueryValue, RequestOptions } from "./types";

/** Default API root of the OpenAPI document. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Default `api-version` of the OpenAPI document. */
export const DEFAULT_API_VERSION = "2019-04-01";

const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const MAX_RETRIES = 10;
const MAX_DEPTH = 32;
const MAX_RESPONSE_BYTES = 8 * 1024 * 1024;
const MAX_BODY_BYTES = 1024 * 1024;
const MAX_BACKOFF_MS = 2_000;
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const METADATA_HOSTS: ReadonlySet<string> = new Set([
  "169.254.169.254",
  "metadata.google.internal",
  "100.100.100.200",
  "fd00:ec2::254",
]);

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

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

/** Remove bearer tokens and signed-URL secrets from a message before it is surfaced. */
export function redactSecrets(value: string): string {
  return value
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[REDACTED]")
    .replace(/((?:sig|token|key|secret|password|authorization|se)=)[^&\s"']+/gi, "$1[REDACTED]");
}

/** Reject CRLF, NUL and other control characters that enable header injection. */
function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\0]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Walk a value and reject prototype-pollution keys, exotic prototypes and
 * pathological nesting depth before it is serialised or traversed.
 */
export function assertSafePayload(value: unknown, depth = 0): void {
  if (depth > MAX_DEPTH) {
    throw new Error("Payload nesting depth exceeded");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafePayload(item, depth + 1);
    }
    return;
  }
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) {
    throw new Error("Unsafe object prototype in payload");
  }
  for (const key of Object.keys(value)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error(`Prototype pollution key rejected: ${key}`);
    }
    assertSafePayload((value as Record<string, unknown>)[key], depth + 1);
  }
}

/** Fully decode a value (bounded) so encoded traversal cannot slip through. */
function decodeFully(value: string): string {
  let current = value;
  for (let i = 0; i < 3; i += 1) {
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

function encodeSegment(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error(`Control character rejected in path parameter: ${key}`);
  }
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const decoded = decodeFully(value);
  if (/[\\/]/.test(decoded)) {
    throw new Error(`Path separator rejected in path parameter: ${key}`);
  }
  if (decoded === "." || decoded === ".." || /(^|[\\/])\.\.?([\\/]|$)/.test(decoded)) {
    throw new Error("Path traversal segment rejected");
  }
  return encodeURIComponent(value);
}

/** Substitute positional path parameters into a route template. */
export function fillArgs(template: string, values: readonly unknown[]): string {
  let index = 0;
  const filled = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = values[index];
    index += 1;
    if (typeof value !== "string") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
  });
  if (filled.includes("//") || filled.includes("\\")) {
    throw new Error("Malformed request path after parameter substitution");
  }
  return filled;
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
  assertSafePayload(parsed);
  return parsed;
}

/** Signature of one generated operation method. */
type Operation = (this: VirtualWanClient, ...args: unknown[]) => Promise<unknown>;

/**
 * Typed client for the Azure VirtualWAN management API.
 *
 * @example
 * const client = new VirtualWanClient({ token: process.env.AZURE_TOKEN });
 * const hubs = await client.virtualHubsList(subscriptionId);
 */
export class VirtualWanClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private token: string | undefined;
  private readonly refreshToken: ((current: string) => Promise<string>) | undefined;
  private refreshInFlight: Promise<string> | null = null;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  /** Install every table-driven operation on the prototype exactly once. */
  static {
    const proto = VirtualWanClient.prototype as unknown as Record<string, Operation>;
    for (const route of ROUTES) {
      const [name, , template, , flags] = route;
      const arity = (template.match(/\{[^}]+\}/g) ?? []).length;
      const hasBody = flags.includes("b");
      proto[name] = function (this: VirtualWanClient, ...args: unknown[]): Promise<unknown> {
        const body = hasBody ? args[arity] : undefined;
        const options = args[arity + (hasBody ? 1 : 0)] as RequestOptions | undefined;
        const pending = this.req(route, args.slice(0, arity), body, options ?? {});
        return flags.includes("v") ? pending.then(() => undefined) : pending;
      };
    }
  }

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.refreshToken = options.refreshToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = Math.max(options.timeoutMs ?? 15_000, 1);
    this.maxRetries = Math.min(Math.max(options.maxRetries ?? 2, 0), MAX_RETRIES);
    this.baseDelayMs = Math.min(Math.max(options.baseDelayMs ?? 50, 0), MAX_BACKOFF_MS);
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Endpoint manifest served by this client (100% of the OpenAPI document). */
  get endpoints(): readonly EndpointSpec[] {
    return VIRTUAL_WAN_ENDPOINTS;
  }

  /** Build a same-origin URL for a known endpoint path (SSRF hardened). */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (/[\u0000-\u001f\u007f\\]/.test(relative)) {
      throw new Error("Malformed request path rejected");
    }
    if (relative.startsWith("//")) {
      throw new Error("Protocol-relative path rejected (SSRF blocked)");
    }
    if (relative.includes("?") || relative.includes("#")) {
      throw new Error("Query or fragment in request path rejected");
    }
    const baseUrl = new URL(base);
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    if (baseUrl.username !== "" || baseUrl.password !== "") {
      throw new Error("Credentials in base URL rejected");
    }
    if (METADATA_HOSTS.has(baseUrl.hostname.toLowerCase())) {
      throw new Error("Cloud metadata endpoint blocked (SSRF)");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin || url.hostname !== baseUrl.hostname) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (METADATA_HOSTS.has(url.hostname.toLowerCase())) {
      throw new Error("Cloud metadata endpoint blocked (SSRF)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Prototype pollution key rejected: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, sanitizeHeaderValue(String(value)));
      }
    }
    return url;
  }

  /** Refresh the bearer token at most once for a burst of concurrent 401s. */
  private async refreshOnce(stale: string | undefined): Promise<void> {
    const refresh = this.refreshToken;
    if (refresh === undefined || this.token !== stale) {
      return;
    }
    if (this.refreshInFlight === null) {
      this.refreshInFlight = refresh(this.token ?? "").then((next) => {
        this.token = next;
        return next;
      });
    }
    try {
      await this.refreshInFlight;
    } finally {
      this.refreshInFlight = null;
    }
  }

  private async readBody(response: Response): Promise<string> {
    const text = await response.text();
    if (text.length > MAX_RESPONSE_BYTES) {
      throw new ApiError("Response body too large", response.status, undefined);
    }
    return text;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    if (options.body !== undefined) {
      assertSafePayload(options.body);
      const serialised = JSON.stringify(options.body);
      if (serialised.length > MAX_BODY_BYTES) {
        throw new Error("Request body too large");
      }
    }
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      const tokenBefore = this.token;
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          if (!HEADER_NAME.test(key)) {
            throw new Error(`Invalid header name rejected: ${key}`);
          }
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (tokenBefore !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(tokenBefore)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await this.readBody(response);
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
        }
        if (response.status === 401 && this.refreshToken !== undefined && attempt < this.maxRetries) {
          await this.refreshOnce(tokenBefore);
          continue;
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
          await sleep(Math.min(this.baseDelayMs * (attempt + 1), MAX_BACKOFF_MS));
          continue;
        }
        const message = error instanceof Error ? redactSecrets(error.message) : "Request failed";
        throw new Error(message);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(redactSecrets(lastError.message));
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, MAX_BACKOFF_MS);
    }
    return Math.min(this.baseDelayMs * (attempt + 1), MAX_BACKOFF_MS);
  }

  /** Dispatch one table-driven route and decode the JSON response. */
  private async req(route: Row, values: readonly unknown[], body: unknown, options: RequestOptions): Promise<unknown> {
    const result = await this.sendRaw(route[1], fillArgs(route[2], values), { body, signal: options.signal });
    return result.data;
  }
}

/** Typed method surface of {@link VirtualWanClient}. */
export interface VirtualWanClient extends ApiSurface {}

/** Convenience factory mirroring `new VirtualWanClient(options)`. */
export function createClient(options: ClientOptions = {}): VirtualWanClient {
  return new VirtualWanClient(options);
}
