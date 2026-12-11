/**
 * Zero-dependency TypeScript SDK for the Azure Network Watcher API.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Requests are hardened against SSRF/origin override, path traversal,
 * prototype pollution, CRLF header injection, unbounded payloads and
 * credential leakage, and concurrent token refreshes are single-flighted.
 *
 * Every operation is one row of the endpoint table: the manifest, the typed
 * methods and the dispatcher are all generated from it, and the runtime
 * helpers are shared primitives rather than per-endpoint boilerplate.
 */
import type {
  ClientOptions,
  EndpointSpec,
  FetchLike,
  Operations,
  PathValue,
  QueryValue,
  RequestOptions,
} from "./types";

export type * from "./types";

const SUB = "/subscriptions/{subscriptionId}";
const GROUP = "/resourceGroups/{resourceGroupName}";
const PROVIDER = "/providers/Microsoft.Network/networkWatchers";
const WATCHERS = SUB + GROUP + PROVIDER;
const WATCHER = WATCHERS + "/{networkWatcherName}";
const CAPTURES = WATCHER + "/packetCaptures";
const CAPTURE = CAPTURES + "/{packetCaptureName}";

/** Path prefixes addressed by index from the endpoint table. */
const BASES: readonly string[] = [SUB + PROVIDER, WATCHERS, WATCHER, CAPTURES, CAPTURE];

/** `[method, base index, action suffix, operationId, takes body]`. */
type Row = readonly [string, number, string, string, number];

