/**
 * Zero-dependency TypeScript SDK for the Azure Automation Account API
 * (`apisguru-apis-azure.com-automation-account-2015-10-31-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.Automation/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Automation/automationAccounts",
    operationId: "AutomationAccount_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts",
    operationId: "AutomationAccount_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}",
    operationId: "AutomationAccount_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}",
    operationId: "AutomationAccount_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}",
    operationId: "AutomationAccount_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}",
    operationId: "AutomationAccount_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/listKeys",
    operationId: "Keys_ListByAutomationAccount",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/statistics",
    operationId: "Statistics_ListByAutomationAccount",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/usages",
    operationId: "Usages_ListByAutomationAccount",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** ARM resource envelope shared by Azure Automation resources. */
export interface ArmResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

/** The account SKU. */
export interface Sku {
  readonly capacity?: number;
  readonly family?: string;
  readonly name: "Free" | "Basic";
}

/** Definition of the automation account property. */
export interface AutomationAccountProperties {
  readonly creationTime?: string;
  readonly description?: string;
  readonly lastModifiedBy?: string;
  readonly lastModifiedTime?: string;
  readonly sku?: Sku;
  readonly state?: "Ok" | "Unavailable" | "Suspended";
}

/** Definition of the automation account type. */
export interface AutomationAccount extends ArmResource {
  readonly etag?: string;
  readonly properties?: AutomationAccountProperties;
}

/** The parameters supplied to the create or update account properties. */
export interface AutomationAccountCreateOrUpdateProperties {
  readonly sku?: Sku;
}

/** The parameters supplied to the create or update automation account operation. */
export interface AutomationAccountCreateOrUpdateParameters {
  readonly location?: string;
  readonly name?: string;
  readonly properties?: AutomationAccountCreateOrUpdateProperties;
  readonly tags?: Record<string, string>;
}

/** The parameters supplied to the update account properties. */
export interface AutomationAccountUpdateProperties {
  readonly sku?: Sku;
}

/** The parameters supplied to the update automation account operation. */
export interface AutomationAccountUpdateParameters {
  readonly location?: string;
  readonly name?: string;
  readonly properties?: AutomationAccountUpdateProperties;
  readonly tags?: Record<string, string>;
}

/** The response model for the list account operation. */
export interface AutomationAccountListResult {
  readonly nextLink?: string;
  readonly value?: readonly AutomationAccount[];
}

/** Automation key which is used to register a DSC Node. */
export interface Key {
  readonly KeyName?: "Primary" | "Secondary";
  readonly Permissions?: "Read" | "Full";
  readonly Value?: string;
}

/** Automation keys returned by the listKeys operation. */
export interface KeyListResult {
  readonly keys?: readonly Key[];
}

/** Automation REST API operation display values. */
export interface OperationDisplay {
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Automation REST API operation. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
}

/** The response model for the list of Automation operations. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
}

/** Definition of the statistic. */
export interface Statistics {
  readonly counterProperty?: string;
  readonly counterValue?: number;
  readonly endTime?: string | null;
  readonly id?: string;
  readonly startTime?: string;
}

/** The response model for the list statistics operation. */
export interface StatisticsListResult {
  readonly value?: readonly Statistics[];
}

/** Definition of usage counter name. */
export interface UsageCounterName {
  readonly localizedValue?: string;
  readonly value?: string;
}

/** Definition of Usage. */
export interface Usage {
  readonly currentValue?: number;
  readonly id?: string;
  readonly limit?: number;
  readonly name?: UsageCounterName;
  readonly throttleStatus?: string;
  readonly unit?: string;
}

/** The response model for the get usage operation. */
export interface UsageListResult {
  readonly value?: readonly Usage[];
}

/** Error response of an operation failure. */
export interface AutomationErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Default subscription id used when a call omits it. */
  subscriptionId?: string;
  /** ARM api-version query value, defaults to `2015-10-31`. */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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

