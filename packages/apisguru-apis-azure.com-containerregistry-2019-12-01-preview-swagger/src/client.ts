/**
 * Zero-dependency TypeScript SDK for the Azure Container Registry Management API
 * (`apisguru-apis-azure.com-containerregistry-2019-12-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Route templates are declared once as a compact table and shared by the
 * endpoint manifest and every typed method to keep the bundle tiny.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A JSON object payload. */
export type JsonObject = Record<string, unknown>;

/** Generic pageable ARM list envelope. */
export interface PageResult<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** Location of a resource managed under a subscription. */
export interface SubscriptionScope {
  readonly subscriptionId: string;
}

/** Location of a container registry. */
export interface RegistryScope extends SubscriptionScope {
  readonly resourceGroupName: string;
  readonly registryName: string;
}

/** Location of a replication. */
export interface ReplicationScope extends RegistryScope {
  readonly replicationName: string;
}

/** Location of a webhook. */
export interface WebhookScope extends RegistryScope {
  readonly webhookName: string;
}

/** Constructors used by {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** `api-version` query value (default `2019-12-01-preview`). */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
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

/** The SKU of a container registry. */
export interface Sku {
  readonly name: string;
  readonly tier?: string;
}

/** Status of an Azure resource. */
export interface Status {
  readonly displayStatus?: string;
  readonly message?: string;
  readonly timestamp?: string;
}

/** User-assigned identity details. */
export interface UserIdentityProperties {
  readonly clientId?: string;
  readonly principalId?: string;
}

/** Managed identity of a registry. */
export interface IdentityProperties {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type?: string;
  readonly userAssignedIdentities?: Record<string, UserIdentityProperties>;
}

/** Key vault encryption material. */
export interface KeyVaultProperties {
  readonly identity?: string;
  readonly keyIdentifier?: string;
}

/** Encryption configuration of a registry. */
export interface EncryptionProperty {
  readonly status?: string;
  readonly keyVaultProperties?: KeyVaultProperties;
}

/** IP ACL rule. */
export interface IPRule {
  readonly action?: string;
  readonly value: string;
}

/** Virtual network rule. */
export interface VirtualNetworkRule {
  readonly action?: string;
  readonly id: string;
}

/** Network rule set of a registry. */
export interface NetworkRuleSet {
  readonly defaultAction: string;
  readonly ipRules?: readonly IPRule[];
  readonly virtualNetworkRules?: readonly VirtualNetworkRule[];
}

/** Quarantine policy. */
export interface QuarantinePolicy {
  readonly status?: string;
}

/** Retention policy. */
export interface RetentionPolicy {
  readonly days?: number;
  readonly lastUpdatedTime?: string;
  readonly status?: string;
}

/** Content trust policy. */
export interface TrustPolicy {
  readonly status?: string;
  readonly type?: string;
}

/** Policies of a registry. */
export interface Policies {
  readonly quarantinePolicy?: QuarantinePolicy;
  readonly retentionPolicy?: RetentionPolicy;
  readonly trustPolicy?: TrustPolicy;
}

/** Storage account of a Classic registry. */
export interface StorageAccountProperties {
  readonly id: string;
}

/** Registry properties. */
export interface RegistryProperties {
  readonly adminUserEnabled?: boolean;
  readonly creationDate?: string;
  readonly encryption?: EncryptionProperty;
  readonly loginServer?: string;
  readonly networkRuleSet?: NetworkRuleSet;
  readonly policies?: Policies;
  readonly provisioningState?: string;
  readonly status?: Status;
  readonly storageAccount?: StorageAccountProperties;
}

/** Properties accepted when updating a registry. */
export interface RegistryPropertiesUpdateParameters {
  readonly adminUserEnabled?: boolean;
  readonly encryption?: EncryptionProperty;
  readonly networkRuleSet?: NetworkRuleSet;
  readonly policies?: Policies;
}

/** A container registry resource. */
export interface Registry {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly identity?: IdentityProperties;
  readonly properties?: RegistryProperties;
  readonly sku: Sku;
}

/** Update payload for a registry. */
export interface RegistryUpdateParameters {
  readonly identity?: IdentityProperties;
  readonly properties?: RegistryPropertiesUpdateParameters;
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
}

/** Name availability request. */
export interface RegistryNameCheckRequest {
  readonly name: string;
  readonly type: string;
}

/** Name availability response. */
export interface RegistryNameStatus {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
}

/** Registry login password. */
export interface RegistryPassword {
  readonly name?: string;
  readonly value?: string;
}

/** Credentials returned by list/regenerate credential. */
export interface RegistryListCredentialsResult {
  readonly passwords?: readonly RegistryPassword[];
  readonly username?: string;
}

