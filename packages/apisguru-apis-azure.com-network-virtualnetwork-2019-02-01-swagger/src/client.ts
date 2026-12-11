/**
 * Zero-dependency TypeScript SDK for the Azure Network management API
 * (virtualNetworks, api-version 2019-02-01).
 *
 * Pure Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 * Every OpenAPI operation is one compact row of {@link ROWS}; the typed
 * methods, {@link SDK_ENDPOINTS} and the MCP tools are all derived from it.
 */
import { enc } from "./pathseg";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options shared by every method call. */
export interface CallOptions {
  /** Subscription id, overrides the client-level default. */
  subscriptionId?: string;
  /** `api-version` query value, overrides the client-level default. */
  apiVersion?: string;
  /** Caller supplied abort signal, combined with the per-attempt timeout. */
  signal?: AbortSignal;
  /** Extra request headers. */
  headers?: Record<string, string>;
  /** `$expand` query value for operations that accept it. */
  expand?: string;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions extends CallOptions {
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
}

/** Configuration for {@link AzureNetworkClient}. */
export interface AzureNetworkClientOptions extends CallOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Static bearer token (an Azure AD access token). */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 30000. */
  timeoutMs?: number;
  /** Follow `azure-asyncoperation` / `location` on 202 responses. */
  pollLongRunningOperations?: boolean;
  /** Maximum long-running-operation polls, defaults to 10. */
  maxPollAttempts?: number;
  /** Delay between long-running-operation polls in milliseconds. */
  pollDelayMs?: number;
  /** Injectable delay function (used by tests to avoid real waiting). */
  sleep?: (ms: number) => Promise<void>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class AzureApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code?: string;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "AzureApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

interface RawResponse {
  status: number;
  headers: Headers;
  body: unknown;
}

const RETRYABLE = [408, 429, 500, 502, 503, 504];
const MAX_QUERY = 32;
const MAX_VALUE = 2048;
const MAX_URL = 512;
const MAX_RETRY_AFTER = 10_000;
const REDACTED = "[REDACTED]";
const FORBIDDEN_HEADERS = ["host", "content-length", "transfer-encoding", "connection", "upgrade"];

const SECRETS = [
  /bearer\s+[^\s,;]+/gi,
  /(authorization|access_token|refresh_token|id_token|client_secret|sig|token|api[-_]?key)["']?\s*[:=]\s*["']?[^\s&,;"']+/gi,
  /eyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}/g,
];

/** Removes bearer tokens, JWTs and signed credentials from a message. */
export function redactSecrets(text: string): string {
  let out = text;
  for (const pattern of SECRETS) {
    out = out.replace(pattern, REDACTED);
  }
  return out;
}

/** Parses a `Retry-After` header (delta-seconds or HTTP-date) into a bounded delay. */
export function parseRetryAfter(raw: string | null | undefined, now = Date.now()): number | undefined {
  if (!raw) {
    return undefined;
  }
  const value = raw.trim();
  if (/^\d+(?:\.\d+)?$/.test(value)) {
    const seconds = Number(value);
    return Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds * 1000, MAX_RETRY_AFTER) : undefined;
  }
  const at = Date.parse(value);
  if (Number.isNaN(at) || at <= now) {
    return undefined;
  }
  return Math.min(at - now, MAX_RETRY_AFTER);
}

function header(value: string): string {
  if (/[\r\n\0]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR, LF or NUL");
  }
  return value;
}

function headerName(name: string): string {
  if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name) || FORBIDDEN_HEADERS.includes(name.toLowerCase())) {
    throw new Error(`Invalid or transport-controlled header name: ${JSON.stringify(name.slice(0, 64))}`);
  }
  return name;
}

function encodeQuery(raw: string): string {
  if (raw.length > MAX_VALUE || /[\r\n\0]/.test(raw)) {
    throw new Error("Invalid query value");
  }
  // OData `$`-prefixed names stay literal for Azure.
  return encodeURIComponent(raw).replace(/%24/g, "$");
}

