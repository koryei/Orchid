/**
 * Zero-dependency TypeScript SDK for the Azure Automation DSC Node Resource
 * Provider (`apisguru-apis-azure.com-automation-dscnode-2018-01-15-swagger`).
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
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/agentRegistrationInformation",
    operationId: "AgentRegistrationInformation_Get",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/agentRegistrationInformation/regenerateKey",
    operationId: "AgentRegistrationInformation_RegenerateKey",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/nodes",
    operationId: "DscNode_ListByAutomationAccount",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/nodes/{nodeId}",
    operationId: "DscNode_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/nodes/{nodeId}",
    operationId: "DscNode_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/nodes/{nodeId}",
    operationId: "DscNode_Update",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/nodes/{nodeId}/reports",
    operationId: "NodeReports_ListByNode",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/nodes/{nodeId}/reports/{reportId}",
    operationId: "NodeReports_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/nodes/{nodeId}/reports/{reportId}/content",
    operationId: "NodeReports_GetContent",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Agent registration key names accepted by the regenerate operation. */
export type AgentRegistrationKeyName = "primary" | "secondary";

/** Primary and secondary registration keys of an automation account. */
export interface AgentRegistrationKeys {
  readonly primary?: string;
  readonly secondary?: string;
}

/** Registration information of an automation account agent. */
export interface AgentRegistration {
  readonly dscMetaConfiguration?: string;
  readonly endpoint?: string;
  readonly id?: string;
  readonly keys?: AgentRegistrationKeys;
}

/** Body of the regenerate-key operation. */
export interface AgentRegistrationRegenerateKeyParameter {
  readonly keyName: AgentRegistrationKeyName;
}

/** Association between a DSC node and its node configuration. */
export interface DscNodeConfigurationAssociationProperty {
  readonly name?: string;
}

/** One extension handler registered on a DSC node. */
export interface DscNodeExtensionHandlerAssociationProperty {
  readonly name?: string;
  readonly version?: string;
}

/** Mutable properties of a DSC node. */
export interface DscNodeProperties {
  readonly accountId?: string;
  readonly etag?: string;
  readonly extensionHandler?: readonly DscNodeExtensionHandlerAssociationProperty[];
  readonly ip?: string;
  readonly lastSeen?: string;
  readonly nodeConfiguration?: DscNodeConfigurationAssociationProperty;
  readonly nodeId?: string;
  readonly registrationTime?: string;
  readonly status?: string;
  readonly totalCount?: number;
}

/** Definition of a DSC node. */
export interface DscNode {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: DscNodeProperties;
}

/** Paged list of DSC nodes. */
export interface DscNodeListResult {
  readonly nextLink?: string;
  readonly totalCount?: number;
  readonly value?: readonly DscNode[];
}

/** Body of the update-node operation. */
export interface DscNodeUpdateParameters {
  readonly nodeId?: string;
  readonly properties?: {
    readonly nodeConfiguration?: DscNodeConfigurationAssociationProperty;
  };
}

/** DSC meta configuration reported by a node. */
export interface DscMetaConfiguration {
  readonly actionAfterReboot?: string;
  readonly allowModuleOverwrite?: boolean;
  readonly certificateId?: string;
  readonly configurationMode?: string;
  readonly configurationModeFrequencyMins?: number;
  readonly rebootNodeIfNeeded?: boolean;
  readonly refreshFrequencyMins?: number;
}

/** One error entry of a node report. */
export interface DscReportError {
  readonly errorCode?: string;
  readonly errorDetails?: string;
  readonly errorMessage?: string;
  readonly errorSource?: string;
  readonly locale?: string;
  readonly resourceId?: string;
}

/** Navigation entry of a DSC report resource dependency. */
export interface DscReportResourceNavigation {
  readonly resourceId?: string;
}

/** One resource entry of a node report. */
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

/** Definition of a DSC node report. */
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

/** Paged list of DSC node reports. */
export interface DscNodeReportListResult {
  readonly nextLink?: string;
  readonly value?: readonly DscNodeReport[];
}

/** Report content document (untyped by the OpenAPI document). */
export type NodeReportContent = Readonly<Record<string, unknown>>;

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

/** Path parameters shared by every operation of the document. */
export interface AccountPathParams {
  subscriptionId: string;
  resourceGroupName: string;
  automationAccountName: string;
}

/** Options accepted by `AgentRegistrationInformation_Get`. */
export type AgentRegistrationInformationGetParams = AccountPathParams & { apiVersion?: string };

/** Options accepted by `AgentRegistrationInformation_RegenerateKey`. */
export type AgentRegistrationInformationRegenerateKeyParams = AccountPathParams & {
  body: AgentRegistrationRegenerateKeyParameter;
  apiVersion?: string;
};

/** OData paging/filter options accepted by `DscNode_ListByAutomationAccount`. */
export interface DscNodeListQuery {
  filter?: string;
  skip?: number;
  top?: number;
  inlinecount?: string;
}

