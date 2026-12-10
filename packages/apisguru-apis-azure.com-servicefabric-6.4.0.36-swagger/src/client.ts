import endpointTable from "../endpoints.json";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const TABLE: readonly (readonly string[])[] = endpointTable;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = TABLE.map((row) => ({
  method: String(row[0] ?? ""),
  path: String(row[1] ?? ""),
  operationId: String(row[2] ?? ""),
}));

/** Lookup of every operation by its OpenAPI `operationId`. */
export const ENDPOINTS_BY_ID: Readonly<Record<string, EndpointSpec>> = Object.fromEntries(
  SDK_ENDPOINTS.map((spec) => [spec.operationId, spec])
);

/** A JSON value produced by the Service Fabric REST APIs. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** A JSON object returned by the Service Fabric REST APIs. */
export type JsonObject = { readonly [key: string]: JsonValue | undefined };

/** Paged envelope used by the list operations. */
export interface PagedResult<T = JsonObject> {
  readonly Items?: readonly T[];
  readonly ContinuationToken?: string;
}

/** Cluster aggregated health payload. */
export type ClusterHealth = JsonObject;
/** Node information payload. */
export type NodeInfo = JsonObject;
/** Application information payload. */
export type ApplicationInfo = JsonObject;
/** Partition information payload. */
export type PartitionInfo = JsonObject;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly (string | number)[] | null | undefined;

/** Query-string map accepted by every operation. */
export type QueryInput = Readonly<Record<string, QueryValue>>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the local Service Fabric gateway. */
  baseUrl?: string;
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

/** Per-call options accepted by every operation. */
export interface InvokeOptions {
  /** Values for the `{placeholders}` of the path template. */
  pathParams?: Readonly<Record<string, string | number>>;
  /** Query-string parameters. */
  query?: QueryInput;
  /** JSON request body (objects are serialized). */
  body?: unknown;
  /** Extra headers for this call. */
  headers?: Record<string, string>;
  /** Caller abort signal. */
  signal?: AbortSignal;
  /** Overrides the client timeout for this call. */
  timeoutMs?: number;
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

const DEFAULT_BASE_URL = "http://localhost:19080";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function pathParamNames(template: string): string[] {
  return [...template.matchAll(/\{([^}]+)\}/g)]
    .map((match) => match[1] ?? "")
    .filter((name) => name.length > 0);
}

