/**
 * Zero-dependency TypeScript SDK for the Azure Container Registry management
 * API (`2017-06-01-preview`).
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers`,
 * `AbortController` and `setTimeout`. All untrusted values (path parameters,
 * query keys, header names/values, JSON bodies) pass through the guards in
 * `./security` before they can influence a request.
 */
import {
  assertSameOrigin,
  redactSecrets,
  safeHeaderPair,
  safePathSegment,
  safeQuery,
  sanitizeJson,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.ContainerRegistry/operations", operationId: "Operations_List" },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerRegistry/checkNameAvailability",
    operationId: "Registries_CheckNameAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerRegistry/registries",
    operationId: "Registries_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries",
    operationId: "Registries_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}",
    operationId: "Registries_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}",
    operationId: "Registries_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}",
    operationId: "Registries_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}",
    operationId: "Registries_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/listCredentials",
    operationId: "Registries_ListCredentials",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/listUsages",
    operationId: "Registries_ListUsages",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/regenerateCredential",
    operationId: "Registries_RegenerateCredential",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/replications",
    operationId: "Replications_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/replications/{replicationName}",
    operationId: "Replications_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/replications/{replicationName}",
    operationId: "Replications_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/replications/{replicationName}",
    operationId: "Replications_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/replications/{replicationName}",
    operationId: "Replications_Create",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/webhooks",
    operationId: "Webhooks_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/webhooks/{webhookName}",
    operationId: "Webhooks_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/webhooks/{webhookName}",
    operationId: "Webhooks_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/webhooks/{webhookName}",
    operationId: "Webhooks_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/webhooks/{webhookName}",
    operationId: "Webhooks_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/webhooks/{webhookName}/getCallbackConfig",
    operationId: "Webhooks_GetCallbackConfig",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/webhooks/{webhookName}/listEvents",
    operationId: "Webhooks_ListEvents",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/webhooks/{webhookName}/ping",
    operationId: "Webhooks_Ping",
  },
];

/** Minimal fetch signature the SDK depends on (a Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Provisioning state of a registry, replication or webhook. */
export type ProvisioningState = "Creating" | "Updating" | "Deleting" | "Succeeded" | "Failed" | "Canceled";

/** SKU name of a container registry. */
export type SkuName = "Basic" | "Managed_Basic" | "Managed_Standard" | "Managed_Premium";

/** SKU tier of a container registry. */
export type SkuTier = "Basic" | "Managed";

/** Password name accepted by the credential operations. */
export type PasswordName = "password" | "password2";

/** Action that triggers a webhook notification. */
export type WebhookAction = "push" | "delete";

/** Status of a webhook. */
export type WebhookStatus = "enabled" | "disabled";

/** Unit of a registry quota usage. */
export type RegistryUsageUnit = "Count" | "Bytes";

/** An Azure resource. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** The SKU of a container registry. */
export interface Sku {
  readonly name: SkuName;
  readonly tier?: SkuTier;
}

/** The status of an Azure resource at the time the operation was called. */
export interface Status {
  readonly displayStatus?: string;
  readonly message?: string;
  readonly timestamp?: string;
}

/** The properties of a storage account for a container registry. */
export interface StorageAccountProperties {
  readonly id: string;
}

/** The properties of a container registry. */
export interface RegistryProperties {
  readonly adminUserEnabled?: boolean;
  readonly creationDate?: string;
  readonly loginServer?: string;
  readonly provisioningState?: ProvisioningState;
  readonly status?: Status;
  readonly storageAccount?: StorageAccountProperties;
}

/** An object that represents a container registry. */
export interface Registry extends Resource {
  readonly properties?: RegistryProperties;
  readonly sku: Sku;
}

/** The result of a request to list container registries. */
export interface RegistryListResult {
  readonly nextLink?: string;
  readonly value?: readonly Registry[];
}

/** A request to check whether a container registry name is available. */
export interface RegistryNameCheckRequest {
  readonly name: string;
  readonly type: "Microsoft.ContainerRegistry/registries";
}

/** The result of a container registry name availability check. */
export interface RegistryNameStatus {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
}

/** The login password for a container registry. */
export interface RegistryPassword {
  readonly name?: PasswordName;
  readonly value?: string;
}

/** The response from the listCredentials operation. */
export interface RegistryListCredentialsResult {
  readonly passwords?: readonly RegistryPassword[];
  readonly username?: string;
}

/** The parameters used to regenerate a login credential. */
export interface RegenerateCredentialParameters {
  readonly name: PasswordName;
}

/** The quota usage for a container registry. */
export interface RegistryUsage {
  readonly currentValue?: number;
  readonly limit?: number;
  readonly name?: string;
  readonly unit?: RegistryUsageUnit;
}

