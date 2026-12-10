/**
 * Zero-dependency TypeScript SDK for the Azure Storage Blob management API
 * (`apisguru-apis-azure.com-storage-blob-2018-11-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ACCOUNT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}";
const CONTAINERS = `${ACCOUNT}/blobServices/default/containers`;
const CONTAINER = `${CONTAINERS}/{containerName}`;
const IMMUTABILITY_POLICY = `${CONTAINER}/immutabilityPolicies/{immutabilityPolicyName}`;
const BLOB_SERVICE = `${ACCOUNT}/blobServices/{BlobServicesName}`;
const LEASE = `/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/blobServices/default/containers/{containerName}/lease`;

/** Default `api-version` query value of the OpenAPI document. */
export const API_VERSION = "2018-11-01";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: CONTAINERS, operationId: "BlobContainers_List" },
  { method: "DELETE", path: CONTAINER, operationId: "BlobContainers_Delete" },
  { method: "GET", path: CONTAINER, operationId: "BlobContainers_Get" },
  { method: "PATCH", path: CONTAINER, operationId: "BlobContainers_Update" },
  { method: "PUT", path: CONTAINER, operationId: "BlobContainers_Create" },
  { method: "POST", path: `${CONTAINER}/clearLegalHold`, operationId: "BlobContainers_ClearLegalHold" },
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
  { method: "DELETE", path: IMMUTABILITY_POLICY, operationId: "BlobContainers_DeleteImmutabilityPolicy" },
  { method: "GET", path: IMMUTABILITY_POLICY, operationId: "BlobContainers_GetImmutabilityPolicy" },
  { method: "PUT", path: IMMUTABILITY_POLICY, operationId: "BlobContainers_CreateOrUpdateImmutabilityPolicy" },
  { method: "POST", path: `${CONTAINER}/setLegalHold`, operationId: "BlobContainers_SetLegalHold" },
  { method: "GET", path: BLOB_SERVICE, operationId: "BlobServices_GetServiceProperties" },
  { method: "PUT", path: BLOB_SERVICE, operationId: "BlobServices_SetServiceProperties" },
  { method: "POST", path: LEASE, operationId: "BlobContainers_Lease" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** ARM resource envelope shared by every response model. */
export interface AzureEntityResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly etag?: string;
}

/** Properties of a blob container. */
export interface ContainerProperties {
  hasImmutabilityPolicy?: boolean;
  hasLegalHold?: boolean;
  immutabilityPolicy?: ImmutabilityPolicyProperties;
  lastModifiedTime?: string;
  leaseDuration?: "Infinite" | "Fixed";
  leaseState?: "Available" | "Leased" | "Expired" | "Breaking" | "Broken";
  leaseStatus?: "Locked" | "Unlocked";
  legalHold?: LegalHoldProperties;
  metadata?: Record<string, string>;
  publicAccess?: "Container" | "Blob" | "None";
}

/** A blob container resource. */
export interface BlobContainer extends AzureEntityResource {
  properties?: ContainerProperties;
}

/** One entry of a container listing. */
export interface ListContainerItem extends AzureEntityResource {
  properties?: ContainerProperties;
}

/** Response of `BlobContainers_List`. */
export interface ListContainerItems {
  value?: ListContainerItem[];
}

/** A tag of the legal hold of a blob container. */
export interface TagProperty {
  readonly objectIdentifier?: string;
  readonly tag?: string;
  readonly tenantId?: string;
  readonly timestamp?: string;
  readonly upn?: string;
}

/** Legal hold properties of a blob container. */
export interface LegalHoldProperties {
  hasLegalHold?: boolean;
  tags?: TagProperty[];
}

/** Request/response body of the legal hold operations. */
export interface LegalHold {
  hasLegalHold?: boolean;
  tags: string[];
}

/** Immutability policy attributes. */
export interface ImmutabilityPolicyProperty {
  immutabilityPeriodSinceCreationInDays: number;
  readonly state?: "Locked" | "Unlocked";
}

