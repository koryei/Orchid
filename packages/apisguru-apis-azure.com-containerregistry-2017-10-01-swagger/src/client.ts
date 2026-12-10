/**
 * Zero-dependency TypeScript SDK for the Azure Container Registry Management API
 * (`apisguru-apis-azure.com-containerregistry-2017-10-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const REGISTRIES = "/providers/Microsoft.ContainerRegistry/registries";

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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/importImage",
    operationId: "Registries_ImportImage",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/listCredentials",
    operationId: "Registries_ListCredentials",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/listPolicies",
    operationId: "Registries_ListPolicies",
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
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/updatePolicies",
    operationId: "Registries_UpdatePolicies",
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

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Azure resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

/** The status of an Azure resource at the time the operation was called. */
export interface Status {
  readonly displayStatus?: string;
  readonly message?: string;
  readonly timestamp?: string;
}

/** The SKU of a container registry. */
export interface Sku {
  readonly name?: "Classic" | "Basic" | "Standard" | "Premium";
  readonly tier?: "Classic" | "Basic" | "Standard" | "Premium";
}

/** IP rule with a specific IP or IP range in CIDR format. */
export interface IPRule {
  readonly action?: "Allow";
  readonly value?: string;
}

/** Virtual network rule. */
export interface VirtualNetworkRule {
  readonly action?: "Allow";
  readonly id?: string;
}

/** The network rule set for a container registry. */
export interface NetworkRuleSet {
  readonly defaultAction: "Allow" | "Deny";
  readonly ipRules?: readonly IPRule[];
  readonly virtualNetworkRules?: readonly VirtualNetworkRule[];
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
  readonly networkRuleSet?: NetworkRuleSet;
  readonly provisioningState?: "Creating" | "Updating" | "Deleting" | "Succeeded" | "Failed" | "Canceled";
  readonly status?: Status;
  readonly storageAccount?: StorageAccountProperties;
}

/** An object that represents a container registry. */
export interface Registry extends Resource {
  readonly properties?: RegistryProperties;
  readonly sku: Sku;
}

/** The parameters for updating the properties of a container registry. */
export interface RegistryPropertiesUpdateParameters {
  readonly adminUserEnabled?: boolean;
  readonly networkRuleSet?: NetworkRuleSet;
  readonly storageAccount?: StorageAccountProperties;
}

