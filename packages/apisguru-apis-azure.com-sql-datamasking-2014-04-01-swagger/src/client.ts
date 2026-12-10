/**
 * Zero-dependency TypeScript SDK for the Azure SQL Database Data Masking
 * Resource Provider
 * (`apisguru-apis-azure.com-sql-datamasking-2014-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const POLICY_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}" +
  "/databases/{databaseName}/dataMaskingPolicies/{dataMaskingPolicyName}";
const RULES_PATH = `${POLICY_PATH}/rules`;
const RULE_PATH = `${RULES_PATH}/{dataMaskingRuleName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: POLICY_PATH, operationId: "DataMaskingPolicies_Get" },
  { method: "PUT", path: POLICY_PATH, operationId: "DataMaskingPolicies_CreateOrUpdate" },
  { method: "GET", path: RULES_PATH, operationId: "DataMaskingRules_ListByDatabase" },
  { method: "PUT", path: RULE_PATH, operationId: "DataMaskingRules_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** State of the data masking policy. */
export type DataMaskingState = "Disabled" | "Enabled";

/** Masking function applied by a data masking rule. */
export type DataMaskingFunction = "Default" | "CCN" | "Email" | "Number" | "SSN" | "Text";

/** State of a data masking rule (`Disabled` deletes the rule). */
export type DataMaskingRuleState = "Disabled" | "Enabled";

/** ARM metadata shared by every resource of this provider. */
export interface ArmResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Properties of a database data masking policy. */
export interface DataMaskingPolicyProperties {
  readonly applicationPrincipals?: string;
  readonly dataMaskingState: DataMaskingState;
  readonly exemptPrincipals?: string;
  readonly maskingLevel?: string;
}

/** Represents a database data masking policy. */
export interface DataMaskingPolicy extends ArmResource {
  readonly kind?: string;
  readonly location?: string;
  readonly properties?: DataMaskingPolicyProperties;
}

/** Properties of a database data masking rule. */
export interface DataMaskingRuleProperties {
  readonly aliasName?: string;
  readonly columnName?: string;
  readonly id?: string;
  readonly maskingFunction?: DataMaskingFunction;
  readonly numberFrom?: string;
  readonly numberTo?: string;
  readonly prefixSize?: string;
  readonly replacementString?: string;
  readonly ruleState?: DataMaskingRuleState;
  readonly schemaName?: string;
  readonly suffixSize?: string;
  readonly tableName?: string;
}

/** Represents a database data masking rule. */
export interface DataMaskingRule extends ArmResource {
  readonly kind?: string;
  readonly location?: string;
  readonly properties?: DataMaskingRuleProperties;
}

/** The response to a list data masking rules request. */
export interface DataMaskingRuleListResult {
  readonly value?: readonly DataMaskingRule[];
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

/** Path parameters shared by every operation of this provider. */
export interface PolicyPathParams {
  /** The subscription ID that identifies an Azure subscription. */
  subscriptionId: string;
  /** The name of the resource group that contains the resource. */
  resourceGroupName: string;
  /** The name of the server. */
  serverName: string;
  /** The name of the database. */
  databaseName: string;
  /** The name of the data masking policy (`Default`). */
  dataMaskingPolicyName: string;
  /** The API version to use for the request. */
  apiVersion?: string;
}

/** Options accepted by `DataMaskingPolicies_Get`. */
export type DataMaskingPoliciesGetParams = PolicyPathParams;

/** Options accepted by `DataMaskingPolicies_CreateOrUpdate`. */
export interface DataMaskingPoliciesCreateOrUpdateParams extends PolicyPathParams {
  /** Parameters for creating or updating a data masking policy. */
  body: DataMaskingPolicy;
}

/** Options accepted by `DataMaskingRules_ListByDatabase`. */
export type DataMaskingRulesListByDatabaseParams = PolicyPathParams;

/** Options accepted by `DataMaskingRules_CreateOrUpdate`. */
export interface DataMaskingRulesCreateOrUpdateParams extends PolicyPathParams {
  /** The name of the data masking rule. */
  dataMaskingRuleName: string;
  /** The required parameters for creating or updating a data masking rule. */
  body: DataMaskingRule;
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
 * Typed client for Azure SQL Database data masking policies and rules.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const policy = await client.dataMaskingPoliciesGet({ ...ids });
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

  /** `GET` the data masking policy of a database. */
  async dataMaskingPoliciesGet(
    params: DataMaskingPoliciesGetParams,
    options: RequestOptions = {}
  ): Promise<DataMaskingPolicy> {
    return this.request<DataMaskingPolicy>(
      "GET",
      this.policyPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT` (create or update) the data masking policy of a database. */
  async dataMaskingPoliciesCreateOrUpdate(
    params: DataMaskingPoliciesCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<DataMaskingPolicy> {
    return this.request<DataMaskingPolicy>(
      "PUT",
      this.policyPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET` the list of data masking rules of a database. */
  async dataMaskingRulesListByDatabase(
    params: DataMaskingRulesListByDatabaseParams,
    options: RequestOptions = {}
  ): Promise<DataMaskingRuleListResult> {
    return this.request<DataMaskingRuleListResult>(
      "GET",
      `${this.policyPath(params)}/rules`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT` (create or update) one data masking rule of a database. */
  async dataMaskingRulesCreateOrUpdate(
    params: DataMaskingRulesCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<DataMaskingRule> {
    const rulePath = `${this.policyPath(params)}/rules/${encodeSegment(
      params.dataMaskingRuleName,
      "dataMaskingRuleName"
    )}`;
    return this.request<DataMaskingRule>(
      "PUT",
      rulePath,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  private policyPath(params: PolicyPathParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/Microsoft.Sql/servers/${encodeSegment(params.serverName, "serverName")}` +
      `/databases/${encodeSegment(params.databaseName, "databaseName")}` +
      `/dataMaskingPolicies/${encodeSegment(params.dataMaskingPolicyName, "dataMaskingPolicyName")}`
    );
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