/** The result of a request to get container registry quota usages. */
export interface RegistryUsageListResult {
  readonly value?: readonly RegistryUsage[];
}

/** The parameters for updating the properties of a container registry. */
export interface RegistryPropertiesUpdateParameters {
  readonly adminUserEnabled?: boolean;
  readonly storageAccount?: StorageAccountProperties;
}

/** The parameters for updating a container registry. */
export interface RegistryUpdateParameters {
  readonly properties?: RegistryPropertiesUpdateParameters;
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
}

/** The properties of a replication. */
export interface ReplicationProperties {
  readonly provisioningState?: ProvisioningState;
  readonly status?: Status;
}

/** An object that represents a replication for a container registry. */
export interface Replication extends Resource {
  readonly properties?: ReplicationProperties;
}

/** The result of a request to list replications for a container registry. */
export interface ReplicationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Replication[];
}

/** The parameters for updating a replication. */
export interface ReplicationUpdateParameters {
  readonly tags?: Record<string, string>;
}

/** The properties of a webhook. */
export interface WebhookProperties {
  readonly actions: readonly WebhookAction[];
  readonly provisioningState?: ProvisioningState;
  readonly scope?: string;
  readonly status?: WebhookStatus;
}

/** An object that represents a webhook for a container registry. */
export interface Webhook extends Resource {
  readonly properties?: WebhookProperties;
}

/** The parameters for creating the properties of a webhook. */
export interface WebhookPropertiesCreateParameters {
  readonly actions: readonly WebhookAction[];
  readonly customHeaders?: Record<string, string>;
  readonly scope?: string;
  readonly serviceUri: string;
  readonly status?: WebhookStatus;
}

/** The parameters for creating a webhook. */
export interface WebhookCreateParameters {
  readonly location: string;
  readonly properties?: WebhookPropertiesCreateParameters;
  readonly tags?: Record<string, string>;
}

/** The parameters for updating the properties of a webhook. */
export interface WebhookPropertiesUpdateParameters {
  readonly actions?: readonly WebhookAction[];
  readonly customHeaders?: Record<string, string>;
  readonly scope?: string;
  readonly serviceUri?: string;
  readonly status?: WebhookStatus;
}

/** The parameters for updating a webhook. */
export interface WebhookUpdateParameters {
  readonly properties?: WebhookPropertiesUpdateParameters;
  readonly tags?: Record<string, string>;
}

/** The result of a request to list webhooks for a container registry. */
export interface WebhookListResult {
  readonly nextLink?: string;
  readonly value?: readonly Webhook[];
}

/** The configuration of service URI and custom headers for the webhook. */
export interface CallbackConfig {
  readonly customHeaders?: Record<string, string>;
  readonly serviceUri: string;
}

/** The basic information of an event. */
export interface EventInfo {
  readonly id?: string;
}

/** The event for a webhook. */
export interface Event extends EventInfo {
  readonly eventRequestMessage?: Record<string, unknown>;
  readonly eventResponseMessage?: Record<string, unknown>;
}

/** The result of a request to list events for a webhook. */
export interface EventListResult {
  readonly nextLink?: string;
  readonly value?: readonly Event[];
}

/** The display information for a container registry operation. */
export interface OperationDisplayDefinition {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** The definition of a container registry operation. */
export interface OperationDefinition {
  readonly display?: OperationDisplayDefinition;
  readonly name?: string;
}

/** The result of a request to list container registry operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly OperationDefinition[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to `2017-06-01-preview`). */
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
  readonly signal?: AbortSignal;
}

/** Scope of the operations rooted at the subscription. */
export interface SubscriptionScope {
  readonly subscriptionId: string;
  readonly apiVersion?: string;
}

/** Scope of the operations rooted at a resource group. */
export interface ResourceGroupScope extends SubscriptionScope {
  readonly resourceGroupName: string;
}

/** Scope of the operations targeting one registry. */
export interface RegistryScope extends ResourceGroupScope {
  readonly registryName: string;
}

/** Scope of the operations targeting one replication. */
export interface ReplicationScope extends RegistryScope {
  readonly replicationName: string;
}

/** Scope of the operations targeting one webhook. */
export interface WebhookScope extends RegistryScope {
  readonly webhookName: string;
}

