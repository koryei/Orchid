/**
 * Zero-dependency TypeScript SDK for the Azure Network Virtual Network Gateway
 * resource provider (`2017-11-01`), built on Web Standards only.
 *
 * Every operation is described once as a short row in `ROWS`; the endpoint
 * manifest, the typed method surface and the runtime dispatcher are all
 * derived from that single table.
 */
import { type OrchidOperations } from "./operations";
import {
  type ClientOptions,
  type EndpointSpec,
  type FetchLike,
  type QueryValue,
  type RequestOptions,
} from "./types";

export * from "./types";
export * from "./operations";

const SUB = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}";
const NET = "/providers/Microsoft.Network";
const TPL = SUB + NET;
const CONN = "/connections/{virtualNetworkGatewayConnectionName}";
const LGW = "/localNetworkGateways/{localNetworkGatewayName}";
const GW = "/virtualNetworkGateways/{virtualNetworkGatewayName}";
/** Argument kind of a row: `0` params only, `1` params + body, `2` peer query, `3` gatewayVip query. */
const BODY = 1;

/** `[operationId, METHOD, path suffix under TPL, argument kind]` */
type Row = readonly [string, string, string, number];

const ROWS: readonly Row[] = [
  ["VirtualNetworkGatewayConnections_List", "GET", "/connections", 0],
  ["VirtualNetworkGatewayConnections_Delete", "DELETE", CONN, 0],
  ["VirtualNetworkGatewayConnections_Get", "GET", CONN, 0],
  ["VirtualNetworkGatewayConnections_UpdateTags", "PATCH", CONN, BODY],
  ["VirtualNetworkGatewayConnections_CreateOrUpdate", "PUT", CONN, BODY],
  ["VirtualNetworkGatewayConnections_GetSharedKey", "GET", CONN + "/sharedkey", 0],
  ["VirtualNetworkGatewayConnections_SetSharedKey", "PUT", CONN + "/sharedkey", BODY],
  ["VirtualNetworkGatewayConnections_ResetSharedKey", "POST", CONN + "/sharedkey/reset", BODY],
  ["VirtualNetworkGateways_VpnDeviceConfigurationScript", "POST", CONN + "/vpndeviceconfigurationscript", BODY],
  ["LocalNetworkGateways_List", "GET", "/localNetworkGateways", 0],
  ["LocalNetworkGateways_Delete", "DELETE", LGW, 0],
  ["LocalNetworkGateways_Get", "GET", LGW, 0],
  ["LocalNetworkGateways_UpdateTags", "PATCH", LGW, BODY],
  ["LocalNetworkGateways_CreateOrUpdate", "PUT", LGW, BODY],
  ["VirtualNetworkGateways_List", "GET", "/virtualNetworkGateways", 0],
  ["VirtualNetworkGateways_Delete", "DELETE", GW, 0],
  ["VirtualNetworkGateways_Get", "GET", GW, 0],
  ["VirtualNetworkGateways_UpdateTags", "PATCH", GW, BODY],
  ["VirtualNetworkGateways_CreateOrUpdate", "PUT", GW, BODY],
  ["VirtualNetworkGateways_ListConnections", "GET", GW + "/connections", 0],
  ["VirtualNetworkGateways_Generatevpnclientpackage", "POST", GW + "/generatevpnclientpackage", BODY],
  ["VirtualNetworkGateways_GenerateVpnProfile", "POST", GW + "/generatevpnprofile", BODY],
  ["VirtualNetworkGateways_GetAdvertisedRoutes", "POST", GW + "/getAdvertisedRoutes", 2],
  ["VirtualNetworkGateways_GetBgpPeerStatus", "POST", GW + "/getBgpPeerStatus", 2],
  ["VirtualNetworkGateways_GetLearnedRoutes", "POST", GW + "/getLearnedRoutes", 0],
  ["VirtualNetworkGateways_GetVpnProfilePackageUrl", "POST", GW + "/getvpnprofilepackageurl", 0],
  ["VirtualNetworkGateways_Reset", "POST", GW + "/reset", 3],
  ["VirtualNetworkGateways_SupportedVpnDevices", "POST", GW + "/supportedvpndevices", 0],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([operationId, method, suffix]) => ({
  method,
  path: TPL + suffix,
  operationId,
}));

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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-11-01";
const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const MAX_DEPTH = 32;
const MAX_BODY_BYTES = 1_048_576;
const MAX_RESPONSE_BYTES = 4_194_304;
const MAX_PARAM_LENGTH = 1_024;
const MAX_QUERY_VALUE_LENGTH = 2_048;
const MAX_RETRY_DELAY_MS = 2_000;
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const FORBIDDEN_HEADERS = new Set(["host", "content-length", "connection", "transfer-encoding", "upgrade"]);
const SENSITIVE_KEY =
  /(authorization|shared_?key|access_?token|refresh_?token|id_?token|client_?secret|password|secret|bearer)/i;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const DOT_SEGMENT = /^(?:\.|%2e){1,2}$/i;

