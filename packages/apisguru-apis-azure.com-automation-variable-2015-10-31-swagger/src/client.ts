/**
 * Zero-dependency TypeScript SDK for the Azure Automation Variables API
 * (`apisguru-apis-azure.com-automation-variable-2015-10-31-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const VARIABLES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/variables";
const VARIABLE_PATH = `${VARIABLES_PATH}/{variableName}`;

/** 100% of the operations defined in the Automation Variables OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: VARIABLES_PATH, operationId: "Variable_ListByAutomationAccount" },
  { method: "DELETE", path: VARIABLE_PATH, operationId: "Variable_Delete" },
  { method: "GET", path: VARIABLE_PATH, operationId: "Variable_Get" },
  { method: "PATCH", path: VARIABLE_PATH, operationId: "Variable_Update" },
  { method: "PUT", path: VARIABLE_PATH, operationId: "Variable_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The core ARM resource properties shared by every Automation resource. */
export interface Resource {
  /** Fully qualified resource Id for the resource. */
  readonly id?: string;
  /** The name of the resource. */
  readonly name?: string;
  /** The type of the resource. */
  readonly type?: string;
}

/** Definition of the variable properties. */
export interface VariableProperties {
  /** Gets or sets the creation time. */
  readonly creationTime?: string;
  /** Gets or sets the description. */
  readonly description?: string;
  /** Gets or sets the encrypted flag of the variable. */
  readonly isEncrypted?: boolean | null;
  /** Gets or sets the last modified time. */
  readonly lastModifiedTime?: string;
  /** Gets or sets the value of the variable. */
  readonly value?: string;
}

/** Definition of the variable. */
export interface Variable extends Resource {
  /** The properties of the variable. */
  readonly properties?: VariableProperties;
}

/** The response model for the list variables operation. */
export interface VariableListResult {
  /** Gets or sets the next link. */
  readonly nextLink?: string;
  /** Gets or sets a list of variables. */
  readonly value?: readonly Variable[];
}

/** The properties of the create variable operation. */
export interface VariableCreateOrUpdateProperties {
  /** Gets or sets the description of the variable. */
  readonly description?: string;
  /** Gets or sets the encrypted flag of the variable. */
  readonly isEncrypted?: boolean;
  /** Gets or sets the value of the variable. */
  readonly value?: string;
}

/** The parameters supplied to the create or update variable operation. */
export interface VariableCreateOrUpdateParameters {
  /** Gets or sets the name of the variable. */
  readonly name: string;
  /** The properties of the create or update operation. */
  readonly properties: VariableCreateOrUpdateProperties;
}

/** The properties of the update variable operation. */
export interface VariableUpdateProperties {
  /** Gets or sets the description of the variable. */
  readonly description?: string;
  /** Gets or sets the value of the variable. */
  readonly value?: string;
}

/** The parameters supplied to the update variable operation. */
export interface VariableUpdateParameters {
  /** Gets or sets the name of the variable. */
  readonly name?: string;
  /** The properties of the update operation. */
  readonly properties?: VariableUpdateProperties;
}

/** Error payload returned by the Automation service on failure. */
export interface AutomationErrorResponse {
  /** Error code. */
  readonly code?: string;
  /** Error message indicating why the operation failed. */
  readonly message?: string;
}

/** Constructor options for {@link AutomationVariableClient}. */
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

/** Path parameters shared by every operation of the Variables API. */
export interface AccountParams {
  /** Name of an Azure Resource group. */
  readonly resourceGroupName: string;
  /** The name of the automation account. */
  readonly automationAccountName: string;
  /** Subscription credentials which uniquely identify the Azure subscription. */
  readonly subscriptionId: string;
}

/** Parameters accepted by {@link AutomationVariableClient.getVariable} and friends. */
export interface VariableParams extends AccountParams {
  /** The name of the variable. */
  readonly variableName: string;
}

/** Parameters accepted by {@link AutomationVariableClient.createOrUpdateVariable}. */
export interface CreateOrUpdateVariableParams extends VariableParams {
  /** The parameters supplied to the create or update variable operation. */
  readonly body: VariableCreateOrUpdateParameters;
}