/** The parameters for updating a container registry. */
export interface RegistryUpdateParameters {
  readonly properties?: RegistryPropertiesUpdateParameters;
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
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

/** The result of a request to check the availability of a container registry name. */
export interface RegistryNameStatus {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
}

/** The login password for the container registry. */
export interface RegistryPassword {
  readonly name?: "password" | "password2";
  readonly value?: string;
}

/** The response from the ListCredentials operation. */
export interface RegistryListCredentialsResult {
  readonly passwords?: readonly RegistryPassword[];
  readonly username?: string;
}

/** The parameters used to regenerate the login credential. */
export interface RegenerateCredentialParameters {
  readonly name: "password" | "password2";
}

/** An object that represents quarantine policy for a container registry. */
export interface QuarantinePolicy {
  readonly status?: "enabled" | "disabled";
}

/** An object that represents content trust policy for a container registry. */
export interface TrustPolicy {
  readonly status?: "enabled" | "disabled";
  readonly type?: "Notary";
}

/** An object that represents policies for a container registry. */
export interface RegistryPolicies {
  readonly quarantinePolicy?: QuarantinePolicy;
  readonly trustPolicy?: TrustPolicy;
}

/** The quota usage for a container registry. */
export interface RegistryUsage {
  readonly currentValue?: number;
  readonly limit?: number;
  readonly name?: string;
  readonly unit?: "Count" | "Bytes";
}

/** The result of a request to get container registry quota usages. */
export interface RegistryUsageListResult {
  readonly value?: readonly RegistryUsage[];
}

/** The credentials used to authenticate with the source registry. */
export interface ImportSourceCredentials {
  readonly password: string;
  readonly username?: string;
}

/** The source of an import operation. */
export interface ImportSource {
  readonly credentials?: ImportSourceCredentials;
  readonly registryUri?: string;
  readonly resourceId?: string;
  readonly sourceImage: string;
}

/** The parameters of an import image operation. */
export interface ImportImageParameters {
  readonly mode?: "NoForce" | "Force";
  readonly source: ImportSource;
  readonly targetTags?: readonly string[];
  readonly untaggedTargetRepositories?: readonly string[];
}

/** The properties of a replication. */
export interface ReplicationProperties {
  readonly provisioningState?: "Creating" | "Updating" | "Deleting" | "Succeeded" | "Failed" | "Canceled";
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
  readonly actions: readonly ("push" | "delete" | "quarantine" | "chart_push" | "chart_delete")[];
  readonly provisioningState?: "Creating" | "Updating" | "Deleting" | "Succeeded" | "Failed" | "Canceled";
  readonly scope?: string;
  readonly status?: "enabled" | "disabled";
}

/** An object that represents a webhook for a container registry. */
export interface Webhook extends Resource {
  readonly properties?: WebhookProperties;
}

/** The parameters for creating the properties of a webhook. */
export interface WebhookPropertiesCreateParameters {
  readonly actions: readonly ("push" | "delete" | "quarantine" | "chart_push" | "chart_delete")[];
  readonly customHeaders?: Record<string, string>;
  readonly scope?: string;
  readonly serviceUri: string;
  readonly status?: "enabled" | "disabled";
}

/** The parameters for creating a webhook. */
export interface WebhookCreateParameters {
  readonly location: string;
  readonly properties?: WebhookPropertiesCreateParameters;
  readonly tags?: Record<string, string>;
}

/** The parameters for updating the properties of a webhook. */
export interface WebhookPropertiesUpdateParameters {
  readonly actions?: readonly ("push" | "delete" | "quarantine" | "chart_push" | "chart_delete")[];
  readonly customHeaders?: Record<string, string>;
  readonly scope?: string;
  readonly serviceUri?: string;
  readonly status?: "enabled" | "disabled";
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

/** The content of the event request message. */
export interface EventContent {
  readonly action?: string;
  readonly id?: string;
  readonly timestamp?: string;
}

/** The event request message sent to the service URI. */
export interface EventRequestMessage {
  readonly content?: EventContent;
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

/** The definition of Azure Monitoring metric. */
export interface OperationMetricSpecificationDefinition {
  readonly aggregationType?: string;
  readonly displayDescription?: string;
  readonly displayName?: string;
  readonly internalMetricName?: string;
  readonly name?: string;
  readonly unit?: string;
}

/** The definition of Azure Monitoring metrics list. */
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
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Default subscription id used when a call omits it. */
  subscriptionId?: string;
  /** ARM api-version query value, defaults to `2017-10-01`. */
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
const DEFAULT_API_VERSION = "2017-10-01";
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
 * Typed client for the Azure Container Registry Management API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "subid", accessToken: token });
 * const registries = await client.listRegistries();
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

  private subscription(override?: string): string {
    const resolved = override ?? this.subscriptionId;
    if (resolved === undefined || resolved.length === 0) {
      throw new Error("subscriptionId is required");
    }
    return segment(resolved);
  }

  private registryPath(resourceGroupName: string, registryName: string, subscriptionId?: string): string {
    return `/subscriptions/${this.subscription(subscriptionId)}/resourceGroups/${segment(
      resourceGroupName
    )}${REGISTRIES}/${segment(registryName)}`;
  }

  private replicationPath(
    resourceGroupName: string,
    registryName: string,
    replicationName: string,
    subscriptionId?: string
  ): string {
    return `${this.registryPath(resourceGroupName, registryName, subscriptionId)}/replications/${segment(replicationName)}`;
  }

  private webhookPath(
    resourceGroupName: string,
    registryName: string,
    webhookName: string,
    subscriptionId?: string
  ): string {
    return `${this.registryPath(resourceGroupName, registryName, subscriptionId)}/webhooks/${segment(webhookName)}`;
  }

