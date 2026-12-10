/**
 * Zero-dependency TypeScript SDK for the Azure Container Registry Management
 * API (`apisguru-apis-azure.com-containerregistry-2019-05-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const REGISTRIES = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries";
const REGISTRY = `${REGISTRIES}/{registryName}`;
const REPLICATION = `${REGISTRY}/replications/{replicationName}`;
const WEBHOOK = `${REGISTRY}/webhooks/{webhookName}`;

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
  { method: "GET", path: REGISTRIES, operationId: "Registries_ListByResourceGroup" },
  { method: "DELETE", path: REGISTRY, operationId: "Registries_Delete" },
  { method: "GET", path: REGISTRY, operationId: "Registries_Get" },
  { method: "PATCH", path: REGISTRY, operationId: "Registries_Update" },
  { method: "PUT", path: REGISTRY, operationId: "Registries_Create" },
  { method: "POST", path: `${REGISTRY}/importImage`, operationId: "Registries_ImportImage" },
  { method: "POST", path: `${REGISTRY}/listCredentials`, operationId: "Registries_ListCredentials" },
  { method: "GET", path: `${REGISTRY}/listUsages`, operationId: "Registries_ListUsages" },
  { method: "POST", path: `${REGISTRY}/regenerateCredential`, operationId: "Registries_RegenerateCredential" },
  { method: "GET", path: `${REGISTRY}/replications`, operationId: "Replications_List" },
  { method: "DELETE", path: REPLICATION, operationId: "Replications_Delete" },
  { method: "GET", path: REPLICATION, operationId: "Replications_Get" },
  { method: "PATCH", path: REPLICATION, operationId: "Replications_Update" },
  { method: "PUT", path: REPLICATION, operationId: "Replications_Create" },
  { method: "GET", path: `${REGISTRY}/webhooks`, operationId: "Webhooks_List" },
  { method: "DELETE", path: WEBHOOK, operationId: "Webhooks_Delete" },
  { method: "GET", path: WEBHOOK, operationId: "Webhooks_Get" },
  { method: "PATCH", path: WEBHOOK, operationId: "Webhooks_Update" },
  { method: "PUT", path: WEBHOOK, operationId: "Webhooks_Create" },
  { method: "POST", path: `${WEBHOOK}/getCallbackConfig`, operationId: "Webhooks_GetCallbackConfig" },
  { method: "POST", path: `${WEBHOOK}/listEvents`, operationId: "Webhooks_ListEvents" },
  { method: "POST", path: `${WEBHOOK}/ping`, operationId: "Webhooks_Ping" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Provisioning state of a container registry sub-resource. */
export type ProvisioningState = "Creating" | "Updating" | "Deleting" | "Succeeded" | "Failed" | "Canceled";

/** SKU names supported by Azure Container Registry. */
export type SkuName = "Classic" | "Basic" | "Standard" | "Premium";

/** Name of a registry login password. */
export type PasswordName = "password" | "password2";

/** Actions that can trigger a webhook notification. */
export type WebhookAction = "push" | "delete" | "quarantine" | "chart_push" | "chart_delete";

/** Enabled/disabled toggle shared by registry policies and webhooks. */
export type PolicyStatus = "enabled" | "disabled";

/** The status of an Azure resource at the time an operation was called. */
export interface Status {
  readonly displayStatus?: string;
  readonly message?: string;
  readonly timestamp?: string;
}

/** The SKU of a container registry. */
export interface Sku {
  readonly name: SkuName;
  readonly tier?: SkuName;
}

/** The storage account properties of a Classic registry. */
export interface StorageAccountProperties {
  readonly id: string;
}

/** The quarantine policy for a container registry. */
export interface QuarantinePolicy {
  readonly status?: PolicyStatus;
}

/** The retention policy for a container registry. */
export interface RetentionPolicy {
  readonly days?: number;
  readonly lastUpdatedTime?: string;
  readonly status?: PolicyStatus;
}

/** The content trust policy for a container registry. */
export interface TrustPolicy {
  readonly status?: PolicyStatus;
  readonly type?: "Notary";
}

/** The policies for a container registry. */
export interface Policies {
  readonly quarantinePolicy?: QuarantinePolicy;
  readonly retentionPolicy?: RetentionPolicy;
  readonly trustPolicy?: TrustPolicy;
}

/** An IP ACL rule in CIDR format. */
export interface IPRule {
  readonly action?: "Allow";
  readonly value: string;
}

/** A virtual network rule referencing a subnet resource id. */
export interface VirtualNetworkRule {
  readonly action?: "Allow";
  readonly id: string;
}

/** The network rule set for a container registry. */
export interface NetworkRuleSet {
  readonly defaultAction: "Allow" | "Deny";
  readonly ipRules?: readonly IPRule[];
  readonly virtualNetworkRules?: readonly VirtualNetworkRule[];
}