/** Options accepted by `DscNode_ListByAutomationAccount`. */
export type DscNodeListByAutomationAccountParams = AccountPathParams &
  DscNodeListQuery & { apiVersion?: string };

/** Options accepted by `DscNode_Delete`, `DscNode_Get` and `DscNode_Update`. */
export type DscNodeParams = AccountPathParams & { nodeId: string; apiVersion?: string };

/** Options accepted by `DscNode_Update` (which also carries a body). */
export type DscNodeUpdateParams = DscNodeParams & { body: DscNodeUpdateParameters };

/** Options accepted by `NodeReports_ListByNode`. */
export type NodeReportsListByNodeParams = DscNodeParams & { filter?: string };

/** Options accepted by `NodeReports_Get` and `NodeReports_GetContent`. */
export type NodeReportsGetParams = DscNodeParams & { reportId: string };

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
const DEFAULT_API_VERSION = "2018-01-15";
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
  if (value === "." || value === "..") {
    throw new Error(`Invalid path parameter (traversal blocked): ${label}`);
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
 * Typed client for the Azure Automation DSC Node Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const node = await client.dscNodeGet({ subscriptionId, resourceGroupName, automationAccountName, nodeId });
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

  /** `GET .../agentRegistrationInformation` — retrieve agent registration information. */
  async agentRegistrationInformationGet(
    params: AgentRegistrationInformationGetParams,
    options: RequestOptions = {}
  ): Promise<AgentRegistration> {
    return this.request<AgentRegistration>(
      "GET",
      `${this.accountPath(params)}/agentRegistrationInformation`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../agentRegistrationInformation/regenerateKey` — regenerate a registration key. */
  async agentRegistrationInformationRegenerateKey(
    params: AgentRegistrationInformationRegenerateKeyParams,
    options: RequestOptions = {}
  ): Promise<AgentRegistration> {
    return this.request<AgentRegistration>(
      "POST",
      `${this.accountPath(params)}/agentRegistrationInformation/regenerateKey`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET .../nodes` — list the DSC nodes of an automation account. */
  async dscNodeListByAutomationAccount(
    params: DscNodeListByAutomationAccountParams,
    options: RequestOptions = {}
  ): Promise<DscNodeListResult> {
    return this.request<DscNodeListResult>(
      "GET",
      `${this.accountPath(params)}/nodes`,
      {
        $filter: params.filter,
        $skip: params.skip,
        $top: params.top,
        $inlinecount: params.inlinecount,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      undefined,
      options
    );
  }

  /** `DELETE .../nodes/{nodeId}` — delete the DSC node identified by node id. */
  async dscNodeDelete(params: DscNodeParams, options: RequestOptions = {}): Promise<DscNode | undefined> {
    return this.request<DscNode | undefined>(
      "DELETE",
      `${this.accountPath(params)}/nodes/${encodeSegment(params.nodeId, "nodeId")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../nodes/{nodeId}` — retrieve the DSC node identified by node id. */
  async dscNodeGet(params: DscNodeParams, options: RequestOptions = {}): Promise<DscNode> {
    return this.request<DscNode>(
      "GET",
      `${this.accountPath(params)}/nodes/${encodeSegment(params.nodeId, "nodeId")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../nodes/{nodeId}` — update the DSC node identified by node id. */
  async dscNodeUpdate(params: DscNodeUpdateParams, options: RequestOptions = {}): Promise<DscNode> {
    return this.request<DscNode>(
      "PATCH",
      `${this.accountPath(params)}/nodes/${encodeSegment(params.nodeId, "nodeId")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET .../nodes/{nodeId}/reports` — list the DSC node reports of a node. */
  async nodeReportsListByNode(
    params: NodeReportsListByNodeParams,
    options: RequestOptions = {}
  ): Promise<DscNodeReportListResult> {
    return this.request<DscNodeReportListResult>(
      "GET",
      `${this.accountPath(params)}/nodes/${encodeSegment(params.nodeId, "nodeId")}/reports`,
      { $filter: params.filter, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../nodes/{nodeId}/reports/{reportId}` — retrieve one DSC node report. */
  async nodeReportsGet(params: NodeReportsGetParams, options: RequestOptions = {}): Promise<DscNodeReport> {
    return this.request<DscNodeReport>(
      "GET",
      this.reportPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../nodes/{nodeId}/reports/{reportId}/content` — retrieve the raw report content. */
  async nodeReportsGetContent(
    params: NodeReportsGetParams,
    options: RequestOptions = {}
  ): Promise<NodeReportContent> {
    return this.request<NodeReportContent>(
      "GET",
      `${this.reportPath(params)}/content`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private accountPath(params: AccountPathParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Automation/automationAccounts" +
      `/${encodeSegment(params.automationAccountName, "automationAccountName")}`
    );
  }

  private reportPath(params: NodeReportsGetParams): string {
    return (
      `${this.accountPath(params)}/nodes/${encodeSegment(params.nodeId, "nodeId")}` +
      `/reports/${encodeSegment(params.reportId, "reportId")}`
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
