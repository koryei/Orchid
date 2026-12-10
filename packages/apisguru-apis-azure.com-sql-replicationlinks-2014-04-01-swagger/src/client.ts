/**
 * Zero-dependency TypeScript SDK for the Azure SQL Database replication links
 * API (`apisguru-apis-azure.com-sql-replicationlinks-2014-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const REPLICATION_LINKS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/replicationLinks";
const REPLICATION_LINK = `${REPLICATION_LINKS}/{linkId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: REPLICATION_LINKS, operationId: "ReplicationLinks_ListByDatabase" },
  { method: "DELETE", path: REPLICATION_LINK, operationId: "ReplicationLinks_Delete" },
  { method: "GET", path: REPLICATION_LINK, operationId: "ReplicationLinks_Get" },
  { method: "POST", path: `${REPLICATION_LINK}/failover`, operationId: "ReplicationLinks_Failover" },
  {
    method: "POST",
    path: `${REPLICATION_LINK}/forceFailoverAllowDataLoss`,
    operationId: "ReplicationLinks_FailoverAllowDataLoss",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Role of a database within a replication link. */
export type ReplicationRole = "Primary" | "Secondary" | "NonReadableSecondary" | "Source" | "Copy";

/** Replication state of a link. */
export type ReplicationState = "PENDING" | "SEEDING" | "CATCH_UP" | "SUSPENDED";

/** Properties of a database replication link. */
export interface ReplicationLinkProperties {
  readonly isTerminationAllowed?: boolean;
  readonly partnerDatabase?: string;
  readonly partnerLocation?: string;
  readonly partnerRole?: ReplicationRole;
  readonly partnerServer?: string;
  readonly percentComplete?: number;
  readonly replicationMode?: string;
  readonly replicationState?: ReplicationState;
  readonly role?: ReplicationRole;
  readonly startTime?: string;
}

/** Represents a database replication link. */
export interface ReplicationLink {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly properties?: ReplicationLinkProperties;
}

/** Response envelope for a list replication links request. */
export interface ReplicationLinkListResult {
  readonly value?: readonly ReplicationLink[];
}

/** Path parameters shared by every replication links operation. */
export interface DatabaseScope {
  subscriptionId: string;
  resourceGroupName: string;
  serverName: string;
  databaseName: string;
}

/** Path parameters identifying a single replication link. */
export interface LinkScope extends DatabaseScope {
  linkId: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query parameter value (default `2014-04-01`). */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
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

function fill(template: string, values: Readonly<Record<string, string>>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    if (value.includes("/") || value.includes("\\") || value === "." || value === "..") {
      throw new Error(`Invalid path parameter value for ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure SQL Database replication links API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const links = await client.listReplicationLinks({ subscriptionId, resourceGroupName, serverName, databaseName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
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

  /** `GET` replication links of a database. */
  async listReplicationLinks(
    scope: DatabaseScope,
    options: RequestOptions = {}
  ): Promise<ReplicationLinkListResult> {
    return this.request<ReplicationLinkListResult>(
      "GET",
      fill(REPLICATION_LINKS, { ...scope }),
      options
    );
  }

  /** `GET` a single replication link. */
  async getReplicationLink(scope: LinkScope, options: RequestOptions = {}): Promise<ReplicationLink> {
    return this.request<ReplicationLink>("GET", fill(REPLICATION_LINK, { ...scope }), options);
  }

  /** `DELETE` a replication link. Cannot be done during failover. */
  async deleteReplicationLink(scope: LinkScope, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", fill(REPLICATION_LINK, { ...scope }), options);
  }

  /** `POST` fail over a replication link to the partner replica. */
  async failoverReplicationLink(scope: LinkScope, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "POST",
      `${fill(REPLICATION_LINK, { ...scope })}/failover`,
      options
    );
  }

  /** `POST` force fail over a replication link, possibly losing data. */
  async failoverAllowDataLossReplicationLink(
    scope: LinkScope,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "POST",
      `${fill(REPLICATION_LINK, { ...scope })}/forceFailoverAllowDataLoss`,
      options
    );
  }

  private async request<T>(method: string, path: string, options: RequestOptions): Promise<T> {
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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