/**
 * Resolves a templated path against the base URL, rejecting anything that
 * could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (!/^https?:$/.test(base.protocol)) {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username || base.password) {
    throw new Error("Base URL must not embed credentials");
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_m, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return enc(String(value));
  });
  if (!resolved.startsWith("/") || resolved.startsWith("//")) {
    throw new Error(`Path template must be absolute: ${pathTemplate}`);
  }
  const entries = Object.entries(query ?? {}).filter(([, value]) => value !== undefined);
  if (entries.length > MAX_QUERY) {
    throw new Error(`Too many query parameters (${entries.length} > ${MAX_QUERY})`);
  }
  const pairs = entries.map(([key, value]) => `${encodeQuery(key)}=${encodeQuery(String(value))}`);
  const search = pairs.length > 0 ? `?${pairs.join("&")}` : "";
  return `${base.origin}${base.pathname.replace(/\/+$/, "")}${resolved}${search}`;
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function errorCode(body: unknown): string | undefined {
  const inner = body && typeof body === "object" ? (body as { error?: unknown }).error : undefined;
  const code = inner && typeof inner === "object" ? (inner as { code?: unknown }).code : undefined;
  return typeof code === "string" ? code.slice(0, 128) : undefined;
}

function operationUrl(headers: Headers): string | undefined {
  return headers.get("azure-asyncoperation") ?? headers.get("location") ?? headers.get("operation-location") ?? undefined;
}

function sameOrigin(candidate: string, origin: string): boolean {
  try {
    return new URL(candidate).origin === origin;
  } catch {
    return false;
  }
}

function safeUrl(url: string): string {
  const redacted = redactSecrets(url);
  return redacted.length > MAX_URL ? `${redacted.slice(0, MAX_URL)}[TRUNCATED]` : redacted;
}

/** Typed client for the Azure Network (virtualNetworks) management API. */
export class AzureNetworkClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId?: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly poll: boolean;
  private readonly maxPolls: number;
  private readonly pollDelay: number;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly origin: string;
  private inflight?: Promise<string | undefined>;

  constructor(o: AzureNetworkClientOptions = {}) {
    this.baseUrl = o.baseUrl ?? "https://management.azure.com";
    this.apiVersion = o.apiVersion ?? "2019-02-01";
    this.subscriptionId = o.subscriptionId;
    this.token = o.token;
    this.getToken = o.getToken;
    this.headers = o.headers ?? {};
    this.fetchFn = o.fetch ?? globalThis.fetch;
    this.maxRetries = o.maxRetries ?? 2;
    this.baseDelayMs = o.baseDelayMs ?? 50;
    this.timeoutMs = o.timeoutMs ?? 30_000;
    this.poll = o.pollLongRunningOperations ?? false;
    this.maxPolls = o.maxPollAttempts ?? 10;
    this.pollDelay = o.pollDelayMs ?? 100;
    this.sleep = o.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
    const parsed = new URL(this.baseUrl);
    if (!/^https?:$/.test(parsed.protocol)) {
      throw new Error(`Unsupported protocol: ${parsed.protocol}`);
    }
    this.origin = parsed.origin;
  }

  /** Low-level transport with retries, timeouts, abort and LRO polling. */
  async request<T>(method: string, path: string, o: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, path, this.pathParams(o), this.query(o));
    this.pin(url);
    let res = await this.execute(method, url, o);
    if (!this.poll || res.status !== 202) {
      return res.body as T;
    }
    let next = operationUrl(res.headers);
    for (let i = 0; next && i < this.maxPolls; i += 1) {
      if (!sameOrigin(next, this.origin)) {
        break;
      }
      await this.sleep(this.pollDelay);
      res = await this.execute("GET", next, { signal: o.signal });
      if (res.status !== 202) {
        break;
      }
      next = operationUrl(res.headers) ?? next;
    }
    return res.body as T;
  }

  private pin(url: string): void {
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      throw new Error("Refusing to request a malformed URL");
    }
    if (parsed.origin !== this.origin || parsed.username || parsed.password) {
      throw new Error(`Refusing to request a cross-origin or credentialed URL (${parsed.origin})`);
    }
  }

  private async resolveToken(): Promise<string | undefined> {
    if (this.token !== undefined) {
      return this.token;
    }
    if (!this.getToken) {
      return undefined;
    }
    if (this.inflight) {
      return this.inflight;
    }
    const pending: Promise<string | undefined> = Promise.resolve()
      .then(() => this.getToken?.())
      .finally(() => {
        if (this.inflight === pending) {
          this.inflight = undefined;
        }
      });
    this.inflight = pending;
    return pending;
  }

  private pathParams(o: RequestOptions): Record<string, string> {
    const params: Record<string, string> = { ...(o.pathParams ?? {}) };
    const subscription = o.subscriptionId ?? this.subscriptionId;
    if (params["subscriptionId"] === undefined && subscription !== undefined) {
      params["subscriptionId"] = subscription;
    }
    return params;
  }

  private query(o: RequestOptions): Record<string, string | number | boolean | undefined> {
    return { "api-version": o.apiVersion ?? this.apiVersion, ...(o.query ?? {}) };
  }

  private wait(ms: number, signal?: AbortSignal): Promise<void> {
    if (!signal) {
      return this.sleep(ms);
    }
    if (signal.aborted) {
      return Promise.reject(new Error("Request aborted"));
    }
    return new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        signal.removeEventListener("abort", onAbort);
        resolve();
      }, ms);
      const onAbort = (): void => {
        clearTimeout(timer);
        reject(new Error("Request aborted"));
      };
      signal.addEventListener("abort", onAbort, { once: true });
    });
  }

  private async execute(method: string, url: string, o: RequestOptions): Promise<RawResponse> {
    for (let attempt = 0; ; attempt += 1) {
      if (o.signal?.aborted) {
        throw new Error("Request aborted");
      }
      try {
        return await this.attempt(method, url, o);
      } catch (err) {
        const retryable = err instanceof AzureApiError ? RETRYABLE.includes(err.status) : err instanceof Error;
        if (attempt >= this.maxRetries || !retryable || o.signal?.aborted) {
          throw err;
        }
        const delay =
          err instanceof AzureApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * 2 ** attempt;
        await this.wait(delay, o.signal);
      }
    }
  }

  private async attempt(method: string, url: string, o: RequestOptions): Promise<RawResponse> {
    const headers = new Headers();
    for (const [key, value] of Object.entries({ ...this.headers, ...(o.headers ?? {}) })) {
      headers.set(headerName(key), header(value));
    }
    const bearer = await this.resolveToken();
    if (bearer) {
      headers.set("Authorization", header(`Bearer ${bearer}`));
    }
    if (o.body !== undefined && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    const controller = new AbortController();
    const external = o.signal;
    const onAbort = (): void => controller.abort();
    external?.addEventListener("abort", onAbort, { once: true });
    if (external?.aborted) {
      controller.abort();
    }
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, {
        method,
        headers,
        body: o.body === undefined ? undefined : JSON.stringify(o.body),
        signal: controller.signal,
      });
      const parsed = parseBody(await response.text());
      if (response.ok) {
        return { status: response.status, headers: response.headers, body: parsed };
      }
      const error = new AzureApiError(
        redactSecrets(`HTTP ${response.status} for ${method} ${safeUrl(url)}`),
        response.status,
        parsed,
        errorCode(parsed)
      );
      if (RETRYABLE.includes(response.status)) {
        const retryAfterMs = parseRetryAfter(response.headers.get("Retry-After"));
        if (retryAfterMs !== undefined) {
          error.retryAfterMs = retryAfterMs;
        }
      }
      throw error;
    } finally {
      clearTimeout(timer);
      external?.removeEventListener("abort", onAbort);
    }
  }
}