/** The properties of a container registry. */
export interface RegistryProperties {
  readonly adminUserEnabled?: boolean;
  readonly creationDate?: string;
  readonly loginServer?: string;
  readonly networkRuleSet?: NetworkRuleSet;
  readonly policies?: Policies;
  readonly provisioningState?: ProvisioningState;
  readonly status?: Status;
  readonly storageAccount?: StorageAccountProperties;
}

/** An object that represents a container registry. */
export interface Registry {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Record<string, string>;
  readonly sku: Sku;
  readonly properties?: RegistryProperties;
}

/** The properties for updating a container registry. */
export interface RegistryPropertiesUpdateParameters {
  readonly adminUserEnabled?: boolean;
  readonly networkRuleSet?: NetworkRuleSet;
  readonly policies?: Policies;
}

/** The parameters for updating a container registry. */
export interface RegistryUpdateParameters {
  readonly properties?: RegistryPropertiesUpdateParameters;
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
}

/** The result of a container registry name availability check. */
export interface RegistryNameStatus {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
}

/** A request to check whether a container registry name is available. */
export interface RegistryNameCheckRequest {
  readonly name: string;
  readonly type: "Microsoft.ContainerRegistry/registries";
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

/** The quota usage for a container registry. */
export interface RegistryUsage {
  readonly currentValue?: number;
  readonly limit?: number;
  readonly name?: string;
  readonly unit?: "Count" | "Bytes";
}

/** The result of a request for registry quota usages. */
export interface RegistryUsageListResult {
  readonly value?: readonly RegistryUsage[];
}

/** The parameters used to regenerate a login credential. */
export interface RegenerateCredentialParameters {
  readonly name: PasswordName;
}

/** Paged list of container registries. */
export interface RegistryListResult {
  readonly nextLink?: string;
  readonly value?: readonly Registry[];
}

/** Source registry credentials for an image import. */
export interface ImportSourceCredentials {
  readonly password: string;
  readonly username?: string;
}

/** The source of an image import. */
export interface ImportSource {
  readonly credentials?: ImportSourceCredentials;
  readonly registryUri?: string;
  readonly resourceId?: string;
  readonly sourceImage: string;
}

/** Parameters describing an image copy between registries. */
export interface ImportImageParameters {
  readonly mode?: "NoForce" | "Force";
  readonly source: ImportSource;
  readonly targetTags?: readonly string[];
  readonly untaggedTargetRepositories?: readonly string[];
}

/** The properties of a replication. */
export interface ReplicationProperties {
  readonly provisioningState?: ProvisioningState;
  readonly status?: Status;
}

/** An object that represents a replication for a container registry. */
export interface Replication {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: ReplicationProperties;
}

/** The parameters for updating a replication. */
export interface ReplicationUpdateParameters {
  readonly tags?: Record<string, string>;
}

/** Paged list of replications. */
export interface ReplicationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Replication[];
}

/** The properties of a webhook. */
export interface WebhookProperties {
  readonly actions: readonly WebhookAction[];
  readonly provisioningState?: ProvisioningState;
  readonly scope?: string;
  readonly status?: PolicyStatus;
}

/** An object that represents a webhook for a container registry. */
export interface Webhook {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: WebhookProperties;
}

/** The properties for creating a webhook. */
export interface WebhookPropertiesCreateParameters {
  readonly actions: readonly WebhookAction[];
  readonly customHeaders?: Record<string, string>;
  readonly scope?: string;
  readonly serviceUri: string;
  readonly status?: PolicyStatus;
}

/** The parameters for creating a webhook. */
export interface WebhookCreateParameters {
  readonly location: string;
  readonly properties?: WebhookPropertiesCreateParameters;
  readonly tags?: Record<string, string>;
}

/** The properties for updating a webhook. */
export interface WebhookPropertiesUpdateParameters {
  readonly actions?: readonly WebhookAction[];
  readonly customHeaders?: Record<string, string>;
  readonly scope?: string;
  readonly serviceUri?: string;
  readonly status?: PolicyStatus;
}

/** The parameters for updating a webhook. */
export interface WebhookUpdateParameters {
  readonly properties?: WebhookPropertiesUpdateParameters;
  readonly tags?: Record<string, string>;
}

/** Paged list of webhooks. */
export interface WebhookListResult {
  readonly nextLink?: string;
  readonly value?: readonly Webhook[];
}

/** The configuration of service URI and custom headers for a webhook. */
export interface CallbackConfig {
  readonly customHeaders?: Record<string, string>;
  readonly serviceUri: string;
}

/** The basic information of an event. */
export interface EventInfo {
  readonly id?: string;
}

