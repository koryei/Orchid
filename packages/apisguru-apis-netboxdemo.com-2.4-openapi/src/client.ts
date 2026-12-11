/**
 * Zero-dependency TypeScript SDK for the NetBox API
 * (`apisguru-apis-netboxdemo.com-2.4-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every untrusted input (base URL, path parameters, query values, headers,
 * JSON bodies, tokens) passes through the pure guards in `./guard`.
 */
import { isAborted } from "./signal";
import { assertHeader, assertHeaders, assertQueryValue, assertSafePayload, assertSameOrigin, encodePathValue, hasControlChars, redact } from "./guard";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON payload accepted as a request body. */
export type JsonBody = Record<string, unknown> | readonly unknown[];

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional bearer token sent in the `Authorization` header. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Longest single backoff wait in milliseconds (default 2000). */
  maxDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Parameters accepted by a generated operation method. */
export interface OperationParams {
  /** Values substituted into `{name}` path segments. */
  path?: Record<string, string | number>;
  /** Query-string parameters. */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: JsonBody;
}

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

/** Error thrown when a single attempt exceeds the configured timeout. */
export class TimeoutError extends Error {
  readonly timeoutMs: number;

  constructor(timeoutMs: number) {
    super(`Request timed out after ${timeoutMs}ms`);
    this.name = "TimeoutError";
    this.timeoutMs = timeoutMs;
  }
}

const DEFAULT_BASE_URL = "http://netboxdemo.com/api";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_DETAIL_CHARS = 200;

/**
 * Compact operation table generated from the OpenAPI document.
 *
 * Each row is `path|codes`: the path is written once and every code letter
 * expands to one operation. `l`/`c` are collection list/create, `r`/`u`/`p`/`d`
 * are item read/update/partial-update/delete (they append `{id}/` unless the
 * row path already contains it) and `g` is a bare GET action.
 */
const ROWS: readonly string[] = [
  "/circuits/_choices/|lr",
  "/circuits/circuit-terminations/|lcrudp",
  "/circuits/circuit-types/|lcrudp",
  "/circuits/circuits/|lcrudp",
  "/circuits/providers/|lcrudp",
  "/circuits/providers/{id}/graphs/|g",
  "/dcim/_choices/|lr",
  "/dcim/connected-device/|l",
  "/dcim/console-connections/|l",
  "/dcim/console-port-templates/|lcrudp",
  "/dcim/console-ports/|lcrudp",
  "/dcim/console-server-port-templates/|lcrudp",
  "/dcim/console-server-ports/|lcrudp",
  "/dcim/device-bay-templates/|lcrudp",
  "/dcim/device-bays/|lcrudp",
  "/dcim/device-roles/|lcrudp",
  "/dcim/device-types/|lcrudp",
  "/dcim/devices/|lcrudp",
  "/dcim/devices/{id}/napalm/|g",
  "/dcim/interface-connections/|lcrudp",
  "/dcim/interface-templates/|lcrudp",
  "/dcim/interfaces/|lcrudp",
  "/dcim/interfaces/{id}/graphs/|g",
  "/dcim/inventory-items/|lcrudp",
  "/dcim/manufacturers/|lcrudp",
  "/dcim/platforms/|lcrudp",
  "/dcim/power-connections/|l",
  "/dcim/power-outlet-templates/|lcrudp",
  "/dcim/power-outlets/|lcrudp",
  "/dcim/power-port-templates/|lcrudp",
  "/dcim/power-ports/|lcrudp",
  "/dcim/rack-groups/|lcrudp",
  "/dcim/rack-reservations/|lcrudp",
  "/dcim/rack-roles/|lcrudp",
  "/dcim/racks/|lcrudp",
  "/dcim/racks/{id}/units/|g",
  "/dcim/regions/|lcrudp",
  "/dcim/sites/|lcrudp",
  "/dcim/sites/{id}/graphs/|g",
  "/dcim/virtual-chassis/|lcrudp",
  "/extras/_choices/|lr",
  "/extras/config-contexts/|lcrudp",
  "/extras/export-templates/|lcrudp",
  "/extras/graphs/|lcrudp",
  "/extras/image-attachments/|lcrudp",
  "/extras/object-changes/|lr",
  "/extras/recent-activity/|lr",
  "/extras/tags/|lcrudp",
  "/extras/topology-maps/|lcrudp",
  "/extras/topology-maps/{id}/render/|g",
  "/ipam/_choices/|lr",
  "/ipam/aggregates/|lcrudp",
  "/ipam/ip-addresses/|lcrudp",
  "/ipam/prefixes/|lcrudp",
  "/ipam/prefixes/{id}/available-ips/|rc",
  "/ipam/prefixes/{id}/available-prefixes/|rc",
  "/ipam/rirs/|lcrudp",
  "/ipam/roles/|lcrudp",
  "/ipam/services/|lcrudp",
  "/ipam/vlan-groups/|lcrudp",
  "/ipam/vlans/|lcrudp",
  "/ipam/vrfs/|lcrudp",
  "/secrets/_choices/|lr",
  "/secrets/generate-rsa-key-pair/|l",
  "/secrets/get-session-key/|c",
  "/secrets/secret-roles/|lcrudp",
  "/secrets/secrets/|lcrudp",
  "/tenancy/_choices/|lr",
  "/tenancy/tenant-groups/|lcrudp",
  "/tenancy/tenants/|lcrudp",
  "/virtualization/_choices/|lr",
  "/virtualization/cluster-groups/|lcrudp",
  "/virtualization/cluster-types/|lcrudp",
  "/virtualization/clusters/|lcrudp",
  "/virtualization/interfaces/|lcrudp",
  "/virtualization/virtual-machines/|lcrudp",
];