function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character (CRLF) in header value");
  }
  return value;
}

function headerName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  if (FORBIDDEN_HEADERS.has(name.toLowerCase())) {
    throw new Error(`Forbidden header: ${name.toLowerCase()} (origin override blocked)`);
  }
  return name;
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function encodeSegment(value: string, label: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.length > MAX_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${label}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid control character in path parameter: ${label}`);
  }
  if (value.includes("\\")) {
    throw new Error(`Invalid path separator in path parameter: ${label}`);
  }
  const decoded = safeDecode(value);
  if (
    DOT_SEGMENT.test(value) ||
    DOT_SEGMENT.test(decoded) ||
    decoded.split("/").some((segment) => segment === "." || segment === "..")
  ) {
    throw new Error(`Path traversal blocked in path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

function redactText(text: string, secrets: readonly string[]): string {
  let output = text;
  for (const secret of secrets) {
    if (secret.length > 0) {
      output = output.split(secret).join("[REDACTED]");
    }
  }
  return output.replace(/(Bearer\s+)[A-Za-z0-9._\-+/=]+/gi, "$1[REDACTED]");
}

function redactValue(value: unknown, secrets: readonly string[], depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    return "[TRUNCATED]";
  }
  if (typeof value === "string") {
    return redactText(value, secrets);
  }
  if (Array.isArray(value)) {
    return value.map((entry) => redactValue(entry, secrets, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      out[key] = SENSITIVE_KEY.test(key) ? "[REDACTED]" : redactValue(entry, secrets, depth + 1);
    }
    return out;
  }
  return value;
}

function measureDepth(value: unknown): number {
  let max = 0;
  const stack: [unknown, number][] = [[value, 1]];
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current) {
      break;
    }
    const [node, depth] = current;
    if (depth > max) {
      max = depth;
    }
    if (max > MAX_DEPTH) {
      return max;
    }
    const children: unknown[] = Array.isArray(node)
      ? node
      : node !== null && typeof node === "object"
        ? Object.values(node)
        : [];
    for (const entry of children) {
      stack.push([entry, depth + 1]);
    }
  }
  return max;
}

function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeJson(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) {
      throw new Error("Unsupported payload object type");
    }
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (!DANGEROUS_KEYS.has(key)) {
        out[key] = sanitizeJson(entry, depth + 1);
      }
    }
    return out;
  }
  return value;
}

function serializeBody(body: unknown): string {
  const clean = sanitizeJson(body);
  const text = JSON.stringify(clean);
  if (text === undefined) {
    throw new Error("Payload is not serializable");
  }
  if (text.length > MAX_BODY_BYTES) {
    throw new Error("Payload exceeds the maximum request body size");
  }
  if (measureDepth(clean) > MAX_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  return text;
}

function parseBody(text: string, ok: boolean, secrets: readonly string[]): unknown {
  if (text.length > MAX_RESPONSE_BYTES) {
    throw new ApiError("Response body exceeds the maximum allowed size", 0, undefined);
  }
  if (text.length === 0) {
    return undefined;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, redactText(text, secrets));
    }
    return redactText(text, secrets);
  }
  if (measureDepth(parsed) > MAX_DEPTH) {
    throw new ApiError("Response payload nesting too deep", 0, undefined);
  }
  return parsed;
}

function abortError(): Error {
  const aborted = new Error("Request aborted");
  aborted.name = "AbortError";
  return aborted;
}

/** Parse `Retry-After` as delta-seconds, an HTTP-date, or a millisecond hint. */
function parseRetryAfter(raw: string | null): number | null {
  const trimmed = raw?.trim() ?? "";
  if (trimmed.length === 0) {
    return null;
  }
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds)) {
    return seconds > 0 ? seconds * 1000 : null;
  }
  const delta = Date.parse(trimmed) - Date.now();
  return Number.isNaN(delta) || delta <= 0 ? null : delta;
}

