/**
 * Zero-dependency TypeScript SDK for the Azure Logic Apps Management API
 * (`apisguru-apis-azure.com-logic-2016-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const IA = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}";
const WF = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/workflows/{workflowName}";
const RUN = `${WF}/runs/{runName}`;
const ACT = `${RUN}/actions/{actionName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.Logic/operations", operationId: "ListOperations" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Logic/integrationAccounts", operationId: "IntegrationAccounts_ListBySubscription" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Logic/workflows", operationId: "Workflows_ListBySubscription" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts", operationId: "IntegrationAccounts_ListByResourceGroup" },
  { method: "DELETE", path: IA, operationId: "IntegrationAccounts_Delete" },
  { method: "GET", path: IA, operationId: "IntegrationAccounts_Get" },
  { method: "PATCH", path: IA, operationId: "IntegrationAccounts_Update" },
  { method: "PUT", path: IA, operationId: "IntegrationAccounts_CreateOrUpdate" },
  { method: "GET", path: `${IA}/agreements`, operationId: "Agreements_ListByIntegrationAccounts" },
  { method: "DELETE", path: `${IA}/agreements/{agreementName}`, operationId: "Agreements_Delete" },
  { method: "GET", path: `${IA}/agreements/{agreementName}`, operationId: "Agreements_Get" },
  { method: "PUT", path: `${IA}/agreements/{agreementName}`, operationId: "Agreements_CreateOrUpdate" },
  { method: "POST", path: `${IA}/agreements/{agreementName}/listContentCallbackUrl`, operationId: "Agreements_ListContentCallbackUrl" },
  { method: "GET", path: `${IA}/assemblies`, operationId: "IntegrationAccountAssemblies_List" },
  { method: "DELETE", path: `${IA}/assemblies/{assemblyArtifactName}`, operationId: "IntegrationAccountAssemblies_Delete" },
  { method: "GET", path: `${IA}/assemblies/{assemblyArtifactName}`, operationId: "IntegrationAccountAssemblies_Get" },
  { method: "PUT", path: `${IA}/assemblies/{assemblyArtifactName}`, operationId: "IntegrationAccountAssemblies_CreateOrUpdate" },
  { method: "POST", path: `${IA}/assemblies/{assemblyArtifactName}/listContentCallbackUrl`, operationId: "IntegrationAccountAssemblies_ListContentCallbackUrl" },
  { method: "GET", path: `${IA}/batchConfigurations`, operationId: "IntegrationAccountBatchConfigurations_List" },
  { method: "DELETE", path: `${IA}/batchConfigurations/{batchConfigurationName}`, operationId: "IntegrationAccountBatchConfigurations_Delete" },
  { method: "GET", path: `${IA}/batchConfigurations/{batchConfigurationName}`, operationId: "IntegrationAccountBatchConfigurations_Get" },
  { method: "PUT", path: `${IA}/batchConfigurations/{batchConfigurationName}`, operationId: "IntegrationAccountBatchConfigurations_CreateOrUpdate" },
  { method: "GET", path: `${IA}/certificates`, operationId: "Certificates_ListByIntegrationAccounts" },
  { method: "DELETE", path: `${IA}/certificates/{certificateName}`, operationId: "Certificates_Delete" },
  { method: "GET", path: `${IA}/certificates/{certificateName}`, operationId: "Certificates_Get" },
  { method: "PUT", path: `${IA}/certificates/{certificateName}`, operationId: "Certificates_CreateOrUpdate" },
  { method: "POST", path: `${IA}/listCallbackUrl`, operationId: "IntegrationAccounts_GetCallbackUrl" },
  { method: "POST", path: `${IA}/listKeyVaultKeys`, operationId: "IntegrationAccounts_ListKeyVaultKeys" },
  { method: "POST", path: `${IA}/logTrackingEvents`, operationId: "IntegrationAccounts_LogTrackingEvents" },
  { method: "GET", path: `${IA}/maps`, operationId: "Maps_ListByIntegrationAccounts" },
  { method: "DELETE", path: `${IA}/maps/{mapName}`, operationId: "Maps_Delete" },
  { method: "GET", path: `${IA}/maps/{mapName}`, operationId: "Maps_Get" },
  { method: "PUT", path: `${IA}/maps/{mapName}`, operationId: "Maps_CreateOrUpdate" },
  { method: "POST", path: `${IA}/maps/{mapName}/listContentCallbackUrl`, operationId: "Maps_ListContentCallbackUrl" },
  { method: "GET", path: `${IA}/partners`, operationId: "Partners_ListByIntegrationAccounts" },
  { method: "DELETE", path: `${IA}/partners/{partnerName}`, operationId: "Partners_Delete" },
  { method: "GET", path: `${IA}/partners/{partnerName}`, operationId: "Partners_Get" },
  { method: "PUT", path: `${IA}/partners/{partnerName}`, operationId: "Partners_CreateOrUpdate" },
  { method: "POST", path: `${IA}/partners/{partnerName}/listContentCallbackUrl`, operationId: "Partners_ListContentCallbackUrl" },
  { method: "POST", path: `${IA}/regenerateAccessKey`, operationId: "IntegrationAccounts_RegenerateAccessKey" },
  { method: "GET", path: `${IA}/rosettanetprocessconfigurations`, operationId: "RosettaNetProcessConfigurations_ListByIntegrationAccounts" },
  { method: "DELETE", path: `${IA}/rosettanetprocessconfigurations/{rosettaNetProcessConfigurationName}`, operationId: "RosettaNetProcessConfigurations_Delete" },
  { method: "GET", path: `${IA}/rosettanetprocessconfigurations/{rosettaNetProcessConfigurationName}`, operationId: "RosettaNetProcessConfigurations_Get" },
  { method: "PUT", path: `${IA}/rosettanetprocessconfigurations/{rosettaNetProcessConfigurationName}`, operationId: "RosettaNetProcessConfigurations_CreateOrUpdate" },
  { method: "GET", path: `${IA}/schemas`, operationId: "Schemas_ListByIntegrationAccounts" },
  { method: "DELETE", path: `${IA}/schemas/{schemaName}`, operationId: "Schemas_Delete" },
  { method: "GET", path: `${IA}/schemas/{schemaName}`, operationId: "Schemas_Get" },
  { method: "PUT", path: `${IA}/schemas/{schemaName}`, operationId: "Schemas_CreateOrUpdate" },
  { method: "POST", path: `${IA}/schemas/{schemaName}/listContentCallbackUrl`, operationId: "Schemas_ListContentCallbackUrl" },
  { method: "GET", path: `${IA}/sessions`, operationId: "Sessions_ListByIntegrationAccounts" },
  { method: "DELETE", path: `${IA}/sessions/{sessionName}`, operationId: "Sessions_Delete" },
  { method: "GET", path: `${IA}/sessions/{sessionName}`, operationId: "Sessions_Get" },
  { method: "PUT", path: `${IA}/sessions/{sessionName}`, operationId: "Sessions_CreateOrUpdate" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/locations/{location}/workflows/{workflowName}/validate", operationId: "Workflows_Validate" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/workflows", operationId: "Workflows_ListByResourceGroup" },
  { method: "DELETE", path: WF, operationId: "Workflows_Delete" },
  { method: "GET", path: WF, operationId: "Workflows_Get" },
  { method: "PATCH", path: WF, operationId: "Workflows_Update" },
  { method: "PUT", path: WF, operationId: "Workflows_CreateOrUpdate" },
  { method: "POST", path: `${WF}/disable`, operationId: "Workflows_Disable" },
  { method: "POST", path: `${WF}/enable`, operationId: "Workflows_Enable" },
  { method: "POST", path: `${WF}/generateUpgradedDefinition`, operationId: "Workflows_GenerateUpgradedDefinition" },
  { method: "POST", path: `${WF}/listCallbackUrl`, operationId: "Workflows_ListCallbackUrl" },
  { method: "POST", path: `${WF}/listSwagger`, operationId: "Workflows_ListSwagger" },
  { method: "POST", path: `${WF}/move`, operationId: "Workflows_Move" },
  { method: "POST", path: `${WF}/regenerateAccessKey`, operationId: "Workflows_RegenerateAccessKey" },
  { method: "GET", path: `${WF}/runs`, operationId: "WorkflowRuns_List" },
  { method: "DELETE", path: RUN, operationId: "WorkflowRuns_Delete" },
  { method: "GET", path: RUN, operationId: "WorkflowRuns_Get" },
  { method: "GET", path: `${RUN}/actions`, operationId: "WorkflowRunActions_List" },
  { method: "GET", path: ACT, operationId: "WorkflowRunActions_Get" },
  { method: "POST", path: `${ACT}/listExpressionTraces`, operationId: "WorkflowRunActions_ListExpressionTraces" },
  { method: "GET", path: `${ACT}/repetitions`, operationId: "WorkflowRunActionRepetitions_List" },
  { method: "GET", path: `${ACT}/repetitions/{repetitionName}`, operationId: "WorkflowRunActionRepetitions_Get" },
  { method: "POST", path: `${ACT}/repetitions/{repetitionName}/listExpressionTraces`, operationId: "WorkflowRunActionRepetitions_ListExpressionTraces" },
  { method: "GET", path: `${ACT}/repetitions/{repetitionName}/requestHistories`, operationId: "WorkflowRunActionRepetitionsRequestHistories_List" },
  { method: "GET", path: `${ACT}/repetitions/{repetitionName}/requestHistories/{requestHistoryName}`, operationId: "WorkflowRunActionRepetitionsRequestHistories_Get" },
  { method: "GET", path: `${ACT}/requestHistories`, operationId: "WorkflowRunActionRequestHistories_List" },
  { method: "GET", path: `${ACT}/requestHistories/{requestHistoryName}`, operationId: "WorkflowRunActionRequestHistories_Get" },
  { method: "GET", path: `${ACT}/scopeRepetitions`, operationId: "WorkflowRunActionScopedRepetitions_List" },
  { method: "GET", path: `${ACT}/scopeRepetitions/{repetitionName}`, operationId: "WorkflowRunActionScopedRepetitions_Get" },
  { method: "POST", path: `${RUN}/cancel`, operationId: "WorkflowRuns_Cancel" },
  { method: "GET", path: `${RUN}/operations/{operationId}`, operationId: "WorkflowRunOperations_Get" },
  { method: "GET", path: `${WF}/triggers`, operationId: "WorkflowTriggers_List" },
  { method: "GET", path: `${WF}/triggers/{triggerName}`, operationId: "WorkflowTriggers_Get" },
  { method: "GET", path: `${WF}/triggers/{triggerName}/histories`, operationId: "WorkflowTriggerHistories_List" },
  { method: "GET", path: `${WF}/triggers/{triggerName}/histories/{historyName}`, operationId: "WorkflowTriggerHistories_Get" },
  { method: "POST", path: `${WF}/triggers/{triggerName}/histories/{historyName}/resubmit`, operationId: "WorkflowTriggerHistories_Resubmit" },
  { method: "POST", path: `${WF}/triggers/{triggerName}/listCallbackUrl`, operationId: "WorkflowTriggers_ListCallbackUrl" },
  { method: "POST", path: `${WF}/triggers/{triggerName}/reset`, operationId: "WorkflowTriggers_Reset" },
  { method: "POST", path: `${WF}/triggers/{triggerName}/run`, operationId: "WorkflowTriggers_Run" },
  { method: "GET", path: `${WF}/triggers/{triggerName}/schemas/json`, operationId: "WorkflowTriggers_GetSchemaJson" },
  { method: "POST", path: `${WF}/triggers/{triggerName}/setState`, operationId: "WorkflowTriggers_SetState" },
  { method: "POST", path: `${WF}/validate`, operationId: "Workflows_ValidateWorkflow" },
  { method: "GET", path: `${WF}/versions`, operationId: "WorkflowVersions_List" },
  { method: "GET", path: `${WF}/versions/{versionId}`, operationId: "WorkflowVersions_Get" },
  { method: "POST", path: `${WF}/versions/{versionId}/triggers/{triggerName}/listCallbackUrl`, operationId: "WorkflowVersions_ListCallbackUrl" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a path or query parameter. */
