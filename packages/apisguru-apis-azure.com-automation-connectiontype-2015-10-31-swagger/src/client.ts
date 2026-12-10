/**
 * Zero-dependency TypeScript SDK for the Azure Automation Connection Type
 * Resource Provider (`apisguru-apis-azure.com-automation-connectiontype-2015-10-31-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/connectionTypes";

const ITEM_PATH = `${COLLECTION_PATH}/{connectionTypeName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: COLLECTION_PATH, operationId: "ConnectionType_ListByAutomationAccount" },
  { method: "DELETE", path: ITEM_PATH, operationId: "ConnectionType_Delete" },
  { method: "GET", path: ITEM_PATH, operationId: "ConnectionType_Get" },
  { method: "PUT", path: ITEM_PATH, operationId: "ConnectionType_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Definition of one connection field. */
export interface FieldDefinition {
  readonly isEncrypted?: boolean;
  readonly isOptional?: boolean;
  readonly type: string;
}

/** Map of field name to its definition. */
export type FieldDefinitionMap = Record<string, FieldDefinition>;

/** Properties of a connection type resource. */
export interface ConnectionTypeProperties {
  readonly creationTime?: string;
  readonly description?: string;
  readonly fieldDefinitions?: FieldDefinitionMap;
  readonly isGlobal?: boolean;
  readonly lastModifiedTime?: string;
}

/** Definition of the connection type. */
export interface ConnectionType {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ConnectionTypeProperties;
  readonly type?: string;
}

/** The properties supplied when creating a connection type. */
export interface ConnectionTypeCreateOrUpdateProperties {
  readonly fieldDefinitions: FieldDefinitionMap;
  readonly isGlobal?: boolean;
}

/** The parameters supplied to the create or update connection type operation. */
export interface ConnectionTypeCreateOrUpdateParameters {
  readonly name: string;
  readonly properties: ConnectionTypeCreateOrUpdateProperties;
}

/** The response model for the list connection type operation. */
export interface ConnectionTypeListResult {
  readonly nextLink?: string;
  readonly value?: readonly ConnectionType[];
}

/** Error response of an operation failure. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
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

/** Scope shared by every Automation account operation. */
export interface AutomationAccountScope {
  subscriptionId: string;
  resourceGroupName: string;
  automationAccountName: string;
  apiVersion?: string;
}

/** Options accepted by the list operation. */
export type ConnectionTypeListParams = AutomationAccountScope;

/** Options accepted by the single-resource operations. */
export interface ConnectionTypeParams extends AutomationAccountScope {
  connectionTypeName: string;
}

/** Options accepted by the create or update operation. */
export interface ConnectionTypeCreateParams extends ConnectionTypeParams {
  body: ConnectionTypeCreateOrUpdateParameters;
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
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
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
 * Typed client for the Azure Automation Connection Type Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const page = await client.connectionTypeListByAutomationAccount({ ...scope });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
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
   * `GET .../connectionTypes` — retrieve a list of connection types.
   */
  async connectionTypeListByAutomationAccount(
    params: ConnectionTypeListParams,
    options: RequestOptions = {}
  ): Promise<ConnectionTypeListResult> {
    return this.request<ConnectionTypeListResult>(
      "GET",
      this.collectionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET .../connectionTypes/{connectionTypeName}` — retrieve the connection
   * type identified by connection type name.
   */
  async connectionTypeGet(
    params: ConnectionTypeParams,
    options: RequestOptions = {}
  ): Promise<ConnectionType> {
    return this.request<ConnectionType>(
      "GET",
      this.itemPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `PUT .../connectionTypes/{connectionTypeName}` — create a connection type.
   */
  async connectionTypeCreateOrUpdate(
    params: ConnectionTypeCreateParams,
    options: RequestOptions = {}
  ): Promise<ConnectionType> {
    return this.request<ConnectionType>(
      "PUT",
      this.itemPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /**
   * `DELETE .../connectionTypes/{connectionTypeName}` — delete the connection type.
   */
  async connectionTypeDelete(
    params: ConnectionTypeParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.itemPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private collectionPath(params: AutomationAccountScope): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Automation/automationAccounts" +
      `/${encodeSegment(params.automationAccountName, "automationAccountName")}/connectionTypes`
    );
  }

  private itemPath(params: ConnectionTypeParams): string {
    return `${this.collectionPath(params)}/${encodeSegment(params.connectionTypeName, "connectionTypeName")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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
