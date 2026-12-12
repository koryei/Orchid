/**
 * Zero-dependency TypeScript SDK for the Azure API Management SKUs API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-09-4`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** Declared type of a parameter as it appears in the OpenAPI document. */
export type ParamType = "string" | "integer" | "boolean";

/** One parameter accepted by an operation. */
export interface ParamSpec {
  readonly name: string;
  readonly type: ParamType;
  readonly required: boolean;
}

/** One OpenAPI operation with its full parameter surface. */
export interface OperationSpec {
  readonly operationId: string;
  readonly method: string;
  readonly path: string;
  readonly pathParams: readonly ParamSpec[];
  readonly query: readonly ParamSpec[];
  readonly headers: readonly ParamSpec[];
  readonly hasBody: boolean;
}

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations declared in the OpenAPI document. */
export const OPERATIONS: readonly OperationSpec[] = [
  {
    operationId: "ApiManagementSkus_List",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/skus",
    pathParams: [{ name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map((operation) => ({
  method: operation.method,
  path: operation.path,
  operationId: operation.operationId,
}));

/** Union of every `operationId` declared in the OpenAPI document. */
export type OperationId = "ApiManagementSkus_List";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a path, query or header parameter. */
export type ParamValue = string | number | boolean;

/** Call parameters shared by every typed operation method. */
export interface CallParams {
  /** Values for the `{placeholder}` segments of the path template. */
  readonly path?: Readonly<Record<string, ParamValue>>;
  /** Query-string parameters (`api-version`, ...). */
  readonly query?: Readonly<Record<string, ParamValue | undefined>>;
  /** Request headers. */
  readonly headers?: Readonly<Record<string, string | undefined>>;
  /** JSON body for operations that accept one. */
  readonly body?: Record<string, unknown> | readonly unknown[] | string;
  /** Abort signal forwarded to `fetch`. */
  readonly signal?: AbortSignal;
}

/** Normalised, serialisable view of a response. */
export interface ApiResult {
  readonly status: number;
  readonly ok: boolean;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: unknown;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the Azure Resource Manager endpoint. */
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
const API_VERSION_PARAM = "api-version";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const OPERATION_INDEX: ReadonlyMap<string, OperationSpec> = new Map(
  OPERATIONS.map((operation) => [operation.operationId, operation])
);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: ParamValue): string {
  const raw = String(value);
  if (raw.length === 0 || raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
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

function coerceParam(spec: ParamSpec, value: ParamValue | undefined): string | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (spec.type === "integer") {
    const numeric = Number(value);
    if (!Number.isInteger(numeric)) {
      throw new Error(`Parameter ${spec.name} must be an integer`);
    }
    return String(numeric);
  }
  if (spec.type === "boolean") {
    if (value !== true && value !== false && value !== "true" && value !== "false") {
      throw new Error(`Parameter ${spec.name} must be a boolean`);
    }
    return String(value === true || value === "true");
  }
  return String(value);
}

/**
 * Typed client for the Azure API Management SKUs API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const skus = await client.apiManagementSkusList({ path: { subscriptionId } });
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

  /** Look up an operation by its OpenAPI `operationId`. */
  static operation(operationId: string): OperationSpec | undefined {
    return OPERATION_INDEX.get(operationId);
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Readonly<Record<string, ParamValue>> = {},
    query: Readonly<Record<string, ParamValue | undefined>> = {}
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

  /** Execute one operation by its OpenAPI `operationId`. */
  async invoke(operationId: OperationId | string, params: CallParams = {}): Promise<ApiResult> {
    const operation = OPERATION_INDEX.get(operationId);
    if (!operation) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const pathParams: Record<string, ParamValue> = {};
    for (const spec of operation.pathParams) {
      const value = params.path?.[spec.name];
      if (value === undefined) {
        if (spec.required) {
          throw new Error(`Missing required path parameter: ${spec.name}`);
        }
        continue;
      }
      pathParams[spec.name] = value;
    }

    const query: Record<string, ParamValue | undefined> = {};
    for (const spec of operation.query) {
      if (spec.name === API_VERSION_PARAM) {
        query[spec.name] = params.query?.[spec.name] ?? this.apiVersion;
        continue;
      }
      const coerced = coerceParam(spec, params.query?.[spec.name]);
      if (coerced === undefined) {
        if (spec.required) {
          throw new Error(`Missing required query parameter: ${spec.name}`);
        }
        continue;
      }
      query[spec.name] = coerced;
    }

    const headers: Record<string, string | undefined> = {};
    for (const spec of operation.headers) {
      const value = params.headers?.[spec.name];
      if (value === undefined) {
        if (spec.required) {
          throw new Error(`Missing required header: ${spec.name}`);
        }
        continue;
      }
      headers[spec.name] = value;
    }

    return this.request(operation, pathParams, query, headers, params);
  }

  /** List the Microsoft.ApiManagement SKUs available for a subscription. */
  apiManagementSkusList(params?: CallParams): Promise<ApiResult> {
    return this.invoke("ApiManagementSkus_List", params);
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request(
    operation: OperationSpec,
    pathParams: Readonly<Record<string, ParamValue>>,
    query: Readonly<Record<string, ParamValue | undefined>>,
    extraHeaders: Readonly<Record<string, string | undefined>>,
    params: CallParams
  ): Promise<ApiResult> {
    const url = this.buildUrl(operation.path, pathParams, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      params.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        for (const [key, value] of Object.entries(extraHeaders)) {
          if (value !== undefined) {
            headers.set(key, sanitizeHeaderValue(value));
          }
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const init: RequestInit = { method: operation.method, headers, signal: controller.signal };
        if (params.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = typeof params.body === "string" ? params.body : JSON.stringify(params.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);
        const responseHeaders: Record<string, string> = {};
        response.headers.forEach((value, key) => {
          responseHeaders[key.toLowerCase()] = value;
        });

        if (response.ok) {
          return { status: response.status, ok: true, headers: responseHeaders, body: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${operation.method} ${operation.path}`,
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
        params.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${operation.method} ${operation.path}`);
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