// ---- operation table ------------------------------------------------------

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const VNET = `${RG}/providers/Microsoft.Network/virtualNetworks`;
const NET = `${VNET}/{virtualNetworkName}`;

/** Path roots, keyed by the one-letter code used in {@link ROWS}. */
const ROOT = {
  p: `${SUB}/providers/Microsoft.Network/virtualNetworks`,
  r: RG,
  v: VNET,
  n: NET,
} as const;

type RootKey = keyof typeof ROOT;

/**
 * One row per OpenAPI operation: `[method, operationId, root, suffix]`.
 * The path is `ROOT[root] + suffix`; path parameters are derived from it.
 */
const ROWS = [
  ["GET", "listAllVirtualNetworks", "p", ""],
  ["GET", "listVirtualNetworks", "v", ""],
  ["GET", "getVirtualNetwork", "n", ""],
  ["PUT", "createOrUpdateVirtualNetwork", "n", ""],
  ["PATCH", "updateVirtualNetworkTags", "n", ""],
  ["DELETE", "deleteVirtualNetwork", "n", ""],
  ["GET", "checkIpAddressAvailability", "n", "/CheckIPAddressAvailability"],
  ["GET", "listVirtualNetworkUsage", "n", "/usages"],
  ["GET", "listSubnets", "n", "/subnets"],
  ["GET", "getSubnet", "n", "/subnets/{subnetName}"],
  ["PUT", "createOrUpdateSubnet", "n", "/subnets/{subnetName}"],
  ["DELETE", "deleteSubnet", "n", "/subnets/{subnetName}"],
  ["POST", "prepareNetworkPolicies", "n", "/subnets/{subnetName}/PrepareNetworkPolicies"],
  ["GET", "getResourceNavigationLinks", "n", "/subnets/{subnetName}/ResourceNavigationLinks"],
  ["GET", "getServiceAssociationLinks", "n", "/subnets/{subnetName}/ServiceAssociationLinks"],
  ["GET", "listVirtualNetworkPeerings", "n", "/virtualNetworkPeerings"],
  ["GET", "getVirtualNetworkPeering", "n", "/virtualNetworkPeerings/{virtualNetworkPeeringName}"],
  ["PUT", "createOrUpdateVirtualNetworkPeering", "n", "/virtualNetworkPeerings/{virtualNetworkPeeringName}"],
  ["DELETE", "deleteVirtualNetworkPeering", "n", "/virtualNetworkPeerings/{virtualNetworkPeeringName}"],
] as const satisfies readonly (readonly [string, string, RootKey, string])[];

