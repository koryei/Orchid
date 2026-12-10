/**
 * Zero-dependency TypeScript SDK for the Azure Logic Apps management API.
 * Pure Web Standards only: `fetch`, `URL`, `Headers`, `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const S = "/subscriptions/{subscriptionId}";
const G = "/resourceGroups/{resourceGroupName}";
const L = "/providers/Microsoft.Logic";
const P = S + L;
const B = S + G + L;
const I = B + "/integrationAccounts/{integrationAccountName}";
const W = B + "/workflows/{workflowName}";
const R = W + "/runs/{runName}";
const A = R + "/actions/{actionName}";
const T = W + "/triggers/{triggerName}";
const E0 = S + "/resourceGroups/{resourceGroup}" + L + "/integrationServiceEnvironments";
const E = E0 + "/{integrationServiceEnvironmentName}";
const AG = I + "/agreements/{agreementName}";
const AS = I + "/assemblies/{assemblyArtifactName}";
const BC = I + "/batchConfigurations/{batchConfigurationName}";
const CE = I + "/certificates/{certificateName}";
const MA = I + "/maps/{mapName}";
const PA = I + "/partners/{partnerName}";
const SC = I + "/schemas/{schemaName}";
const SE = I + "/sessions/{sessionName}";
const RE = A + "/repetitions/{repetitionName}";
const RH = A + "/requestHistories/{requestHistoryName}";
const MP = E + "/managedApis/{apiName}";

const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", "/providers/Microsoft.Logic/operations", "Operations_List"],
  ["GET", P + "/integrationAccounts", "IntegrationAccounts_ListBySubscription"],
  ["GET", P + "/integrationServiceEnvironments", "IntegrationServiceEnvironments_ListBySubscription"],
  ["GET", P + "/workflows", "Workflows_ListBySubscription"],
  ["GET", B + "/integrationAccounts", "IntegrationAccounts_ListByResourceGroup"],
  ["DELETE", I, "IntegrationAccounts_Delete"],
  ["GET", I, "IntegrationAccounts_Get"],
  ["PATCH", I, "IntegrationAccounts_Update"],
  ["PUT", I, "IntegrationAccounts_CreateOrUpdate"],
  ["GET", I + "/agreements", "IntegrationAccountAgreements_List"],
  ["DELETE", AG, "IntegrationAccountAgreements_Delete"],
  ["GET", AG, "IntegrationAccountAgreements_Get"],
  ["PUT", AG, "IntegrationAccountAgreements_CreateOrUpdate"],
  ["POST", AG + "/listContentCallbackUrl", "IntegrationAccountAgreements_ListContentCallbackUrl"],
  ["GET", I + "/assemblies", "IntegrationAccountAssemblies_List"],
  ["DELETE", AS, "IntegrationAccountAssemblies_Delete"],
  ["GET", AS, "IntegrationAccountAssemblies_Get"],
  ["PUT", AS, "IntegrationAccountAssemblies_CreateOrUpdate"],
  ["POST", AS + "/listContentCallbackUrl", "IntegrationAccountAssemblies_ListContentCallbackUrl"],
  ["GET", I + "/batchConfigurations", "IntegrationAccountBatchConfigurations_List"],
  ["DELETE", BC, "IntegrationAccountBatchConfigurations_Delete"],
  ["GET", BC, "IntegrationAccountBatchConfigurations_Get"],
  ["PUT", BC, "IntegrationAccountBatchConfigurations_CreateOrUpdate"],
  ["GET", I + "/certificates", "IntegrationAccountCertificates_List"],
  ["DELETE", CE, "IntegrationAccountCertificates_Delete"],
  ["GET", CE, "IntegrationAccountCertificates_Get"],
  ["PUT", CE, "IntegrationAccountCertificates_CreateOrUpdate"],
  ["POST", I + "/listCallbackUrl", "IntegrationAccounts_ListCallbackUrl"],
  ["POST", I + "/listKeyVaultKeys", "IntegrationAccounts_ListKeyVaultKeys"],
  ["POST", I + "/logTrackingEvents", "IntegrationAccounts_LogTrackingEvents"],
  ["GET", I + "/maps", "IntegrationAccountMaps_List"],
  ["DELETE", MA, "IntegrationAccountMaps_Delete"],
  ["GET", MA, "IntegrationAccountMaps_Get"],
  ["PUT", MA, "IntegrationAccountMaps_CreateOrUpdate"],
  ["POST", MA + "/listContentCallbackUrl", "IntegrationAccountMaps_ListContentCallbackUrl"],
  ["GET", I + "/partners", "IntegrationAccountPartners_List"],
  ["DELETE", PA, "IntegrationAccountPartners_Delete"],
  ["GET", PA, "IntegrationAccountPartners_Get"],
  ["PUT", PA, "IntegrationAccountPartners_CreateOrUpdate"],
  ["POST", PA + "/listContentCallbackUrl", "IntegrationAccountPartners_ListContentCallbackUrl"],
  ["POST", I + "/regenerateAccessKey", "IntegrationAccounts_RegenerateAccessKey"],
  ["GET", I + "/schemas", "IntegrationAccountSchemas_List"],
  ["DELETE", SC, "IntegrationAccountSchemas_Delete"],
  ["GET", SC, "IntegrationAccountSchemas_Get"],
  ["PUT", SC, "IntegrationAccountSchemas_CreateOrUpdate"],
  ["POST", SC + "/listContentCallbackUrl", "IntegrationAccountSchemas_ListContentCallbackUrl"],
  ["GET", I + "/sessions", "IntegrationAccountSessions_List"],
  ["DELETE", SE, "IntegrationAccountSessions_Delete"],
  ["GET", SE, "IntegrationAccountSessions_Get"],
  ["PUT", SE, "IntegrationAccountSessions_CreateOrUpdate"],
  ["POST", B + "/locations/{location}/workflows/{workflowName}/validate", "Workflows_ValidateByLocation"],
  ["GET", B + "/workflows", "Workflows_ListByResourceGroup"],
  ["DELETE", W, "Workflows_Delete"],
  ["GET", W, "Workflows_Get"],
  ["PATCH", W, "Workflows_Update"],
  ["PUT", W, "Workflows_CreateOrUpdate"],
  ["POST", W + "/disable", "Workflows_Disable"],
  ["POST", W + "/enable", "Workflows_Enable"],
  ["POST", W + "/generateUpgradedDefinition", "Workflows_GenerateUpgradedDefinition"],
  ["POST", W + "/listCallbackUrl", "Workflows_ListCallbackUrl"],
  ["POST", W + "/listSwagger", "Workflows_ListSwagger"],
  ["POST", W + "/move", "Workflows_Move"],
  ["POST", W + "/regenerateAccessKey", "Workflows_RegenerateAccessKey"],
  ["GET", W + "/runs", "WorkflowRuns_List"],
  ["GET", R, "WorkflowRuns_Get"],
  ["GET", R + "/actions", "WorkflowRunActions_List"],
  ["GET", A, "WorkflowRunActions_Get"],
  ["POST", A + "/listExpressionTraces", "WorkflowRunActions_ListExpressionTraces"],
  ["GET", A + "/repetitions", "WorkflowRunActionRepetitions_List"],
  ["GET", RE, "WorkflowRunActionRepetitions_Get"],
  ["POST", RE + "/listExpressionTraces", "WorkflowRunActionRepetitions_ListExpressionTraces"],
  ["GET", RE + "/requestHistories", "WorkflowRunActionRepetitionsRequestHistories_List"],
  ["GET", RE + "/requestHistories/{requestHistoryName}", "WorkflowRunActionRepetitionsRequestHistories_Get"],
  ["GET", A + "/requestHistories", "WorkflowRunActionRequestHistories_List"],
  ["GET", RH, "WorkflowRunActionRequestHistories_Get"],
  ["GET", A + "/scopeRepetitions", "WorkflowRunActionScopeRepetitions_List"],
  ["GET", A + "/scopeRepetitions/{repetitionName}", "WorkflowRunActionScopeRepetitions_Get"],
  ["POST", R + "/cancel", "WorkflowRuns_Cancel"],
  ["GET", R + "/operations/{operationId}", "WorkflowRunOperations_Get"],
  ["GET", W + "/triggers", "WorkflowTriggers_List"],
  ["GET", T, "WorkflowTriggers_Get"],
  ["GET", T + "/histories", "WorkflowTriggerHistories_List"],
  ["GET", T + "/histories/{historyName}", "WorkflowTriggerHistories_Get"],
  ["POST", T + "/histories/{historyName}/resubmit", "WorkflowTriggerHistories_Resubmit"],
  ["POST", T + "/listCallbackUrl", "WorkflowTriggers_ListCallbackUrl"],
  ["POST", T + "/reset", "WorkflowTriggers_Reset"],
  ["POST", T + "/run", "WorkflowTriggers_Run"],
  ["GET", T + "/schemas/json", "WorkflowTriggers_GetSchemaJson"],
  ["POST", T + "/setState", "WorkflowTriggers_SetState"],
  ["POST", W + "/validate", "Workflows_ValidateByResourceGroup"],
  ["GET", W + "/versions", "WorkflowVersions_List"],
  ["GET", W + "/versions/{versionId}", "WorkflowVersions_Get"],
  ["POST", W + "/versions/{versionId}/triggers/{triggerName}/listCallbackUrl", "WorkflowVersionTriggers_ListCallbackUrl"],
  ["GET", E0, "IntegrationServiceEnvironments_ListByResourceGroup"],
  ["DELETE", E, "IntegrationServiceEnvironments_Delete"],
  ["GET", E, "IntegrationServiceEnvironments_Get"],
  ["PATCH", E, "IntegrationServiceEnvironments_Update"],
  ["PUT", E, "IntegrationServiceEnvironments_CreateOrUpdate"],
  ["GET", E + "/health/network", "IntegrationServiceEnvironmentNetworkHealth_Get"],
  ["GET", E + "/managedApis", "IntegrationServiceEnvironmentManagedApis_List"],
  ["DELETE", MP, "IntegrationServiceEnvironmentManagedApis_Delete"],
  ["GET", MP, "IntegrationServiceEnvironmentManagedApis_Get"],
  ["PUT", MP, "IntegrationServiceEnvironmentManagedApis_Put"],
  ["GET", MP + "/apiOperations", "IntegrationServiceEnvironmentManagedApiOperations_List"],
  ["POST", E + "/restart", "IntegrationServiceEnvironments_Restart"],
  ["GET", E + "/skus", "IntegrationServiceEnvironmentSkus_List"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([m, p, o]) => ({
  method: m,
  path: p,
  operationId: o,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON body accepted by operations that send one. */
