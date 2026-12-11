/**
 * Zero-dependency TypeScript SDK for the Azure Network load balancers API.
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 *
 * All outbound input is validated before it reaches the network layer:
 * path parameters are rejected when they decode to traversal segments or an
 * absolute URL, request bodies are scanned for prototype-pollution keys and
 * unbounded depth, header names/values are restricted to RFC 7230 tokens and
 * the access token is redacted from every error message.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const S = "/subscriptions/{subscriptionId}";
const R = `${S}/resourceGroups/{resourceGroupName}`;
const L = `${R}/providers/Microsoft.Network/loadBalancers`;
const O = `${L}/{loadBalancerName}`;
const A = `${S}/providers/Microsoft.Network/loadBalancers`;

const T: readonly (readonly [string, string, string])[] = [
  ["GET", A, "LoadBalancers_ListAll"],
  ["GET", L, "LoadBalancers_List"],
  ["DELETE", O, "LoadBalancers_Delete"],
  ["GET", O, "LoadBalancers_Get"],
  ["PATCH", O, "LoadBalancers_UpdateTags"],
  ["PUT", O, "LoadBalancers_CreateOrUpdate"],
  ["GET", `${O}/backendAddressPools`, "LoadBalancerBackendAddressPools_List"],
  ["GET", `${O}/backendAddressPools/{backendAddressPoolName}`, "LoadBalancerBackendAddressPools_Get"],
  ["GET", `${O}/frontendIPConfigurations`, "LoadBalancerFrontendIPConfigurations_List"],
  ["GET", `${O}/frontendIPConfigurations/{frontendIPConfigurationName}`, "LoadBalancerFrontendIPConfigurations_Get"],
  ["GET", `${O}/inboundNatRules`, "InboundNatRules_List"],
  ["DELETE", `${O}/inboundNatRules/{inboundNatRuleName}`, "InboundNatRules_Delete"],
  ["GET", `${O}/inboundNatRules/{inboundNatRuleName}`, "InboundNatRules_Get"],
  ["PUT", `${O}/inboundNatRules/{inboundNatRuleName}`, "InboundNatRules_CreateOrUpdate"],
  ["GET", `${O}/loadBalancingRules`, "LoadBalancerLoadBalancingRules_List"],
  ["GET", `${O}/loadBalancingRules/{loadBalancingRuleName}`, "LoadBalancerLoadBalancingRules_Get"],
  ["GET", `${O}/networkInterfaces`, "LoadBalancerNetworkInterfaces_List"],
  ["GET", `${O}/outboundRules`, "LoadBalancerOutboundRules_List"],
  ["GET", `${O}/outboundRules/{outboundRuleName}`, "LoadBalancerOutboundRules_Get"],
  ["GET", `${O}/probes`, "LoadBalancerProbes_List"],
  ["GET", `${O}/probes/{probeName}`, "LoadBalancerProbes_Get"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = T.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path and query parameters of an operation. */
export type Params = Readonly<Record<string, string | undefined>>;

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Common Azure resource envelope. */
export interface AzureResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly etag?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly sku?: Readonly<Record<string, unknown>>;
  readonly zones?: readonly string[];
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** A load balancer resource. */
export type LoadBalancer = AzureResource;

/** Pageable list of load balancers. */
export interface LoadBalancerListResult {
  readonly nextLink?: string;
  readonly value?: readonly LoadBalancer[];
}

/** Tags payload accepted by the PATCH operations. */
export interface TagsObject {
  readonly tags?: Readonly<Record<string, string>>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  baseUrl?: string;
  apiVersion?: string;
  accessToken?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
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

const BASE = "https://management.azure.com";
const VERSION = "2018-12-01";
const RETRY = new Set<number>([429, 502, 503, 504]);

/** Maximum accepted length of a single path/query parameter. */
export const MAX_PARAM_LENGTH = 512;
/** Maximum accepted nesting depth of a JSON request body. */
export const MAX_PAYLOAD_DEPTH = 32;
/** Maximum accepted node count of a JSON request body. */
export const MAX_PAYLOAD_NODES = 10_000;
/** Maximum accepted serialized request body size in bytes. */
export const MAX_BODY_BYTES = 1_048_576;

const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const SCHEME = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

interface NodeBudget {
  nodes: number;
}

function decodeOnce(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    throw new Error("Malformed percent-encoding in path parameter");
  }
}

function hasTraversal(decoded: string): boolean {
  return decoded.split(/[\\/]/).some((segment) => segment === ".." || segment === ".");
}

/**
 * Validate and encode a single path parameter. Rejects CRLF/NUL bytes,
 * encoded or literal traversal segments, encoded slashes that would escape
 * the segment, and absolute URLs (SSRF / origin override).
 */
