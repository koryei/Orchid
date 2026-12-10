/**
 * Zero-dependency TypeScript SDK for the Azure Deployment Scripts management API
 * (`apisguru-apis-azure.com-resources-deploymentscripts-2019-10-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Deployment Scripts OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deploymentScripts",
    operationId: "DeploymentScripts_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deploymentScripts",
    operationId: "DeploymentScripts_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deploymentScripts/{scriptName}",
    operationId: "DeploymentScripts_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deploymentScripts/{scriptName}",
    operationId: "DeploymentScripts_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deploymentScripts/{scriptName}",
    operationId: "DeploymentScripts_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deploymentScripts/{scriptName}",
    operationId: "DeploymentScripts_Create",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deploymentScripts/{scriptName}/logs",
    operationId: "DeploymentScripts_GetLogs",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deploymentScripts/{scriptName}/logs/default",
    operationId: "DeploymentScripts_GetLogsDefault",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Values accepted as path parameters. */
export type PathValue = string | number;

/** Script flavour discriminator values. */
export const SCRIPT_KINDS = ["AzurePowerShell", "AzureCLI"] as const;

/** Type of the deployment script. */
export type ScriptKind = (typeof SCRIPT_KINDS)[number];

/** Clean-up preference once the script reaches a terminal state. */
export const CLEANUP_PREFERENCES = ["Always", "OnSuccess", "OnExpiration"] as const;

/** The clean up preference when the script execution gets in a terminal state. */
export type CleanupPreference = (typeof CLEANUP_PREFERENCES)[number];

/** Script provisioning states reported by the service. */
export const PROVISIONING_STATES = [
  "Creating",
  "ProvisioningResources",
  "Running",
  "Succeeded",
  "Failed",
  "Canceled",
] as const;

/** State of the script execution. */
export type ProvisioningState = (typeof PROVISIONING_STATES)[number];

/** User-assigned managed identity. */
export interface UserAssignedIdentity {
  readonly clientId?: string;
  readonly principalId?: string;
}

/** Managed identity generic object. */
export interface ManagedServiceIdentity {
  readonly type?: "UserAssigned";
  readonly userAssignedIdentities?: Readonly<Record<string, UserAssignedIdentity>>;
}

