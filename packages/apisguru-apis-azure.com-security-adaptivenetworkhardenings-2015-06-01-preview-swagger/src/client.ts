/**
 * Zero-dependency TypeScript SDK for the Azure Security Center adaptive
 * network hardenings API
 * (`apisguru-apis-azure.com-security-adaptivenetworkhardenings-2015-06-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Adaptive Network Hardenings OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.Security/adaptiveNetworkHardenings",
    operationId: "AdaptiveNetworkHardenings_ListByExtendedResource",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.Security/adaptiveNetworkHardenings/{adaptiveNetworkHardeningResourceName}",
    operationId: "AdaptiveNetworkHardenings_Get",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.Security/adaptiveNetworkHardenings/{adaptiveNetworkHardeningResourceName}/{adaptiveNetworkHardeningEnforceAction}",
    operationId: "AdaptiveNetworkHardenings_Enforce",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Describes the Network Security Groups effective on a network interface. */
export interface EffectiveNetworkSecurityGroups {
  readonly networkInterface?: string;
  readonly networkSecurityGroups?: readonly string[];
}

/** Describes remote addresses recommended to communicate with the Azure resource. */
export interface Rule {
  readonly destinationPort?: number;
  readonly direction?: "Inbound" | "Outbound";
  readonly ipAddresses?: readonly string[];
  readonly name?: string;
  readonly protocols?: readonly ("TCP" | "UDP")[];
}

/** Adaptive Network Hardening resource properties. */
export interface AdaptiveNetworkHardeningProperties {
  readonly effectiveNetworkSecurityGroups?: readonly EffectiveNetworkSecurityGroups[];
  readonly rules?: readonly Rule[];
  readonly rulesCalculationTime?: string;
}

/** The resource describing Adaptive Network Hardening settings for an Azure resource. */
export interface AdaptiveNetworkHardening {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: AdaptiveNetworkHardeningProperties;
  readonly type?: string;
}

/** Response for the List Adaptive Network Hardenings API service call. */
export interface AdaptiveNetworkHardeningsList {
  readonly nextLink?: string;
  readonly value?: readonly AdaptiveNetworkHardening[];
}

/** Request body describing the rules to enforce. */
export interface AdaptiveNetworkHardeningEnforceRequest {
  readonly networkSecurityGroups: readonly string[];
  readonly rules: readonly Rule[];
}

/** Error details returned by the service. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
}

/** Error response structure. */
export interface ErrorResponse {
  readonly error?: ErrorDetails;
}

/** Constructor options for {@link AdaptiveNetworkHardeningsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2015-06-01-preview`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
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

/** Path parameters shared by every operation of the extended resource scope. */
export interface ExtendedResourceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly resourceNamespace: string;
  readonly resourceType: string;
  readonly resourceName: string;
}

/** Path parameters identifying a single Adaptive Network Hardening resource. */
export interface AdaptiveNetworkHardeningParams extends ExtendedResourceParams {
  readonly adaptiveNetworkHardeningResourceName: string;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2015-06-01-preview";
const EXTENDED_RESOURCE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.Security/adaptiveNetworkHardenings";
const ADAPTIVE_NETWORK_HARDENING_PATH = `${EXTENDED_RESOURCE_PATH}/{adaptiveNetworkHardeningResourceName}`;
const ENFORCE_PATH = `${ADAPTIVE_NETWORK_HARDENING_PATH}/{adaptiveNetworkHardeningEnforceAction}`;
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const RESOURCE_ID_PARAMS: ReadonlySet<string> = new Set(["resourceNamespace", "resourceType", "resourceName"]);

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

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function encodeResourcePath(value: string): string {
  const segments: string[] = [];
  for (const part of value.split("/")) {
    if (part.length === 0) {
      continue;
    }
    if (part === "." || part === "..") {
      throw new Error("Path traversal segment rejected");
    }
    segments.push(encodeURIComponent(part));
  }
  if (segments.length === 0) {
    throw new Error("Missing path parameter");
  }
  return segments.join("/");
}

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

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return RESOURCE_ID_PARAMS.has(key) ? encodeResourcePath(value) : encodeSegment(key, value);
  });
  return filled.replace(/\/{2,}/g, "/");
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

/**
 * Typed client for the Azure Security Center adaptive network hardenings API.
 *
 * @example
 * const client = new AdaptiveNetworkHardeningsClient({ token: process.env.AZURE_TOKEN });
 * const list = await client.listByExtendedResource({ ...scope });
 */
export class AdaptiveNetworkHardeningsClient {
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

  /** `GET .../adaptiveNetworkHardenings` - lists the resources in scope of an extended resource. */
  async listByExtendedResource(
    params: ExtendedResourceParams,
    options: RequestOptions = {}
  ): Promise<AdaptiveNetworkHardeningsList> {
    const path = fillPath(EXTENDED_RESOURCE_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      resourceNamespace: params.resourceNamespace,
      resourceType: params.resourceType,
      resourceName: params.resourceName,
    });
    return this.send<AdaptiveNetworkHardeningsList>("GET", path, { signal: options.signal });
  }

  /** `GET .../adaptiveNetworkHardenings/{adaptiveNetworkHardeningResourceName}` - gets a single resource. */
  async get(
    params: AdaptiveNetworkHardeningParams,
    options: RequestOptions = {}
  ): Promise<AdaptiveNetworkHardening> {
    const path = fillPath(ADAPTIVE_NETWORK_HARDENING_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      resourceNamespace: params.resourceNamespace,
      resourceType: params.resourceType,
      resourceName: params.resourceName,
      adaptiveNetworkHardeningResourceName: params.adaptiveNetworkHardeningResourceName,
    });
    return this.send<AdaptiveNetworkHardening>("GET", path, { signal: options.signal });
  }

  /** `POST .../adaptiveNetworkHardenings/{name}/enforce` - enforces the given rules on the NSGs. */
  async enforce(
    params: AdaptiveNetworkHardeningParams,
    body: AdaptiveNetworkHardeningEnforceRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(ENFORCE_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      resourceNamespace: params.resourceNamespace,
      resourceType: params.resourceType,
      resourceName: params.resourceName,
      adaptiveNetworkHardeningResourceName: params.adaptiveNetworkHardeningResourceName,
      adaptiveNetworkHardeningEnforceAction: "enforce",
    });
    await this.sendRaw("POST", path, { body, signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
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

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new AdaptiveNetworkHardeningsClient(options)`. */
export function createClient(options: ClientOptions = {}): AdaptiveNetworkHardeningsClient {
  return new AdaptiveNetworkHardeningsClient(options);
}