/** Options for the statistics listing. */
export interface StatisticsParams {
  /** OData filter applied to the statistics collection. */
  filter?: string;
  subscriptionId?: string;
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
const AUTOMATION_PREFIX = "/providers/Microsoft.Automation/automationAccounts";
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

function segment(value: string): string {
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0 || encoded === "." || encoded === "..") {
    throw new Error(`Invalid path segment: ${value}`);
  }
  return encoded;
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
 * Typed client for the Azure Automation Account API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "subid", accessToken: token });
 * const accounts = await client.listAutomationAccounts();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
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

  /** Resolve the subscription id, preferring the per-call override. */
  private subscription(override?: string): string {
    const resolved = override ?? this.subscriptionId;
    if (resolved === undefined || resolved.length === 0) {
      throw new Error("subscriptionId is required");
    }
    return segment(resolved);
  }

  /** `GET /providers/Microsoft.Automation/operations` — list available operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", "/providers/Microsoft.Automation/operations", {}, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Automation/automationAccounts` */
  async listAutomationAccounts(subscriptionId?: string, options: RequestOptions = {}): Promise<AutomationAccountListResult> {
    return this.request<AutomationAccountListResult>(
      "GET",
      `/subscriptions/${this.subscription(subscriptionId)}${AUTOMATION_PREFIX}`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts` */
  async listAutomationAccountsByResourceGroup(
    resourceGroupName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<AutomationAccountListResult> {
    return this.request<AutomationAccountListResult>(
      "GET",
      `/subscriptions/${this.subscription(subscriptionId)}/resourceGroups/${segment(resourceGroupName)}${AUTOMATION_PREFIX}`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../automationAccounts/{automationAccountName}` */
  async getAutomationAccount(
    resourceGroupName: string,
    automationAccountName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<AutomationAccount> {
    return this.request<AutomationAccount>(
      "GET",
      this.accountPath(resourceGroupName, automationAccountName, subscriptionId),
      {},
      undefined,
      options
    );
  }

  /** `PUT .../automationAccounts/{automationAccountName}` */
  async createOrUpdateAutomationAccount(
    resourceGroupName: string,
    automationAccountName: string,
    body: AutomationAccountCreateOrUpdateParameters,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<AutomationAccount> {
    return this.request<AutomationAccount>(
      "PUT",
      this.accountPath(resourceGroupName, automationAccountName, subscriptionId),
      {},
      body,
      options
    );
  }

  /** `PATCH .../automationAccounts/{automationAccountName}` */
  async updateAutomationAccount(
    resourceGroupName: string,
    automationAccountName: string,
    body: AutomationAccountUpdateParameters,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<AutomationAccount> {
    return this.request<AutomationAccount>(
      "PATCH",
      this.accountPath(resourceGroupName, automationAccountName, subscriptionId),
      {},
      body,
      options
    );
  }

  /** `DELETE .../automationAccounts/{automationAccountName}` */
  async deleteAutomationAccount(
    resourceGroupName: string,
    automationAccountName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.accountPath(resourceGroupName, automationAccountName, subscriptionId),
      {},
      undefined,
      options
    );
  }

  /** `POST .../automationAccounts/{automationAccountName}/listKeys` */
  async listKeysByAutomationAccount(
    resourceGroupName: string,
    automationAccountName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<KeyListResult> {
    return this.request<KeyListResult>(
      "POST",
      `${this.accountPath(resourceGroupName, automationAccountName, subscriptionId)}/listKeys`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../automationAccounts/{automationAccountName}/statistics` */
  async listStatisticsByAutomationAccount(
    resourceGroupName: string,
    automationAccountName: string,
    params: StatisticsParams = {},
    options: RequestOptions = {}
  ): Promise<StatisticsListResult> {
    return this.request<StatisticsListResult>(
      "GET",
      `${this.accountPath(resourceGroupName, automationAccountName, params.subscriptionId)}/statistics`,
      { $filter: params.filter },
      undefined,
      options
    );
  }

  /** `GET .../automationAccounts/{automationAccountName}/usages` */
  async listUsagesByAutomationAccount(
    resourceGroupName: string,
    automationAccountName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<UsageListResult> {
    return this.request<UsageListResult>(
      "GET",
      `${this.accountPath(resourceGroupName, automationAccountName, subscriptionId)}/usages`,
      {},
      undefined,
      options
    );
  }

  private accountPath(resourceGroupName: string, automationAccountName: string, subscriptionId?: string): string {
    return `/subscriptions/${this.subscription(subscriptionId)}/resourceGroups/${segment(
      resourceGroupName
    )}${AUTOMATION_PREFIX}/${segment(automationAccountName)}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
