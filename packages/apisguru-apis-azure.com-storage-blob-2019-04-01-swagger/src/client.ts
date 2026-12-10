/**
 * Zero-dependency TypeScript SDK for the Azure Storage Blob management API
 * (`apisguru-apis-azure.com-storage-blob-2019-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ACCOUNTS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}";
const CONTAINER_PATH = `${ACCOUNTS_PATH}/blobServices/default/containers/{containerName}`;
const POLICY_PATH = `${CONTAINER_PATH}/immutabilityPolicies/{immutabilityPolicyName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${ACCOUNTS_PATH}/blobServices`, operationId: "BlobServices_List" },
  { method: "GET", path: `${ACCOUNTS_PATH}/blobServices/default/containers`, operationId: "BlobContainers_List" },
  { method: "DELETE", path: CONTAINER_PATH, operationId: "BlobContainers_Delete" },
  { method: "GET", path: CONTAINER_PATH, operationId: "BlobContainers_Get" },
  { method: "PATCH", path: CONTAINER_PATH, operationId: "BlobContainers_Update" },
  { method: "PUT", path: CONTAINER_PATH, operationId: "BlobContainers_Create" },
  { method: "POST", path: `${CONTAINER_PATH}/clearLegalHold`, operationId: "BlobContainers_ClearLegalHold" },
  {
    method: "POST",
    path: `${CONTAINER_PATH}/immutabilityPolicies/default/extend`,
    operationId: "BlobContainers_ExtendImmutabilityPolicy",
  },
  {
    method: "POST",
    path: `${CONTAINER_PATH}/immutabilityPolicies/default/lock`,
    operationId: "BlobContainers_LockImmutabilityPolicy",
  },
  { method: "DELETE", path: POLICY_PATH, operationId: "BlobContainers_DeleteImmutabilityPolicy" },
  { method: "GET", path: POLICY_PATH, operationId: "BlobContainers_GetImmutabilityPolicy" },
  { method: "PUT", path: POLICY_PATH, operationId: "BlobContainers_CreateOrUpdateImmutabilityPolicy" },
  { method: "POST", path: `${CONTAINER_PATH}/lease`, operationId: "BlobContainers_Lease" },
  { method: "POST", path: `${CONTAINER_PATH}/setLegalHold`, operationId: "BlobContainers_SetLegalHold" },
  { method: "GET", path: `${ACCOUNTS_PATH}/blobServices/{BlobServicesName}`, operationId: "BlobServices_GetServiceProperties" },
  { method: "PUT", path: `${ACCOUNTS_PATH}/blobServices/{BlobServicesName}`, operationId: "BlobServices_SetServiceProperties" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Base Azure resource with etag. */