/** Positional query parameters taken after the path parameters (and body). */
const QUERY: Record<string, readonly string[]> = { checkIpAddressAvailability: ["ipAddress"] };

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ROWS.map(([method, operationId, root, suffix]) => ({
  method,
  path: ROOT[root] + suffix,
  operationId,
}));

/** One generated SDK method: positional path parameters, then body, then options. */
export type Op = (...args: unknown[]) => Promise<Record<string, unknown>>;

/** Typed surface generated from {@link ROWS}. */
export interface Api {
  listAllVirtualNetworks: Op;
  listVirtualNetworks: Op;
  getVirtualNetwork: Op;
  createOrUpdateVirtualNetwork: Op;
  updateVirtualNetworkTags: Op;
  deleteVirtualNetwork: Op;
  checkIpAddressAvailability: Op;
  listVirtualNetworkUsage: Op;
  listSubnets: Op;
  getSubnet: Op;
  createOrUpdateSubnet: Op;
  deleteSubnet: Op;
  prepareNetworkPolicies: Op;
  getResourceNavigationLinks: Op;
  getServiceAssociationLinks: Op;
  listVirtualNetworkPeerings: Op;
  getVirtualNetworkPeering: Op;
  createOrUpdateVirtualNetworkPeering: Op;
  deleteVirtualNetworkPeering: Op;
}

export interface AzureNetworkClient extends Api {}

const BODY_METHODS = ["PUT", "PATCH", "POST"];
const PARAM = /\{([^}]+)\}/g;

/** Path parameter names of a template, minus the client-level subscription id. */
export function paramNames(path: string): string[] {
  return [...path.matchAll(PARAM)].map((m) => m[1] ?? "").filter((name) => name !== "subscriptionId");
}

const methods = AzureNetworkClient.prototype as unknown as Record<string, Op>;

for (const [method, operationId, root, suffix] of ROWS) {
  const path = ROOT[root] + suffix;
  const names = paramNames(path);
  const extras = QUERY[operationId] ?? [];
  const hasBody = BODY_METHODS.includes(method);
  methods[operationId] = function (this: AzureNetworkClient, ...args: unknown[]): Promise<Record<string, unknown>> {
    const pathParams: Record<string, string> = {};
    names.forEach((name, index) => {
      pathParams[name] = String(args[index]);
    });
    const offset = names.length + (hasBody ? 1 : 0);
    const query: Record<string, string> = {};
    extras.forEach((name, index) => {
      query[name] = String(args[offset + index]);
    });
    const opts = (args[offset + extras.length] ?? {}) as CallOptions;
    if (opts.expand) {
      query["$expand"] = opts.expand;
    }
    return this.request<Record<string, unknown>>(method, path, {
      ...opts,
      pathParams,
      query: Object.keys(query).length > 0 ? query : undefined,
      body: hasBody ? args[names.length] : undefined,
    });
  };
}
