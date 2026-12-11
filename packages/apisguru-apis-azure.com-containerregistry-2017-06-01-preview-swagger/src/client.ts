/**
 * Zero-dependency TypeScript SDK for the Azure Container Registry management
 * API (`2017-06-01-preview`).
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers`,
 * `AbortController` and `setTimeout`. All untrusted values (path parameters,
 * query keys, header names/values, JSON bodies) pass through the guards in
 * `./security` before they can influence a request.
 *
 * Every operation lives in one compact route table ({@link ROUTES}); the typed
 * methods, the `SDK_ENDPOINTS` manifest and the MCP tool catalogue are derived
 * from it, which keeps the bundle small and the parity guarantees mechanical.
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

/** Path and body arguments of one generated operation. */
export interface OpArgs {
  readonly subscriptionId?: string;
  readonly resourceGroupName?: string;
  readonly registryName?: string;
  readonly replicationName?: string;
  readonly webhookName?: string;
  readonly apiVersion?: string;
  readonly body?: unknown;
}

/** One SDK method generated from a compact route table entry. */
export interface Operation<Return> {
  (params?: OpArgs, options?: RequestOptions): Promise<Return>;
}

/** Every operation of the container registry API, keyed by camelCase name. */
export interface OrchidClient {
  readonly operationsList: Operation<OperationListResult>;
  readonly registriesCheckNameAvailability: Operation<RegistryNameStatus>;
  readonly registriesList: Operation<RegistryListResult>;
  readonly registriesListByResourceGroup: Operation<RegistryListResult>;
  readonly registriesDelete: Operation<undefined>;
  readonly registriesGet: Operation<Registry>;
  readonly registriesUpdate: Operation<Registry>;
  readonly registriesCreate: Operation<Registry>;
  readonly registriesListCredentials: Operation<RegistryListCredentialsResult>;
  readonly registriesListUsages: Operation<RegistryUsageListResult>;
  readonly registriesRegenerateCredential: Operation<RegistryListCredentialsResult>;
  readonly replicationsList: Operation<ReplicationListResult>;
  readonly replicationsDelete: Operation<undefined>;
  readonly replicationsGet: Operation<Replication>;
  readonly replicationsUpdate: Operation<Replication>;
  readonly replicationsCreate: Operation<Replication>;
  readonly webhooksList: Operation<WebhookListResult>;
  readonly webhooksDelete: Operation<undefined>;
  readonly webhooksGet: Operation<Webhook>;
  readonly webhooksUpdate: Operation<Webhook>;
  readonly webhooksCreate: Operation<Webhook>;
  readonly webhooksGetCallbackConfig: Operation<CallbackConfig>;
  readonly webhooksListEvents: Operation<EventListResult>;
  readonly webhooksPing: Operation<EventInfo>;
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
const SUBSCRIPTIONS = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUPS = `${SUBSCRIPTIONS}/resourceGroups/{resourceGroupName}`;
const REGISTRIES = `${RESOURCE_GROUPS}/providers/Microsoft.ContainerRegistry/registries`;
const REGISTRY = `${REGISTRIES}/{registryName}`;
const REPLICATION = `${REGISTRY}/replications/{replicationName}`;
const WEBHOOK = `${REGISTRY}/webhooks/{webhookName}`;

/**
 * Compact route table, one entry per OpenAPI operation in document order:
 * `operationId METHOD path [body]`. The trailing `body` flag marks operations
 * that send a JSON request body; the client method is the camelCase form of
 * the operation id.
 */
export const ROUTES: readonly string[] = [
  "operationsList GET /providers/Microsoft.ContainerRegistry/operations",
  `registriesCheckNameAvailability POST ${SUBSCRIPTIONS}/providers/Microsoft.ContainerRegistry/checkNameAvailability body`,
  `registriesList GET ${SUBSCRIPTIONS}/providers/Microsoft.ContainerRegistry/registries`,
  `registriesListByResourceGroup GET ${REGISTRIES}`,
  `registriesDelete DELETE ${REGISTRY}`,
  `registriesGet GET ${REGISTRY}`,
  `registriesUpdate PATCH ${REGISTRY} body`,
  `registriesCreate PUT ${REGISTRY} body`,
  `registriesListCredentials POST ${REGISTRY}/listCredentials`,
  `registriesListUsages GET ${REGISTRY}/listUsages`,
  `registriesRegenerateCredential POST ${REGISTRY}/regenerateCredential body`,
  `replicationsList GET ${REGISTRY}/replications`,
  `replicationsDelete DELETE ${REPLICATION}`,
  `replicationsGet GET ${REPLICATION}`,
  `replicationsUpdate PATCH ${REPLICATION} body`,
  `replicationsCreate PUT ${REPLICATION} body`,
  `webhooksList GET ${REGISTRY}/webhooks`,
  `webhooksDelete DELETE ${WEBHOOK}`,
  `webhooksGet GET ${WEBHOOK}`,
  `webhooksUpdate PATCH ${WEBHOOK} body`,
  `webhooksCreate PUT ${WEBHOOK} body`,
  `webhooksGetCallbackConfig POST ${WEBHOOK}/getCallbackConfig`,
  `webhooksListEvents POST ${WEBHOOK}/listEvents`,
  `webhooksPing POST ${WEBHOOK}/ping`,
];

/** `[operationId, method, path, bodyFlag]` tuples of the route table. */
const R = ROUTES.map((entry) => entry.split(" "));

/** `registriesListByResourceGroup` becomes `Registries_ListByResourceGroup`. */
function operationIdOf(name: string): string {
  const match = /^([a-z]+)(.*)$/.exec(name);
  const group = match?.[1] ?? name;
  const tail = match?.[2] ?? "";
  return `${group.charAt(0).toUpperCase()}${group.slice(1)}${tail.length > 0 ? `_${tail}` : ""}`;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = R.map(([name = "", method = "", path = ""]) => ({
  method,
  path,
  operationId: operationIdOf(name),
}));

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

/** Fill a path template with validated, encoded path parameters. */
function fillPath(template: string, args: OpArgs): string {
  const values = args as unknown as Record<string, unknown>;
  return template.replace(/\{(\w+)\}/g, (_match, name: string) =>
    safePathSegment(typeof values[name] === "string" ? (values[name] as string) : "", name)
  );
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
    const slots = this as unknown as Record<string, unknown>;
    for (const [name = "", method = "", path = "", flag] of R) {
      slots[name] = async (args: OpArgs = {}, callOptions: RequestOptions = {}) =>
        this.call(method, fillPath(path, args), args.apiVersion, flag === "body" ? args.body : undefined, callOptions);
    }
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
