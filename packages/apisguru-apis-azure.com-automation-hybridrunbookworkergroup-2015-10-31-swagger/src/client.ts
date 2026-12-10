/**
 * Zero-dependency TypeScript SDK for the Azure Automation hybrid runbook
 * worker group management API
 * (`apisguru-apis-azure.com-automation-hybridrunbookworkergroup-2015-10-31-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/hybridRunbookWorkerGroups";
const ITEM_PATH = `${COLLECTION_PATH}/{hybridRunbookWorkerGroupName}`;

/** 100% of the operations defined in the hybridRunbookWorkerGroup OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: COLLECTION_PATH,
    operationId: "HybridRunbookWorkerGroup_ListByAutomationAccount",
  },
  {
    method: "DELETE",
    path: ITEM_PATH,
    operationId: "HybridRunbookWorkerGroup_Delete",
  },
  {
    method: "GET",
    path: ITEM_PATH,
    operationId: "HybridRunbookWorkerGroup_Get",
  },
  {
    method: "PATCH",
    path: ITEM_PATH,
    operationId: "HybridRunbookWorkerGroup_Update",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Definition of a hybrid runbook worker. */
export interface HybridRunbookWorker {
  readonly ip?: string;
  readonly lastSeenDateTime?: string;
  readonly name?: string;
  readonly registrationTime?: string;
}

/** Definition of a RunAs credential association. */
export interface RunAsCredentialAssociationProperty {
  readonly name?: string;
}

/** Type of the hybrid worker group. */
export type GroupType = "User" | "System" | (string & {});

/** Definition of a hybrid runbook worker group. */
export interface HybridRunbookWorkerGroup {
  readonly credential?: RunAsCredentialAssociationProperty;
  readonly groupType?: GroupType;
  readonly hybridRunbookWorkers?: readonly HybridRunbookWorker[];
  readonly id?: string;
  readonly name?: string;
}

/** Parameters supplied to the update operation. */
export interface HybridRunbookWorkerGroupUpdateParameters {
  readonly credential?: RunAsCredentialAssociationProperty;
}

/** The response model for the list hybrid runbook worker groups operation. */
export interface HybridRunbookWorkerGroupsListResult {
  readonly nextLink?: string;
  readonly value?: readonly HybridRunbookWorkerGroup[];
}

/** Error response of an operation failure. */
export interface AutomationErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link HybridRunbookWorkerGroupClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2015-10-31`. */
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2015-10-31";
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

/** Path parameters of a single hybrid runbook worker group. */
export interface HybridRunbookWorkerGroupKey {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly automationAccountName: string;
  readonly hybridRunbookWorkerGroupName: string;
}

/** Path parameters of the hybrid runbook worker group collection. */
export type HybridRunbookWorkerGroupScope = Omit<HybridRunbookWorkerGroupKey, "hybridRunbookWorkerGroupName">;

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

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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
 * Typed client for the Azure Automation hybrid runbook worker group API.
 *
 * @example
 * const client = new HybridRunbookWorkerGroupClient({ token: process.env.AZURE_TOKEN });
 * const groups = await client.listByAutomationAccount({
 *   subscriptionId,
 *   resourceGroupName: "rg",
 *   automationAccountName: "account",
 * });
 */
export class HybridRunbookWorkerGroupClient {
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

  /**
   * `GET` the hybrid runbook worker group collection - retrieves a list of
   * hybrid runbook worker groups.
   */
  async listByAutomationAccount(
    scope: HybridRunbookWorkerGroupScope,
    params: { filter?: string } = {},
    options: RequestOptions = {}
  ): Promise<HybridRunbookWorkerGroupsListResult> {
    const path = fillPath(COLLECTION_PATH, {
      subscriptionId: scope.subscriptionId,
      resourceGroupName: scope.resourceGroupName,
      automationAccountName: scope.automationAccountName,
    });
    return this.send<HybridRunbookWorkerGroupsListResult>("GET", path, {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `DELETE` a hybrid runbook worker group. */
  async delete(key: HybridRunbookWorkerGroupKey, options: RequestOptions = {}): Promise<void> {
    const path = fillPath(ITEM_PATH, { ...key });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET` a hybrid runbook worker group. */
  async get(key: HybridRunbookWorkerGroupKey, options: RequestOptions = {}): Promise<HybridRunbookWorkerGroup> {
    const path = fillPath(ITEM_PATH, { ...key });
    return this.send<HybridRunbookWorkerGroup>("GET", path, { signal: options.signal });
  }

  /** `PATCH` a hybrid runbook worker group. */
  async update(
    key: HybridRunbookWorkerGroupKey,
    body: HybridRunbookWorkerGroupUpdateParameters,
    options: RequestOptions = {}
  ): Promise<HybridRunbookWorkerGroup> {
    const path = fillPath(ITEM_PATH, { ...key });
    return this.send<HybridRunbookWorkerGroup>("PATCH", path, { body, signal: options.signal });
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

/** Convenience factory mirroring `new HybridRunbookWorkerGroupClient(options)`. */
export function createClient(options: ClientOptions = {}): HybridRunbookWorkerGroupClient {
  return new HybridRunbookWorkerGroupClient(options);
}