  /** `GET /providers/Microsoft.ContainerRegistry/operations` */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.ContainerRegistry/operations",
      {},
      undefined,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.ContainerRegistry/checkNameAvailability` */
  async checkNameAvailability(
    body: RegistryNameCheckRequest,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<RegistryNameStatus> {
    return this.request<RegistryNameStatus>(
      "POST",
      `/subscriptions/${this.subscription(subscriptionId)}/providers/Microsoft.ContainerRegistry/checkNameAvailability`,
      {},
      body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerRegistry/registries` */
  async listRegistries(subscriptionId?: string, options: RequestOptions = {}): Promise<RegistryListResult> {
    return this.request<RegistryListResult>(
      "GET",
      `/subscriptions/${this.subscription(subscriptionId)}${REGISTRIES}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries` */
  async listRegistriesByResourceGroup(
    resourceGroupName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<RegistryListResult> {
    return this.request<RegistryListResult>(
      "GET",
      `/subscriptions/${this.subscription(subscriptionId)}/resourceGroups/${segment(resourceGroupName)}${REGISTRIES}`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../registries/{registryName}` */
  async getRegistry(resourceGroupName: string, registryName: string, subscriptionId?: string, options: RequestOptions = {}): Promise<Registry> {
    return this.request<Registry>("GET", this.registryPath(resourceGroupName, registryName, subscriptionId), {}, undefined, options);
  }

  /** `PUT .../registries/{registryName}` */
  async createRegistry(
    resourceGroupName: string,
    registryName: string,
    body: Registry,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<Registry> {
    return this.request<Registry>("PUT", this.registryPath(resourceGroupName, registryName, subscriptionId), {}, body, options);
  }

  /** `PATCH .../registries/{registryName}` */
  async updateRegistry(
    resourceGroupName: string,
    registryName: string,
    body: RegistryUpdateParameters,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<Registry> {
    return this.request<Registry>("PATCH", this.registryPath(resourceGroupName, registryName, subscriptionId), {}, body, options);
  }

  /** `DELETE .../registries/{registryName}` */
  async deleteRegistry(resourceGroupName: string, registryName: string, subscriptionId?: string, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.registryPath(resourceGroupName, registryName, subscriptionId), {}, undefined, options);
  }

  /** `POST .../registries/{registryName}/importImage` */
  async importImage(
    resourceGroupName: string,
    registryName: string,
    body: ImportImageParameters,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "POST",
      `${this.registryPath(resourceGroupName, registryName, subscriptionId)}/importImage`,
      {},
      body,
      options
    );
  }

  /** `POST .../registries/{registryName}/listCredentials` */
  async listCredentials(
    resourceGroupName: string,
    registryName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<RegistryListCredentialsResult> {
    return this.request<RegistryListCredentialsResult>(
      "POST",
      `${this.registryPath(resourceGroupName, registryName, subscriptionId)}/listCredentials`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../registries/{registryName}/listPolicies` */
  async listPolicies(
    resourceGroupName: string,
    registryName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<RegistryPolicies> {
    return this.request<RegistryPolicies>(
      "GET",
      `${this.registryPath(resourceGroupName, registryName, subscriptionId)}/listPolicies`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../registries/{registryName}/listUsages` */
  async listUsages(
    resourceGroupName: string,
    registryName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<RegistryUsageListResult> {
    return this.request<RegistryUsageListResult>(
      "GET",
      `${this.registryPath(resourceGroupName, registryName, subscriptionId)}/listUsages`,
      {},
      undefined,
      options
    );
  }

  /** `POST .../registries/{registryName}/regenerateCredential` */
  async regenerateCredential(
    resourceGroupName: string,
    registryName: string,
    body: RegenerateCredentialParameters,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<RegistryListCredentialsResult> {
    return this.request<RegistryListCredentialsResult>(
      "POST",
      `${this.registryPath(resourceGroupName, registryName, subscriptionId)}/regenerateCredential`,
      {},
      body,
      options
    );
  }

  /** `POST .../registries/{registryName}/updatePolicies` */
  async updatePolicies(
    resourceGroupName: string,
    registryName: string,
    body: RegistryPolicies,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<RegistryPolicies> {
    return this.request<RegistryPolicies>(
      "POST",
      `${this.registryPath(resourceGroupName, registryName, subscriptionId)}/updatePolicies`,
      {},
      body,
      options
    );
  }

  /** `GET .../registries/{registryName}/replications` */
  async listReplications(
    resourceGroupName: string,
    registryName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ReplicationListResult> {
    return this.request<ReplicationListResult>(
      "GET",
      `${this.registryPath(resourceGroupName, registryName, subscriptionId)}/replications`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../registries/{registryName}/replications/{replicationName}` */
  async getReplication(
    resourceGroupName: string,
    registryName: string,
    replicationName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<Replication> {
    return this.request<Replication>(
      "GET",
      this.replicationPath(resourceGroupName, registryName, replicationName, subscriptionId),
      {},
      undefined,
      options
    );
  }

  /** `PUT .../registries/{registryName}/replications/{replicationName}` */
  async createReplication(
    resourceGroupName: string,
    registryName: string,
    replicationName: string,
    body: Replication,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<Replication> {
    return this.request<Replication>(
      "PUT",
      this.replicationPath(resourceGroupName, registryName, replicationName, subscriptionId),
      {},
      body,
      options
    );
  }

  /** `PATCH .../registries/{registryName}/replications/{replicationName}` */
  async updateReplication(
    resourceGroupName: string,
    registryName: string,
    replicationName: string,
    body: ReplicationUpdateParameters,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<Replication> {
    return this.request<Replication>(
      "PATCH",
      this.replicationPath(resourceGroupName, registryName, replicationName, subscriptionId),
      {},
      body,
      options
    );
  }

  /** `DELETE .../registries/{registryName}/replications/{replicationName}` */
  async deleteReplication(
    resourceGroupName: string,
    registryName: string,
    replicationName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.replicationPath(resourceGroupName, registryName, replicationName, subscriptionId),
      {},
      undefined,
      options
    );
  }

  /** `GET .../registries/{registryName}/webhooks` */
  async listWebhooks(
    resourceGroupName: string,
    registryName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<WebhookListResult> {
    return this.request<WebhookListResult>(
      "GET",
      `${this.registryPath(resourceGroupName, registryName, subscriptionId)}/webhooks`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../registries/{registryName}/webhooks/{webhookName}` */
  async getWebhook(
    resourceGroupName: string,
    registryName: string,
    webhookName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<Webhook> {
    return this.request<Webhook>(
      "GET",
      this.webhookPath(resourceGroupName, registryName, webhookName, subscriptionId),
      {},
      undefined,
      options
    );
  }

  /** `PUT .../registries/{registryName}/webhooks/{webhookName}` */
  async createWebhook(
    resourceGroupName: string,
    registryName: string,
    webhookName: string,
    body: WebhookCreateParameters,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<Webhook> {
    return this.request<Webhook>(
      "PUT",
      this.webhookPath(resourceGroupName, registryName, webhookName, subscriptionId),
      {},
      body,
      options
    );
  }

  /** `PATCH .../registries/{registryName}/webhooks/{webhookName}` */
  async updateWebhook(
    resourceGroupName: string,
    registryName: string,
    webhookName: string,
    body: WebhookUpdateParameters,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<Webhook> {
    return this.request<Webhook>(
      "PATCH",
      this.webhookPath(resourceGroupName, registryName, webhookName, subscriptionId),
      {},
      body,
      options
    );
  }

  /** `DELETE .../registries/{registryName}/webhooks/{webhookName}` */
  async deleteWebhook(
    resourceGroupName: string,
    registryName: string,
    webhookName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.webhookPath(resourceGroupName, registryName, webhookName, subscriptionId),
      {},
      undefined,
      options
    );
  }

  /** `POST .../registries/{registryName}/webhooks/{webhookName}/getCallbackConfig` */
  async getCallbackConfig(
    resourceGroupName: string,
    registryName: string,
    webhookName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<CallbackConfig> {
    return this.request<CallbackConfig>(
      "POST",
      `${this.webhookPath(resourceGroupName, registryName, webhookName, subscriptionId)}/getCallbackConfig`,
      {},
      undefined,
      options
    );
  }

  /** `POST .../registries/{registryName}/webhooks/{webhookName}/listEvents` */
  async listEvents(
    resourceGroupName: string,
    registryName: string,
    webhookName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<EventListResult> {
    return this.request<EventListResult>(
      "POST",
      `${this.webhookPath(resourceGroupName, registryName, webhookName, subscriptionId)}/listEvents`,
      {},
      undefined,
      options
    );
  }

  /** `POST .../registries/{registryName}/webhooks/{webhookName}/ping` */
  async pingWebhook(
    resourceGroupName: string,
    registryName: string,
    webhookName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<EventInfo> {
    return this.request<EventInfo>(
      "POST",
      `${this.webhookPath(resourceGroupName, registryName, webhookName, subscriptionId)}/ping`,
      {},
      undefined,
      options
    );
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

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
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