/** Parameters accepted by {@link AutomationVariableClient.updateVariable}. */
export interface UpdateVariableParams extends VariableParams {
  /** The parameters supplied to the update variable operation. */
  readonly body: VariableUpdateParameters;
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
 * Typed client for the Azure Automation Variables API.
 *
 * @example
 * const client = new AutomationVariableClient({ token: process.env.AZURE_TOKEN });
 * const variable = await client.getVariable({
 *   resourceGroupName: "rg",
 *   automationAccountName: "account",
 *   subscriptionId: "sub",
 *   variableName: "myVar",
 * });
 */
export class AutomationVariableClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly extraHeaders: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.extraHeaders = options.headers ?? {};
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

  /** `GET .../variables` - retrieve a list of variables (pageable via `nextLink`). */
  async listVariables(params: AccountParams, options: RequestOptions = {}): Promise<VariableListResult> {
    const path = fillPath(VARIABLES_PATH, {
      resourceGroupName: params.resourceGroupName,
      automationAccountName: params.automationAccountName,
      subscriptionId: params.subscriptionId,
    });
    return this.send<VariableListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../variables/{variableName}` - delete the variable. */
  async deleteVariable(params: VariableParams, options: RequestOptions = {}): Promise<void> {
    const path = fillPath(VARIABLE_PATH, {
      resourceGroupName: params.resourceGroupName,
      automationAccountName: params.automationAccountName,
      subscriptionId: params.subscriptionId,
      variableName: params.variableName,
    });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../variables/{variableName}` - retrieve the variable identified by name. */
  async getVariable(params: VariableParams, options: RequestOptions = {}): Promise<Variable> {
    const path = fillPath(VARIABLE_PATH, {
      resourceGroupName: params.resourceGroupName,
      automationAccountName: params.automationAccountName,
      subscriptionId: params.subscriptionId,
      variableName: params.variableName,
    });
    return this.send<Variable>("GET", path, { signal: options.signal });
  }

  /** `PATCH .../variables/{variableName}` - update a variable. */
  async updateVariable(params: UpdateVariableParams, options: RequestOptions = {}): Promise<Variable> {
    const path = fillPath(VARIABLE_PATH, {
      resourceGroupName: params.resourceGroupName,
      automationAccountName: params.automationAccountName,
      subscriptionId: params.subscriptionId,
      variableName: params.variableName,
    });
    return this.send<Variable>("PATCH", path, { body: params.body, signal: options.signal });
  }

  /** `PUT .../variables/{variableName}` - create or update a variable. */
  async createOrUpdateVariable(
    params: CreateOrUpdateVariableParams,
    options: RequestOptions = {}
  ): Promise<Variable> {
    const path = fillPath(VARIABLE_PATH, {
      resourceGroupName: params.resourceGroupName,
      automationAccountName: params.automationAccountName,
      subscriptionId: params.subscriptionId,
      variableName: params.variableName,
    });
    return this.send<Variable>("PUT", path, { body: params.body, signal: options.signal });
  }

  /** Follow every `nextLink` and return the flattened variable list. */
  async listAllVariables(params: AccountParams, options: RequestOptions = {}): Promise<readonly Variable[]> {
    const collected: Variable[] = [];
    let page: VariableListResult = await this.listVariables(params, options);
    for (let guard = 0; guard < 1_000; guard += 1) {
      collected.push(...(page.value ?? []));
      const nextLink = page.nextLink;
      if (nextLink === undefined || nextLink.length === 0) {
        return collected;
      }
      page = await this.sendAbsolute<VariableListResult>("GET", nextLink, options.signal);
    }
    throw new Error("Pagination guard exceeded while listing variables");
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendAbsolute<T>(method: string, href: string, signal?: AbortSignal): Promise<T> {
    const origin = new URL(this.baseUrl).origin;
    const target = new URL(href);
    if (target.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const result = await this.sendRaw(method, `${target.pathname}${target.search}`, { signal });
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        let payload: string | undefined;
        if (options.body !== undefined) {
          payload = JSON.stringify(options.body);
          headers.set("Content-Type", "application/json");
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

/** Convenience factory mirroring `new AutomationVariableClient(options)`. */
export function createClient(options: ClientOptions = {}): AutomationVariableClient {
  return new AutomationVariableClient(options);
}