/** Quota usage of a registry. */
export interface RegistryUsage {
  readonly currentValue?: number;
  readonly limit?: number;
  readonly name?: string;
  readonly unit?: string;
}

/** Quota usages envelope. */
export interface RegistryUsageListResult {
  readonly value?: readonly RegistryUsage[];
}

/** Source of an imported image. */
export interface ImportSourceCredentials {
  readonly password: string;
  readonly username?: string;
}

/** Source registry of an imported image. */
export interface ImportSource {
  readonly credentials?: ImportSourceCredentials;
  readonly registryUri?: string;
  readonly resourceId?: string;
  readonly sourceImage: string;
}

/** Import image payload. */
export interface ImportImageParameters {
  readonly mode?: string;
  readonly source: ImportSource;
  readonly targetTags?: readonly string[];
  readonly untaggedTargetRepositories?: readonly string[];
}

/** Credential regeneration payload. */
export interface RegenerateCredentialParameters {
  readonly name: string;
}

/** Replication properties. */
export interface ReplicationProperties {
  readonly provisioningState?: string;
  readonly status?: Status;
}

/** A replication resource. */
export interface Replication {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly properties?: ReplicationProperties;
}

/** Update payload for a replication. */
export interface ReplicationUpdateParameters {
  readonly tags?: Record<string, string>;
}

/** Webhook properties. */
export interface WebhookProperties {
  readonly actions: readonly string[];
  readonly provisioningState?: string;
  readonly scope?: string;
  readonly status?: string;
}

/** Webhook properties accepted on create. */
export interface WebhookPropertiesCreateParameters {
  readonly actions: readonly string[];
  readonly customHeaders?: Record<string, string>;
  readonly scope?: string;
  readonly serviceUri: string;
  readonly status?: string;
}

/** Webhook properties accepted on update. */
export interface WebhookPropertiesUpdateParameters {
  readonly actions?: readonly string[];
  readonly customHeaders?: Record<string, string>;
  readonly scope?: string;
  readonly serviceUri?: string;
  readonly status?: string;
}

/** A webhook resource. */
export interface Webhook {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly properties?: WebhookProperties;
}

/** Create payload for a webhook. */
export interface WebhookCreateParameters {
  readonly location: string;
  readonly properties?: WebhookPropertiesCreateParameters;
  readonly tags?: Record<string, string>;
}

/** Update payload for a webhook. */
export interface WebhookUpdateParameters {
  readonly properties?: WebhookPropertiesUpdateParameters;
  readonly tags?: Record<string, string>;
}

/** Callback configuration of a webhook. */
export interface CallbackConfig {
  readonly customHeaders?: Record<string, string>;
  readonly serviceUri: string;
}

/** Basic event information. */
export interface EventInfo {
  readonly id?: string;
}

/** Event content. */
export interface EventContent {
  readonly action?: string;
  readonly actor?: JsonObject;
  readonly id?: string;
  readonly request?: JsonObject;
  readonly source?: JsonObject;
  readonly target?: JsonObject;
  readonly timestamp?: string;
}

/** Request message of an event. */
export interface EventRequestMessage {
  readonly content?: EventContent;
  readonly headers?: Record<string, string>;
  readonly method?: string;
  readonly requestUri?: string;
  readonly version?: string;
}

/** Response message of an event. */
export interface EventResponseMessage {
  readonly content?: string;
  readonly headers?: Record<string, string>;
  readonly reasonPhrase?: string;
  readonly statusCode?: string;
  readonly version?: string;
}

/** A webhook event. */
export interface Event extends EventInfo {
  readonly eventRequestMessage?: EventRequestMessage;
  readonly eventResponseMessage?: EventResponseMessage;
}