export interface AzureEntityResource {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** CORS rule of the blob service. */
export interface CorsRule {
  readonly allowedHeaders: readonly string[];
  readonly allowedMethods: readonly ("DELETE" | "GET" | "HEAD" | "MERGE" | "POST" | "OPTIONS" | "PUT")[];
  readonly allowedOrigins: readonly string[];
  readonly exposedHeaders: readonly string[];
  readonly maxAgeInSeconds: number;
}

/** CORS rules collection. */
export interface CorsRules {
  readonly corsRules?: readonly CorsRule[];
}

/** Change feed properties of the blob service. */
export interface ChangeFeed {
  readonly enabled?: boolean;
}

/** Soft delete retention policy. */
export interface DeleteRetentionPolicy {
  readonly days?: number;
  readonly enabled?: boolean;
}

/** Properties of a storage account's blob service. */
export interface BlobServicePropertiesProperties {
  readonly automaticSnapshotPolicyEnabled?: boolean;
  readonly changeFeed?: ChangeFeed;
  readonly cors?: CorsRules;
  readonly defaultServiceVersion?: string;
  readonly deleteRetentionPolicy?: DeleteRetentionPolicy;
}

/** The properties of a storage account's Blob service. */
export interface BlobServiceProperties extends AzureEntityResource {
  readonly properties?: BlobServicePropertiesProperties;
}

/** Collection of blob services. */
export interface BlobServiceItems {
  readonly value?: readonly BlobServiceProperties[];
}

/** Update history entry of an immutability policy. */
export interface UpdateHistoryProperty {
  readonly immutabilityPeriodSinceCreationInDays?: number;
  readonly objectIdentifier?: string;
  readonly tenantId?: string;
  readonly timestamp?: string;
  readonly update?: "put" | "lock" | "extend";
  readonly upn?: string;
}

/** Legal hold tag of a container. */
export interface TagProperty {
  readonly objectIdentifier?: string;
  readonly tag?: string;
  readonly tenantId?: string;
  readonly timestamp?: string;
  readonly upn?: string;
}

/** Legal hold properties of a container. */
export interface LegalHoldProperties {
  readonly hasLegalHold?: boolean;
  readonly tags?: readonly TagProperty[];
}

/** Properties of an immutability policy. */
export interface ImmutabilityPolicyProperty {
  readonly immutabilityPeriodSinceCreationInDays: number;
  readonly state?: "Locked" | "Unlocked";
}

/** Immutability policy with its update history. */
export interface ImmutabilityPolicyProperties {
  readonly etag?: string;
  readonly properties?: ImmutabilityPolicyProperty;
  readonly updateHistory?: readonly UpdateHistoryProperty[];
}

/** Properties of a blob container. */
export interface ContainerProperties {
  readonly hasImmutabilityPolicy?: boolean;
  readonly hasLegalHold?: boolean;
  readonly immutabilityPolicy?: ImmutabilityPolicyProperties;
  readonly lastModifiedTime?: string;
  readonly leaseDuration?: "Infinite" | "Fixed";
  readonly leaseState?: "Available" | "Leased" | "Expired" | "Breaking" | "Broken";
  readonly leaseStatus?: "Locked" | "Unlocked";
  readonly legalHold?: LegalHoldProperties;
  readonly metadata?: Record<string, string>;
  readonly publicAccess?: "Container" | "Blob" | "None";
}

/** Properties of the blob container, including Id, resource name, resource type, Etag. */
export interface BlobContainer extends AzureEntityResource {
  readonly properties?: ContainerProperties;
}

/** A blob container entry returned by the list operation. */
export interface ListContainerItem extends AzureEntityResource {
  readonly properties?: ContainerProperties;
}

/** Response of the container list operation. */
export interface ListContainerItems {
  readonly nextLink?: string;
  readonly value?: readonly ListContainerItem[];
}

/** The ImmutabilityPolicy property of a blob container. */
export interface ImmutabilityPolicy extends AzureEntityResource {
  readonly properties: ImmutabilityPolicyProperty;
}

/** The LegalHold property of a blob container. */
export interface LegalHold {
  readonly hasLegalHold?: boolean;
  readonly tags: readonly string[];
}

/** Lease Container request schema. */
export interface LeaseContainerRequest {
  readonly action: "Acquire" | "Renew" | "Change" | "Release" | "Break";
  readonly breakPeriod?: number;
  readonly leaseDuration?: number;
  readonly leaseId?: string;
  readonly proposedLeaseId?: string;
}

/** Lease Container response schema. */
export interface LeaseContainerResponse {
  readonly leaseId?: string;
  readonly leaseTimeSeconds?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  readonly apiVersion?: string;
  readonly headers?: Record<string, string>;
}

/** Parameters identifying one storage account. */
export interface AccountParams {
  readonly resourceGroupName: string;
  readonly accountName: string;
}

/** Parameters identifying one blob container. */
export interface ContainerParams extends AccountParams {
  readonly containerName: string;
}

/** Parameters identifying one immutability policy. */
export interface PolicyParams extends ContainerParams {
  readonly immutabilityPolicyName: string;
}

/** Optional query parameters of the container list operation. */
export interface ListContainersQuery {
  readonly skipToken?: string;
  readonly maxPageSize?: string;
  readonly filter?: string;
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
const DEFAULT_API_VERSION = "2019-04-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Storage Blob management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN, subscriptionId });
 * const containers = await client.listContainers({ resourceGroupName, accountName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../blobServices` — list the blob services of a storage account. */
  async listBlobServices(params: AccountParams, options: RequestOptions = {}): Promise<BlobServiceItems> {
    return this.request<BlobServiceItems>(
      "GET",
      `${ACCOUNTS_PATH}/blobServices`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../blobServices/default/containers` — list the containers of a storage account. */
  async listContainers(
    params: AccountParams,
    query: ListContainersQuery = {},
    options: RequestOptions = {}
  ): Promise<ListContainerItems> {
    return this.request<ListContainerItems>(
      "GET",
      `${ACCOUNTS_PATH}/blobServices/default/containers`,
      { ...params },
      {
        "$skipToken": query.skipToken,
        "$maxpagesize": query.maxPageSize,
        "$filter": query.filter,
        "api-version": options.apiVersion ?? this.apiVersion,
      },
      undefined,
      options
    );
  }

  /** `GET .../containers/{containerName}` — get the properties of a container. */
  async getContainer(params: ContainerParams, options: RequestOptions = {}): Promise<BlobContainer> {
    return this.request<BlobContainer>(
      "GET",
      CONTAINER_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../containers/{containerName}` — create a container. */
  async createContainer(
    params: ContainerParams,
    body: BlobContainer,
    options: RequestOptions = {}
  ): Promise<BlobContainer> {
    return this.request<BlobContainer>(
      "PUT",
      CONTAINER_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PATCH .../containers/{containerName}` — update container properties. */
  async updateContainer(
    params: ContainerParams,
    body: BlobContainer,
    options: RequestOptions = {}
  ): Promise<BlobContainer> {
    return this.request<BlobContainer>(
      "PATCH",
      CONTAINER_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../containers/{containerName}` — delete a container. */
  async deleteContainer(params: ContainerParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      CONTAINER_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../containers/{containerName}/setLegalHold` — append legal hold tags. */
  async setLegalHold(params: ContainerParams, body: LegalHold, options: RequestOptions = {}): Promise<LegalHold> {
    return this.request<LegalHold>(
      "POST",
      `${CONTAINER_PATH}/setLegalHold`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `POST .../containers/{containerName}/clearLegalHold` — clear legal hold tags. */
  async clearLegalHold(params: ContainerParams, body: LegalHold, options: RequestOptions = {}): Promise<LegalHold> {
    return this.request<LegalHold>(
      "POST",
      `${CONTAINER_PATH}/clearLegalHold`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `POST .../containers/{containerName}/lease` — acquire, renew, change, release or break a lease. */
  async leaseContainer(
    params: ContainerParams,
    body: LeaseContainerRequest,
    options: RequestOptions = {}
  ): Promise<LeaseContainerResponse> {
    return this.request<LeaseContainerResponse>(
      "POST",
      `${CONTAINER_PATH}/lease`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET .../immutabilityPolicies/{immutabilityPolicyName}` — get an immutability policy. */
  async getImmutabilityPolicy(
    params: PolicyParams,
    ifMatch?: string,
    options: RequestOptions = {}
  ): Promise<ImmutabilityPolicy> {
    return this.request<ImmutabilityPolicy>(
      "GET",
      POLICY_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      this.withIfMatch(ifMatch, options)
    );
  }

  /** `PUT .../immutabilityPolicies/{immutabilityPolicyName}` — create or update an immutability policy. */
  async createOrUpdateImmutabilityPolicy(
    params: PolicyParams,
    body: ImmutabilityPolicy,
    ifMatch?: string,
    options: RequestOptions = {}
  ): Promise<ImmutabilityPolicy> {
    return this.request<ImmutabilityPolicy>(
      "PUT",
      POLICY_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      this.withIfMatch(ifMatch, options)
    );
  }

  /** `DELETE .../immutabilityPolicies/{immutabilityPolicyName}` — abort an unlocked immutability policy. */
  async deleteImmutabilityPolicy(
    params: PolicyParams,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<ImmutabilityPolicy> {
    return this.request<ImmutabilityPolicy>(
      "DELETE",
      POLICY_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      this.withIfMatch(ifMatch, options)
    );
  }

  /** `POST .../immutabilityPolicies/default/lock` — lock an immutability policy. */
  async lockImmutabilityPolicy(
    params: ContainerParams,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<ImmutabilityPolicy> {
    return this.request<ImmutabilityPolicy>(
      "POST",
      `${CONTAINER_PATH}/immutabilityPolicies/default/lock`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      this.withIfMatch(ifMatch, options)
    );
  }

  /** `POST .../immutabilityPolicies/default/extend` — extend a locked immutability policy. */
  async extendImmutabilityPolicy(
    params: ContainerParams,
    ifMatch: string,
    body: ImmutabilityPolicy,
    options: RequestOptions = {}
  ): Promise<ImmutabilityPolicy> {
    return this.request<ImmutabilityPolicy>(
      "POST",
      `${CONTAINER_PATH}/immutabilityPolicies/default/extend`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      this.withIfMatch(ifMatch, options)
    );
  }

  /** `GET .../blobServices/{BlobServicesName}` — get blob service properties. */
  async getServiceProperties(
    params: AccountParams,
    blobServicesName = "default",
    options: RequestOptions = {}
  ): Promise<BlobServiceProperties> {
    return this.request<BlobServiceProperties>(
      "GET",
      `${ACCOUNTS_PATH}/blobServices/{BlobServicesName}`,
      { ...params, BlobServicesName: blobServicesName },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../blobServices/{BlobServicesName}` — set blob service properties. */
  async setServiceProperties(
    params: AccountParams,
    body: BlobServiceProperties,
    blobServicesName = "default",
    options: RequestOptions = {}
  ): Promise<BlobServiceProperties> {
    return this.request<BlobServiceProperties>(
      "PUT",
      `${ACCOUNTS_PATH}/blobServices/{BlobServicesName}`,
      { ...params, BlobServicesName: blobServicesName },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  private withIfMatch(ifMatch: string | undefined, options: RequestOptions): RequestOptions {
    if (ifMatch === undefined || ifMatch === "") {
      return options;
    }
    return { ...options, headers: { ...options.headers, "If-Match": ifMatch } };
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}
