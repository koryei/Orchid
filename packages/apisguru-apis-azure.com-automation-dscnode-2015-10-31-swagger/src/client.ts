/**
 * Zero-dependency TypeScript SDK for the Azure Automation DSC Node API
 * (`apisguru-apis-azure.com-automation-dscnode-2015-10-31-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ACCOUNT_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${ACCOUNT_PATH}/agentRegistrationInformation`, operationId: "AgentRegistrationInformation_Get" },
  { method: "POST", path: `${ACCOUNT_PATH}/agentRegistrationInformation/regenerateKey`, operationId: "AgentRegistrationInformation_RegenerateKey" },
  { method: "GET", path: `${ACCOUNT_PATH}/nodes`, operationId: "DscNode_ListByAutomationAccount" },
  { method: "DELETE", path: `${ACCOUNT_PATH}/nodes/{nodeId}`, operationId: "DscNode_Delete" },
  { method: "GET", path: `${ACCOUNT_PATH}/nodes/{nodeId}`, operationId: "DscNode_Get" },
  { method: "PATCH", path: `${ACCOUNT_PATH}/nodes/{nodeId}`, operationId: "DscNode_Update" },
  { method: "GET", path: `${ACCOUNT_PATH}/nodes/{nodeId}/reports`, operationId: "NodeReports_ListByNode" },
  { method: "GET", path: `${ACCOUNT_PATH}/nodes/{nodeId}/reports/{reportId}`, operationId: "NodeReports_Get" },
  { method: "GET", path: `${ACCOUNT_PATH}/nodes/{nodeId}/reports/{reportId}/content`, operationId: "NodeReports_GetContent" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Definition of the agent registration keys. */
export interface AgentRegistrationKeys {
  readonly primary?: string;
  readonly secondary?: string;
}

/** Definition of the agent registration information type. */
export interface AgentRegistration {
  readonly dscMetaConfiguration?: string;
  readonly endpoint?: string;
  readonly id?: string;
  readonly keys?: AgentRegistrationKeys;
}

/** The parameters supplied to the regenerate keys operation. */
export interface AgentRegistrationRegenerateKeyParameter {
  readonly keyName: "primary" | "secondary";
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
}

/** The Dsc configuration property associated with the entity. */
export interface DscConfigurationAssociationProperty {
  readonly name?: string;
}

/** The dsc node configuration property associated with the entity. */
export interface DscNodeConfigurationAssociationProperty {
  readonly name?: string;
}

/** The dsc extensionHandler property associated with the node. */
export interface DscNodeExtensionHandlerAssociationProperty {
  readonly name?: string;
  readonly version?: string;
}

/** Definition of the dsc node type. */
export interface DscNode {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly accountId?: string;
  readonly etag?: string;
  readonly extensionHandler?: readonly DscNodeExtensionHandlerAssociationProperty[];
  readonly ip?: string;
  readonly lastSeen?: string;
  readonly nodeConfiguration?: DscNodeConfigurationAssociationProperty;
  readonly nodeId?: string;
  readonly registrationTime?: string;
  readonly status?: string;
}

/** The parameters supplied to the update dsc node operation. */
export interface DscNodeUpdateParameters {
  readonly nodeConfiguration?: DscNodeConfigurationAssociationProperty;
  readonly nodeId?: string;
}

/** The response model for the list dsc nodes operation. */
export interface DscNodeListResult {
  readonly nextLink?: string;
  readonly value?: readonly DscNode[];
}

/** Definition of the DSC Meta Configuration. */
export interface DscMetaConfiguration {
  readonly actionAfterReboot?: string;
  readonly allowModuleOverwrite?: boolean;
  readonly certificateId?: string;
  readonly configurationMode?: string;
  readonly configurationModeFrequencyMins?: number;
  readonly rebootNodeIfNeeded?: boolean;
  readonly refreshFrequencyMins?: number;
}

/** Definition of the dsc node report error type. */
export interface DscReportError {
  readonly errorCode?: string;
  readonly errorDetails?: string;
  readonly errorMessage?: string;
  readonly errorSource?: string;
  readonly locale?: string;
  readonly resourceId?: string;
}