/** One entry of the immutability policy update history. */
export interface UpdateHistoryProperty {
  readonly immutabilityPeriodSinceCreationInDays?: number;
  readonly objectIdentifier?: string;
  readonly tenantId?: string;
  readonly timestamp?: string;
  readonly update?: "put" | "lock" | "extend";
  readonly upn?: string;
}

/** Nested immutability policy of a container. */
export interface ImmutabilityPolicyProperties {
  readonly etag?: string;
  properties?: ImmutabilityPolicyProperty;
  readonly updateHistory?: UpdateHistoryProperty[];
}

/** An immutability policy resource. */
export interface ImmutabilityPolicy extends AzureEntityResource {
  properties: ImmutabilityPolicyProperty;
}

/** A CORS rule of the blob service. */
export interface CorsRule {
  allowedOrigins: string[];
  allowedMethods: ("DELETE" | "GET" | "HEAD" | "MERGE" | "POST" | "OPTIONS" | "PUT")[];
  maxAgeInSeconds: number;
  exposedHeaders: string[];
  allowedHeaders: string[];
}

/** CORS rules of the blob service. */
export interface CorsRules {
  corsRules?: CorsRule[];
}

/** Soft-delete retention policy of the blob service. */
export interface DeleteRetentionPolicy {
  days?: number;
  enabled?: boolean;
}

/** Settings of a storage account's blob service. */
export interface BlobServiceSettings {
  cors?: CorsRules;
  defaultServiceVersion?: string;
  deleteRetentionPolicy?: DeleteRetentionPolicy;
}

/** Properties of a storage account's blob service. */
export interface BlobServiceProperties extends AzureEntityResource {
  properties?: BlobServiceSettings;
}