export type JsonBody = Record<string, unknown> | readonly unknown[] | string | number | boolean;

/** ARM `ErrorResponse` payload. */
export interface ErrorResponse {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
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

/** Path parameters for operations rooted at a subscription. */
export interface SubscriptionParams {
  subscriptionId: string;
}

/** Path parameters for operations rooted at a resource group. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Path parameters for operations rooted at a workflow. */
export interface WorkflowParams extends ResourceGroupParams {
  workflowName: string;
}

/** Path parameters for operations rooted at a workflow run. */
export interface WorkflowRunParams extends WorkflowParams {
  runName: string;
}

/** Path parameters for operations rooted at a workflow run action. */
export interface WorkflowRunActionParams extends WorkflowRunParams {
  actionName: string;
}

/** Path parameters for operations rooted at an action repetition. */
export interface WorkflowRunActionRepetitionParams extends WorkflowRunActionParams {
  repetitionName: string;
}

/** Path parameters for operations rooted at a trigger. */
export interface WorkflowTriggerParams extends WorkflowParams {
  triggerName: string;
}

/** Path parameters for operations rooted at an integration account. */
export interface IntegrationAccountParams extends ResourceGroupParams {
  integrationAccountName: string;
}

/** Path parameters for operations rooted at an integration service environment. */
export interface IntegrationServiceEnvironmentParams extends SubscriptionParams {
  resourceGroup: string;
  integrationServiceEnvironmentName: string;
}

/** Common query parameters accepted by list operations. */
export interface ListParams {
  /** The number of items to be included in the result. */
  top?: number;
  /** The filter to apply on the operation. */
  filter?: string;
  /** Override of the `api-version` query parameter. */
  apiVersion?: string;
}

/** Options accepted by {@link OrchidClient.call} and MCP tools. */
export interface OperationParams {
  /** Path parameter values keyed by their OpenAPI placeholder name. */
  pathParams: Record<string, string>;
  /** Query-string parameters. */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: JsonBody;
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

const D = "https://management.azure.com";
const V = "2019-05-01";
const RETRY = [429, 502, 503, 504];
const PH = /\{([^}]+)\}/g;

function clean(v: string): string {
  if (/[\r\n]/.test(v)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return v;
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => {
    setTimeout(r, ms);
  });
}

/**
 * Typed client for the Azure Logic Apps management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const workflows = await client.call("Workflows_ListByResourceGroup", {
 *   pathParams: { subscriptionId, resourceGroupName },
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly v: string;
  private readonly hd: Headers;
  private readonly to: number;
  private readonly mr: number;
  private readonly bd: number;
  private readonly f: FetchLike;

  constructor(o: ClientOptions = {}) {
    this.baseUrl = o.baseUrl ?? D;
    this.v = o.apiVersion ?? V;
    this.to = o.timeoutMs ?? 15_000;
    this.mr = o.maxRetries ?? 2;
    this.bd = o.baseDelayMs ?? 50;
    this.f = o.fetch ?? globalThis.fetch;
    const hd = new Headers();
    for (const [k, v] of Object.entries(o.headers ?? {})) {
      hd.set(k, clean(v));
    }
    if (o.accessToken !== undefined) {
      hd.set("Authorization", `Bearer ${clean(o.accessToken)}`);
    }
    hd.set("Accept", "application/json");
    this.hd = hd;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/$/, "");
    const url = new URL(base + (path.startsWith("/") ? path : "/" + path));
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [k, v] of Object.entries(query ?? {})) {
      if (v !== undefined && v !== null && v !== "") {
        url.searchParams.set(k, String(v));
      }
    }
    return url;
  }

  /** Substitute `{placeholders}` in an OpenAPI path with encoded path parameters. */
  expandPath(template: string, pathParams: Record<string, string>): string {
    return template.replace(PH, (_m, n: string) => {
      const v = pathParams[n];
      if (!v) {
        throw new Error(`Missing required path parameter: ${n}`);
      }
      return encodeURIComponent(v);
    });
  }

