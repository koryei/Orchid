/**
 * Zero-dependency TypeScript SDK for the Azure SQL Database server communication
 * links API (`apisguru-apis-azure.com-sql-servercommunicationlinks-2014-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVER_COMMUNICATION_LINKS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/communicationLinks";
const SERVER_COMMUNICATION_LINK = `${SERVER_COMMUNICATION_LINKS}/{communicationLinkName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SERVER_COMMUNICATION_LINKS, operationId: "ServerCommunicationLinks_ListByServer" },
  { method: "DELETE", path: SERVER_COMMUNICATION_LINK, operationId: "ServerCommunicationLinks_Delete" },
  { method: "GET", path: SERVER_COMMUNICATION_LINK, operationId: "ServerCommunicationLinks_Get" },
  { method: "PUT", path: SERVER_COMMUNICATION_LINK, operationId: "ServerCommunicationLinks_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** ARM resource envelope shared by the communication link payloads. */
export interface ArmResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** The properties of a server communication link. */
export interface ServerCommunicationLinkProperties {
  /** The name of the partner server. */
  readonly partnerServer: string;
  /** The state of the link (read-only). */
  readonly state?: string;
}

/** Server communication link. */
export interface ServerCommunicationLink extends ArmResource {
  /** Communication link kind (read-only, Azure Portal metadata). */
  readonly kind?: string;
  /** Communication link location (read-only). */
  readonly location?: string;
  readonly properties?: ServerCommunicationLinkProperties;
}

/** A list of server communication links. */
export interface ServerCommunicationLinkListResult {
  readonly value?: readonly ServerCommunicationLink[];
}

/** Path parameters identifying a SQL server. */
export interface ServerScope {
  subscriptionId: string;
  resourceGroupName: string;
  serverName: string;
}

/** Path parameters identifying a single communication link. */
export interface CommunicationLinkScope extends ServerScope {
  communicationLinkName: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** `api-version` query parameter (default `2014-04-01`). */
  apiVersion?: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2014-04-01";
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

function segment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the Azure SQL Database server communication links API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const links = await client.listByServer({ subscriptionId, resourceGroupName, serverName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET` on the collection path: gets a list of server communication links. */
  async listByServer(
    scope: ServerScope,
    options: RequestOptions = {}
  ): Promise<ServerCommunicationLinkListResult> {
    return this.request<ServerCommunicationLinkListResult>(
      "GET",
      this.collectionPath(scope),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET` on the item path: returns a server communication link. */
  async getCommunicationLink(
    scope: CommunicationLinkScope,
    options: RequestOptions = {}
  ): Promise<ServerCommunicationLink> {
    return this.request<ServerCommunicationLink>(
      "GET",
      this.itemPath(scope),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT` on the item path: creates a server communication link. */
  async createOrUpdateCommunicationLink(
    scope: CommunicationLinkScope,
    body: ServerCommunicationLink,
    options: RequestOptions = {}
  ): Promise<ServerCommunicationLink | undefined> {
    return this.request<ServerCommunicationLink | undefined>(
      "PUT",
      this.itemPath(scope),
      { "api-version": this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE` on the item path: deletes a server communication link. */
  async deleteCommunicationLink(
    scope: CommunicationLinkScope,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.itemPath(scope),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  private collectionPath(scope: ServerScope): string {
    const subscriptionId = segment(scope.subscriptionId, "subscriptionId");
    const resourceGroupName = segment(scope.resourceGroupName, "resourceGroupName");
    const serverName = segment(scope.serverName, "serverName");
    return `/subscriptions/${subscriptionId}/resourceGroups/${resourceGroupName}/providers/Microsoft.Sql/servers/${serverName}/communicationLinks`;
  }

  private itemPath(scope: CommunicationLinkScope): string {
    const name = segment(scope.communicationLinkName, "communicationLinkName");
    return `${this.collectionPath(scope)}/${name}`;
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
        if (this.token !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.token}`));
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
