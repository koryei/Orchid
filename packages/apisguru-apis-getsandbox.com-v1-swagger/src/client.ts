/**
 * Zero-dependency TypeScript SDK for the getsandbox.com Sandbox API (v1).
 * Built only on Web Standards: fetch, URL, Headers and AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type QueryValue = string | number | boolean | undefined;

export interface RequestOptions {
  query?: Record<string, QueryValue>;
  body?: unknown;
  signal?: AbortSignal;
  headers?: Record<string, string>;
}

export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  maxRetryDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: FetchLike;
  headers?: Record<string, string>;
}

export interface SandboxSearchQuery {
  fromTimestamp?: number;
  sourceSandboxes?: string;
  keyword?: string;
  allTypes?: boolean;
  maxResults?: number;
}

export interface SandboxesQuery {
  filterType?: string;
}

export interface SandboxRef {
  sandboxName: string;
}

export interface PropertyBag {
  [key: string]: unknown;
}

export interface RouteConfig {
  errorStrategy?: "NONE" | "TIMEOUT" | "SERVICE_DOWN";
  latencyMs?: number;
  latencyMultiplier?: number;
  latencyType?: "NONE" | "CONSTANT" | "LINEAR";
  method?: string;
  path?: string;
}

export interface ConfiguredRouteDetails {
  activeErrorOverride?: boolean;
  activeLatency?: boolean;
  defaultLatency?: number;
  errorOverrideType: "NONE" | "TIMEOUT" | "SERVICE_DOWN";
  loadLatency?: number;
  loadThreshold?: number;
  method?: string;
  path?: string;
  properties?: Record<string, string>;
  routeConfig?: RouteConfig;
  transport?: string;
}

export interface SandboxError {
  code?: string;
  detailedMessage?: string;
  field?: string;
  message?: string;
}

export interface RuntimeRequest {
  body?: string;
  contentType?: string;
  fullSandboxId?: string;
  fullSandboxName?: string;
  headers?: Record<string, string>;
  ip?: string;
  properties?: Record<string, string>;
  receivedTimestamp?: number;
  sandboxId?: string;
  sandboxName?: string;
  transport?: string;
}

export interface RuntimeResponse {
  body?: string;
  durationMillis?: number;
  error?: SandboxError;
  headers?: Record<string, string>;
  respondedTimestamp?: number;
  responseDelay?: number;
  transport?: string;
}

export interface RuntimeTransaction {
  request?: RuntimeRequest;
  responses?: RuntimeResponse[];
  sandboxName?: string;
}

export interface ActivityMessage {
  createdTimestamp?: number;
  message?: string;
  messageObject?: RuntimeTransaction;
  messageType?: "request" | "log";
  sandboxId?: string;
}

export interface Sandbox {
  apiDefinition?: "None" | "Apiary" | "Swagger_V2_Json" | "RAML_V08" | "WSDL";
  childSandboxes?: Sandbox[];
  configuredRoutes?: ConfiguredRouteDetails[];
  description?: string;
  gitAccessToken?: string;
  gitUrl?: string;
  hasRepository?: boolean;
  id?: string;
  ipWhitelist?: string[];
  name: string;
  parentSandbox?: Sandbox;
  properties?: Record<string, PropertyBag>;
  proxyStatus?: "STARTED" | "STOPPED";
  runtimeVersion?: "VERSION_1" | "VERSION_2";
  sandboxUrl?: string;
  stackType?: "JavaScript";
  transportType?: "HTTP";
}

export interface CreateSandbox {
  commitBaseTemplate?: boolean;
  description?: string;
  name?: string;
  ownerOrganisationName?: string;
  parentSandboxName?: string;
  transportType?: "HTTP";
}

/** Raw transport result used by operations whose spec defines no JSON schema. */
export interface RawResponse {
  status: number;
  headers: Record<string, string>;
  body: string;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/1/activity/search", operationId: "getSandboxesActivity" },
  { method: "GET", path: "/1/sandboxes", operationId: "getSandboxes" },
  { method: "POST", path: "/1/sandboxes", operationId: "createSandbox" },
  { method: "DELETE", path: "/1/sandboxes/{sandboxName}", operationId: "deleteSandbox" },
  { method: "GET", path: "/1/sandboxes/{sandboxName}", operationId: "getSandbox" },
  { method: "PUT", path: "/1/sandboxes/{sandboxName}", operationId: "updateSandbox" },
  { method: "GET", path: "/1/sandboxes/{sandboxName}/fork", operationId: "forkSandbox" },
  { method: "DELETE", path: "/1/sandboxes/{sandboxName}/state", operationId: "deleteSandboxState" },
  { method: "GET", path: "/1/sandboxes/{sandboxName}/state", operationId: "getSandboxState" },
];

const DEFAULT_BASE_URL = "https://getsandbox.com/api";

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

/** Escapes a single path parameter and rejects traversal / control characters. */
export function encodePathSegment(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[/\\?#\u0000-\u001f\u007f]/.test(trimmed)) {
    throw new Error("Path parameter contains forbidden characters");
  }
  if (trimmed === "." || trimmed === "..") {
    throw new Error("Path parameter must not traverse directories");
  }
  return encodeURIComponent(trimmed);
}