/** code letter -> [method, operationId suffix, appends `{id}/`]. */
const CODES: Record<string, readonly [string, string, boolean]> = {
  l: ["GET", "list", false],
  c: ["POST", "create", false],
  r: ["GET", "read", true],
  u: ["PUT", "update", true],
  p: ["PATCH", "partial_update", true],
  d: ["DELETE", "delete", true],
  g: ["GET", "", false],
};

const ID = "{id}/";

function operationId(path: string, suffix: string): string {
  const base = path
    .split("/")
    .filter((part) => part.length > 0 && part !== "{id}")
    .join("_");
  return suffix.length > 0 ? `${base}_${suffix}` : base;
}

function decodeRows(rows: readonly string[]): EndpointSpec[] {
  const out: EndpointSpec[] = [];
  for (const row of rows) {
    const [raw = "", codes = ""] = row.split("|");
    const known = raw.includes("{id}");
    for (const code of codes) {
      const spec = CODES[code];
      if (spec === undefined) {
        continue;
      }
      const path = spec[2] && !known ? raw + ID : raw;
      out.push({ method: spec[0], path, operationId: operationId(path, spec[1]) });
    }
  }
  return out;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = decodeRows(ROWS);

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

function normalizeBaseUrl(value: string): URL {
  const url = new URL(value);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("Unsupported protocol");
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("URL credentials are not allowed");
  }
  return url;
}

/** Short, sanitised, credential-free description of an upstream error body. */
function describeBody(body: unknown, secrets: readonly string[]): string {
  let text: string;
  if (typeof body === "string") {
    text = body;
  } else if (body === undefined) {
    text = "";
  } else {
    text = JSON.stringify(body) ?? "";
  }
  const flat = text.replace(/[\r\n\t]+/g, " ").trim();
  return redact(flat.slice(0, MAX_DETAIL_CHARS), secrets);
}

/**
 * Typed client for the NetBox API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.NETBOX_TOKEN });
 * const sites = await client.request("GET", "/dcim/sites/", { query: { limit: 10 } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly origin: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    const base = normalizeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.origin = base.origin;
    if (options.token !== undefined && hasControlChars(options.token)) {
      throw new Error("Invalid token");
    }
    this.token = options.token;
    this.headers = assertHeaders(options.headers ?? {});
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (/\s/.test(path) || path.includes("\\")) {
      throw new Error("Illegal characters in request path");
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = assertSameOrigin(new URL(`${base}${relative}`), this.origin);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(assertQueryValue(key, key), assertQueryValue(key, String(value)));
      }
    }
    return url;
  }

  /** Expand `{name}` path placeholders with encoded parameter values. */
  expandPath(path: string, params: Record<string, string | number> = {}): string {
    return path.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = params[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodePathValue(value);
    });
  }

  /** Execute any operation in {@link SDK_ENDPOINTS}. */
  async request<T = unknown>(
    method: string,
    path: string,
    params: OperationParams = {},
    options: RequestOptions = {}
  ): Promise<T> {
    if (!/^[A-Za-z]+$/.test(method)) {
      throw new Error("Invalid HTTP method");
    }
    if (params.body !== undefined) {
      assertSafePayload(params.body);
    }
    const target = this.expandPath(path, params.path);
    const url = this.buildUrl(target, params.query);
    const upperMethod = method.toUpperCase();
    const callerSignal = options.signal;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (isAborted(callerSignal)) {
        throw new DOMException("Aborted", "AbortError");
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      callerSignal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(assertHeader(key, value), value);
        }
        headers.set("Accept", "application/json");
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${assertHeader("Authorization", this.token)}`);
        }
        let payload: string | undefined;
        if (params.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(params.body);
        }

        const response = await this.fetchFn(url, {
          method: upperMethod,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const detail = describeBody(parsed, this.secretList());
        const suffix = detail.length > 0 ? `: ${detail}` : "";
        throw new ApiError(`HTTP ${response.status} for ${upperMethod} ${target}${suffix}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (isAborted(callerSignal)) {
          throw error;
        }
        if (timedOut) {
          if (attempt < this.maxRetries) {
            await sleep(this.backoff(attempt));
            continue;
          }
          throw new TimeoutError(this.timeoutMs);
        }
        if (attempt < this.maxRetries) {
          await sleep(this.backoff(attempt));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${upperMethod} ${target}`);
  }

  /** Invoke one endpoint from {@link SDK_ENDPOINTS} by its operation id. */
  async callOperation<T = unknown>(
    operationId: string,
    params: OperationParams = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request<T>(endpoint.method, endpoint.path, params, options);
  }

  private secretList(): readonly string[] {
    const secrets: string[] = [];
    if (this.token !== undefined) {
      secrets.push(this.token);
    }
    for (const value of Object.values(this.headers)) {
      if (value.length >= 4) {
        secrets.push(value);
      }
    }
    return secrets;
  }

  private backoff(attempt: number): number {
    const exponential = this.baseDelayMs * 2 ** attempt;
    const jitter = Math.floor(Math.random() * Math.max(1, this.baseDelayMs));
    return Math.min(exponential + jitter, this.maxDelayMs);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, this.maxDelayMs);
    }
    return this.backoff(attempt);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