/** The event request message sent to the service URI. */
export interface EventRequestMessage {
  readonly content?: Record<string, unknown>;
  readonly headers?: Record<string, string>;
  readonly method?: string;
  readonly requestUri?: string;
  readonly version?: string;
}

/** The event response message received from the service URI. */
export interface EventResponseMessage {
  readonly content?: string;
  readonly headers?: Record<string, string>;
  readonly reasonPhrase?: string;
  readonly statusCode?: string;
  readonly version?: string;
}

/** The event for a webhook. */
export interface Event extends EventInfo {
  readonly eventRequestMessage?: EventRequestMessage;
  readonly eventResponseMessage?: EventResponseMessage;
}

/** Paged list of webhook events. */
export interface EventListResult {
  readonly nextLink?: string;
  readonly value?: readonly Event[];
}

/** Display information for a container registry operation. */
export interface OperationDisplayDefinition {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** The definition of an Azure Monitoring metric. */
export interface OperationMetricSpecificationDefinition {
  readonly aggregationType?: string;
  readonly displayDescription?: string;
  readonly displayName?: string;
  readonly internalMetricName?: string;
  readonly name?: string;
  readonly unit?: string;
}

/** The definition of Azure Monitoring list. */
export interface OperationServiceSpecificationDefinition {
  readonly metricSpecifications?: readonly OperationMetricSpecificationDefinition[];
}

/** The definition of Azure Monitoring properties. */
export interface OperationPropertiesDefinition {
  readonly serviceSpecification?: OperationServiceSpecificationDefinition;
}

/** The definition of a container registry operation. */
export interface OperationDefinition {
  readonly display?: OperationDisplayDefinition;
  readonly name?: string;
  readonly origin?: string;
  readonly properties?: OperationPropertiesDefinition;
}

/** The result of a request to list container registry operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly OperationDefinition[];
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

/** Query parameters shared by every operation. */
export interface ApiVersionParams {
  apiVersion?: string;
}

/** Path parameters scoped to a subscription. */
export interface SubscriptionParams extends ApiVersionParams {
  subscriptionId: string;
}

/** Path parameters scoped to a resource group. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Path parameters identifying one container registry. */
export interface RegistryParams extends ResourceGroupParams {
  registryName: string;
}

/** Path parameters identifying one replication. */
export interface ReplicationParams extends RegistryParams {
  replicationName: string;
}

/** Path parameters identifying one webhook. */
export interface WebhookParams extends RegistryParams {
  webhookName: string;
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
const DEFAULT_API_VERSION = "2019-05-01";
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
 * Typed client for the Azure Container Registry Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const registries = await client.registriesList({ subscriptionId });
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