  /**
   * Invoke any operation of the API by its `operationId`.
   *
   * @param id OpenAPI operation id, see {@link SDK_ENDPOINTS}.
   * @param p Path/query/body parameters for the operation.
   * @param o Per-call options.
   */
  async call<T = unknown>(id: string, p: OperationParams, o: RequestOptions = {}): Promise<T> {
    const e = SDK_ENDPOINTS.find((x) => x.operationId === id);
    if (!e) {
      throw new Error(`Unknown operationId: ${id}`);
    }
    const query: Record<string, QueryValue> = { "api-version": this.v };
    for (const [k, v] of Object.entries(p.query ?? {})) {
      if (v !== undefined && v !== null && v !== "") {
        query[k] = v;
      }
    }
    return this.go<T>(e.method, this.expandPath(e.path, p.pathParams), query, p.body, o);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/workflows` */
  workflowsListByResourceGroup(
    p: ResourceGroupParams,
    l: ListParams = {},
    o: RequestOptions = {}
  ): Promise<unknown> {
    return this.call(
      "Workflows_ListByResourceGroup",
      {
        pathParams: { ...p },
        query: { "$top": l.top, "$filter": l.filter, "api-version": l.apiVersion },
      },
      o
    );
  }

  /** `POST .../workflows/{workflowName}/runs/{runName}/cancel` */
  workflowRunsCancel(p: WorkflowRunParams, o: RequestOptions = {}): Promise<unknown> {
    return this.call("WorkflowRuns_Cancel", { pathParams: { ...p } }, o);
  }

  /** `POST .../workflows/{workflowName}/triggers/{triggerName}/run` */
  workflowTriggersRun(p: WorkflowTriggerParams, o: RequestOptions = {}): Promise<unknown> {
    return this.call("WorkflowTriggers_Run", { pathParams: { ...p } }, o);
  }

  private async go<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: JsonBody | undefined,
    o: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    for (let a = 0; ; a += 1) {
      const c = new AbortController();
      const timer = setTimeout(() => c.abort(), this.to);
      const onAbort = (): void => c.abort();
      o.signal?.addEventListener("abort", onAbort, { once: true });
      try {
        const headers = new Headers(this.hd);
        const init: RequestInit = { method, headers, signal: c.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = typeof body === "string" ? body : JSON.stringify(body);
        }
        const res = await this.f(url, init);
        const text = await res.text();
        let data: unknown;
        if (text.length > 0) {
          try {
            data = JSON.parse(text);
          } catch {
            if (res.ok) {
              throw new ApiError("Malformed JSON response", 200, text);
            }
            data = text;
          }
        }
        if (res.ok) {
          return data as T;
        }
        if (RETRY.includes(res.status) && a < this.mr) {
          const ra = Number(res.headers.get("Retry-After") ?? 0);
          await sleep(ra > 0 ? Math.min(ra * 1000, 2_000) : this.bd * (a + 1));
          continue;
        }
        throw new ApiError(`HTTP ${res.status} for ${method} ${path}`, res.status, data);
      } catch (err) {
        if (err instanceof ApiError) {
          throw err;
        }
        if (a < this.mr) {
          await sleep(this.bd * (a + 1));
          continue;
        }
        throw err;
      } finally {
        clearTimeout(timer);
        o.signal?.removeEventListener("abort", onAbort);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
