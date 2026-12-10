/**
 * Zero-dependency TypeScript SDK for the Azure Stack Fabric Admin
 * Infrastructure Role Instance API
 * (`apisguru-apis-azure.com-azsadmin-infraroleinstance-2016-05-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/infraRoleInstances";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: BASE, operationId: "InfraRoleInstances_List" },
  { method: "GET", path: `${BASE}/{infraRoleInstance}`, operationId: "InfraRoleInstances_Get" },
  { method: "POST", path: `${BASE}/{infraRoleInstance}/PowerOff`, operationId: "InfraRoleInstances_PowerOff" },
  { method: "POST", path: `${BASE}/{infraRoleInstance}/PowerOn`, operationId: "InfraRoleInstances_PowerOn" },
  { method: "POST", path: `${BASE}/{infraRoleInstance}/Reboot`, operationId: "InfraRoleInstances_Reboot" },
  { method: "POST", path: `${BASE}/{infraRoleInstance}/Shutdown`, operationId: "InfraRoleInstances_Shutdown" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Capacity information for an infrastructure role instance virtual machine. */
export interface InfraRoleInstanceSize {
  readonly cores?: number;
  readonly memoryGb?: number;
}

/** All properties of an infrastructure role instance. */
export interface InfraRoleInstanceModel {
  readonly scaleUnit?: string;
  readonly scaleUnitNode?: string;
  readonly size?: InfraRoleInstanceSize;
  readonly state?: "Stopped" | "Starting" | "Running" | "Stopping";
}

/** The infrastructure role instance resource. */
export interface InfraRoleInstance {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly properties?: InfraRoleInstanceModel;
}

/** Pageable list of infrastructure role instances. */
export interface InfraRoleInstanceList {
  readonly nextLink?: string;
  readonly value?: readonly InfraRoleInstance[];
}

/** Path parameters shared by every operation. */
export interface ScopeParams {
  subscriptionId: string;
  resourceGroupName: string;
  location: string;
}

/** Path parameters identifying one infrastructure role instance. */
export interface InstanceParams extends ScopeParams {
  infraRoleInstance: string;
}

/** Query parameters of `InfraRoleInstances_List`. */
export interface ListParams extends ScopeParams {
  apiVersion?: string;
  filter?: string;
}

/** Query parameters of the single-instance operations. */
export interface InstanceQueryParams extends InstanceParams {
  apiVersion?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI document server URL. */
  baseUrl?: string;
  /** Default `api-version` query value (2016-05-01). */
  apiVersion?: string;
  /** Bearer token or pre-built `Authorization` header value. */
  accessToken?: string;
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
  signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://adminmanagement.local.azurestack.external";
const DEFAULT_API_VERSION = "2016-05-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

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

/**
 * Typed client for the Azure Stack Fabric Admin Infrastructure Role Instance API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const list = await client.listInfraRoleInstances({
 *   subscriptionId: sub,
 *   resourceGroupName: "System.local",
 *   location: "local",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string>,
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `InfraRoleInstances_List` — all infrastructure role instances at a location. */
  async listInfraRoleInstances(
    params: ListParams,
    options: RequestOptions = {}
  ): Promise<InfraRoleInstanceList> {
    return this.request<InfraRoleInstanceList>(
      "GET",
      BASE,
      scopePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion, "$filter": params.filter },
      options
    );
  }

  /** `InfraRoleInstances_Get` — the requested infrastructure role instance. */
  async getInfraRoleInstance(
    params: InstanceQueryParams,
    options: RequestOptions = {}
  ): Promise<InfraRoleInstance> {
    return this.request<InfraRoleInstance>(
      "GET",
      `${BASE}/{infraRoleInstance}`,
      instancePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `InfraRoleInstances_PowerOff` — power off an infrastructure role instance. */
  async powerOffInfraRoleInstance(
    params: InstanceQueryParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request<unknown>(
      "POST",
      `${BASE}/{infraRoleInstance}/PowerOff`,
      instancePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `InfraRoleInstances_PowerOn` — power on an infrastructure role instance. */
  async powerOnInfraRoleInstance(
    params: InstanceQueryParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request<unknown>(
      "POST",
      `${BASE}/{infraRoleInstance}/PowerOn`,
      instancePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `InfraRoleInstances_Reboot` — reboot an infrastructure role instance. */
  async rebootInfraRoleInstance(
    params: InstanceQueryParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request<unknown>(
      "POST",
      `${BASE}/{infraRoleInstance}/Reboot`,
      instancePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `InfraRoleInstances_Shutdown` — shut down an infrastructure role instance. */
  async shutdownInfraRoleInstance(
    params: InstanceQueryParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request<unknown>(
      "POST",
      `${BASE}/{infraRoleInstance}/Shutdown`,
      instancePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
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

function scopePath(params: ScopeParams): Record<string, string> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    location: params.location,
  };
}

function instancePath(params: InstanceParams): Record<string, string> {
  return { ...scopePath(params), infraRoleInstance: params.infraRoleInstance };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