/** Lease container request body. */
export interface LeaseContainerRequest {
  action: "Acquire" | "Renew" | "Change" | "Release" | "Break";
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

/** Path parameters shared by every operation. */
export interface ResourceParams {
  subscriptionId: string;
  resourceGroupName: string;
  accountName: string;
  apiVersion?: string;
}

/** Path parameters of the container operations. */
export interface ContainerParams extends ResourceParams {
  containerName: string;
}

/** Path parameters of the immutability policy operations. */
export interface ImmutabilityPolicyParams extends ContainerParams {
  immutabilityPolicyName: string;
}

/** Path parameters of the blob service operations. */
export interface BlobServiceParams extends ResourceParams {
  blobServicesName: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version`, defaults to `2018-11-01`. */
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Options of the operations accepting an `If-Match` header. */
export interface MutationOptions extends RequestOptions {
  ifMatch?: string;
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

function fillPath(template: string, values: Record<string, string | undefined>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match: string, key: string) => {
    const value = values[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure Storage Blob management API.
 *
 * @example
 * const client = new OrchidClient();
 * const containers = await client.listContainers({ subscriptionId: "sub", resourceGroupName: "rg", accountName: "acct" });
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
    this.apiVersion = options.apiVersion ?? API_VERSION;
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

  /** `GET` on the container collection — lists every container of an account. */
  listContainers(params: ResourceParams, options: RequestOptions = {}): Promise<ListContainerItems> {
    return this.call("GET", CONTAINERS, params, {}, undefined, options);
  }

  /** `GET` on one container. */
  getContainer(params: ContainerParams, options: RequestOptions = {}): Promise<BlobContainer> {
    return this.call("GET", CONTAINER, params, {}, undefined, options);
  }

  /** `PUT` on one container. */
  createContainer(
    params: ContainerParams,
    body: BlobContainer,
    options: RequestOptions = {}
  ): Promise<BlobContainer> {
    return this.call("PUT", CONTAINER, params, {}, body, options);
  }

  /** `PATCH` on one container. */
  updateContainer(
    params: ContainerParams,
    body: BlobContainer,
    options: RequestOptions = {}
  ): Promise<BlobContainer> {
    return this.call("PATCH", CONTAINER, params, {}, body, options);
  }

  /** `DELETE` on one container. */
  deleteContainer(params: ContainerParams, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("DELETE", CONTAINER, params, {}, undefined, options);
  }

  /** Sets legal hold tags, appending to the existing ones. */
  setLegalHold(params: ContainerParams, body: LegalHold, options: RequestOptions = {}): Promise<LegalHold> {
    return this.call("POST", `${CONTAINER}/setLegalHold`, params, {}, body, options);
  }

  /** Clears the given legal hold tags. */
  clearLegalHold(params: ContainerParams, body: LegalHold, options: RequestOptions = {}): Promise<LegalHold> {
    return this.call("POST", `${CONTAINER}/clearLegalHold`, params, {}, body, options);
  }

  /** Acquires, renews, changes, releases or breaks a container lease. */
  leaseContainer(
    params: ContainerParams,
    body: LeaseContainerRequest,
    options: RequestOptions = {}
  ): Promise<LeaseContainerResponse> {
    return this.call("POST", LEASE, params, {}, body, options);
  }

  /** Extends the immutability period of a locked policy. */
  extendImmutabilityPolicy(
    params: ContainerParams,
    body: ImmutabilityPolicy | undefined,
    options: MutationOptions = {}
  ): Promise<ImmutabilityPolicy> {
    return this.call("POST", `${CONTAINER}/immutabilityPolicies/default/extend`, params, {}, body, options);
  }

  /** Locks an immutability policy. */
  lockImmutabilityPolicy(params: ContainerParams, options: MutationOptions = {}): Promise<ImmutabilityPolicy> {
    return this.call("POST", `${CONTAINER}/immutabilityPolicies/default/lock`, params, {}, undefined, options);
  }

  /** Gets an existing immutability policy. */
  getImmutabilityPolicy(
    params: ImmutabilityPolicyParams,
    options: MutationOptions = {}
  ): Promise<ImmutabilityPolicy> {
    return this.call("GET", IMMUTABILITY_POLICY, params, {}, undefined, options);
  }

  /** Creates or updates an unlocked immutability policy. */
  createOrUpdateImmutabilityPolicy(
    params: ImmutabilityPolicyParams,
    body: ImmutabilityPolicy | undefined,
    options: MutationOptions = {}
  ): Promise<ImmutabilityPolicy> {
    return this.call("PUT", IMMUTABILITY_POLICY, params, {}, body, options);
  }

  /** Deletes an unlocked immutability policy. */
  deleteImmutabilityPolicy(
    params: ImmutabilityPolicyParams,
    options: MutationOptions = {}
  ): Promise<ImmutabilityPolicy> {
    return this.call("DELETE", IMMUTABILITY_POLICY, params, {}, undefined, options);
  }

  /** Gets the properties of a storage account's blob service. */
  getBlobServiceProperties(
    params: BlobServiceParams,
    options: RequestOptions = {}
  ): Promise<BlobServiceProperties> {
    return this.call("GET", BLOB_SERVICE, params, {}, undefined, options);
  }

  /** Sets the properties of a storage account's blob service. */
  setBlobServiceProperties(
    params: BlobServiceParams,
    body: BlobServiceProperties,
    options: RequestOptions = {}
  ): Promise<BlobServiceProperties> {
    return this.call("PUT", BLOB_SERVICE, params, {}, body, options);
  }

  private async call<T>(
    method: string,
    template: string,
    params: ResourceParams & {
      containerName?: string;
      immutabilityPolicyName?: string;
      blobServicesName?: string;
    },
    query: Record<string, QueryValue>,
    body: unknown,
    options: MutationOptions
  ): Promise<T> {
    const path = fillPath(template, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      accountName: params.accountName,
      containerName: params.containerName,
      immutabilityPolicyName: params.immutabilityPolicyName,
      BlobServicesName: params.blobServicesName,
    });
    return this.request<T>(
      method,
      path,
      { ...query, "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: MutationOptions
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
        if (options.ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(options.ifMatch));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          payload = JSON.stringify(body);
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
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
