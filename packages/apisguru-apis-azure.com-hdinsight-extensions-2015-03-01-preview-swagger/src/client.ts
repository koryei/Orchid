/**
 * Zero-dependency TypeScript SDK for the HDInsight Management Extensions API
 * (`apisguru-apis-azure.com-hdinsight-extensions-2015-03-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const CLUSTER_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}";

/** 100% of the operations defined in the HDInsight extensions OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "DELETE",
    path: `${CLUSTER_PATH}/extensions/clustermonitoring`,
    operationId: "Extension_DisableMonitoring",
  },
  {
    method: "GET",
    path: `${CLUSTER_PATH}/extensions/clustermonitoring`,
    operationId: "Extension_GetMonitoringStatus",
  },
  {
    method: "PUT",
    path: `${CLUSTER_PATH}/extensions/clustermonitoring`,
    operationId: "Extension_EnableMonitoring",
  },
  {
    method: "DELETE",
    path: `${CLUSTER_PATH}/extensions/{extensionName}`,
    operationId: "Extension_Delete",
  },
  {
    method: "GET",
    path: `${CLUSTER_PATH}/extensions/{extensionName}`,
    operationId: "Extension_Get",
  },
  {
    method: "PUT",
    path: `${CLUSTER_PATH}/extensions/{extensionName}`,
    operationId: "Extension_Create",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The Operations Management Suite (OMS) parameters. */
export interface ClusterMonitoringRequest {
  /** The Operations Management Suite (OMS) workspace key. */
  readonly primaryKey?: string;
  /** The Operations Management Suite (OMS) workspace ID. */
  readonly workspaceId?: string;
}

/** The Operations Management Suite (OMS) status response. */
export interface ClusterMonitoringResponse {
  /** The status of the Operations Management Suite (OMS) on the HDInsight cluster. */
  readonly clusterMonitoringEnabled?: boolean;
  /** The workspace ID of the Operations Management Suite (OMS) on the HDInsight cluster. */
  readonly workspaceId?: string;
}

/** Cluster monitoring extension payload. */
export interface Extension {
  /** The certificate for the cluster monitoring extensions. */
  readonly primaryKey?: string;
  /** The workspace ID for the cluster monitoring extension. */
  readonly workspaceId?: string;
}

/** Azure error envelope returned for failed operations. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Outcome of a long-running (200/202) management operation. */
export interface OperationResult {
  readonly status: number;
  readonly location?: string;
  readonly retryAfter?: string;
  readonly body: unknown;
}

/** Constructor options for {@link HdInsightExtensionsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2015-03-01-preview`. */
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
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2015-03-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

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

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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

function errorCode(body: unknown): string | undefined {
  if (body !== null && typeof body === "object" && !Array.isArray(body)) {
    const candidate = (body as ErrorResponse).code;
    if (typeof candidate === "string" && candidate.length > 0) {
      return candidate;
    }
  }
  return undefined;
}

/**
 * Typed client for the Azure HDInsight extensions management API.
 *
 * @example
 * const client = new HdInsightExtensionsClient({ token: process.env.AZURE_TOKEN });
 * const status = await client.getMonitoringStatus("sub", "rg", "cluster1");
 */
export class HdInsightExtensionsClient {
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

  /** `DELETE .../extensions/clustermonitoring` - disables OMS on the cluster. */
  async disableMonitoring(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    const path = fillPath(`${CLUSTER_PATH}/extensions/clustermonitoring`, {
      subscriptionId,
      resourceGroupName,
      clusterName,
    });
    return this.toOperationResult(await this.sendRaw("DELETE", path, { signal: options.signal }));
  }

  /** `GET .../extensions/clustermonitoring` - OMS status of the cluster. */
  async getMonitoringStatus(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    options: RequestOptions = {}
  ): Promise<ClusterMonitoringResponse> {
    const path = fillPath(`${CLUSTER_PATH}/extensions/clustermonitoring`, {
      subscriptionId,
      resourceGroupName,
      clusterName,
    });
    const result = await this.sendRaw("GET", path, { signal: options.signal });
    return (result.data ?? {}) as ClusterMonitoringResponse;
  }

  /** `PUT .../extensions/clustermonitoring` - enables OMS on the cluster. */
  async enableMonitoring(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    body: ClusterMonitoringRequest,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    const path = fillPath(`${CLUSTER_PATH}/extensions/clustermonitoring`, {
      subscriptionId,
      resourceGroupName,
      clusterName,
    });
    return this.toOperationResult(
      await this.sendRaw("PUT", path, { body, signal: options.signal })
    );
  }

  /** `DELETE .../extensions/{extensionName}` - deletes a cluster extension. */
  async deleteExtension(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    extensionName: string,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    const path = fillPath(`${CLUSTER_PATH}/extensions/{extensionName}`, {
      subscriptionId,
      resourceGroupName,
      clusterName,
      extensionName,
    });
    return this.toOperationResult(await this.sendRaw("DELETE", path, { signal: options.signal }));
  }

  /** `GET .../extensions/{extensionName}` - properties of a cluster extension. */
  async getExtension(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    extensionName: string,
    options: RequestOptions = {}
  ): Promise<Extension> {
    const path = fillPath(`${CLUSTER_PATH}/extensions/{extensionName}`, {
      subscriptionId,
      resourceGroupName,
      clusterName,
      extensionName,
    });
    const result = await this.sendRaw("GET", path, { signal: options.signal });
    return (result.data ?? {}) as Extension;
  }

  /** `PUT .../extensions/{extensionName}` - creates a cluster extension. */
  async createExtension(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    extensionName: string,
    body: Extension,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    const path = fillPath(`${CLUSTER_PATH}/extensions/{extensionName}`, {
      subscriptionId,
      resourceGroupName,
      clusterName,
      extensionName,
    });
    return this.toOperationResult(
      await this.sendRaw("PUT", path, { body, signal: options.signal })
    );
  }

  private toOperationResult(result: RawResult): OperationResult {
    const location = result.headers.get("Location");
    const retryAfter = result.headers.get("Retry-After");
    return {
      status: result.status,
      body: result.data,
      ...(location === null ? {} : { location }),
      ...(retryAfter === null ? {} : { retryAfter }),
    };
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
        const code = errorCode(parsed);
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parsed,
          code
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

/** Convenience factory mirroring `new HdInsightExtensionsClient(options)`. */
export function createClient(options: ClientOptions = {}): HdInsightExtensionsClient {
  return new HdInsightExtensionsClient(options);
}
