/**
 * Zero-dependency TypeScript SDK for the Azure API Management workspace
 * preview service. Uses only Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`.
 */
import {
  ENDPOINT_ROWS,
  SERVICE_BASE,
  WORKSPACE_BASE,
  findEndpoint,
  type EndpointRow,
} from "./endpoints/index";

export { SERVICE_BASE, WORKSPACE_BASE, type EndpointRow };

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_ROWS.map((row) => ({
  method: row.method,
  path: row.path,
  operationId: row.operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Scalar value accepted by path and query parameters. */
export type Scalar = string | number | boolean;

/** Value accepted as a query-string parameter. */
export type QueryValue = Scalar | null | undefined;

/** Everything a caller may pass to a single operation. */
export interface OperationInput {
  pathParams?: Record<string, Scalar>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  headers?: Record<string, string>;
  apiVersion?: string;
  signal?: AbortSignal;
}

/** Result of one successful HTTP call. */
export interface ApiResult<T = unknown> {
  readonly status: number;
  readonly etag?: string;
  readonly data: T;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  baseUrl?: string;
  apiVersion?: string;
  accessToken?: string | (() => string | Promise<string>);
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
}

/** Parameters shared by every service-scoped route. */
export interface ServiceParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Workspace entity. */
export interface WorkspaceContract {
  readonly name?: string;
  readonly properties?: Record<string, unknown>;
}

/** Paged workspace listing. */
export interface WorkspaceCollection {
  readonly value?: readonly WorkspaceContract[];
  readonly nextLink?: string;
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
const DEFAULT_API_VERSION = "2023-05-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: Scalar): string {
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
 * Client for the Azure API Management workspace preview service.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const workspaces = await client.listWorkspaces({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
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
    pathParams: Record<string, Scalar> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const queryIndex = pathTemplate.indexOf("?");
    const rawPath = queryIndex >= 0 ? pathTemplate.slice(0, queryIndex) : pathTemplate;
    const fixedQuery = queryIndex >= 0 ? pathTemplate.slice(queryIndex + 1) : "";
    const resolved = rawPath.replace(/\{([^}]+)\}/g, (_match, key: string) => {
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
    for (const pair of fixedQuery.split("&")) {
      if (pair.length === 0) {
        continue;
      }
      const eq = pair.indexOf("=");
      const key = eq >= 0 ? pair.slice(0, eq) : pair;
      const value = eq >= 0 ? pair.slice(eq + 1) : "";
      url.searchParams.set(key, value);
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Invoke an operation by its OpenAPI `operationId`. */
  async call<T = unknown>(operationId: string, input: OperationInput = {}): Promise<ApiResult<T>> {
    const row = findEndpoint(operationId);
    if (!row) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request<T>(row.method, row.path, input);
  }

  /** `GET .../workspaces` — lists every workspace of the service instance. */
  async listWorkspaces(
    params: ServiceParams,
    input: OperationInput = {}
  ): Promise<ApiResult<WorkspaceCollection>> {
    return this.call<WorkspaceCollection>("Workspace_ListByService", {
      ...input,
      pathParams: { ...input.pathParams, ...params },
    });
  }

  /** `GET .../workspaces/{workspaceId}` — reads one workspace. */
  async getWorkspace(
    params: ServiceParams & { workspaceId: string },
    input: OperationInput = {}
  ): Promise<ApiResult<WorkspaceContract>> {
    return this.call<WorkspaceContract>("Workspace_Get", {
      ...input,
      pathParams: { ...input.pathParams, ...params },
    });
  }

  /** Perform one HTTP call against a known path template. */
  async request<T = unknown>(
    method: string,
    pathTemplate: string,
    input: OperationInput = {}
  ): Promise<ApiResult<T>> {
    const url = this.buildUrl(pathTemplate, input.pathParams ?? {}, {
      ...input.query,
      "api-version": input.apiVersion ?? this.apiVersion,
    });
    let lastError: unknown = null;
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      input.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(input.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (input.body !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (input.body !== undefined) {
          init.body = JSON.stringify(input.body);
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);
        if (response.ok) {
          const etag = response.headers.get("ETag");
          return etag
            ? { status: response.status, etag, data: parsed as T }
            : { status: response.status, data: parsed as T };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${pathTemplate}`,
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
        input.signal?.removeEventListener("abort", forwardAbort);
      }
    }
    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
