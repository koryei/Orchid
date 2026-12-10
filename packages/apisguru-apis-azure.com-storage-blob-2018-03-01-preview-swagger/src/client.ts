/**
 * Zero-dependency TypeScript SDK for the Azure Storage Blob Management API
 * (`apisguru-apis-azure.com-storage-blob-2018-03-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const CONTAINERS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/blobServices/default/containers";
const CONTAINER = `${CONTAINERS}/{containerName}`;
const POLICIES = `${CONTAINER}/immutabilityPolicies/{immutabilityPolicyName}`;
const LEASE = `/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/blobServices/default/containers/{containerName}/lease`;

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
  { method: "DELETE", path: POLICIES, operationId: "BlobContainers_DeleteImmutabilityPolicy" },
  { method: "GET", path: POLICIES, operationId: "BlobContainers_GetImmutabilityPolicy" },
  { method: "PUT", path: POLICIES, operationId: "BlobContainers_CreateOrUpdateImmutabilityPolicy" },
  { method: "POST", path: `${CONTAINER}/setLegalHold`, operationId: "BlobContainers_SetLegalHold" },
  { method: "POST", path: LEASE, operationId: "BlobContainers_Lease" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Shared fields of every Azure Resource Manager resource. */
export interface ResourceIdentity {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly etag?: string;
}

/** An update history entry of an immutability policy. */
export interface UpdateHistoryProperty {
  readonly immutabilityPeriodSinceCreationInDays?: number;
  readonly objectIdentifier?: string;
  readonly tenantId?: string;
  readonly timestamp?: string;
  readonly update?: "put" | "lock" | "extend";
  readonly upn?: string;
}

/** The mutable properties of an immutability policy. */
export interface ImmutabilityPolicyProperty {
  readonly immutabilityPeriodSinceCreationInDays: number;
  readonly state?: "Locked" | "Unlocked";
}

/** The immutability policy of a blob container. */
export interface ImmutabilityPolicyProperties {
  readonly etag?: string;
  readonly properties?: ImmutabilityPolicyProperty;
  readonly updateHistory?: readonly UpdateHistoryProperty[];
}

/** A legal hold tag of a blob container. */
export interface TagProperty {
  readonly objectIdentifier?: string;
  readonly tag?: string;
  readonly tenantId?: string;
  readonly timestamp?: string;
  readonly upn?: string;
}

/** The legal hold state of a blob container. */
export interface LegalHoldProperties {
  readonly hasLegalHold?: boolean;
  readonly tags?: readonly TagProperty[];
}

/** The properties of a blob container. */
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

/** A blob container resource. */
export interface BlobContainer extends ResourceIdentity {
  readonly properties?: ContainerProperties;
}

/** One entry of a container listing. */
export interface ListContainerItem extends ResourceIdentity {
  readonly properties?: ContainerProperties;
}

/** The list of blob containers. */
export interface ListContainerItems {
  readonly value?: readonly ListContainerItem[];
}

/** The LegalHold property of a blob container. */
export interface LegalHold {
  readonly hasLegalHold?: boolean;
  readonly tags: readonly string[];
}

/** An immutability policy resource. */
export interface ImmutabilityPolicy extends ResourceIdentity {
  readonly properties: ImmutabilityPolicyProperty;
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

/** Identifies the storage account that owns a container. */
export interface ContainerScope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly accountName: string;
}

/** Identifies a single blob container. */
export interface ContainerNameScope extends ContainerScope {
  readonly containerName: string;
}

/** Identifies a single immutability policy of a blob container. */
export interface ImmutabilityPolicyScope extends ContainerNameScope {
  readonly immutabilityPolicyName: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value (default `2018-03-01-preview`). */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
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

/** ETag preconditions accepted by the immutability policy operations. */
export interface ETagOptions {
  readonly ifMatch?: string;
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
const DEFAULT_API_VERSION = "2018-03-01-preview";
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

function segment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the Azure Storage Blob Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const containers = await client.listContainers(scope);
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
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

  private containerPath(scope: ContainerNameScope): string {
    return `${this.accountPath(scope)}/${segment(scope.containerName, "containerName")}`;
  }

  private accountPath(scope: ContainerScope): string {
    return `/subscriptions/${segment(scope.subscriptionId, "subscriptionId")}/resourceGroups/${segment(
      scope.resourceGroupName,
      "resourceGroupName"
    )}/providers/Microsoft.Storage/storageAccounts/${segment(
      scope.accountName,
      "accountName"
    )}/blobServices/default/containers`;
  }

  private policyPath(scope: ImmutabilityPolicyScope): string {
    return `${this.containerPath(scope)}/immutabilityPolicies/${segment(
      scope.immutabilityPolicyName,
      "immutabilityPolicyName"
    )}`;
  }

  /** `GET` container list for a storage account. */
  async listContainers(
    scope: ContainerScope,
    options: RequestOptions = {}
  ): Promise<ListContainerItems> {
    return this.request<ListContainerItems>("GET", this.accountPath(scope), {}, {}, undefined, options);
  }

  /** `GET` a single container. */
  async getContainer(scope: ContainerNameScope, options: RequestOptions = {}): Promise<BlobContainer> {
    return this.request<BlobContainer>("GET", this.containerPath(scope), {}, {}, undefined, options);
  }