function buildUrl(baseUrl: string, path: string, query?: Record<string, QueryValue>): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined) continue;
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function parsePayload(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function headerRecord(headers: Headers): Record<string, string> {
  const out: Record<string, string> = {};
  headers.forEach((value, key) => {
    out[key] = value;
  });
  return out;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function retryAfterMs(response: Response, attempt: number, baseDelayMs: number, cap: number): number {
  const raw = response.headers.get("Retry-After");
  const seconds = raw === null ? Number.NaN : Number(raw);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000 + attempt, cap);
  }
  return Math.min(baseDelayMs * 2 ** attempt, cap);
}

export class SandboxClient {
  private readonly baseUrl: string;
  private readonly fetchFn: FetchLike;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxRetryDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.maxRetryDelayMs = options.maxRetryDelayMs ?? 2_000;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async send(method: string, path: string, options: RequestOptions = {}): Promise<Response> {
    const url = buildUrl(this.baseUrl, path, options.query);
    let lastError: unknown = new Error("Request failed");
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      let payload: string | undefined;
      if (options.body !== undefined) {
        payload = JSON.stringify(options.body);
        if (!headers.has("Content-Type")) {
          headers.set("Content-Type", "application/json");
        }
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onOuterAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", onOuterAbort);
      try {
        if (options.signal?.aborted) {
          throw new Error("Request aborted");
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        if (!response.ok && RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await delay(
            retryAfterMs(response, attempt, this.baseDelayMs, this.maxRetryDelayMs),
          );
          continue;
        }
        return response;
      } catch (error) {
        lastError = error;
        if (attempt < this.maxRetries) {
          await delay(Math.min(this.baseDelayMs * 2 ** attempt, this.maxRetryDelayMs));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onOuterAbort);
      }
    }
    throw lastError;
  }

  private async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const response = await this.send(method, path, options);
    const text = await response.text();
    const parsed = parsePayload(text);
    if (!response.ok) {
      throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
    }
    return parsed as T;
  }

  private async requestRaw(method: string, path: string, options: RequestOptions = {}): Promise<RawResponse> {
    const response = await this.send(method, path, options);
    const body = await response.text();
    if (!response.ok) {
      throw new ApiError(`HTTP ${response.status}`, response.status, parsePayload(body));
    }
    return { status: response.status, headers: headerRecord(response.headers), body };
  }

  /** Search Sandbox activity messages (GET /1/activity/search). */
  async getSandboxesActivity(query: SandboxSearchQuery = {}): Promise<ActivityMessage[]> {
    return this.request<ActivityMessage[]>("GET", "/1/activity/search", {
      query: {
        fromTimestamp: query.fromTimestamp,
        sourceSandboxes: query.sourceSandboxes,
        keyword: query.keyword,
        allTypes: query.allTypes,
        maxResults: query.maxResults,
      },
    });
  }

  /** List Sandboxes visible to the caller (GET /1/sandboxes). */
  async getSandboxes(query: SandboxesQuery = {}): Promise<Sandbox[]> {
    return this.request<Sandbox[]>("GET", "/1/sandboxes", { query: { filterType: query.filterType } });
  }

  /** Create a Sandbox (POST /1/sandboxes). */
  async createSandbox(body: CreateSandbox): Promise<Sandbox> {
    return this.request<Sandbox>("POST", "/1/sandboxes", { body });
  }

  /** Delete a Sandbox by name (DELETE /1/sandboxes/{sandboxName}). */
  async deleteSandbox(params: SandboxRef): Promise<RawResponse> {
    const name = encodePathSegment(params.sandboxName);
    return this.requestRaw("DELETE", `/1/sandboxes/${name}`);
  }

  /** Read a Sandbox by name (GET /1/sandboxes/{sandboxName}). */
  async getSandbox(params: SandboxRef): Promise<Sandbox> {
    const name = encodePathSegment(params.sandboxName);
    return this.request<Sandbox>("GET", `/1/sandboxes/${name}`);
  }

  /** Update a Sandbox by name (PUT /1/sandboxes/{sandboxName}). */
  async updateSandbox(params: SandboxRef, body: Sandbox): Promise<Sandbox> {
    const name = encodePathSegment(params.sandboxName);
    return this.request<Sandbox>("PUT", `/1/sandboxes/${name}`, { body });
  }

  /** Fork a Sandbox into a clone owned by the caller (GET /1/sandboxes/{sandboxName}/fork). */
  async forkSandbox(params: SandboxRef): Promise<Sandbox> {
    const name = encodePathSegment(params.sandboxName);
    return this.request<Sandbox>("GET", `/1/sandboxes/${name}/fork`);
  }

  /** Clear the stored state of a Sandbox (DELETE /1/sandboxes/{sandboxName}/state). */
  async deleteSandboxState(params: SandboxRef): Promise<RawResponse> {
    const name = encodePathSegment(params.sandboxName);
    return this.requestRaw("DELETE", `/1/sandboxes/${name}/state`);
  }

  /** Read the stored state of a Sandbox (GET /1/sandboxes/{sandboxName}/state). */
  async getSandboxState(params: SandboxRef): Promise<RawResponse> {
    const name = encodePathSegment(params.sandboxName);
    return this.requestRaw("GET", `/1/sandboxes/${name}/state`);
  }
}

export function createClient(options: ClientOptions = {}): SandboxClient {
  return new SandboxClient(options);
}