/** Options accepted by `Operations_List`. */
export interface OperationsListParams {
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
const DEFAULT_API_VERSION = "2017-06-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_RETRY_AFTER_MS = 30_000;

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

function registryPath(scope: RegistryScope): string {
  return (
    `/subscriptions/${safePathSegment(scope.subscriptionId, "subscriptionId")}` +
    `/resourceGroups/${safePathSegment(scope.resourceGroupName, "resourceGroupName")}` +
    `/providers/Microsoft.ContainerRegistry/registries/${safePathSegment(scope.registryName, "registryName")}`
  );
}

function replicationPath(scope: ReplicationScope): string {
  return `${registryPath(scope)}/replications/${safePathSegment(scope.replicationName, "replicationName")}`;
}

function webhookPath(scope: WebhookScope): string {
  return `${registryPath(scope)}/webhooks/${safePathSegment(scope.webhookName, "webhookName")}`;
}

/**
 * Typed client for the Azure Container Registry management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const registries = await client.registriesList({ subscriptionId: "sub" });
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

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * Rejects non-HTTP(S) protocols, credential-bearing base URLs, origin
   * overrides (SSRF) and control characters / prototype keys in the query.
   */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const baseUrl = new URL(base);
    const url = new URL(`${base}${relative}`);
    assertSameOrigin(baseUrl, url);
    for (const [key, raw] of Object.entries(query ?? {})) {
      if (raw !== undefined && raw !== null && raw !== "") {
        const [safeKey, safeValue] = safeQuery(key, String(raw));
        url.searchParams.set(safeKey, safeValue);
      }
    }
    return url;
  }

  /** Strip every known credential from a message before it is surfaced. */
  private redact(message: string): string {
    return redactSecrets(message, [this.accessToken]);
  }

  /** `GET /providers/Microsoft.ContainerRegistry/operations` — list available operations. */
  async operationsList(
    params: OperationsListParams = {},
    options: RequestOptions = {}
  ): Promise<OperationListResult> {
    return this.call<OperationListResult>(
      "GET",
      "/providers/Microsoft.ContainerRegistry/operations",
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `POST .../checkNameAvailability` — check whether a registry name is available. */
  async registriesCheckNameAvailability(
    params: SubscriptionScope & { readonly body: RegistryNameCheckRequest },
    options: RequestOptions = {}
  ): Promise<RegistryNameStatus> {
    return this.call<RegistryNameStatus>(
      "POST",
      `/subscriptions/${safePathSegment(params.subscriptionId, "subscriptionId")}` +
        "/providers/Microsoft.ContainerRegistry/checkNameAvailability",
      params.apiVersion,
      params.body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/.../registries` — list registries in a subscription. */
  async registriesList(params: SubscriptionScope, options: RequestOptions = {}): Promise<RegistryListResult> {
    return this.call<RegistryListResult>(
      "GET",
      `/subscriptions/${safePathSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.ContainerRegistry/registries`,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../registries` — list registries in a resource group. */
  async registriesListByResourceGroup(
    params: ResourceGroupScope,
    options: RequestOptions = {}
  ): Promise<RegistryListResult> {
    return this.call<RegistryListResult>(
      "GET",
      `/subscriptions/${safePathSegment(params.subscriptionId, "subscriptionId")}` +
        `/resourceGroups/${safePathSegment(params.resourceGroupName, "resourceGroupName")}` +
        "/providers/Microsoft.ContainerRegistry/registries",
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `DELETE .../registries/{registryName}` — delete a container registry. */
  async registriesDelete(params: RegistryScope, options: RequestOptions = {}): Promise<undefined> {
    return this.call<undefined>("DELETE", registryPath(params), params.apiVersion, undefined, options);
  }

  /** `GET .../registries/{registryName}` — get the properties of a registry. */
  async registriesGet(params: RegistryScope, options: RequestOptions = {}): Promise<Registry> {
    return this.call<Registry>("GET", registryPath(params), params.apiVersion, undefined, options);
  }

  /** `PATCH .../registries/{registryName}` — update a container registry. */
  async registriesUpdate(
    params: RegistryScope & { readonly body: RegistryUpdateParameters },
    options: RequestOptions = {}
  ): Promise<Registry> {
    return this.call<Registry>("PATCH", registryPath(params), params.apiVersion, params.body, options);
  }

  /** `PUT .../registries/{registryName}` — create or update a container registry. */
  async registriesCreate(
    params: RegistryScope & { readonly body: Registry },
    options: RequestOptions = {}
  ): Promise<Registry> {
    return this.call<Registry>("PUT", registryPath(params), params.apiVersion, params.body, options);
  }

  /** `POST .../listCredentials` — list the login credentials of a registry. */
  async registriesListCredentials(
    params: RegistryScope,
    options: RequestOptions = {}
  ): Promise<RegistryListCredentialsResult> {
    return this.call<RegistryListCredentialsResult>(
      "POST",
      `${registryPath(params)}/listCredentials`,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `GET .../listUsages` — get the quota usages of a registry. */
  async registriesListUsages(
    params: RegistryScope,
    options: RequestOptions = {}
  ): Promise<RegistryUsageListResult> {
    return this.call<RegistryUsageListResult>(
      "GET",
      `${registryPath(params)}/listUsages`,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `POST .../regenerateCredential` — regenerate one login credential. */
  async registriesRegenerateCredential(
    params: RegistryScope & { readonly body: RegenerateCredentialParameters },
    options: RequestOptions = {}
  ): Promise<RegistryListCredentialsResult> {
    return this.call<RegistryListCredentialsResult>(
      "POST",
      `${registryPath(params)}/regenerateCredential`,
      params.apiVersion,
      params.body,
      options
    );
  }

  /** `GET .../replications` — list the replications of a registry. */
  async replicationsList(params: RegistryScope, options: RequestOptions = {}): Promise<ReplicationListResult> {
    return this.call<ReplicationListResult>(
      "GET",
      `${registryPath(params)}/replications`,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `DELETE .../replications/{replicationName}` — delete a replication. */
  async replicationsDelete(params: ReplicationScope, options: RequestOptions = {}): Promise<undefined> {
    return this.call<undefined>("DELETE", replicationPath(params), params.apiVersion, undefined, options);
  }

  /** `GET .../replications/{replicationName}` — get one replication. */
  async replicationsGet(params: ReplicationScope, options: RequestOptions = {}): Promise<Replication> {
    return this.call<Replication>("GET", replicationPath(params), params.apiVersion, undefined, options);
  }

  /** `PATCH .../replications/{replicationName}` — update a replication. */
  async replicationsUpdate(
    params: ReplicationScope & { readonly body: ReplicationUpdateParameters },
    options: RequestOptions = {}
  ): Promise<Replication> {
    return this.call<Replication>("PATCH", replicationPath(params), params.apiVersion, params.body, options);
  }

  /** `PUT .../replications/{replicationName}` — create or update a replication. */
  async replicationsCreate(
    params: ReplicationScope & { readonly body: Replication },
    options: RequestOptions = {}
  ): Promise<Replication> {
    return this.call<Replication>("PUT", replicationPath(params), params.apiVersion, params.body, options);
  }

  /** `GET .../webhooks` — list the webhooks of a registry. */
  async webhooksList(params: RegistryScope, options: RequestOptions = {}): Promise<WebhookListResult> {
    return this.call<WebhookListResult>(
      "GET",
      `${registryPath(params)}/webhooks`,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `DELETE .../webhooks/{webhookName}` — delete a webhook. */
  async webhooksDelete(params: WebhookScope, options: RequestOptions = {}): Promise<undefined> {
    return this.call<undefined>("DELETE", webhookPath(params), params.apiVersion, undefined, options);
  }

  /** `GET .../webhooks/{webhookName}` — get one webhook. */
  async webhooksGet(params: WebhookScope, options: RequestOptions = {}): Promise<Webhook> {
    return this.call<Webhook>("GET", webhookPath(params), params.apiVersion, undefined, options);
  }

  /** `PATCH .../webhooks/{webhookName}` — update a webhook. */
  async webhooksUpdate(
    params: WebhookScope & { readonly body: WebhookUpdateParameters },
    options: RequestOptions = {}
  ): Promise<Webhook> {
    return this.call<Webhook>("PATCH", webhookPath(params), params.apiVersion, params.body, options);
  }

  /** `PUT .../webhooks/{webhookName}` — create or update a webhook. */
  async webhooksCreate(
    params: WebhookScope & { readonly body: WebhookCreateParameters },
    options: RequestOptions = {}
  ): Promise<Webhook> {
    return this.call<Webhook>("PUT", webhookPath(params), params.apiVersion, params.body, options);
  }

  /** `POST .../getCallbackConfig` — get the service URI and headers of a webhook. */
  async webhooksGetCallbackConfig(params: WebhookScope, options: RequestOptions = {}): Promise<CallbackConfig> {
    return this.call<CallbackConfig>(
      "POST",
      `${webhookPath(params)}/getCallbackConfig`,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `POST .../listEvents` — list recent events of a webhook. */
  async webhooksListEvents(params: WebhookScope, options: RequestOptions = {}): Promise<EventListResult> {
    return this.call<EventListResult>(
      "POST",
      `${webhookPath(params)}/listEvents`,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `POST .../ping` — trigger a ping event for a webhook. */
  async webhooksPing(params: WebhookScope, options: RequestOptions = {}): Promise<EventInfo> {
    return this.call<EventInfo>("POST", `${webhookPath(params)}/ping`, params.apiVersion, undefined, options);
  }

  private async call<T>(
    method: string,
    path: string,
    apiVersion: string | undefined,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": apiVersion ?? this.apiVersion });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          const [name, safeValue] = safeHeaderPair(key, value);
          headers.set(name, safeValue);
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${safeHeaderPair("Authorization", this.accessToken)[1]}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(sanitizeJson(body));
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
        throw new ApiError(this.redact(`HTTP ${response.status} for ${method} ${path}`), response.status, parsed);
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
      return Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
