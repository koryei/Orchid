/**
 * Zero-dependency TypeScript SDK for the Azure API Management workspace
 * diagnostics API (`azure-apimanagement-...-preview-2023-09-38`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/workspaces/{workspaceId}";

function ep(method: string, path: string, operationId: string): EndpointSpec {
  return { method, path, operationId };
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  ep("GET", `${SERVICE_BASE}/diagnostics`, "WorkspaceDiagnostic_ListByWorkspace"),
  ep("HEAD", `${SERVICE_BASE}/diagnostics/{diagnosticId}`, "WorkspaceDiagnostic_GetEntityTag"),
  ep("GET", `${SERVICE_BASE}/diagnostics/{diagnosticId}`, "WorkspaceDiagnostic_Get"),
  ep("PUT", `${SERVICE_BASE}/diagnostics/{diagnosticId}`, "WorkspaceDiagnostic_CreateOrUpdate"),
  ep("PATCH", `${SERVICE_BASE}/diagnostics/{diagnosticId}`, "WorkspaceDiagnostic_Update"),
  ep("DELETE", `${SERVICE_BASE}/diagnostics/{diagnosticId}`, "WorkspaceDiagnostic_Delete"),
  ep("GET", `${SERVICE_BASE}/apis/{apiId}/diagnostics`, "WorkspaceApiDiagnostic_ListByWorkspace"),
  ep(
    "HEAD",
    `${SERVICE_BASE}/apis/{apiId}/diagnostics/{diagnosticId}`,
    "WorkspaceApiDiagnostic_GetEntityTag"
  ),
  ep("GET", `${SERVICE_BASE}/apis/{apiId}/diagnostics/{diagnosticId}`, "WorkspaceApiDiagnostic_Get"),
  ep(
    "PUT",
    `${SERVICE_BASE}/apis/{apiId}/diagnostics/{diagnosticId}`,
    "WorkspaceApiDiagnostic_CreateOrUpdate"
  ),
  ep("PATCH", `${SERVICE_BASE}/apis/{apiId}/diagnostics/{diagnosticId}`, "WorkspaceApiDiagnostic_Update"),
  ep(
    "DELETE",
    `${SERVICE_BASE}/apis/{apiId}/diagnostics/{diagnosticId}`,
    "WorkspaceApiDiagnostic_Delete"
  ),
];

const ENDPOINT_BY_ID: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((entry) => [entry.operationId, entry])
);

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** Parameters identifying an API Management workspace. */
export type ServiceParams = {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  workspaceId: string;
};

/** OData paging and filter query parameters shared by the list operations. */
export type ListQuery = {
  "$filter"?: string;
  "$top"?: number;
  "$skip"?: number;
};

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
  readonly body?: unknown;
}

/** A generic API Management resource envelope. */
export interface ApiManagementResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly [property: string]: unknown;
}

/** Paged collection envelope used by the list operations. */
export interface PagedCollection<T = ApiManagementResource> {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly T[];
}

/** Error Field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error Body contract. */
export interface ErrorBodyContract {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Pipeline diagnostic settings. */
export interface PipelineDiagnosticSettings {
  readonly request?: { readonly body?: { readonly bytesToLog?: number }; readonly headers?: readonly string[] };
  readonly response?: { readonly body?: { readonly bytesToLog?: number }; readonly headers?: readonly string[] };
}

/** Diagnostic contract. */
export interface DiagnosticContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly alwaysLog?: string;
  readonly backend?: { readonly request?: unknown; readonly response?: unknown };
  readonly frontend?: PipelineDiagnosticSettings;
  readonly httpCorrelationProtocol?: string;
  readonly logClientIp?: boolean;
  readonly loggerId?: string;
  readonly metrics?: boolean;
  readonly operationNameFormat?: string;
  readonly sampling?: { readonly percentage?: number; readonly samplingType?: string };
  readonly verbosity?: string;
}

/** Diagnostic update contract. */
export interface DiagnosticUpdateContract {
  readonly properties?: Partial<DiagnosticContract>;
}

/** Diagnostic collection envelope. */
export interface DiagnosticCollection {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly DiagnosticContract[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
const DEFAULT_API_VERSION = "2023-09-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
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

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure API Management workspace diagnostics API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const diagnostics = await client.call("WorkspaceDiagnostic_ListByWorkspace", {
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 *   workspaceId: "ws",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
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

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * Invoke any operation of {@link SDK_ENDPOINTS} by its `operationId`.
   *
   * Path placeholders are filled from `params`, `ifMatch` becomes the
   * `If-Match` header, `apiVersion` overrides the client default and every
   * remaining entry is serialized as a query-string parameter.
   */
  async call<T = ApiManagementResource>(
    operationId: string,
    params: object = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const endpoint = ENDPOINT_BY_ID.get(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }

    const query: Record<string, QueryValue> = {};
    let ifMatch: string | undefined;
    let apiVersion = options.apiVersion ?? this.apiVersion;
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined || value === null) continue;
      if (key === "ifMatch") {
        ifMatch = String(value);
        continue;
      }
      if (key === "apiVersion") {
        apiVersion = String(value);
        continue;
      }
      query[key] = value as QueryValue;
    }

    const pathParams: Record<string, PathValue> = {};
    for (const match of endpoint.path.matchAll(/\{([^}]+)\}/g)) {
      const key = match[1];
      if (!key) continue;
      const value = query[key];
      if (value === undefined || value === null) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      pathParams[key] = value;
      delete query[key];
    }

    const url = this.buildUrl(endpoint.path, pathParams, { ...query, "api-version": apiVersion });
    const hasBody = options.body !== undefined;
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
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }
        if (ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(ifMatch));
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, {
          method: endpoint.method,
          headers,
          body: hasBody ? JSON.stringify(options.body) : undefined,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${endpoint.method} ${endpoint.path}`,
          response.status,
          parsed
        );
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
    throw new Error(`Request failed: ${endpoint.method} ${endpoint.path}`);
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