  /** `PUT` create a container. */
  async createContainer(
    scope: ContainerNameScope,
    body: BlobContainer,
    options: RequestOptions = {}
  ): Promise<BlobContainer> {
    return this.request<BlobContainer>("PUT", this.containerPath(scope), {}, {}, body, options);
  }

  /** `PATCH` update container properties. */
  async updateContainer(
    scope: ContainerNameScope,
    body: BlobContainer,
    options: RequestOptions = {}
  ): Promise<BlobContainer> {
    return this.request<BlobContainer>("PATCH", this.containerPath(scope), {}, {}, body, options);
  }

  /** `DELETE` a container (200 with a body, or 204 when it does not exist). */
  async deleteContainer(scope: ContainerNameScope, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", this.containerPath(scope), {}, {}, undefined, options);
  }

  /** `POST` set legal hold tags on a container. */
  async setLegalHold(
    scope: ContainerNameScope,
    body: LegalHold,
    options: RequestOptions = {}
  ): Promise<LegalHold> {
    return this.request<LegalHold>(
      "POST",
      `${this.containerPath(scope)}/setLegalHold`,
      {},
      {},
      body,
      options
    );
  }

  /** `POST` clear legal hold tags from a container. */
  async clearLegalHold(
    scope: ContainerNameScope,
    body: LegalHold,
    options: RequestOptions = {}
  ): Promise<LegalHold> {
    return this.request<LegalHold>(
      "POST",
      `${this.containerPath(scope)}/clearLegalHold`,
      {},
      {},
      body,
      options
    );
  }

  /** `GET` the immutability policy of a container. */
  async getImmutabilityPolicy(
    scope: ImmutabilityPolicyScope,
    params: ETagOptions = {},
    options: RequestOptions = {}
  ): Promise<ImmutabilityPolicy> {
    return this.request<ImmutabilityPolicy>(
      "GET",
      this.policyPath(scope),
      {},
      this.etagHeaders(params),
      undefined,
      options
    );
  }

  /** `PUT` create or update an unlocked immutability policy. */
  async createOrUpdateImmutabilityPolicy(
    scope: ImmutabilityPolicyScope,
    params: ETagOptions & { body?: ImmutabilityPolicy } = {},
    options: RequestOptions = {}
  ): Promise<ImmutabilityPolicy> {
    return this.request<ImmutabilityPolicy>(
      "PUT",
      this.policyPath(scope),
      {},
      this.etagHeaders(params),
      params.body,
      options
    );
  }

  /** `DELETE` an unlocked immutability policy. */
  async deleteImmutabilityPolicy(
    scope: ImmutabilityPolicyScope,
    params: ETagOptions,
    options: RequestOptions = {}
  ): Promise<ImmutabilityPolicy> {
    return this.request<ImmutabilityPolicy>(
      "DELETE",
      this.policyPath(scope),
      {},
      this.etagHeaders(params),
      undefined,
      options
    );
  }

  /** `POST` lock an immutability policy. */
  async lockImmutabilityPolicy(
    scope: ContainerNameScope,
    params: ETagOptions,
    options: RequestOptions = {}
  ): Promise<ImmutabilityPolicy> {
    return this.request<ImmutabilityPolicy>(
      "POST",
      `${this.containerPath(scope)}/immutabilityPolicies/default/lock`,
      {},
      this.etagHeaders(params),
      undefined,
      options
    );
  }

  /** `POST` extend a locked immutability policy. */
  async extendImmutabilityPolicy(
    scope: ContainerNameScope,
    params: ETagOptions & { body?: ImmutabilityPolicy } = {},
    options: RequestOptions = {}
  ): Promise<ImmutabilityPolicy> {
    return this.request<ImmutabilityPolicy>(
      "POST",
      `${this.containerPath(scope)}/immutabilityPolicies/default/extend`,
      {},
      this.etagHeaders(params),
      params.body,
      options
    );
  }

  /** `POST` acquire, renew, change, release or break a container lease. */
  async leaseContainer(
    scope: ContainerNameScope,
    body: LeaseContainerRequest,
    options: RequestOptions = {}
  ): Promise<LeaseContainerResponse> {
    const path = `/subscriptions/${segment(scope.subscriptionId, "subscriptionId")}/resourcegroups/${segment(
      scope.resourceGroupName,
      "resourceGroupName"
    )}/providers/Microsoft.Storage/storageAccounts/${segment(
      scope.accountName,
      "accountName"
    )}/blobServices/default/containers/${segment(scope.containerName, "containerName")}/lease`;
    return this.request<LeaseContainerResponse>("POST", path, {}, {}, body, options);
  }

  private etagHeaders(params: ETagOptions): Record<string, string> {
    return params.ifMatch === undefined ? {} : { "If-Match": params.ifMatch };
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    headers: Record<string, string>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...query });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const requestHeaders = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          requestHeaders.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(headers)) {
          requestHeaders.set(key, sanitizeHeaderValue(value));
        }
        requestHeaders.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          requestHeaders.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (body !== undefined) {
          requestHeaders.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers: requestHeaders,
          body: body === undefined ? undefined : JSON.stringify(body),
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