/** Common properties for all Azure resources. */
export interface AzureResourceBase {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** The details of an error. */
export interface DefaultErrorResponse {
  readonly code?: string;
  readonly details?: readonly DefaultErrorResponse[];
  readonly message?: string;
  readonly target?: string;
}

/** Generic object modelling results of script execution. */
export interface ScriptStatus {
  readonly containerInstanceId?: string;
  readonly endTime?: string;
  readonly error?: DefaultErrorResponse;
  readonly expirationTime?: string;
  readonly startTime?: string;
  readonly storageAccountId?: string;
}

/** The environment variable to pass to the script in the container instance. */
export interface EnvironmentVariable {
  readonly name: string;
  readonly secureValue?: string;
  readonly value?: string;
}

/** Common configuration settings for both Azure PowerShell and Azure CLI scripts. */
export interface ScriptConfigurationBase {
  readonly arguments?: string;
  readonly environmentVariables?: readonly EnvironmentVariable[];
  readonly forceUpdateTag?: string;
  readonly primaryScriptUri?: string;
  readonly retentionInterval: string;
  readonly scriptContent?: string;
  readonly supportingScriptUris?: readonly string[];
  readonly timeout?: string;
}

/** Common properties for the deployment script. */
export interface DeploymentScriptPropertiesBase {
  readonly cleanupPreference?: CleanupPreference;
  readonly outputs?: Readonly<Record<string, unknown>>;
  readonly provisioningState?: ProvisioningState;
  readonly status?: ScriptStatus;
}

/** Properties shared by every deployment script flavour. */
export interface DeploymentScriptProperties
  extends DeploymentScriptPropertiesBase,
    ScriptConfigurationBase {
  readonly azCliVersion?: string;
  readonly azPowerShellVersion?: string;
}

/** Azure PowerShell script properties. */
export interface AzurePowerShellScriptProperties
  extends DeploymentScriptPropertiesBase,
    ScriptConfigurationBase {
  readonly azPowerShellVersion: string;
}

/** Azure CLI script properties. */
export interface AzureCliScriptProperties extends DeploymentScriptPropertiesBase, ScriptConfigurationBase {
  readonly azCliVersion: string;
}

/** Deployment script object. */
export interface DeploymentScript extends AzureResourceBase {
  readonly identity: ManagedServiceIdentity;
  readonly kind: ScriptKind;
  readonly location: string;
  readonly properties?: DeploymentScriptProperties;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Azure PowerShell script resource. */
export interface AzurePowerShellScript extends DeploymentScript {
  readonly properties?: AzurePowerShellScriptProperties;
}

/** Azure CLI script resource. */
export interface AzureCliScript extends DeploymentScript {
  readonly properties?: AzureCliScriptProperties;
}

/** Deployment script parameters to be updated. */
export interface DeploymentScriptUpdateParameter extends AzureResourceBase {
  readonly tags?: Readonly<Record<string, string>>;
}

/** List of deployment scripts. */
export interface DeploymentScriptListResult {
  readonly nextLink?: string;
  readonly value?: readonly DeploymentScript[];
}

/** Script log properties. */
export interface LogProperties {
  readonly log?: string;
}

/** Script execution log object. */
export interface ScriptLog extends AzureResourceBase {
  readonly properties?: LogProperties;
}

/** Deployment script execution logs. */
export interface ScriptLogsList {
  readonly value?: readonly ScriptLog[];
}

/** Constructor options for {@link DeploymentScriptsClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription id used in every path. */
  subscriptionId?: string;
  /** `api-version` query value, defaults to `2019-10-01-preview`. */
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

/** Path parameters shared by the resource-group scoped operations. */
export interface ResourceGroupParams {
  readonly subscriptionId?: string;
  readonly resourceGroupName: string;
}

/** Path parameters shared by the single-script operations. */
export interface ScriptParams extends ResourceGroupParams {
  readonly scriptName: string;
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
const DEFAULT_API_VERSION = "2019-10-01-preview";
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
  readonly jsonBody?: unknown;
  readonly signal?: AbortSignal;
}

function rejectUnsafe(value: string, what: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in ${what}`);
  }
  if (value.split(/[/\\]/).includes("..")) {
    throw new Error(`Path traversal segment rejected in ${what}`);
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** Fill `{placeholder}` segments of an OpenAPI path template. */
function fillPath(template: string, params: Readonly<Record<string, PathValue>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(rejectUnsafe(String(value), "path"));
  });
}

/**
 * Typed client for the Azure Deployment Scripts management API.
 *
 * @example
 * const client = new DeploymentScriptsClient({ subscriptionId, token });
 * const script = await client.get({ resourceGroupName: "script-rg", scriptName: "MyDeploymentScript" });
 */
export class DeploymentScriptsClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = rejectUnsafe(path.startsWith("/") ? path : `/${path}`, "path");
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, rejectUnsafe(String(value), "query"));
      }
    }
    return url;
  }

  /** Resolve the subscription id from the call parameters or the client options. */
  resolveSubscription(subscriptionId?: string): string {
    const resolved = subscriptionId ?? this.subscriptionId;
    if (resolved === undefined || resolved === "") {
      throw new Error("subscriptionId is required");
    }
    return resolved;
  }

  private collectionPath(subscriptionId?: string): string {
    return `/subscriptions/${encodeURIComponent(
      rejectUnsafe(this.resolveSubscription(subscriptionId), "path")
    )}/providers/Microsoft.Resources/deploymentScripts`;
  }

  private groupPath(params: ResourceGroupParams): string {
    return `/subscriptions/${encodeURIComponent(
      rejectUnsafe(this.resolveSubscription(params.subscriptionId), "path")
    )}/resourcegroups/${encodeURIComponent(
      rejectUnsafe(params.resourceGroupName, "path")
    )}/providers/Microsoft.Resources/deploymentScripts`;
  }

  private scriptPath(params: ScriptParams): string {
    return `${this.groupPath(params)}/${encodeURIComponent(rejectUnsafe(params.scriptName, "path"))}`;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deploymentScripts` - lists all deployment scripts for a subscription. */
  async listBySubscription(
    params: { readonly subscriptionId?: string } = {},
    options: RequestOptions = {}
  ): Promise<DeploymentScriptListResult> {
    return this.send<DeploymentScriptListResult>("GET", this.collectionPath(params.subscriptionId), {
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deploymentScripts` - lists deployment scripts in a resource group. */
  async listByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<DeploymentScriptListResult> {
    return this.send<DeploymentScriptListResult>("GET", this.groupPath(params), { signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deploymentScripts/{scriptName}` - deletes a deployment script. */
  async deleteScript(params: ScriptParams, options: RequestOptions = {}): Promise<void> {
    await this.sendRaw("DELETE", this.scriptPath(params), { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deploymentScripts/{scriptName}` - gets a deployment script. */
  async get(params: ScriptParams, options: RequestOptions = {}): Promise<DeploymentScript> {
    return this.send<DeploymentScript>("GET", this.scriptPath(params), { signal: options.signal });
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deploymentScripts/{scriptName}` - updates deployment script tags. */
  async updateTags(
    params: ScriptParams,
    body: DeploymentScriptUpdateParameter,
    options: RequestOptions = {}
  ): Promise<DeploymentScript> {
    return this.send<DeploymentScript>("PATCH", this.scriptPath(params), {
      jsonBody: body,
      signal: options.signal,
    });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deploymentScripts/{scriptName}` - creates a deployment script. */
  async create(
    params: ScriptParams,
    body: DeploymentScript,
    options: RequestOptions = {}
  ): Promise<DeploymentScript> {
    return this.send<DeploymentScript>("PUT", this.scriptPath(params), {
      jsonBody: body,
      signal: options.signal,
    });
  }

  /** `GET .../{scriptName}/logs` - gets deployment script logs. */
  async getLogs(params: ScriptParams, options: RequestOptions = {}): Promise<ScriptLogsList> {
    return this.send<ScriptLogsList>("GET", `${this.scriptPath(params)}/logs`, { signal: options.signal });
  }

  /** `GET .../{scriptName}/logs/default` - gets the default deployment script logs. */
  async getLogsDefault(params: ScriptParams, options: RequestOptions = {}): Promise<ScriptLog> {
    return this.send<ScriptLog>("GET", `${this.scriptPath(params)}/logs/default`, {
      signal: options.signal,
    });
  }

  /** Dispatch one operation by its `METHOD path` key with raw path parameters. */
  async request(
    method: string,
    pathTemplate: string,
    params: Readonly<Record<string, PathValue>> = {},
    options: RequestOptions & { readonly body?: unknown } = {}
  ): Promise<unknown> {
    const path = fillPath(pathTemplate, params);
    return this.send<unknown>(method.toUpperCase(), path, {
      jsonBody: options.body,
      signal: options.signal,
    });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.jsonBody === undefined ? undefined : JSON.stringify(options.jsonBody);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, rejectUnsafe(value, "header"));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${rejectUnsafe(this.token, "header")}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);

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

/** Convenience factory mirroring `new DeploymentScriptsClient(options)`. */
export function createClient(options: ClientOptions = {}): DeploymentScriptsClient {
  return new DeploymentScriptsClient(options);
}