export type ParamValue = string | number | boolean | null | undefined;

/** Arbitrary JSON payload sent as a request body. */
export type JsonBody = Record<string, unknown> | readonly unknown[];

/** Per-call options shared by every generated method. */
export interface RequestOptions {
  /** Query-string parameters (`api-version`, `$filter`, `$top`, ...). */
  query?: Record<string, ParamValue>;
  /** JSON request body for `PUT`, `POST` and `PATCH` operations. */
  body?: JsonBody;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
  /** Caller abort signal forwarded to the request. */
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription id substituted into `{subscriptionId}` path parameters. */
  subscriptionId?: string;
  /** Default `api-version` query parameter (default `2016-06-01`). */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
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
const DEFAULT_API_VERSION = "2016-06-01";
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

function encodeParam(value: ParamValue): string {
  return encodeURIComponent(String(value));
}

function fillPath(template: string, params: Record<string, ParamValue>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeParam(value);
  });
}

/**
 * Typed client for the Azure Logic Apps Management API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const runs = await client.call("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Logic/workflows");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string | undefined;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, ParamValue>): URL {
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

  /** Escape a single path segment (empty input is rejected). */
  segment(value: string): string {
    if (value.length === 0) {
      throw new Error("Path segment must not be empty");
    }
    return encodeParam(value);
  }

  /**
   * Invoke any operation by method and OpenAPI path template.
   * `{param}` placeholders are filled from `pathParams` (or the constructor
   * `subscriptionId` for `{subscriptionId}`) and strictly percent-encoded.
   */
  async call(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, ParamValue> = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    const merged: Record<string, ParamValue> = { subscriptionId: this.subscriptionId, ...pathParams };
    const path = fillPath(pathTemplate, merged);
    const query: Record<string, ParamValue> = { "api-version": this.apiVersion, ...options.query };
    return this.request(method.toUpperCase(), path, query, options);
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, ParamValue>,
    options: RequestOptions
  ): Promise<unknown> {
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${this.accessToken}`);
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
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
