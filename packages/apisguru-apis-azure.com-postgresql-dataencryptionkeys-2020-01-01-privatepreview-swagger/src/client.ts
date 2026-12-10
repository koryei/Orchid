/**
 * Zero-dependency TypeScript SDK for the Azure PostgreSQL Data Encryption Keys
 * API (`apisguru-apis-azure.com-postgresql-dataencryptionkeys-2020-01-01-privatepreview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const KEYS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/keys";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: KEYS_PATH, operationId: "ServerKeys_ListByInstance" },
  { method: "DELETE", path: `${KEYS_PATH}/{keyName}`, operationId: "ServerKeys_Delete" },
  { method: "GET", path: `${KEYS_PATH}/{keyName}`, operationId: "ServerKeys_Get" },
  { method: "PUT", path: `${KEYS_PATH}/{keyName}`, operationId: "ServerKeys_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Base shape of every Azure Resource Manager proxy resource. */
export interface ProxyResource {
  id?: string;
  name?: string;
  type?: string;
}

/** The key type, currently only `AzureKeyVault`. */
export type ServerKeyType = "AzureKeyVault";

/** Properties for a key execution. */
export interface ServerKeyProperties {
  creationDate?: string;
  serverKeyType: ServerKeyType;
  uri?: string;
}

/** A PostgreSQL Server key. */
export interface ServerKey extends ProxyResource {
  kind?: string;
  properties?: ServerKeyProperties;
}

/** A list of PostgreSQL Server keys. */
export interface ServerKeyListResult {
  nextLink?: string;
  value?: ServerKey[];
}

/** Error body returned by the management service. */
export interface CloudErrorBody {
  code?: string;
  details?: CloudErrorBody[];
  message?: string;
  target?: string;
}

/** An error response from the management service. */
export interface CloudError {
  error?: CloudErrorBody;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2020-01-01-privatepreview`. */
  apiVersion?: string;
  /** Default subscription id used by every operation. */
  subscriptionId?: string;
  /** Default resource group used by every operation. */
  resourceGroupName?: string;
  /** Default server name used by every operation. */
  serverName?: string;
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

/** Scope shared by every server key operation. */
export interface ServerScope {
  subscriptionId?: string;
  resourceGroupName?: string;
  serverName?: string;
}

/** Options accepted by `ServerKeys_ListByInstance`. */
export interface ListServerKeysParams extends ServerScope {}

/** Options accepted by `ServerKeys_Get` and `ServerKeys_Delete`. */
export interface ServerKeyParams extends ServerScope {
  keyName: string;
}

/** Options accepted by `ServerKeys_CreateOrUpdate`. */
export interface CreateOrUpdateServerKeyParams extends ServerScope {
  keyName: string;
  body: ServerKey;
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
const DEFAULT_API_VERSION = "2020-01-01-privatepreview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (raw.includes("..") || raw.includes("\\") || raw.includes("/")) {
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Typed client for the Azure PostgreSQL Data Encryption Keys API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const keys = await client.listServerKeys({ resourceGroupName: "rg1", serverName: "pg1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  readonly resourceGroupName: string | undefined;
  readonly serverName: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.resourceGroupName = options.resourceGroupName;
    this.serverName = options.serverName;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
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

  private resolve(value: string | undefined, fallback: string | undefined, name: string): string {
    const resolved = value ?? fallback;
    if (!resolved) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return resolved;
  }

  private keysPath(scope: ServerScope): string {
    const subscription = encodeSegment(this.resolve(scope.subscriptionId, this.subscriptionId, "subscriptionId"));
    const resourceGroup = encodeSegment(
      this.resolve(scope.resourceGroupName, this.resourceGroupName, "resourceGroupName")
    );
    const server = encodeSegment(this.resolve(scope.serverName, this.serverName, "serverName"));
    return `/subscriptions/${subscription}/resourceGroups/${resourceGroup}/providers/Microsoft.DBforPostgreSQL/servers/${server}/keys`;
  }

  /** `GET .../servers/{serverName}/keys` — list the keys of a server. */
  async listServerKeys(params: ListServerKeysParams = {}, options: RequestOptions = {}): Promise<ServerKeyListResult> {
    return this.request<ServerKeyListResult>("GET", this.keysPath(params), undefined, options);
  }

  /** `GET .../servers/{serverName}/keys/{keyName}` — get one server key. */
  async getServerKey(params: ServerKeyParams, options: RequestOptions = {}): Promise<ServerKey> {
    return this.request<ServerKey>(
      "GET",
      `${this.keysPath(params)}/${encodeSegment(params.keyName)}`,
      undefined,
      options
    );
  }

  /** `PUT .../servers/{serverName}/keys/{keyName}` — create or update a server key. */
  async createOrUpdateServerKey(
    params: CreateOrUpdateServerKeyParams,
    options: RequestOptions = {}
  ): Promise<ServerKey> {
    return this.request<ServerKey>(
      "PUT",
      `${this.keysPath(params)}/${encodeSegment(params.keyName)}`,
      params.body,
      options
    );
  }

  /** `DELETE .../servers/{serverName}/keys/{keyName}` — delete a server key. */
  async deleteServerKey(params: ServerKeyParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", `${this.keysPath(params)}/${encodeSegment(params.keyName)}`, undefined, options);
  }

  private async request<T>(
    method: string,
    path: string,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion });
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/** Narrow an unknown payload to a `CloudError` envelope. */
export function asCloudError(value: unknown): CloudError | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const error = value["error"];
  if (!isRecord(error)) {
    return undefined;
  }
  return { error: error as CloudErrorBody };
}