/** Operation display metadata. */
export interface OperationDisplayDefinition {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Operation definition. */
export interface OperationDefinition {
  readonly display?: OperationDisplayDefinition;
  readonly name?: string;
  readonly origin?: string;
  readonly properties?: JsonObject;
}

/** Operations list envelope. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly OperationDefinition[];
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-12-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const SUB = "/subscriptions/{subscriptionId}";
const RG = "/resourceGroups/{resourceGroupName}";
const PROVIDER = "/providers/Microsoft.ContainerRegistry";
const REGS = `${PROVIDER}/registries`;
const REG = `${SUB}${RG}${REGS}/{registryName}`;
const REP = `${REG}/replications/{replicationName}`;
const HOOK = `${REG}/webhooks/{webhookName}`;

/** `(method, path template, operationId)` table backing {@link SDK_ENDPOINTS}. */
const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", `${PROVIDER}/operations`, "Operations_List"],
  ["POST", `${SUB}${PROVIDER}/checkNameAvailability`, "Registries_CheckNameAvailability"],
  ["GET", `${SUB}${REGS}`, "Registries_List"],
  ["GET", `${SUB}${RG}${REGS}`, "Registries_ListByResourceGroup"],
  ["DELETE", REG, "Registries_Delete"],
  ["GET", REG, "Registries_Get"],
  ["PATCH", REG, "Registries_Update"],
  ["PUT", REG, "Registries_Create"],
  ["POST", `${REG}/importImage`, "Registries_ImportImage"],
  ["POST", `${REG}/listCredentials`, "Registries_ListCredentials"],
  ["GET", `${REG}/listUsages`, "Registries_ListUsages"],
  ["POST", `${REG}/regenerateCredential`, "Registries_RegenerateCredential"],
  ["GET", `${REG}/replications`, "Replications_List"],
  ["DELETE", REP, "Replications_Delete"],
  ["GET", REP, "Replications_Get"],
  ["PATCH", REP, "Replications_Update"],
  ["PUT", REP, "Replications_Create"],
  ["GET", `${REG}/webhooks`, "Webhooks_List"],
  ["DELETE", HOOK, "Webhooks_Delete"],
  ["GET", HOOK, "Webhooks_Get"],
  ["PATCH", HOOK, "Webhooks_Update"],
  ["PUT", HOOK, "Webhooks_Create"],
  ["POST", `${HOOK}/getCallbackConfig`, "Webhooks_GetCallbackConfig"],
  ["POST", `${HOOK}/listEvents`, "Webhooks_ListEvents"],
  ["POST", `${HOOK}/ping`, "Webhooks_Ping"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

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

function fillPath(template: string, params: object): string {
  let out = template;
  for (const [key, raw] of Object.entries(params)) {
    const value = String(raw);
    if (value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    out = out.split(`{${key}}`).join(encodeURIComponent(value));
  }
  if (out.includes("{")) {
    throw new Error(`Unfilled path parameter in ${template}`);
  }
  return out;
}

/**
 * Typed client for the Azure Container Registry Management API.
 *
 * @example
 * const client = new OrchidClient({ token });
 * const registry = await client.registriesGet({ subscriptionId, resourceGroupName, registryName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(template: string, pathParams: object = {}, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${fillPath(template, pathParams)}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.ContainerRegistry/operations` */
  operationsList(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.op<OperationListResult>("GET", `${PROVIDER}/operations`, {}, undefined, options);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.ContainerRegistry/checkNameAvailability` */
  registriesCheckNameAvailability(
    subscriptionId: string,
    body: RegistryNameCheckRequest,
    options: RequestOptions = {}
  ): Promise<RegistryNameStatus> {
    return this.op<RegistryNameStatus>(
      "POST",
      `${SUB}${PROVIDER}/checkNameAvailability`,
      { subscriptionId },
      body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerRegistry/registries` */
  registriesList(subscriptionId: string, options: RequestOptions = {}): Promise<PageResult<Registry>> {
    return this.op<PageResult<Registry>>("GET", `${SUB}${REGS}`, { subscriptionId }, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries` */
  registriesListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<PageResult<Registry>> {
    return this.op<PageResult<Registry>>(
      "GET",
      `${SUB}${RG}${REGS}`,
      { subscriptionId, resourceGroupName },
      undefined,
      options
    );
  }

  /** `DELETE .../registries/{registryName}` */
  registriesDelete(scope: RegistryScope, options: RequestOptions = {}): Promise<void> {
    return this.op<void>("DELETE", REG, scope, undefined, options);
  }

  /** `GET .../registries/{registryName}` */
  registriesGet(scope: RegistryScope, options: RequestOptions = {}): Promise<Registry> {
    return this.op<Registry>("GET", REG, scope, undefined, options);
  }

  /** `PATCH .../registries/{registryName}` */
  registriesUpdate(
    scope: RegistryScope,
    body: RegistryUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Registry> {
    return this.op<Registry>("PATCH", REG, scope, body, options);
  }

  /** `PUT .../registries/{registryName}` */
  registriesCreate(scope: RegistryScope, body: Registry, options: RequestOptions = {}): Promise<Registry> {
    return this.op<Registry>("PUT", REG, scope, body, options);
  }

  /** `POST .../registries/{registryName}/importImage` */
  registriesImportImage(
    scope: RegistryScope,
    body: ImportImageParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.op<void>("POST", `${REG}/importImage`, scope, body, options);
  }

  /** `POST .../registries/{registryName}/listCredentials` */
  registriesListCredentials(
    scope: RegistryScope,
    options: RequestOptions = {}
  ): Promise<RegistryListCredentialsResult> {
    return this.op<RegistryListCredentialsResult>("POST", `${REG}/listCredentials`, scope, undefined, options);
  }

  /** `GET .../registries/{registryName}/listUsages` */
  registriesListUsages(scope: RegistryScope, options: RequestOptions = {}): Promise<RegistryUsageListResult> {
    return this.op<RegistryUsageListResult>("GET", `${REG}/listUsages`, scope, undefined, options);
  }

  /** `POST .../registries/{registryName}/regenerateCredential` */
  registriesRegenerateCredential(
    scope: RegistryScope,
    body: RegenerateCredentialParameters,
    options: RequestOptions = {}
  ): Promise<RegistryListCredentialsResult> {
    return this.op<RegistryListCredentialsResult>(
      "POST",
      `${REG}/regenerateCredential`,
      scope,
      body,
      options
    );
  }

  /** `GET .../registries/{registryName}/replications` */
  replicationsList(scope: RegistryScope, options: RequestOptions = {}): Promise<PageResult<Replication>> {
    return this.op<PageResult<Replication>>("GET", `${REG}/replications`, scope, undefined, options);
  }

  /** `DELETE .../registries/{registryName}/replications/{replicationName}` */
  replicationsDelete(scope: ReplicationScope, options: RequestOptions = {}): Promise<void> {
    return this.op<void>("DELETE", REP, scope, undefined, options);
  }

  /** `GET .../registries/{registryName}/replications/{replicationName}` */
  replicationsGet(scope: ReplicationScope, options: RequestOptions = {}): Promise<Replication> {
    return this.op<Replication>("GET", REP, scope, undefined, options);
  }

  /** `PATCH .../registries/{registryName}/replications/{replicationName}` */
  replicationsUpdate(
    scope: ReplicationScope,
    body: ReplicationUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Replication> {
    return this.op<Replication>("PATCH", REP, scope, body, options);
  }

  /** `PUT .../registries/{registryName}/replications/{replicationName}` */
  replicationsCreate(scope: ReplicationScope, body: Replication, options: RequestOptions = {}): Promise<Replication> {
    return this.op<Replication>("PUT", REP, scope, body, options);
  }

  /** `GET .../registries/{registryName}/webhooks` */
  webhooksList(scope: RegistryScope, options: RequestOptions = {}): Promise<PageResult<Webhook>> {
    return this.op<PageResult<Webhook>>("GET", `${REG}/webhooks`, scope, undefined, options);
  }

  /** `DELETE .../registries/{registryName}/webhooks/{webhookName}` */
  webhooksDelete(scope: WebhookScope, options: RequestOptions = {}): Promise<void> {
    return this.op<void>("DELETE", HOOK, scope, undefined, options);
  }

  /** `GET .../registries/{registryName}/webhooks/{webhookName}` */
  webhooksGet(scope: WebhookScope, options: RequestOptions = {}): Promise<Webhook> {
    return this.op<Webhook>("GET", HOOK, scope, undefined, options);
  }

  /** `PATCH .../registries/{registryName}/webhooks/{webhookName}` */
  webhooksUpdate(
    scope: WebhookScope,
    body: WebhookUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Webhook> {
    return this.op<Webhook>("PATCH", HOOK, scope, body, options);
  }

  /** `PUT .../registries/{registryName}/webhooks/{webhookName}` */
  webhooksCreate(
    scope: WebhookScope,
    body: WebhookCreateParameters,
    options: RequestOptions = {}
  ): Promise<Webhook> {
    return this.op<Webhook>("PUT", HOOK, scope, body, options);
  }

  /** `POST .../registries/{registryName}/webhooks/{webhookName}/getCallbackConfig` */
  webhooksGetCallbackConfig(scope: WebhookScope, options: RequestOptions = {}): Promise<CallbackConfig> {
    return this.op<CallbackConfig>("POST", `${HOOK}/getCallbackConfig`, scope, undefined, options);
  }

  /** `POST .../registries/{registryName}/webhooks/{webhookName}/listEvents` */
  webhooksListEvents(scope: WebhookScope, options: RequestOptions = {}): Promise<PageResult<Event>> {
    return this.op<PageResult<Event>>("POST", `${HOOK}/listEvents`, scope, undefined, options);
  }

  /** `POST .../registries/{registryName}/webhooks/{webhookName}/ping` */
  webhooksPing(scope: WebhookScope, options: RequestOptions = {}): Promise<EventInfo> {
    return this.op<EventInfo>("POST", `${HOOK}/ping`, scope, undefined, options);
  }

  private op<T>(
    method: string,
    path: string,
    pathParams: object = {},
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(method, path, pathParams, { "api-version": this.apiVersion }, body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: object,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);

    for (let attempt = 0; ; attempt += 1) {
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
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
