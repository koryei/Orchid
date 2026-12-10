/**
 * Zero-dependency TypeScript SDK for the Azure Storage Blob management API
 * (`apisguru-apis-azure.com-storage-blob-2018-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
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

/** Path parameter bag used for URL template expansion. */
export type PathParams = { readonly [key: string]: string | undefined };

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2018-07-01`). */
  apiVersion?: string;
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

/** A parameterised Azure resource group / storage account scope. */
export type AccountScope = {
  subscriptionId: string;
  resourceGroupName: string;
  accountName: string;
  apiVersion?: string;
};

/** Account scope narrowed to a single blob container. */
export type ContainerScope = AccountScope & { containerName: string };

/** Container scope narrowed to a single immutability policy. */
export type PolicyScope = ContainerScope & { immutabilityPolicyName: string };

/** Common Azure Resource Manager resource envelope. */
export interface AzureResource {
  id?: string;
  name?: string;
  type?: string;
  etag?: string;
}

/** Properties of a blob container. */
export interface ContainerProperties {
  hasImmutabilityPolicy?: boolean;
  hasLegalHold?: boolean;
  immutabilityPolicy?: ImmutabilityPolicyProperties;
  lastModifiedTime?: string;
  leaseDuration?: string;
  leaseState?: string;
  leaseStatus?: string;
  legalHold?: LegalHoldProperties;
  metadata?: Record<string, string>;
  publicAccess?: string;
}

/** A blob container resource. */
export interface BlobContainer extends AzureResource {
  properties?: ContainerProperties;
}

/** An entry of the container list response. */
export interface ListContainerItem extends AzureResource {
  properties?: ContainerProperties;
}

/** Response of `BlobContainers_List`. */
export interface ListContainerItems {
  value?: ListContainerItem[];
}

/** Properties of an immutability policy. */
export interface ImmutabilityPolicyProperty {
  immutabilityPeriodSinceCreationInDays: number;
  state?: string;
}

/** One entry of the immutability policy update history. */
export interface UpdateHistoryProperty {
  immutabilityPeriodSinceCreationInDays?: number;
  objectIdentifier?: string;
  tenantId?: string;
  timestamp?: string;
  update?: string;
  upn?: string;
}

/** Immutability policy as embedded in container properties. */
export interface ImmutabilityPolicyProperties {
  etag?: string;
  properties?: ImmutabilityPolicyProperty;
  updateHistory?: UpdateHistoryProperty[];
}

/** The immutability policy resource. */
export interface ImmutabilityPolicy extends AzureResource {
  properties: ImmutabilityPolicyProperty;
}

/** Legal hold request/response body. */
export interface LegalHold {
  hasLegalHold?: boolean;
  tags: string[];
}

/** A tag of the legal hold of a blob container. */
export interface TagProperty {
  objectIdentifier?: string;
  tag?: string;
  tenantId?: string;
  timestamp?: string;
  upn?: string;
}

/** Legal hold as embedded in container properties. */
export interface LegalHoldProperties {
  hasLegalHold?: boolean;
  tags?: TagProperty[];
}

/** A CORS rule of the blob service. */
export interface CorsRule {
  allowedOrigins: string[];
  allowedMethods: string[];
  maxAgeInSeconds: number;
  exposedHeaders: string[];
  allowedHeaders: string[];
}

/** The CORS rule set of the blob service. */
export interface CorsRules {
  corsRules?: CorsRule[];
}

/** Soft-delete retention policy of the blob service. */
export interface DeleteRetentionPolicy {
  days?: number;
  enabled?: boolean;
}

/** Properties of a storage account's blob service. */
export interface BlobServicePropertiesBody {
  cors?: CorsRules;
  defaultServiceVersion?: string;
  deleteRetentionPolicy?: DeleteRetentionPolicy;
}

/** The blob service properties resource. */
export interface BlobServiceProperties extends AzureResource {
  properties?: BlobServicePropertiesBody;
}

/** Lease container request body. */
export interface LeaseContainerRequest {
  action: string;
  breakPeriod?: number;
  leaseDuration?: number;
  leaseId?: string;
  proposedLeaseId?: string;
}

/** Lease container response body. */
export interface LeaseContainerResponse {
  leaseId?: string;
  leaseTimeSeconds?: string;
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

const ACCOUNT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}";
const CONTAINERS = `${ACCOUNT}/blobServices/default/containers`;
const CONTAINER = `${CONTAINERS}/{containerName}`;
const POLICY = `${CONTAINER}/immutabilityPolicies/{immutabilityPolicyName}`;
const SERVICE = `${ACCOUNT}/blobServices/{BlobServicesName}`;
const LEASE = `${CONTAINERS.replace("resourceGroups", "resourcegroups")}/{containerName}/lease`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: CONTAINERS, operationId: "BlobContainers_List" },
  { method: "PUT", path: CONTAINER, operationId: "BlobContainers_Create" },
  { method: "GET", path: CONTAINER, operationId: "BlobContainers_Get" },
  { method: "PATCH", path: CONTAINER, operationId: "BlobContainers_Update" },
  { method: "DELETE", path: CONTAINER, operationId: "BlobContainers_Delete" },
  { method: "POST", path: `${CONTAINER}/clearLegalHold`, operationId: "BlobContainers_ClearLegalHold" },
  { method: "POST", path: `${CONTAINER}/setLegalHold`, operationId: "BlobContainers_SetLegalHold" },
  {
    method: "POST",
    path: `${CONTAINER}/immutabilityPolicies/default/extend`,
    operationId: "BlobContainers_ExtendImmutabilityPolicy",
  },
  {
    method: "POST",
    path: `${CONTAINER}/immutabilityPolicies/default/lock`,
    operationId: "BlobContainers_LockImmutabilityPolicy",
  },
  { method: "GET", path: POLICY, operationId: "BlobContainers_GetImmutabilityPolicy" },
  { method: "PUT", path: POLICY, operationId: "BlobContainers_CreateOrUpdateImmutabilityPolicy" },
  { method: "DELETE", path: POLICY, operationId: "BlobContainers_DeleteImmutabilityPolicy" },
  { method: "GET", path: SERVICE, operationId: "BlobServices_GetServiceProperties" },
  { method: "PUT", path: SERVICE, operationId: "BlobServices_SetServiceProperties" },
  { method: "POST", path: LEASE, operationId: "BlobContainers_Lease" },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-07-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

interface SendInit extends RequestOptions {
  query?: Record<string, QueryValue>;
  headers?: Record<string, string>;
  body?: unknown;
}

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

function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

function accountParams(scope: AccountScope): PathParams {
  return {
    subscriptionId: scope.subscriptionId,
    resourceGroupName: scope.resourceGroupName,
    accountName: scope.accountName,
  };
}

function containerParams(scope: ContainerScope): PathParams {
  return { ...accountParams(scope), containerName: scope.containerName };
}

function policyParams(scope: PolicyScope): PathParams {
  return { ...containerParams(scope), immutabilityPolicyName: scope.immutabilityPolicyName };
}

/**
 * Typed client for the Azure Storage Blob management API.
 *
 * @example
 * const client = new OrchidClient();
 * const containers = await client.listContainers({
 *   subscriptionId: "00000000-0000-0000-0000-000000000000",
 *   resourceGroupName: "res9290",
 *   accountName: "sto1590",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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

  /** `GET .../containers` (`BlobContainers_List`) - lists the containers of an account. */
  listContainers(scope: AccountScope, options: RequestOptions = {}): Promise<ListContainerItems> {
    return this.send<ListContainerItems>("GET", CONTAINERS, accountParams(scope), {
      ...options,
      query: this.versionQuery(scope),
    });
  }

  /** `PUT .../containers/{containerName}` (`BlobContainers_Create`) - creates a container. */
  createContainer(
    scope: ContainerScope,
    container: BlobContainer,
    options: RequestOptions = {}
  ): Promise<BlobContainer> {
    return this.send<BlobContainer>("PUT", CONTAINER, containerParams(scope), {
      ...options,
      query: this.versionQuery(scope),
      body: container,
    });
  }

  /** `GET .../containers/{containerName}` (`BlobContainers_Get`) - reads a container. */
  getContainer(scope: ContainerScope, options: RequestOptions = {}): Promise<BlobContainer> {
    return this.send<BlobContainer>("GET", CONTAINER, containerParams(scope), {
      ...options,
      query: this.versionQuery(scope),
    });
  }

  /** `PATCH .../containers/{containerName}` (`BlobContainers_Update`) - updates a container. */
  updateContainer(
    scope: ContainerScope,
    container: BlobContainer,
    options: RequestOptions = {}
  ): Promise<BlobContainer> {
    return this.send<BlobContainer>("PATCH", CONTAINER, containerParams(scope), {
      ...options,
      query: this.versionQuery(scope),
      body: container,
    });
  }

  /** `DELETE .../containers/{containerName}` (`BlobContainers_Delete`) - deletes a container. */
  deleteContainer(scope: ContainerScope, options: RequestOptions = {}): Promise<void> {
    return this.send<void>("DELETE", CONTAINER, containerParams(scope), {
      ...options,
      query: this.versionQuery(scope),
    });
  }

  /** `POST .../containers/{containerName}/clearLegalHold` (`BlobContainers_ClearLegalHold`). */
  clearLegalHold(scope: ContainerScope, legalHold: LegalHold, options: RequestOptions = {}): Promise<LegalHold> {
    return this.send<LegalHold>("POST", `${CONTAINER}/clearLegalHold`, containerParams(scope), {
      ...options,
      query: this.versionQuery(scope),
      body: legalHold,
    });
  }

  /** `POST .../containers/{containerName}/setLegalHold` (`BlobContainers_SetLegalHold`). */
  setLegalHold(scope: ContainerScope, legalHold: LegalHold, options: RequestOptions = {}): Promise<LegalHold> {
    return this.send<LegalHold>("POST", `${CONTAINER}/setLegalHold`, containerParams(scope), {
      ...options,
      query: this.versionQuery(scope),
      body: legalHold,
    });
  }

  /** `POST .../immutabilityPolicies/default/extend` (`BlobContainers_ExtendImmutabilityPolicy`). */
  extendImmutabilityPolicy(
    scope: ContainerScope,
    ifMatch: string,
    policy?: ImmutabilityPolicy,
    options: RequestOptions = {}
  ): Promise<ImmutabilityPolicy> {
    return this.send<ImmutabilityPolicy>("POST", `${CONTAINER}/immutabilityPolicies/default/extend`, containerParams(scope), {
      ...options,
      query: this.versionQuery(scope),
      headers: { "If-Match": ifMatch },
      body: policy,
    });
  }

  /** `POST .../immutabilityPolicies/default/lock` (`BlobContainers_LockImmutabilityPolicy`). */
  lockImmutabilityPolicy(
    scope: ContainerScope,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<ImmutabilityPolicy> {
    return this.send<ImmutabilityPolicy>("POST", `${CONTAINER}/immutabilityPolicies/default/lock`, containerParams(scope), {
      ...options,
      query: this.versionQuery(scope),
      headers: { "If-Match": ifMatch },
    });
  }

  /** `GET .../immutabilityPolicies/{immutabilityPolicyName}` (`BlobContainers_GetImmutabilityPolicy`). */
  getImmutabilityPolicy(
    scope: PolicyScope,
    options: RequestOptions & { ifMatch?: string } = {}
  ): Promise<ImmutabilityPolicy> {
    return this.send<ImmutabilityPolicy>("GET", POLICY, policyParams(scope), {
      signal: options.signal,
      query: this.versionQuery(scope),
      headers: matchHeader(options.ifMatch),
    });
  }

  /** `PUT .../immutabilityPolicies/{immutabilityPolicyName}` (`BlobContainers_CreateOrUpdateImmutabilityPolicy`). */
  createOrUpdateImmutabilityPolicy(
    scope: PolicyScope,
    policy?: ImmutabilityPolicy,
    options: RequestOptions & { ifMatch?: string } = {}
  ): Promise<ImmutabilityPolicy> {
    return this.send<ImmutabilityPolicy>("PUT", POLICY, policyParams(scope), {
      signal: options.signal,
      query: this.versionQuery(scope),
      headers: matchHeader(options.ifMatch),
      body: policy,
    });
  }

  /** `DELETE .../immutabilityPolicies/{immutabilityPolicyName}` (`BlobContainers_DeleteImmutabilityPolicy`). */
  deleteImmutabilityPolicy(
    scope: PolicyScope,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<ImmutabilityPolicy> {
    return this.send<ImmutabilityPolicy>("DELETE", POLICY, policyParams(scope), {
      ...options,
      query: this.versionQuery(scope),
      headers: { "If-Match": ifMatch },
    });
  }

  /** `GET .../blobServices/{BlobServicesName}` (`BlobServices_GetServiceProperties`). */
  getBlobServiceProperties(
    scope: AccountScope & { blobServicesName?: string },
    options: RequestOptions = {}
  ): Promise<BlobServiceProperties> {
    return this.send<BlobServiceProperties>("GET", SERVICE, this.serviceParams(scope), {
      ...options,
      query: this.versionQuery(scope),
    });
  }

  /** `PUT .../blobServices/{BlobServicesName}` (`BlobServices_SetServiceProperties`). */
  setBlobServiceProperties(
    scope: AccountScope & { blobServicesName?: string },
    properties: BlobServiceProperties,
    options: RequestOptions = {}
  ): Promise<BlobServiceProperties> {
    return this.send<BlobServiceProperties>("PUT", SERVICE, this.serviceParams(scope), {
      ...options,
      query: this.versionQuery(scope),
      body: properties,
    });
  }

  /** `POST .../containers/{containerName}/lease` (`BlobContainers_Lease`). */
  leaseContainer(
    scope: ContainerScope,
    request: LeaseContainerRequest,
    options: RequestOptions = {}
  ): Promise<LeaseContainerResponse> {
    return this.send<LeaseContainerResponse>("POST", LEASE, containerParams(scope), {
      ...options,
      query: this.versionQuery(scope),
      body: request,
    });
  }

  private serviceParams(scope: AccountScope & { blobServicesName?: string }): PathParams {
    return { ...accountParams(scope), BlobServicesName: scope.blobServicesName ?? "default" };
  }

  private versionQuery(scope: { apiVersion?: string }): Record<string, QueryValue> {
    return { "api-version": scope.apiVersion ?? this.apiVersion };
  }

  private async send<T>(method: string, template: string, params: PathParams, init: SendInit = {}): Promise<T> {
    const url = this.buildUrl(fillPath(template, params), init.query);
    const body = init.body === undefined ? undefined : JSON.stringify(init.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(init.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url.toString(), {
          method,
          headers,
          body,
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${url.pathname}`, response.status, parsed);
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
        init.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${template}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

function matchHeader(ifMatch: string | undefined): Record<string, string> | undefined {
  return ifMatch === undefined ? undefined : { "If-Match": ifMatch };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