function fillPath(template: string, params: Readonly<Record<string, string | number>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawName: string) => {
    const value = params[rawName];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${rawName}`);
    }
    const text = String(value);
    if (text === "." || text === ".." || text.includes("\0") || /[\r\n]/.test(text)) {
      throw new Error(`Invalid path parameter value for: ${rawName}`);
    }
    return encodeURIComponent(text);
  });
}

function retryDelay(response: Response, attempt: number, baseDelayMs: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Typed client for the Service Fabric Client APIs.
 *
 * @example
 * const client = new OrchidClient({ baseUrl: "http://localhost:19080" });
 * const health = await client.getClusterHealth();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for an endpoint path template. */
  buildUrl(path: string, query?: QueryInput): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//") || relative.includes("://")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (typeof value === "object") {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Invoke any operation by its `operationId`. */
  call<T = unknown>(operationId: string, options: InvokeOptions = {}): Promise<T> {
    const spec = ENDPOINTS_BY_ID[operationId];
    if (!spec) {
      return Promise.reject(new Error(`Unknown operation: ${operationId}`));
    }
    return this.send<T>(spec.method, spec.path, options);
  }

  /** Bind an `operationId` to a reusable callable. */
  endpoint(operationId: string): (options?: InvokeOptions) => Promise<unknown> {
    return (options) => this.call(operationId, options);
  }

  /** Every operation as a callable map keyed by `operationId`. */
  get operations(): Readonly<Record<string, (options?: InvokeOptions) => Promise<unknown>>> {
    const map: Record<string, (options?: InvokeOptions) => Promise<unknown>> = {};
    for (const spec of SDK_ENDPOINTS) {
      map[spec.operationId] = this.endpoint(spec.operationId);
    }
    return map;
  }

  /** Low-level transport: perform one OpenAPI operation against the gateway. */
  async send<T = unknown>(method: string, pathTemplate: string, options: InvokeOptions = {}): Promise<T> {
    const path = fillPath(pathTemplate, options.pathParams ?? {});
    const url = this.buildUrl(path, options.query);
    const headers = new Headers();
    for (const [key, value] of Object.entries({ ...this.headers, ...options.headers })) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    let payload: string | undefined;
    if (options.body !== undefined) {
      payload = typeof options.body === "string" ? options.body : JSON.stringify(options.body);
      if (!headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
      }
    }
    const timeoutMs = options.timeoutMs ?? this.timeoutMs;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelay(response, attempt, this.baseDelayMs));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  /** `GET /$/GetClusterHealth` */
  getClusterHealth(query?: QueryInput, options: InvokeOptions = {}): Promise<ClusterHealth> {
    return this.call<ClusterHealth>("GetClusterHealth", { ...options, ...(query ? { query } : {}) });
  }

  /** `GET /$/GetClusterManifest` */
  getClusterManifest(query?: QueryInput, options: InvokeOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("GetClusterManifest", { ...options, ...(query ? { query } : {}) });
  }

  /** `POST /$/ReportClusterHealth` */
  reportClusterHealth(body: unknown, query?: QueryInput, options: InvokeOptions = {}): Promise<unknown> {
    return this.call("ReportClusterHealth", { ...options, body, ...(query ? { query } : {}) });
  }

  /** `GET /Nodes` */
  getNodeInfoList(query?: QueryInput, options: InvokeOptions = {}): Promise<PagedResult<NodeInfo>> {
    return this.call<PagedResult<NodeInfo>>("GetNodeInfoList", { ...options, ...(query ? { query } : {}) });
  }

  /** `GET /Applications` */
  getApplicationInfoList(query?: QueryInput, options: InvokeOptions = {}): Promise<PagedResult<ApplicationInfo>> {
    return this.call<PagedResult<ApplicationInfo>>("GetApplicationInfoList", {
      ...options,
      ...(query ? { query } : {}),
    });
  }

  /** `GET /Applications/{applicationId}/$/GetServices` */
  getServiceInfoList(
    applicationId: string,
    query?: QueryInput,
    options: InvokeOptions = {}
  ): Promise<PagedResult<JsonObject>> {
    return this.call<PagedResult<JsonObject>>("GetServiceInfoList", {
      ...options,
      pathParams: { applicationId },
      ...(query ? { query } : {}),
    });
  }

  /** `GET /Partitions/{partitionId}` */
  getPartitionInfo(partitionId: string, query?: QueryInput, options: InvokeOptions = {}): Promise<PartitionInfo> {
    return this.call<PartitionInfo>("GetPartitionInfo", {
      ...options,
      pathParams: { partitionId },
      ...(query ? { query } : {}),
    });
  }

  /** `POST /Applications/{applicationId}/$/Delete` */
  deleteApplication(applicationId: string, query?: QueryInput, options: InvokeOptions = {}): Promise<unknown> {
    return this.call("DeleteApplication", {
      ...options,
      pathParams: { applicationId },
      ...(query ? { query } : {}),
    });
  }

  /** `GET /ImageStore/{contentPath}` */
  getImageStoreContent(contentPath: string, query?: QueryInput, options: InvokeOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("GetImageStoreContent", {
      ...options,
      pathParams: { contentPath },
      ...(query ? { query } : {}),
    });
  }

  /** `GET /Nodes/{nodeName}` */
  getNodeInfo(nodeName: string, query?: QueryInput, options: InvokeOptions = {}): Promise<NodeInfo> {
    return this.call<NodeInfo>("GetNodeInfo", { ...options, pathParams: { nodeName }, ...(query ? { query } : {}) });
  }

  /** Path placeholders of an operation, useful to build MCP schemas. */
  static pathParamNames(path: string): string[] {
    return pathParamNames(path);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
