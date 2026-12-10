/**
 * Zero-dependency TypeScript SDK for the Azure SQL firewall rules API
 * (`apisguru-apis-azure.com-sql-firewallrules-2015-05-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const RULES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/firewallRules";
const RULE_PATH = `${RULES_PATH}/{firewallRuleName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: RULES_PATH, operationId: "FirewallRules_ListByServer" },
  { method: "PUT", path: RULES_PATH, operationId: "FirewallRules_Replace" },
  { method: "DELETE", path: RULE_PATH, operationId: "FirewallRules_Delete" },
  { method: "GET", path: RULE_PATH, operationId: "FirewallRules_Get" },
  { method: "PUT", path: RULE_PATH, operationId: "FirewallRules_CreateOrUpdate" },
];

/** Default API version taken from the OpenAPI document. */
export const API_VERSION = "2015-05-01-preview";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Properties of a server firewall rule. */
export interface ServerFirewallRuleProperties {
  readonly startIpAddress?: string;
  readonly endIpAddress?: string;
}

/** A server firewall rule resource. */
export interface FirewallRule {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: ServerFirewallRuleProperties;
}

/** The response to a list firewall rules request. */
export interface FirewallRuleListResult {
  readonly value?: readonly FirewallRule[];
  readonly nextLink?: string;
}

/** A list of server firewall rules used by the replace operation. */
export interface FirewallRuleList {
  readonly values?: readonly FirewallRule[];
}

/** Path parameters shared by every firewall rule operation. */
export interface ServerScope {
  subscriptionId: string;
  resourceGroupName: string;
  serverName: string;
}

/** Path parameters for operations targeting a single firewall rule. */
export interface FirewallRuleScope extends ServerScope {
  firewallRuleName: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API version query value (default `2015-05-01-preview`). */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
  bearerToken?: string;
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

function encodeSegment(value: string, field: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${field}`);
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the Azure SQL firewall rules API.
 *
 * @example
 * const client = new OrchidClient({ bearerToken: process.env.AZURE_TOKEN });
 * const rules = await client.listByServer({ subscriptionId, resourceGroupName, serverName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly bearerToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.bearerToken = options.bearerToken;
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

  /** Expand `{placeholder}` path segments with validated values. */
  private expand(template: string, values: Record<string, string>): string {
    return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_match, key: string) => {
      const raw = values[key];
      if (raw === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeSegment(raw, key);
    });
  }

  private serverPath(scope: ServerScope): string {
    return this.expand(RULES_PATH, {
      subscriptionId: scope.subscriptionId,
      resourceGroupName: scope.resourceGroupName,
      serverName: scope.serverName,
    });
  }

  private rulePath(scope: FirewallRuleScope): string {
    return this.expand(RULE_PATH, {
      subscriptionId: scope.subscriptionId,
      resourceGroupName: scope.resourceGroupName,
      serverName: scope.serverName,
      firewallRuleName: scope.firewallRuleName,
    });
  }

  /** `GET .../firewallRules` — gets a list of firewall rules. */
  async listByServer(scope: ServerScope, options: RequestOptions = {}): Promise<FirewallRuleListResult> {
    return this.request<FirewallRuleListResult>("GET", this.serverPath(scope), undefined, options);
  }

  /** `PUT .../firewallRules` — replaces all firewall rules on the server. */
  async replace(
    scope: ServerScope,
    body: FirewallRuleList,
    options: RequestOptions = {}
  ): Promise<FirewallRule> {
    return this.request<FirewallRule>("PUT", this.serverPath(scope), body, options);
  }

  /** `DELETE .../firewallRules/{firewallRuleName}` — deletes a firewall rule. */
  async deleteRule(scope: FirewallRuleScope, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", this.rulePath(scope), undefined, options);
  }

  /** `GET .../firewallRules/{firewallRuleName}` — gets a firewall rule. */
  async get(scope: FirewallRuleScope, options: RequestOptions = {}): Promise<FirewallRule> {
    return this.request<FirewallRule>("GET", this.rulePath(scope), undefined, options);
  }

  /** `PUT .../firewallRules/{firewallRuleName}` — creates or updates a firewall rule. */
  async createOrUpdate(
    scope: FirewallRuleScope,
    body: FirewallRule,
    options: RequestOptions = {}
  ): Promise<FirewallRule> {
    return this.request<FirewallRule>("PUT", this.rulePath(scope), body, options);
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
        if (this.bearerToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.bearerToken)}`);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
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