/** Navigation for DSC Report Resource. */
export interface DscReportResourceNavigation {
  readonly resourceId?: string;
}

/** Definition of the DSC Report Resource. */
export interface DscReportResource {
  readonly dependsOn?: readonly DscReportResourceNavigation[];
  readonly durationInSeconds?: number;
  readonly error?: string;
  readonly moduleName?: string;
  readonly moduleVersion?: string;
  readonly resourceId?: string;
  readonly resourceName?: string;
  readonly sourceInfo?: string;
  readonly startDate?: string;
  readonly status?: string;
}

/** Definition of the dsc node report type. */
export interface DscNodeReport {
  readonly configurationVersion?: string;
  readonly endTime?: string | null;
  readonly errors?: readonly DscReportError[];
  readonly hostName?: string;
  readonly iPV4Addresses?: readonly string[];
  readonly iPV6Addresses?: readonly string[];
  readonly id?: string;
  readonly lastModifiedTime?: string;
  readonly metaConfiguration?: DscMetaConfiguration;
  readonly numberOfResources?: number;
  readonly rawErrors?: string;
  readonly rebootRequested?: string;
  readonly refreshMode?: string;
  readonly reportFormatVersion?: string;
  readonly reportId?: string;
  readonly resources?: readonly DscReportResource[];
  readonly startTime?: string | null;
  readonly status?: string;
  readonly type?: string;
}

/** The response model for the list dsc node reports operation. */
export interface DscNodeReportListResult {
  readonly nextLink?: string;
  readonly value?: readonly DscNodeReport[];
}

