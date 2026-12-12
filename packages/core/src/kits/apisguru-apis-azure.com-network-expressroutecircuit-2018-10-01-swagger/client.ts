/**
 * Table-driven client for the Azure ExpressRoute circuit API.
 *
 * One generic request engine serves every operation: the path template is
 * expanded with hardened, URL-encoded segments, the `api-version` query
 * parameter and bearer token are added, and throttled or transient responses
 * are retried with `Retry-After`-aware backoff.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { EXPRESS_ROUTE_ENDPOINTS, EXPRESS_ROUTE_ROWS, pathParamNames, rowHasBody } from "./endpoints";
import type {
  ClientOptions,
  EndpointSpec,
  ExpressRouteMethods,
  ExpressRouteRow,
  FetchLike,
  QueryValue,
  RequestOptions,
} from "./types";

/** Default API root of the OpenAPI document. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Default `api-version` of the OpenAPI document. */
export const DEFAULT_API_VERSION = "2018-10-01";

/** Statuses worth retrying: throttling plus transient server failures. */
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);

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

/** Rejects header values carrying CRLF, which would split the header block. */
function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Promise-based delay used between retry attempts. */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Bounded backoff honouring a `Retry-After` header. */
function backoffDelay(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Encodes one path segment, rejecting traversal and empty values. */
function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

/** Expands every `{name}` placeholder of a template with encoded values. */
export function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
  });
  return filled.replace(/\/{2,}/g, "/");
}

/** Decodes a response body, rejecting malformed JSON on a successful status. */
function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

/** Positional arguments of one table-driven SDK method. */
type Args = readonly unknown[];

/**
 * Typed client for the Azure ExpressRoute circuit management API.
 *
 * Every row of the operation table is installed as a method (see
 * {@link ExpressRouteMethods}), so the typed surface and the MCP tool
 * catalogue share one source of truth.
 *
 * @example
 * const client = new ExpressRouteCircuitClient({ token: process.env.AZURE_TOKEN });
 * const circuits = await client.listExpressRouteCircuits("subid", "rg1");
 */
export class ExpressRouteCircuitClient extends class {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Endpoint manifest served by this client (100% of the OpenAPI document). */
  get endpoints(): readonly EndpointSpec[] {
    return EXPRESS_ROUTE_ENDPOINTS;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Runs one table row with the positional arguments of its method. */
  async dispatch(row: ExpressRouteRow, args: Args): Promise<unknown> {
    const names = pathParamNames(row[1]);
    const params: Record<string, string> = {};
    for (let index = 0; index < names.length; index += 1) {
      params[names[index] ?? ""] = String(args[index] ?? "");
    }
    const body = rowHasBody(row) ? args[names.length] : undefined;
    const candidate = args[names.length + (rowHasBody(row) ? 1 : 0)];
    const options: RequestOptions =
      candidate !== null && typeof candidate === "object" ? (candidate as RequestOptions) : {};
    return this.sendRaw(row[0], fillPath(row[1], params), { body, signal: options.signal });
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<unknown> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, { method, headers, body: bodyText, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffDelay(attempt, this.baseDelayMs, response.headers.get("Retry-After")));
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
} {
  constructor(options: ClientOptions = {}) {
    super(options);
    const self = this as unknown as Record<string, (...args: Args) => Promise<unknown>>;
    for (const row of EXPRESS_ROUTE_ROWS) {
      self[row[3]] = (...args: Args): Promise<unknown> => this.dispatch(row, args);
    }
  }
}

/** Method surface installed from the operation table. */
export interface ExpressRouteCircuitClient extends ExpressRouteMethods {}

/** Convenience factory mirroring `new ExpressRouteCircuitClient(options)`. */
export function createClient(options: ClientOptions = {}): ExpressRouteCircuitClient {
  return new ExpressRouteCircuitClient(options);
}