export function encodePathParam(value: string, name: string): string {
  if (value.length > MAX_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid control character in path parameter: ${name}`);
  }
  const decoded = decodeOnce(value);
  if (CONTROL_CHARS.test(decoded)) {
    throw new Error(`Invalid control character in path parameter: ${name}`);
  }
  if (hasTraversal(decoded)) {
    throw new Error(`Path traversal blocked in path parameter: ${name}`);
  }
  if (SCHEME.test(decoded.trim()) || decoded.trim().startsWith("//")) {
    throw new Error(`Absolute URL blocked in path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

/**
 * Deep-scan a JSON value before serialization: rejects prototype-pollution
 * keys, excessive nesting depth, oversized strings and node-count bombs.
 * Returns a plain-object copy with a null prototype source.
 */
export function assertSafeJson(value: unknown, depth = 0, budget: NodeBudget = { nodes: 0 }): unknown {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new Error("Payload rejected: nesting depth exceeds limit");
  }
  budget.nodes += 1;
  if (budget.nodes > MAX_PAYLOAD_NODES) {
    throw new Error("Payload rejected: node count exceeds limit");
  }
  if (value === null || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (typeof value === "string") {
    if (value.length > MAX_BODY_BYTES) {
      throw new Error("Payload rejected: string value exceeds limit");
    }
    return value;
  }
  if (typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    const list: unknown[] = [];
    for (const item of value) {
      list.push(assertSafeJson(item, depth + 1, budget));
    }
    return list;
  }
  const source = value as Record<string, unknown>;
  const copy: Record<string, unknown> = {};
  for (const key of Object.keys(source)) {
    if (DANGEROUS_KEYS.has(key)) {
      throw new Error(`Payload rejected: illegal key "${key}" (prototype pollution)`);
    }
    copy[key] = assertSafeJson(source[key], depth + 1, budget);
  }
  return copy;
}

function clean(value: string, label = "header value"): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid control character in ${label}`);
  }
  return value;
}

function cleanHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

function parse(text: string, ok: boolean): unknown {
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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function validatedBase(baseUrl: string): string {
  const parsed = new URL(baseUrl);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new Error("Credentials are not allowed in the base URL");
  }
  if (parsed.hostname === "") {
    throw new Error("Base URL must include a host");
  }
  const path = parsed.pathname.replace(/\/+$/, "");
  return `${parsed.origin}${path}`;
}

/** Typed client for the Azure Network load balancers API. */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly version: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeout: number;
  private readonly retries: number;
  private readonly delayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE;
    this.version = options.apiVersion ?? VERSION;
    this.token = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeout = options.timeoutMs ?? 30_000;
    this.retries = options.maxRetries ?? 2;
    this.delayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Remove the access token from any diagnostic text. */
  redact(text: string): string {
    const token = this.token;
    if (token === undefined || token.length === 0) {
      return text;
    }
    return text.split(token).join("[redacted]");
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = validatedBase(this.baseUrl);
    if (!path.startsWith("/") || path.startsWith("//")) {
      throw new Error("Endpoint path must be relative to the base origin (SSRF blocked)");
    }
    if (SCHEME.test(path)) {
      throw new Error("Endpoint path must be relative to the base origin (SSRF blocked)");
    }
    if (/[\\\r\n]/.test(path) || CONTROL_CHARS.test(path)) {
      throw new Error("Invalid character in endpoint path");
    }
    const url = new URL(`${base}${path}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (DANGEROUS_KEYS.has(key)) {
        throw new Error(`Illegal query parameter name: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  loadBalancersListAll(p: Params, o?: RequestOptions) {
    return this.req<LoadBalancerListResult>("GET", A, p, undefined, o);
  }
  loadBalancersList(p: Params, o?: RequestOptions) {
    return this.req<LoadBalancerListResult>("GET", L, p, undefined, o);
  }
  loadBalancersDelete(p: Params, o?: RequestOptions) {
    return this.req<void>("DELETE", O, p, undefined, o);
  }
  loadBalancersGet(p: Params, o?: RequestOptions) {
    return this.req<AzureResource>("GET", O, p, undefined, o);
  }
  loadBalancersUpdateTags(p: Params, b: TagsObject, o?: RequestOptions) {
    return this.req<AzureResource>("PATCH", O, p, b, o);
  }
  loadBalancersCreateOrUpdate(p: Params, b: LoadBalancer, o?: RequestOptions) {
    return this.req<AzureResource>("PUT", O, p, b, o);
  }
  loadBalancerBackendAddressPoolsList(p: Params, o?: RequestOptions) {
    return this.req<LoadBalancerListResult>("GET", `${O}/backendAddressPools`, p, undefined, o);
  }
  loadBalancerBackendAddressPoolsGet(p: Params, o?: RequestOptions) {
    return this.req<AzureResource>("GET", `${O}/backendAddressPools/{backendAddressPoolName}`, p, undefined, o);
  }
  loadBalancerFrontendIPConfigurationsList(p: Params, o?: RequestOptions) {
    return this.req<LoadBalancerListResult>("GET", `${O}/frontendIPConfigurations`, p, undefined, o);
  }
  loadBalancerFrontendIPConfigurationsGet(p: Params, o?: RequestOptions) {
    return this.req<AzureResource>("GET", `${O}/frontendIPConfigurations/{frontendIPConfigurationName}`, p, undefined, o);
  }
  inboundNatRulesList(p: Params, o?: RequestOptions) {
    return this.req<LoadBalancerListResult>("GET", `${O}/inboundNatRules`, p, undefined, o);
  }
  inboundNatRulesDelete(p: Params, o?: RequestOptions) {
    return this.req<void>("DELETE", `${O}/inboundNatRules/{inboundNatRuleName}`, p, undefined, o);
  }
  inboundNatRulesGet(p: Params, o?: RequestOptions) {
    return this.req<AzureResource>("GET", `${O}/inboundNatRules/{inboundNatRuleName}`, p, undefined, o);
  }
  inboundNatRulesCreateOrUpdate(p: Params, b: AzureResource, o?: RequestOptions) {
    return this.req<AzureResource>("PUT", `${O}/inboundNatRules/{inboundNatRuleName}`, p, b, o);
  }
  loadBalancerLoadBalancingRulesList(p: Params, o?: RequestOptions) {
    return this.req<LoadBalancerListResult>("GET", `${O}/loadBalancingRules`, p, undefined, o);
  }
  loadBalancerLoadBalancingRulesGet(p: Params, o?: RequestOptions) {
    return this.req<AzureResource>("GET", `${O}/loadBalancingRules/{loadBalancingRuleName}`, p, undefined, o);
  }
  loadBalancerNetworkInterfacesList(p: Params, o?: RequestOptions) {
    return this.req<LoadBalancerListResult>("GET", `${O}/networkInterfaces`, p, undefined, o);
  }
  loadBalancerOutboundRulesList(p: Params, o?: RequestOptions) {
    return this.req<LoadBalancerListResult>("GET", `${O}/outboundRules`, p, undefined, o);
  }
  loadBalancerOutboundRulesGet(p: Params, o?: RequestOptions) {
    return this.req<AzureResource>("GET", `${O}/outboundRules/{outboundRuleName}`, p, undefined, o);
  }
  loadBalancerProbesList(p: Params, o?: RequestOptions) {
    return this.req<LoadBalancerListResult>("GET", `${O}/probes`, p, undefined, o);
  }
  loadBalancerProbesGet(p: Params, o?: RequestOptions) {
    return this.req<AzureResource>("GET", `${O}/probes/{probeName}`, p, undefined, o);
  }

  private async req<T>(method: string, template: string, p: Params, body?: unknown, options?: RequestOptions): Promise<T> {
    const path = template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, name: string) => {
      const value = p[name];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing required path parameter: ${name}`);
      }
      return encodePathParam(value, name);
    });
    const url = this.buildUrl(path, { "api-version": p.apiVersion ?? this.version, $expand: p.expand });
    const payload = body === undefined ? undefined : JSON.stringify(assertSafeJson(body));
    if (payload !== undefined && payload.length > MAX_BODY_BYTES) {
      throw new Error("Payload rejected: serialized body exceeds limit");
    }

    for (let attempt = 0; attempt <= this.retries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeout);
      const forwardAbort = (): void => controller.abort();
      options?.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(cleanHeaderName(key), clean(value));
        }
        headers.set("Accept", "application/json");
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${clean(this.token, "access token")}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const data = parse(await response.text(), response.ok);
        if (response.ok) {
          return data as T;
        }
        if (RETRY.has(response.status) && attempt < this.retries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(this.redact(`HTTP ${response.status} for ${method} ${path}`), response.status, data);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.retries) {
          await sleep(this.delayMs * (attempt + 1));
          continue;
        }
        throw this.sanitize(error, method, path);
      } finally {
        clearTimeout(timer);
        options?.signal?.removeEventListener("abort", forwardAbort);
      }
    }
    throw new Error(this.redact(`Request failed: ${method} ${path}`));
  }

  /** Re-throw a transport failure with the access token stripped from it. */
  private sanitize(error: unknown, method: string, path: string): Error {
    if (error instanceof Error) {
      error.message = this.redact(error.message);
      if (error.stack !== undefined) {
        error.stack = this.redact(error.stack);
      }
      return error;
    }
    return new Error(this.redact(`Request failed: ${method} ${path}`));
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    return retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.delayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