const ROWS: readonly Row[] = [
  ["GET", 0, "", "NetworkWatchers_ListAll", 0],
  ["GET", 1, "", "NetworkWatchers_List", 0],
  ["DELETE", 2, "", "NetworkWatchers_Delete", 0],
  ["GET", 2, "", "NetworkWatchers_Get", 0],
  ["PUT", 2, "", "NetworkWatchers_CreateOrUpdate", 1],
  ["POST", 2, "/configureFlowLog", "NetworkWatchers_SetFlowLogConfiguration", 1],
  ["POST", 2, "/connectivityCheck", "NetworkWatchers_CheckConnectivity", 1],
  ["POST", 2, "/ipFlowVerify", "NetworkWatchers_VerifyIPFlow", 1],
  ["POST", 2, "/nextHop", "NetworkWatchers_GetNextHop", 1],
  ["GET", 3, "", "PacketCaptures_List", 0],
  ["DELETE", 4, "", "PacketCaptures_Delete", 0],
  ["GET", 4, "", "PacketCaptures_Get", 0],
  ["PUT", 4, "", "PacketCaptures_Create", 1],
  ["POST", 4, "/queryStatus", "PacketCaptures_GetStatus", 0],
  ["POST", 4, "/stop", "PacketCaptures_Stop", 0],
  ["POST", 2, "/queryFlowLogStatus", "NetworkWatchers_GetFlowLogStatus", 1],
  ["POST", 2, "/queryTroubleshootResult", "NetworkWatchers_GetTroubleshootingResult", 1],
  ["POST", 2, "/securityGroupView", "NetworkWatchers_GetVMSecurityRules", 1],
  ["POST", 2, "/topology", "NetworkWatchers_GetTopology", 1],
  ["POST", 2, "/troubleshoot", "NetworkWatchers_GetTroubleshooting", 1],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, base, action, operationId]) => ({
  method,
  path: BASES[base]! + action,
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

const BASE = "https://management.azure.com";
const VERSION = "2017-08-01";
const RETRY = [429, 502, 503, 504];
const UNSAFE = new Set(["__proto__", "constructor", "prototype"]);
const NAME_RE = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const CREDENTIAL = /(bearer\s+)[^\s"',}]+/gi;
const TOKEN = /([?&](?:access_token|api[-_]?key|token|sig|signature|password|secret)=)[^&#\s"']+/gi;
const CONTROL = /[\r\n\u0000]/;
const MAX_BYTES = 1_048_576;
const MAX_DEPTH = 64;
const MAX_NODES = 10_000;
const REDACTED = "[REDACTED]";

/** Remove bearer tokens and credential query values from free-form text. */
export function redactSecrets(text: string): string {
  return text.replace(CREDENTIAL, `$1${REDACTED}`).replace(TOKEN, `$1${REDACTED}`);
}

/**
 * Bound the shape of a value before walking it: rejects prototype-pollution
 * keys, pathological nesting and oversized structures.
 */
export function assertNoPrototypePollution(value: unknown): void {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 1 }];
  let seen = 0;
  while (stack.length > 0) {
    const { node, depth } = stack.pop()!;
    seen += 1;
    if (seen > MAX_NODES) {
      throw new Error("Payload rejected: structure too large");
    }
    if (depth > MAX_DEPTH) {
      throw new Error(`Payload rejected: nesting deeper than ${MAX_DEPTH}`);
    }
    if (node !== null && typeof node === "object") {
      for (const [key, child] of Object.entries(node)) {
        if (UNSAFE.has(key)) {
          throw new Error(`Prototype pollution attempt detected on key "${key}"`);
        }
        stack.push({ node: child, depth: depth + 1 });
      }
    }
  }
}

/** Serialize a request body, rejecting cyclic, overly nested or oversized payloads. */
export function serializeBody(body: unknown): string {
  assertNoPrototypePollution(body);
  let payload: string;
  try {
    payload = JSON.stringify(body);
  } catch {
    throw new Error("Payload rejected: not JSON serializable");
  }
  if (new TextEncoder().encode(payload).length > MAX_BYTES) {
    throw new Error(`Payload rejected: larger than ${MAX_BYTES} bytes`);
  }
  return payload;
}

/** Validate a header pair, then store it (CRLF injection cannot reach the wire). */
function put(headers: Headers, name: string, value: string): void {
  if (!NAME_RE.test(name)) {
    throw new Error(`Invalid header name: ${name}`);
  }
  if (CONTROL.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  headers.set(name, value);
}

function segment(value: PathValue): string {
  if (typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean") {
    throw new Error("Unsafe path parameter type");
  }
  const raw = String(value);
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    decoded = raw;
  }
  for (const candidate of [raw, decoded]) {
    const normalized = candidate.replace(/\\/g, "/").toLowerCase();
    if (normalized.includes("..") || normalized.includes("/") || CONTROL.test(normalized)) {
      throw new Error(`Unsafe path parameter: ${redactSecrets(raw)}`);
    }
  }
  return encodeURIComponent(raw);
}

function queryParam(key: string, value: QueryValue): string {
  const text = String(value);
  if (UNSAFE.has(key) || CONTROL.test(text)) {
    throw new Error(`Unsafe query parameter value for ${key}`);
  }
  return `${key}=${encodeURIComponent(text)}`;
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
    const parsed: unknown = JSON.parse(text);
    assertNoPrototypePollution(parsed);
    return parsed;
  } catch (error) {
    if (ok) {
      const reason = error instanceof Error ? redactSecrets(error.message) : "invalid JSON";
      throw new ApiError(`Malformed JSON response: ${reason}`, status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Network Watcher API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const watchers = await client.networkWatchersListAll(subscriptionId);
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly v: string;
  private readonly t: ClientOptions["accessToken"];
  private readonly h: Readonly<Record<string, string>>;
  private readonly o: number;
  private readonly r: number;
  private readonly d: number;
  private readonly f: FetchLike;
  private p: Promise<string | undefined> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE;
    this.v = options.apiVersion ?? VERSION;
    this.t = options.accessToken;
    this.h = options.headers ?? {};
    this.o = options.timeoutMs ?? 15_000;
    this.r = options.maxRetries ?? 2;
    this.d = options.baseDelayMs ?? 50;
    this.f = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    template: string,
    path: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username || base.password) {
      throw new Error("Credentials in base URL are not allowed");
    }
    assertNoPrototypePollution(path);
    assertNoPrototypePollution(query);
    const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      if (!Object.hasOwn(path, key) || path[key] === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return segment(path[key]);
    });
    const root = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${root}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const segments = (value: string): number => value.split("/").filter(Boolean).length;
    if (segments(url.pathname) !== segments(root) + segments(relative)) {
      throw new Error("URL path traversal detected (SSRF blocked)");
    }
    const pairs: string[] = [];
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        pairs.push(queryParam(key, value));
      }
    }
    url.search = pairs.join("&");
    return url;
  }

  /** Resolve the bearer token once per in-flight refresh (mutex against token races). */
  private async token(): Promise<string | undefined> {
    const source = this.t;
    if (typeof source !== "function") {
      return source;
    }
    if (this.p === null) {
      const pending = (async (): Promise<string | undefined> => {
        try {
          return await source();
        } finally {
          this.p = null;
        }
      })();
      this.p = pending;
    }
    return this.p;
  }

  /** Dispatch one operation row with retries, hardening and single-flight auth. */
  async request<T>(
    method: string,
    template: string,
    path: Record<string, PathValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(template, path, { "api-version": options.apiVersion ?? this.v });
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.o);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [name, value] of Object.entries(this.h)) {
          put(headers, name, value);
        }
        headers.set("Accept", "application/json");
        const token = await this.token();
        if (token) {
          put(headers, "Authorization", `Bearer ${token}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = serializeBody(body);
        }

        const response = await this.f(url, { method, headers, body: payload, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRY.includes(response.status) && attempt < this.r) {
          const after = Number(response.headers.get("Retry-After") ?? "0");
          await sleep(Number.isFinite(after) && after > 0 ? Math.min(after * 1000, 2_000) : this.d * (attempt + 1));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.r) {
          await sleep(this.d * (attempt + 1));
          continue;
        }
        throw error instanceof Error ? new Error(redactSecrets(error.message)) : error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
  }
}

export interface OrchidClient extends Operations {}

for (const [method, base, action, operationId, hasBody] of ROWS) {
  const name = operationId
    .replace(/_(.)/g, (_match, letter: string) => letter.toUpperCase())
    .replace(/^./, (letter) => letter.toLowerCase());
  const path = BASES[base]! + action;
  Object.defineProperty(OrchidClient.prototype, name, {
    value: function (this: OrchidClient, first: unknown, second?: unknown, third?: unknown): Promise<unknown> {
      const params = (typeof first === "string" ? { subscriptionId: first } : first ?? {}) as Record<string, PathValue>;
      return this.request(method, path, params, ((hasBody ? third : second) ?? {}) as RequestOptions, hasBody ? second : undefined);
    },
    writable: true,
    configurable: true,
  });
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
