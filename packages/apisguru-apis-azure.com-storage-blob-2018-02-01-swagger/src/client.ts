/**
 * Zero-dependency TypeScript SDK for the Azure Storage Blob Management API
 * (`apisguru-apis-azure.com-storage-blob-2018-02-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Default `api-version` query value of the OpenAPI document. */
export const API_VERSION = "2018-02-01";

const CONTAINERS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/blobServices/default/containers";
const CONTAINER = `${CONTAINERS}/{containerName}`;
const POLICY = `${CONTAINER}/immutabilityPolicies/{immutabilityPolicyName}`;

/** Canonical OpenAPI path templates for every operation. */
export const ENDPOINT_PATHS = {
  containers: CONTAINERS,
  container: CONTAINER,
  clearLegalHold: `${CONTAINER}/clearLegalHold`,
  setLegalHold: `${CONTAINER}/setLegalHold`,
  lease: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/blobServices/default/containers/{containerName}/lease",
  immutabilityPolicy: POLICY,
  extendImmutabilityPolicy: `${CONTAINER}/immutabilityPolicies/default/extend`,
  lockImmutabilityPolicy: `${CONTAINER}/immutabilityPolicies/default/lock`,
} as const;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: ENDPOINT_PATHS.containers, operationId: "BlobContainers_List" },
  { method: "DELETE", path: ENDPOINT_PATHS.container, operationId: "BlobContainers_Delete" },
  { method: "GET", path: ENDPOINT_PATHS.container, operationId: "BlobContainers_Get" },
  { method: "PATCH", path: ENDPOINT_PATHS.container, operationId: "BlobContainers_Update" },
  { method: "PUT", path: ENDPOINT_PATHS.container, operationId: "BlobContainers_Create" },
  { method: "POST", path: ENDPOINT_PATHS.clearLegalHold, operationId: "BlobContainers_ClearLegalHold" },
  {
    method: "POST",
    path: ENDPOINT_PATHS.extendImmutabilityPolicy,
    operationId: "BlobContainers_ExtendImmutabilityPolicy",
  },
  {
    method: "POST",
    path: ENDPOINT_PATHS.lockImmutabilityPolicy,
    operationId: "BlobContainers_LockImmutabilityPolicy",
  },
  {
    method: "DELETE",
    path: ENDPOINT_PATHS.immutabilityPolicy,
    operationId: "BlobContainers_DeleteImmutabilityPolicy",
  },
  { method: "GET", path: ENDPOINT_PATHS.immutabilityPolicy, operationId: "BlobContainers_GetImmutabilityPolicy" },
  {
    method: "PUT",
    path: ENDPOINT_PATHS.immutabilityPolicy,
    operationId: "BlobContainers_CreateOrUpdateImmutabilityPolicy",
  },
  { method: "POST", path: ENDPOINT_PATHS.setLegalHold, operationId: "BlobContainers_SetLegalHold" },
  { method: "POST", path: ENDPOINT_PATHS.lease, operationId: "BlobContainers_Lease" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value. */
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

/** Path + query scope shared by every Storage Blob operation. */
export interface Scope {
  subscriptionId: string;
  resourceGroupName: string;
  accountName: string;
  apiVersion?: string;
}

/** Scope for operations addressing a single blob container. */
export interface ContainerScope extends Scope {
  containerName: string;
}

/** Scope for immutability-policy operations (policy name defaults to `default`). */
export interface PolicyScope extends ContainerScope {
  immutabilityPolicyName?: string;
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

/** The blob container resource. */
export interface BlobContainer {
  id?: string;
  name?: string;
  type?: string;
  etag?: string;
  properties?: ContainerProperties;
}

/** Paged list of blob containers. */
export interface ListContainerItems {
  value?: BlobContainer[];
}

/** The LegalHold property of a blob container. */
export interface LegalHold {
  hasLegalHold?: boolean;
  tags: string[];
}

/** A single legal-hold tag. */
export interface TagProperty {
  objectIdentifier?: string;
  tag?: string;
  tenantId?: string;
  timestamp?: string;
  upn?: string;
}

/** Read-only legal-hold view of a container. */
export interface LegalHoldProperties {
  hasLegalHold?: boolean;
  tags?: TagProperty[];
}

/** Immutability policy properties. */
export interface ImmutabilityPolicyProperty {
  immutabilityPeriodSinceCreationInDays: number;
  state?: "Locked" | "Unlocked";
}

/** One entry of the immutability policy update history. */
export interface UpdateHistoryProperty {
  immutabilityPeriodSinceCreationInDays?: number;
  objectIdentifier?: string;
  tenantId?: string;
  timestamp?: string;
  update?: "put" | "lock" | "extend";
  upn?: string;
}

/** Immutability policy view embedded in a container. */
export interface ImmutabilityPolicyProperties {
  etag?: string;
  properties?: ImmutabilityPolicyProperty;
  updateHistory?: UpdateHistoryProperty[];
}

/** The immutability policy resource. */
export interface ImmutabilityPolicy {
  id?: string;
  name?: string;
  type?: string;
  etag?: string;
  properties: ImmutabilityPolicyProperty;
}

/** Lease Container request body. */
export interface LeaseContainerRequest {
  action: "Acquire" | "Renew" | "Change" | "Release" | "Break";
  breakPeriod?: number;
  leaseDuration?: number;
  leaseId?: string;
  proposedLeaseId?: string;
}

/** Lease Container response body. */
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

interface SendOptions {
  query?: Record<string, QueryValue>;
  headers?: Record<string, string | undefined>;
  body?: unknown;
  signal?: AbortSignal;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function segment(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter "${name}"`);
  }
  if (/[/\\?#]/.test(value) || /[\u0000-\u001f]/.test(value) || value === "." || value === "..") {
    throw new Error(`Invalid path parameter "${name}"`);
  }
  return encodeURIComponent(value);
}

function storagePrefix(scope: Scope, resourceGroups: string): string {
  return `/subscriptions/${segment("subscriptionId", scope.subscriptionId)}/${resourceGroups}/${segment(
    "resourceGroupName",
    scope.resourceGroupName
  )}/providers/Microsoft.Storage/storageAccounts/${segment("accountName", scope.accountName)}/blobServices/default/containers`;
}

function containerPath(scope: ContainerScope, suffix = ""): string {
  return `${storagePrefix(scope, "resourceGroups")}/${segment("containerName", scope.containerName)}${suffix}`;
}

function policyPath(scope: PolicyScope): string {
  const name = scope.immutabilityPolicyName ?? "default";
  return `${containerPath(scope)}/immutabilityPolicies/${segment("immutabilityPolicyName", name)}`;
}

function sanitizeHeader(value: string): string {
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

function decodeBody(text: string, ok: boolean): unknown {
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

function versionQuery(scope: Scope, fallback: string): Record<string, QueryValue> {
  return { "api-version": scope.apiVersion ?? fallback };
}

/**
 * Typed client for the Azure Storage Blob Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const containers = await client.listContainers({ subscriptionId, resourceGroupName, accountName });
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
    this.apiVersion = options.apiVersion ?? API_VERSION;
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

  /** `GET` containers — lists every blob container of a storage account. */
  async listContainers(params: Scope, options: RequestOptions = {}): Promise<ListContainerItems> {
    return this.send<ListContainerItems>("GET", storagePrefix(params, "resourceGroups"), {
      query: versionQuery(params, this.apiVersion),
      signal: options.signal,
    });
  }

  /** `GET` container — reads the properties of one blob container. */
  async getContainer(params: ContainerScope, options: RequestOptions = {}): Promise<BlobContainer> {
    return this.send<BlobContainer>("GET", containerPath(params), {
      query: versionQuery(params, this.apiVersion),
      signal: options.signal,
    });
  }

  /** `PUT` container — creates a blob container from a request body. */
  async createContainer(
    params: ContainerScope & { body: BlobContainer },
    options: RequestOptions = {}
  ): Promise<BlobContainer> {
    return this.send<BlobContainer>("PUT", containerPath(params), {
      query: versionQuery(params, this.apiVersion),
      body: params.body,
      signal: options.signal,
    });
  }

  /** `PATCH` container — updates container properties. */
  async updateContainer(
    params: ContainerScope & { body: BlobContainer },
    options: RequestOptions = {}
  ): Promise<BlobContainer> {
    return this.send<BlobContainer>("PATCH", containerPath(params), {
      query: versionQuery(params, this.apiVersion),
      body: params.body,
      signal: options.signal,
    });
  }

  /** `DELETE` container — deletes a blob container. */
  async deleteContainer(params: ContainerScope, options: RequestOptions = {}): Promise<void> {
    await this.send<undefined>("DELETE", containerPath(params), {
      query: versionQuery(params, this.apiVersion),
      signal: options.signal,
    });
  }

  /** `POST clearLegalHold` — clears the given legal hold tags. */
  async clearLegalHold(
    params: ContainerScope & { body: LegalHold },
    options: RequestOptions = {}
  ): Promise<LegalHold> {
    return this.send<LegalHold>("POST", containerPath(params, "/clearLegalHold"), {
      query: versionQuery(params, this.apiVersion),
      body: params.body,
      signal: options.signal,
    });
  }

  /** `POST setLegalHold` — appends legal hold tags. */
  async setLegalHold(params: ContainerScope & { body: LegalHold }, options: RequestOptions = {}): Promise<LegalHold> {
    return this.send<LegalHold>("POST", containerPath(params, "/setLegalHold"), {
      query: versionQuery(params, this.apiVersion),
      body: params.body,
      signal: options.signal,
    });
  }

  /** `POST lease` — acquires, renews, changes, releases or breaks a container lease. */
  async leaseContainer(
    params: ContainerScope & { body: LeaseContainerRequest },
    options: RequestOptions = {}
  ): Promise<LeaseContainerResponse> {
    return this.send<LeaseContainerResponse>("POST", `${storagePrefix(params, "resourcegroups")}/${segment(
      "containerName",
      params.containerName
    )}/lease`, {
      query: versionQuery(params, this.apiVersion),
      body: params.body,
      signal: options.signal,
    });
  }

  /** `GET` immutability policy. */
  async getImmutabilityPolicy(
    params: PolicyScope & { ifMatch?: string },
    options: RequestOptions = {}
  ): Promise<ImmutabilityPolicy> {
    return this.send<ImmutabilityPolicy>("GET", policyPath(params), {
      query: versionQuery(params, this.apiVersion),
      headers: { "If-Match": params.ifMatch },
      signal: options.signal,
    });
  }

  /** `PUT` immutability policy — creates or updates an unlocked policy. */
  async createOrUpdateImmutabilityPolicy(
    params: PolicyScope & { ifMatch?: string; body?: ImmutabilityPolicy },
    options: RequestOptions = {}
  ): Promise<ImmutabilityPolicy> {
    return this.send<ImmutabilityPolicy>("PUT", policyPath(params), {
      query: versionQuery(params, this.apiVersion),
      headers: { "If-Match": params.ifMatch },
      body: params.body,
      signal: options.signal,
    });
  }

  /** `DELETE` immutability policy — aborts an unlocked policy. */
  async deleteImmutabilityPolicy(
    params: PolicyScope & { ifMatch: string },
    options: RequestOptions = {}
  ): Promise<ImmutabilityPolicy> {
    return this.send<ImmutabilityPolicy>("DELETE", policyPath(params), {
      query: versionQuery(params, this.apiVersion),
      headers: { "If-Match": params.ifMatch },
      signal: options.signal,
    });
  }

  /** `POST extend` immutability policy. */
  async extendImmutabilityPolicy(
    params: PolicyScope & { ifMatch: string; body?: ImmutabilityPolicy },
    options: RequestOptions = {}
  ): Promise<ImmutabilityPolicy> {
    return this.send<ImmutabilityPolicy>(
      "POST",
      `${containerPath(params)}/immutabilityPolicies/default/extend`,
      {
        query: versionQuery(params, this.apiVersion),
        headers: { "If-Match": params.ifMatch },
        body: params.body,
        signal: options.signal,
      }
    );
  }

  /** `POST lock` immutability policy. */
  async lockImmutabilityPolicy(
    params: PolicyScope & { ifMatch: string },
    options: RequestOptions = {}
  ): Promise<ImmutabilityPolicy> {
    return this.send<ImmutabilityPolicy>("POST", `${containerPath(params)}/immutabilityPolicies/default/lock`, {
      query: versionQuery(params, this.apiVersion),
      headers: { "If-Match": params.ifMatch },
      signal: options.signal,
    });
  }

  private async send<T>(method: string, path: string, options: SendOptions = {}): Promise<T> {
    const url = this.buildUrl(path, options.query);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeader(value));
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          if (value !== undefined) {
            headers.set(key, sanitizeHeader(value));
          }
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeader(this.accessToken)}`);
        }
        const hasBody = options.body !== undefined;
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (hasBody) {
          init.body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = decodeBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || options.signal?.aborted === true || attempt >= this.maxRetries) {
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