  /** `GET /providers/Microsoft.ContainerRegistry/operations` — list available operations. */
  async operationsList(params: ApiVersionParams = {}, options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.ContainerRegistry/operations",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../checkNameAvailability` — check whether a registry name is available. */
  async registriesCheckNameAvailability(
    params: SubscriptionParams & { body: RegistryNameCheckRequest },
    options: RequestOptions = {}
  ): Promise<RegistryNameStatus> {
    return this.request<RegistryNameStatus>(
      "POST",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
        "/providers/Microsoft.ContainerRegistry/checkNameAvailability",
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/.../registries` — list registries in a subscription. */
  async registriesList(params: SubscriptionParams, options: RequestOptions = {}): Promise<RegistryListResult> {
    return this.request<RegistryListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.ContainerRegistry/registries`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../registries` — list registries in a group. */
  async registriesListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<RegistryListResult> {
    return this.request<RegistryListResult>(
      "GET",
      this.groupPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../registries/{registryName}` — delete a container registry. */
  async registriesDelete(params: RegistryParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      this.registryPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../registries/{registryName}` — get a container registry. */
  async registriesGet(params: RegistryParams, options: RequestOptions = {}): Promise<Registry> {
    return this.request<Registry>(
      "GET",
      this.registryPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../registries/{registryName}` — update a container registry. */
  async registriesUpdate(
    params: RegistryParams & { body: RegistryUpdateParameters },
    options: RequestOptions = {}
  ): Promise<Registry> {
    return this.request<Registry>(
      "PATCH",
      this.registryPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PUT .../registries/{registryName}` — create a container registry. */
  async registriesCreate(params: RegistryParams & { body: Registry }, options: RequestOptions = {}): Promise<Registry> {
    return this.request<Registry>(
      "PUT",
      this.registryPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST .../registries/{registryName}/importImage` — copy an image between registries. */
  async registriesImportImage(
    params: RegistryParams & { body: ImportImageParameters },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      `${this.registryPath(params)}/importImage`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST .../registries/{registryName}/listCredentials` — list registry login credentials. */
  async registriesListCredentials(
    params: RegistryParams,
    options: RequestOptions = {}
  ): Promise<RegistryListCredentialsResult> {
    return this.request<RegistryListCredentialsResult>(
      "POST",
      `${this.registryPath(params)}/listCredentials`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../registries/{registryName}/listUsages` — get registry quota usages. */
  async registriesListUsages(params: RegistryParams, options: RequestOptions = {}): Promise<RegistryUsageListResult> {
    return this.request<RegistryUsageListResult>(
      "GET",
      `${this.registryPath(params)}/listUsages`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../registries/{registryName}/regenerateCredential` — regenerate one credential. */
  async registriesRegenerateCredential(
    params: RegistryParams & { body: RegenerateCredentialParameters },
    options: RequestOptions = {}
  ): Promise<RegistryListCredentialsResult> {
    return this.request<RegistryListCredentialsResult>(
      "POST",
      `${this.registryPath(params)}/regenerateCredential`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET .../registries/{registryName}/replications` — list replications. */
  async replicationsList(params: RegistryParams, options: RequestOptions = {}): Promise<ReplicationListResult> {
    return this.request<ReplicationListResult>(
      "GET",
      `${this.registryPath(params)}/replications`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../replications/{replicationName}` — delete a replication. */
  async replicationsDelete(params: ReplicationParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      this.replicationPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../replications/{replicationName}` — get a replication. */
  async replicationsGet(params: ReplicationParams, options: RequestOptions = {}): Promise<Replication> {
    return this.request<Replication>(
      "GET",
      this.replicationPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../replications/{replicationName}` — update a replication. */
  async replicationsUpdate(
    params: ReplicationParams & { body: ReplicationUpdateParameters },
    options: RequestOptions = {}
  ): Promise<Replication> {
    return this.request<Replication>(
      "PATCH",
      this.replicationPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PUT .../replications/{replicationName}` — create a replication. */
  async replicationsCreate(
    params: ReplicationParams & { body: Replication },
    options: RequestOptions = {}
  ): Promise<Replication> {
    return this.request<Replication>(
      "PUT",
      this.replicationPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET .../registries/{registryName}/webhooks` — list webhooks. */
  async webhooksList(params: RegistryParams, options: RequestOptions = {}): Promise<WebhookListResult> {
    return this.request<WebhookListResult>(
      "GET",
      `${this.registryPath(params)}/webhooks`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../webhooks/{webhookName}` — delete a webhook. */
  async webhooksDelete(params: WebhookParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      this.webhookPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../webhooks/{webhookName}` — get a webhook. */
  async webhooksGet(params: WebhookParams, options: RequestOptions = {}): Promise<Webhook> {
    return this.request<Webhook>(
      "GET",
      this.webhookPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../webhooks/{webhookName}` — update a webhook. */
  async webhooksUpdate(
    params: WebhookParams & { body: WebhookUpdateParameters },
    options: RequestOptions = {}
  ): Promise<Webhook> {
    return this.request<Webhook>(
      "PATCH",
      this.webhookPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PUT .../webhooks/{webhookName}` — create a webhook. */
  async webhooksCreate(
    params: WebhookParams & { body: WebhookCreateParameters },
    options: RequestOptions = {}
  ): Promise<Webhook> {
    return this.request<Webhook>(
      "PUT",
      this.webhookPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST .../webhooks/{webhookName}/getCallbackConfig` — get the webhook callback config. */
  async webhooksGetCallbackConfig(params: WebhookParams, options: RequestOptions = {}): Promise<CallbackConfig> {
    return this.request<CallbackConfig>(
      "POST",
      `${this.webhookPath(params)}/getCallbackConfig`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../webhooks/{webhookName}/listEvents` — list recent webhook events. */
  async webhooksListEvents(params: WebhookParams, options: RequestOptions = {}): Promise<EventListResult> {
    return this.request<EventListResult>(
      "POST",
      `${this.webhookPath(params)}/listEvents`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../webhooks/{webhookName}/ping` — trigger a ping event for a webhook. */
  async webhooksPing(params: WebhookParams, options: RequestOptions = {}): Promise<EventInfo> {
    return this.request<EventInfo>(
      "POST",
      `${this.webhookPath(params)}/ping`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private groupPath(params: ResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.ContainerRegistry/registries"
    );
  }

  private registryPath(params: RegistryParams): string {
    return `${this.groupPath(params)}/${encodeSegment(params.registryName, "registryName")}`;
  }

  private replicationPath(params: ReplicationParams): string {
    return `${this.registryPath(params)}/replications/${encodeSegment(params.replicationName, "replicationName")}`;
  }

  private webhookPath(params: WebhookParams): string {
    return `${this.registryPath(params)}/webhooks/${encodeSegment(params.webhookName, "webhookName")}`;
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
