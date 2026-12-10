/**
 * Zero-dependency TypeScript SDK for the Azure Automation Connection API
 * (`apisguru-apis-azure.com-automation-connection-2015-10-31-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Automation Connection OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/connections",
    operationId: "Connection_ListByAutomationAccount",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/connections/{connectionName}",
    operationId: "Connection_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/connections/{connectionName}",
    operationId: "Connection_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/connections/{connectionName}",
    operationId: "Connection_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/connections/{connectionName}",
    operationId: "Connection_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The connection type property associated with the entity. */
export interface ConnectionTypeAssociationProperty {
  readonly name?: string;
}

/** Definition of the connection properties. */
export interface ConnectionProperties {
  readonly connectionType?: ConnectionTypeAssociationProperty;
  readonly creationTime?: string;
  readonly description?: string;
  readonly fieldDefinitionValues?: Readonly<Record<string, string>>;
  readonly lastModifiedTime?: string;
}

/** Definition of the connection. */
export interface Connection {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: ConnectionProperties;
}

/** The response model for the list connection operation. */
export interface ConnectionListResult {
  readonly nextLink?: string;
  readonly value?: readonly Connection[];
}

/** The properties of the create connection properties. */
export interface ConnectionCreateOrUpdateProperties {
  readonly connectionType: ConnectionTypeAssociationProperty;
  readonly description?: string;
  readonly fieldDefinitionValues?: Readonly<Record<string, string>>;
}

/** The parameters supplied to the create or update connection operation. */
export interface ConnectionCreateOrUpdateParameters {
  readonly name: string;
  readonly properties: ConnectionCreateOrUpdateProperties;
}

/** The properties of the update connection operation. */
export interface ConnectionUpdateProperties {
  readonly description?: string;
  readonly fieldDefinitionValues?: Readonly<Record<string, string>>;
}

/** The parameters supplied to the update connection operation. */
export interface ConnectionUpdateParameters {
  readonly name?: string;
  readonly properties?: ConnectionUpdateProperties;
}

/** Error response of an operation failure. */
export interface AutomationErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link AutomationConnectionClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  if (value === "." || value === ".." || value.includes("/")) {
    throw new Error("Path traversal segment rejected");
  }
  return encodeURIComponent(value);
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

/**
 * Typed client for the Azure Automation Connection management API.
 *
 * @example
 * const client = new AutomationConnectionClient({ token: process.env.AZURE_TOKEN });
 * const page = await client.listConnections("sub", "rg", "account");
 */
export class AutomationConnectionClient {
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

  /** `GET .../connections` - retrieve a list of connections. */
  async listConnections(
    subscriptionId: string,
    resourceGroupName: string,
    automationAccountName: string,
    options: RequestOptions = {}
  ): Promise<ConnectionListResult> {
    return this.send<ConnectionListResult>(
      "GET",
      this.connectionsPath(subscriptionId, resourceGroupName, automationAccountName),
      { signal: options.signal }
    );
  }

  /** `GET .../connections` following every `nextLink` page. */
  async listAllConnections(
    subscriptionId: string,
    resourceGroupName: string,
    automationAccountName: string,
    options: RequestOptions = {}
  ): Promise<readonly Connection[]> {
    const collected: Connection[] = [];
    let page = await this.listConnections(
      subscriptionId,
      resourceGroupName,
      automationAccountName,
      options
    );
    for (const item of page.value ?? []) {
      collected.push(item);
    }
    let guard = 0;
    while (page.nextLink !== undefined && page.nextLink.length > 0) {
      guard += 1;
      if (guard > 1000) {
        throw new Error("Pagination limit exceeded");
      }
      page = await this.followNextLink(page.nextLink, options);
      for (const item of page.value ?? []) {
        collected.push(item);
      }
    }
    return collected;
  }

  /** `GET .../connections/{connectionName}` - retrieve the connection by name. */
  async getConnection(
    subscriptionId: string,
    resourceGroupName: string,
    automationAccountName: string,
    connectionName: string,
    options: RequestOptions = {}
  ): Promise<Connection> {
    return this.send<Connection>(
      "GET",
      this.connectionPath(subscriptionId, resourceGroupName, automationAccountName, connectionName),
      { signal: options.signal }
    );
  }

  /** `PUT .../connections/{connectionName}` - create or update a connection. */
  async createOrUpdateConnection(
    subscriptionId: string,
    resourceGroupName: string,
    automationAccountName: string,
    connectionName: string,
    body: ConnectionCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Connection> {
    return this.send<Connection>(
      "PUT",
      this.connectionPath(subscriptionId, resourceGroupName, automationAccountName, connectionName),
      { body, signal: options.signal }
    );
  }

  /** `PATCH .../connections/{connectionName}` - update a connection. */
  async updateConnection(
    subscriptionId: string,
    resourceGroupName: string,
    automationAccountName: string,
    connectionName: string,
    body: ConnectionUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Connection> {
    return this.send<Connection>(
      "PATCH",
      this.connectionPath(subscriptionId, resourceGroupName, automationAccountName, connectionName),
      { body, signal: options.signal }
    );
  }

  /** `DELETE .../connections/{connectionName}` - delete the connection. */
  async deleteConnection(
    subscriptionId: string,
    resourceGroupName: string,
    automationAccountName: string,
    connectionName: string,
    options: RequestOptions = {}
  ): Promise<Connection | undefined> {
    const result = await this.sendRaw(
      "DELETE",
      this.connectionPath(subscriptionId, resourceGroupName, automationAccountName, connectionName),
      { signal: options.signal }
    );
    return result.data as Connection | undefined;
  }

  private connectionsPath(
    subscriptionId: string,
    resourceGroupName: string,
    automationAccountName: string
  ): string {
    return fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/connections",
      { subscriptionId, resourceGroupName, automationAccountName }
    );
  }

  private connectionPath(
    subscriptionId: string,
    resourceGroupName: string,
    automationAccountName: string,
    connectionName: string
  ): string {
    return fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/connections/{connectionName}",
      { subscriptionId, resourceGroupName, automationAccountName, connectionName }
    );
  }

  private async followNextLink(
    nextLink: string,
    options: RequestOptions
  ): Promise<ConnectionListResult> {
    const url = new URL(nextLink);
    if (url.origin !== new URL(this.baseUrl).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const query: Record<string, string> = {};
    url.searchParams.forEach((value, key) => {
      query[key] = value;
    });
    return this.send<ConnectionListResult>("GET", url.pathname, { query, signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...options.query });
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

/** Convenience factory mirroring `new AutomationConnectionClient(options)`. */
export function createClient(options: ClientOptions = {}): AutomationConnectionClient {
  return new AutomationConnectionClient(options);
}