/** Abort-aware sleep: rejects with `AbortError` as soon as the signal fires. */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(abortError());
  }
  return new Promise((resolve, reject) => {
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(abortError());
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/** Runtime operation dispatcher, bound per operation by the client constructor. */
type Dispatcher = (params: object, second?: unknown, third?: RequestOptions) => Promise<unknown>;

/** Typed client for the Azure Virtual Network Gateway resource provider. */
export class OrchidClient implements OrchidOperations {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private refreshPromise: Promise<string> | null = null;

  /** Generated dispatcher per operation, typed through `OrchidOperations`. */
  [key: string]: unknown;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    for (const row of ROWS) {
      const name = row[0];
      this[name.charAt(0).toLowerCase() + name.slice(1).replace("_", "")] = this.bind(row);
    }
  }

  /** Bind one table row into a `(params, body?, options?)` dispatcher. */
  private bind([, method, suffix, kind]: Row): Dispatcher {
    return kind === BODY
      ? (params, body, options) => this.ex(method, suffix, kind, params, body, options ?? {})
      : (params, options) =>
          this.ex(method, suffix, kind, params, undefined, (options as RequestOptions | undefined) ?? {});
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseUrl = new URL(base);
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    if (baseUrl.username.length > 0 || baseUrl.password.length > 0) {
      throw new Error("Base URL must not contain credentials");
    }
    if (baseUrl.search.length > 0 || baseUrl.hash.length > 0) {
      throw new Error("Base URL must not contain a query or fragment");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//")) {
      throw new Error("Protocol-relative path blocked (SSRF)");
    }
    if (CONTROL_CHARS.test(relative)) {
      throw new Error("Invalid control character in request path");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username.length > 0 || url.password.length > 0) {
      throw new Error("URL must not contain credentials");
    }
    for (const segment of url.pathname.split("/")) {
      if (segment === "." || segment === "..") {
        throw new Error("Path traversal blocked");
      }
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (DANGEROUS_KEYS.has(key) || value === undefined || value === null || value === "") {
        continue;
      }
      const text = String(value);
      if (text.length > MAX_QUERY_VALUE_LENGTH) {
        throw new Error(`Query parameter too long: ${key}`);
      }
      url.searchParams.set(key, text);
    }
    return url;
  }

  /** One generic operation: resolve the path template, query and body, then dispatch. */
  private async ex<T>(
    method: string,
    suffix: string,
    kind: number,
    params: object,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const values = params as unknown as Record<string, QueryValue>;
    let path = `/subscriptions/${encodeSegment(values.subscriptionId as string, "subscriptionId")}`;
    path += `/resourceGroups/${encodeSegment(values.resourceGroupName as string, "resourceGroupName")}`;
    path += NET;
    for (const segment of suffix.split("/")) {
      if (segment.length > 0) {
        const name = segment.slice(1, -1);
        path += segment.charCodeAt(0) === 123 ? `/${encodeSegment(values[name] as string, name)}` : `/${segment}`;
      }
    }
    const query: Record<string, QueryValue> = { "api-version": values.apiVersion ?? this.apiVersion };
    if (kind > 1) {
      const key = kind === 2 ? "peer" : "gatewayVip";
      query[key] = values[key];
    }
    return this.request<T>(method, path, query, body, options);
  }

  /** Resolve the bearer token, coalescing concurrent refreshes into one call. */
  private resolveToken(): Promise<string | undefined> {
    if (this.tokenProvider === undefined) {
      return Promise.resolve(this.accessToken);
    }
    if (this.refreshPromise === null) {
      this.refreshPromise = this.tokenProvider().finally(() => {
        this.refreshPromise = null;
      });
    }
    return this.refreshPromise;
  }

  private secrets(token: string | undefined): string[] {
    return [token, this.accessToken].filter((value): value is string => value !== undefined && value.length > 0);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : serializeBody(body);
    const signal = options.signal;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (signal?.aborted) {
        throw new Error("Request aborted by caller");
      }
      const token = await this.resolveToken();
      const secrets = this.secrets(token);
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(headerName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined && token.length > 0) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok, secrets);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt), signal);
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          redactValue(parsed, secrets)
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (signal?.aborted && !timedOut) {
          throw new Error("Request aborted by caller");
        }
        lastError = timedOut ? new Error(`Request timed out after ${this.timeoutMs}ms`) : error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1), signal);
          continue;
        }
        const message = lastError instanceof Error ? lastError.message : "Request failed";
        throw new Error(redactText(message, secrets));
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(lastError.message);
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const hinted = parseRetryAfter(response.headers.get("Retry-After"));
    return hinted === null ? this.baseDelayMs * (attempt + 1) : Math.min(hinted, MAX_RETRY_DELAY_MS);
  }
}

/** Typed method surface merged into the runtime-generated client instance. */
export interface OrchidClient extends OrchidOperations {}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