/** Error payload returned by Azure Automation for failed operations. */
export interface AutomationErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2015-10-31`). */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Dynamic bearer-token provider (e.g. Azure AD refresh). */
  getAuthHeader?: () => Promise<string | undefined> | string | undefined;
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

/** Common ARM path parameters shared by every operation. */
export interface AccountPathParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly automationAccountName: string;
}

/** Path parameters identifying a single DSC node. */
export interface NodePathParams extends AccountPathParams {
  readonly nodeId: string;
}

/** Path parameters identifying a single DSC node report. */
export interface ReportPathParams extends NodePathParams {
  readonly reportId: string;
}

/** Parameters for `AgentRegistrationInformation_Get`. */
export interface AgentRegistrationGetParams extends AccountPathParams {
  readonly apiVersion?: string;
}

/** Parameters for `AgentRegistrationInformation_RegenerateKey`. */
export interface AgentRegistrationRegenerateKeyParams extends AccountPathParams {
  readonly apiVersion?: string;
  readonly body: AgentRegistrationRegenerateKeyParameter;
}

/** Parameters for `DscNode_ListByAutomationAccount`. */
export interface NodeListParams extends AccountPathParams {
  readonly apiVersion?: string;
  readonly filter?: string;
}

/** Parameters for `DscNode_Get`, `DscNode_Delete`. */
export interface NodeGetParams extends NodePathParams {
  readonly apiVersion?: string;
}

/** Parameters for `DscNode_Update`. */
export interface NodeUpdateParams extends NodePathParams {
  readonly apiVersion?: string;
  readonly body: DscNodeUpdateParameters;
}

/** Parameters for `NodeReports_ListByNode`. */
export interface NodeReportListParams extends NodePathParams {
  readonly apiVersion?: string;
  readonly filter?: string;
}

/** Parameters for `NodeReports_Get`, `NodeReports_GetContent`. */
export interface NodeReportGetParams extends ReportPathParams {
  readonly apiVersion?: string;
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

function encodePathParam(value: string): string {
  if (value.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (value.includes("..") || value.includes("/") || value.includes("\\") || /%2e/i.test(value)) {
    throw new Error(`Unsafe path parameter: ${value}`);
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
 * Typed client for the Azure Automation DSC Node API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const nodes = await client.dscNodeListByAutomationAccount({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   automationAccountName: "account",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly getAuthHeader: (() => Promise<string | undefined> | string | undefined) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.getAuthHeader = options.getAuthHeader;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams?: Record<string, string>, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base).origin;
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathParam(value);
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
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

  /** `GET .../agentRegistrationInformation` — retrieve agent registration information. */
  async agentRegistrationInformationGet(params: AgentRegistrationGetParams, options: RequestOptions = {}): Promise<AgentRegistration> {
    return this.request<AgentRegistration>(
      "GET",
      `${ACCOUNT_PATH}/agentRegistrationInformation`,
      this.accountPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../agentRegistrationInformation/regenerateKey` — regenerate a registration key. */
  async agentRegistrationInformationRegenerateKey(
    params: AgentRegistrationRegenerateKeyParams,
    options: RequestOptions = {}
  ): Promise<AgentRegistration> {
    return this.request<AgentRegistration>(
      "POST",
      `${ACCOUNT_PATH}/agentRegistrationInformation/regenerateKey`,
      this.accountPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET .../nodes` — retrieve a list of dsc nodes. */
  async dscNodeListByAutomationAccount(params: NodeListParams, options: RequestOptions = {}): Promise<DscNodeListResult> {
    return this.request<DscNodeListResult>(
      "GET",
      `${ACCOUNT_PATH}/nodes`,
      this.accountPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion, $filter: params.filter },
      undefined,
      options
    );
  }

  /** `DELETE .../nodes/{nodeId}` — delete the dsc node identified by node id. */
  async dscNodeDelete(params: NodeGetParams, options: RequestOptions = {}): Promise<DscNode> {
    return this.request<DscNode>(
      "DELETE",
      `${ACCOUNT_PATH}/nodes/{nodeId}`,
      this.nodePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../nodes/{nodeId}` — retrieve the dsc node identified by node id. */
  async dscNodeGet(params: NodeGetParams, options: RequestOptions = {}): Promise<DscNode> {
    return this.request<DscNode>(
      "GET",
      `${ACCOUNT_PATH}/nodes/{nodeId}`,
      this.nodePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../nodes/{nodeId}` — update the dsc node. */
  async dscNodeUpdate(params: NodeUpdateParams, options: RequestOptions = {}): Promise<DscNode> {
    return this.request<DscNode>(
      "PATCH",
      `${ACCOUNT_PATH}/nodes/{nodeId}`,
      this.nodePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET .../nodes/{nodeId}/reports` — retrieve the Dsc node report list by node id. */
  async nodeReportsListByNode(params: NodeReportListParams, options: RequestOptions = {}): Promise<DscNodeReportListResult> {
    return this.request<DscNodeReportListResult>(
      "GET",
      `${ACCOUNT_PATH}/nodes/{nodeId}/reports`,
      this.nodePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion, $filter: params.filter },
      undefined,
      options
    );
  }

  /** `GET .../nodes/{nodeId}/reports/{reportId}` — retrieve report data by node and report id. */
  async nodeReportsGet(params: NodeReportGetParams, options: RequestOptions = {}): Promise<DscNodeReport> {
    return this.request<DscNodeReport>(
      "GET",
      `${ACCOUNT_PATH}/nodes/{nodeId}/reports/{reportId}`,
      this.reportPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../nodes/{nodeId}/reports/{reportId}/content` — retrieve report content. */
  async nodeReportsGetContent(params: NodeReportGetParams, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      "GET",
      `${ACCOUNT_PATH}/nodes/{nodeId}/reports/{reportId}/content`,
      this.reportPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private accountPath(params: AccountPathParams): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      automationAccountName: params.automationAccountName,
    };
  }

  private nodePath(params: NodePathParams): Record<string, string> {
    return { ...this.accountPath(params), nodeId: params.nodeId };
  }

  private reportPath(params: ReportPathParams): Record<string, string> {
    return { ...this.nodePath(params), reportId: params.reportId };
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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
        const auth =
          this.getAuthHeader !== undefined ? await this.getAuthHeader() : this.token !== undefined ? `Bearer ${this.token}` : undefined;
        if (auth !== undefined && auth.length > 0) {
          headers.set("Authorization", sanitizeHeaderValue(auth));
        }
        let bodyText: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          bodyText = JSON.stringify(body);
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
