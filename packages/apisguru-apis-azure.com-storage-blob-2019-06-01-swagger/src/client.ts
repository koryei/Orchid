/**
 * Zero-dependency TypeScript SDK for the Azure Storage Blob management API
 * (Microsoft.Storage 2019-06-01). Uses only Web Standards: fetch, URL,
 * Headers and AbortController.
 */
import { encodePathValue } from "./path";

export const DEFAULT_BASE_URL = "https://management.azure.com";
export const DEFAULT_API_VERSION = "2019-06-01";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface StorageBlobClientOptions {
  /** Azure subscription id used to fill `{subscriptionId}` path segments. */
  subscriptionId: string;
  /** Management endpoint, defaults to https://management.azure.com. */
  baseUrl?: string;
  /** api-version query value, defaults to 2019-06-01. */
  apiVersion?: string;
  /** Injectable fetch implementation (defaults to globalThis.fetch). */
  fetch?: FetchLike;
  /** Bearer token provider invoked before every request. */
  getToken?: () => string | Promise<string>;
  /** Per-request timeout in milliseconds. */
  timeoutMs?: number;
  /** Retries for 429/5xx/network failures. */
  maxRetries?: number;
  /** Base backoff delay in milliseconds. */
  baseDelayMs?: number;
  /** Extra headers sent with every request. */
  headers?: Record<string, string>;
}

export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export class StorageBlobError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "StorageBlobError";
    this.status = status;
    this.body = body;
  }
}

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

export interface BlobContainer {
  id?: string;
  name?: string;
  type?: string;
  etag?: string;
  properties?: ContainerProperties;
}

export interface ListContainerItem {
  id?: string;
  name?: string;
  type?: string;
  etag?: string;
  properties?: ContainerProperties;
}

export interface ListContainerItems {
  nextLink?: string;
  value?: ListContainerItem[];
}

export interface ChangeFeed {
  enabled?: boolean;
}

export interface CorsRule {
  allowedHeaders: string[];
  allowedMethods: Array<"DELETE" | "GET" | "HEAD" | "MERGE" | "POST" | "OPTIONS" | "PUT">;
  allowedOrigins: string[];
  exposedHeaders: string[];
  maxAgeInSeconds: number;
}

export interface CorsProperties {
  corsRules?: CorsRule[];
}

export interface DeleteRetentionPolicy {
  days?: number;
  enabled?: boolean;
}

export interface RestorePolicyProperties {
  enabled: boolean;
  days?: number;
}

export interface BlobServicePropertiesInner {
  automaticSnapshotPolicyEnabled?: boolean;
  changeFeed?: ChangeFeed;
  cors?: CorsProperties;
  defaultServiceVersion?: string;
  deleteRetentionPolicy?: DeleteRetentionPolicy;
  restorePolicy?: RestorePolicyProperties;
}

export interface Sku {
  name: string;
  tier?: "Standard" | "Premium";
}

export interface BlobServiceProperties {
  id?: string;
  name?: string;
  type?: string;
  properties?: BlobServicePropertiesInner;
  sku?: Sku;
}

export interface BlobServiceItems {
  value?: BlobServiceProperties[];
}

export interface ImmutabilityPolicyProperty {
  immutabilityPeriodSinceCreationInDays: number;
  state?: "Locked" | "Unlocked";
}

export interface UpdateHistoryProperty {
  immutabilityPeriodSinceCreationInDays?: number;
  objectIdentifier?: string;
  tenantId?: string;
  timestamp?: string;
  update?: "put" | "lock" | "extend";
  upn?: string;
}

export interface ImmutabilityPolicyProperties {
  etag?: string;
  properties?: ImmutabilityPolicyProperty;
  updateHistory?: UpdateHistoryProperty[];
}

export interface ImmutabilityPolicy {
  id?: string;
  name?: string;
  type?: string;
  etag?: string;
  properties: ImmutabilityPolicyProperty;
}

export interface TagProperty {
  objectIdentifier?: string;
  tag?: string;
  tenantId?: string;
  timestamp?: string;
  upn?: string;
}

export interface LegalHoldProperties {
  hasLegalHold?: boolean;
  tags?: TagProperty[];
}

export interface LegalHold {
  hasLegalHold?: boolean;
  tags: string[];
}

export interface LeaseContainerRequest {
  action: "Acquire" | "Renew" | "Change" | "Release" | "Break";
  breakPeriod?: number;
  leaseDuration?: number;
  leaseId?: string;
  proposedLeaseId?: string;
}

export interface LeaseContainerResponse {
  leaseId?: string;
  leaseTimeSeconds?: string;
}

const ACCOUNT = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}";
const CONTAINER = `${ACCOUNT}/blobServices/default/containers/{containerName}`;
const POLICY = `${CONTAINER}/immutabilityPolicies/{immutabilityPolicyName}`;
const SERVICE = `${ACCOUNT}/blobServices/{BlobServicesName}`;

/** Manifest of every (METHOD, path) pair implemented by this SDK. */
export const SDK_ENDPOINTS: ReadonlyArray<EndpointSpec> = [
  { method: "GET", path: `${ACCOUNT}/blobServices`, operationId: "BlobServices_List" },
  { method: "GET", path: `${ACCOUNT}/blobServices/default/containers`, operationId: "BlobContainers_List" },
  { method: "DELETE", path: CONTAINER, operationId: "BlobContainers_Delete" },
  { method: "GET", path: CONTAINER, operationId: "BlobContainers_Get" },
  { method: "PATCH", path: CONTAINER, operationId: "BlobContainers_Update" },
  { method: "PUT", path: CONTAINER, operationId: "BlobContainers_Create" },
  { method: "POST", path: `${CONTAINER}/clearLegalHold`, operationId: "BlobContainers_ClearLegalHold" },
  { method: "POST", path: `${CONTAINER}/immutabilityPolicies/default/extend`, operationId: "BlobContainers_ExtendImmutabilityPolicy" },
  { method: "POST", path: `${CONTAINER}/immutabilityPolicies/default/lock`, operationId: "BlobContainers_LockImmutabilityPolicy" },
  { method: "DELETE", path: POLICY, operationId: "BlobContainers_DeleteImmutabilityPolicy" },
  { method: "GET", path: POLICY, operationId: "BlobContainers_GetImmutabilityPolicy" },
  { method: "PUT", path: POLICY, operationId: "BlobContainers_CreateOrUpdateImmutabilityPolicy" },
  { method: "POST", path: `${CONTAINER}/lease`, operationId: "BlobContainers_Lease" },
  { method: "POST", path: `${CONTAINER}/setLegalHold`, operationId: "BlobContainers_SetLegalHold" },
  { method: "GET", path: SERVICE, operationId: "BlobServices_GetServiceProperties" },
  { method: "PUT", path: SERVICE, operationId: "BlobServices_SetServiceProperties" },
];

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class StorageBlobClient {
  readonly subscriptionId: string;
  readonly timeoutMs: number;
  readonly maxRetries: number;
  readonly baseDelayMs: number;
  private readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly fetchFn: FetchLike;
  private readonly getToken: (() => string | Promise<string>) | undefined;
  private readonly headers: Record<string, string>;

  constructor(options: StorageBlobClientOptions) {
    if (!options.subscriptionId) {
      throw new Error("subscriptionId is required");
    }
    this.subscriptionId = options.subscriptionId;
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.fetchFn = options.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.getToken = options.getToken;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.headers = options.headers ?? {};
  }

  private buildUrl(pathTemplate: string, opts?: RequestOptions): string {
    const pathParams: Record<string, string | number | boolean> = {
      subscriptionId: this.subscriptionId,
      ...(opts?.pathParams ?? {}),
    };
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodePathValue(value);
    });
    const origin = new URL(this.baseUrl).origin;
    const url = new URL(`${this.baseUrl}${resolved}`);
    if (url.origin !== origin) {
      throw new Error("Resolved URL escaped the configured origin");
    }
    url.searchParams.set("api-version", this.apiVersion);
    if (opts?.query) {
      for (const [key, value] of Object.entries(opts.query)) {
        if (value !== undefined) {
          url.searchParams.set(key, String(value));
        }
      }
    }
    return url.toString();
  }

  async request<T>(method: string, pathTemplate: string, opts?: RequestOptions): Promise<T> {
    const url = this.buildUrl(pathTemplate, opts);
    let lastError: unknown;
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers(this.headers);
      if (opts?.headers) {
        for (const [key, value] of Object.entries(opts.headers)) {
          if (/[\r\n]/.test(value)) {
            throw new Error("Invalid CRLF sequence in header value");
          }
          headers.set(key, value);
        }
      }
      if (this.getToken) {
        const token = await this.getToken();
        if (token) {
          headers.set("Authorization", token);
        }
      }
      let payload: string | undefined;
      if (opts?.body !== undefined) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const outer = opts?.signal;
      const onAbort = (): void => controller.abort();
      if (outer) {
        if (outer.aborted) {
          controller.abort();
        } else {
          outer.addEventListener("abort", onAbort, { once: true });
        }
      }
      try {
        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        clearTimeout(timer);
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable = response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new StorageBlobError(`HTTP ${response.status} ${response.statusText}`.trim(), response.status, parsed);
      } catch (error) {
        clearTimeout(timer);
        lastError = error;
        if (error instanceof StorageBlobError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await delay(this.baseDelayMs * (attempt + 1));
      } finally {
        outer?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  blobServicesList(resourceGroupName: string, accountName: string): Promise<BlobServiceItems> {
    return this.request<BlobServiceItems>("GET", `${ACCOUNT}/blobServices`, {
      pathParams: { resourceGroupName, accountName },
    });
  }

  blobContainersList(
    resourceGroupName: string,
    accountName: string,
    options?: { maxpagesize?: string; filter?: string }
  ): Promise<ListContainerItems> {
    return this.request<ListContainerItems>("GET", `${ACCOUNT}/blobServices/default/containers`, {
      pathParams: { resourceGroupName, accountName },
      query: { $maxpagesize: options?.maxpagesize, $filter: options?.filter },
    });
  }

  blobContainersDelete(resourceGroupName: string, accountName: string, containerName: string): Promise<void> {
    return this.request<void>("DELETE", CONTAINER, {
      pathParams: { resourceGroupName, accountName, containerName },
    });
  }

  blobContainersGet(resourceGroupName: string, accountName: string, containerName: string): Promise<BlobContainer> {
    return this.request<BlobContainer>("GET", CONTAINER, {
      pathParams: { resourceGroupName, accountName, containerName },
    });
  }

  blobContainersUpdate(
    resourceGroupName: string,
    accountName: string,
    containerName: string,
    body: BlobContainer
  ): Promise<BlobContainer> {
    return this.request<BlobContainer>("PATCH", CONTAINER, {
      pathParams: { resourceGroupName, accountName, containerName },
      body,
    });
  }

  blobContainersCreate(
    resourceGroupName: string,
    accountName: string,
    containerName: string,
    body: BlobContainer
  ): Promise<BlobContainer> {
    return this.request<BlobContainer>("PUT", CONTAINER, {
      pathParams: { resourceGroupName, accountName, containerName },
      body,
    });
  }

  blobContainersClearLegalHold(
    resourceGroupName: string,
    accountName: string,
    containerName: string,
    body: LegalHold
  ): Promise<LegalHold> {
    return this.request<LegalHold>("POST", `${CONTAINER}/clearLegalHold`, {
      pathParams: { resourceGroupName, accountName, containerName },
      body,
    });
  }

  blobContainersExtendImmutabilityPolicy(
    resourceGroupName: string,
    accountName: string,
    containerName: string,
    ifMatch: string,
    body?: ImmutabilityPolicy
  ): Promise<ImmutabilityPolicy> {
    return this.request<ImmutabilityPolicy>("POST", `${CONTAINER}/immutabilityPolicies/default/extend`, {
      pathParams: { resourceGroupName, accountName, containerName },
      headers: { "If-Match": ifMatch },
      body,
    });
  }

  blobContainersLockImmutabilityPolicy(
    resourceGroupName: string,
    accountName: string,
    containerName: string,
    ifMatch: string
  ): Promise<ImmutabilityPolicy> {
    return this.request<ImmutabilityPolicy>("POST", `${CONTAINER}/immutabilityPolicies/default/lock`, {
      pathParams: { resourceGroupName, accountName, containerName },
      headers: { "If-Match": ifMatch },
    });
  }

  blobContainersDeleteImmutabilityPolicy(
    resourceGroupName: string,
    accountName: string,
    containerName: string,
    immutabilityPolicyName: string,
    ifMatch: string
  ): Promise<ImmutabilityPolicy> {
    return this.request<ImmutabilityPolicy>("DELETE", POLICY, {
      pathParams: { resourceGroupName, accountName, containerName, immutabilityPolicyName },
      headers: { "If-Match": ifMatch },
    });
  }

  blobContainersGetImmutabilityPolicy(
    resourceGroupName: string,
    accountName: string,
    containerName: string,
    immutabilityPolicyName: string,
    ifMatch?: string
  ): Promise<ImmutabilityPolicy> {
    return this.request<ImmutabilityPolicy>("GET", POLICY, {
      pathParams: { resourceGroupName, accountName, containerName, immutabilityPolicyName },
      headers: ifMatch ? { "If-Match": ifMatch } : undefined,
    });
  }

  blobContainersCreateOrUpdateImmutabilityPolicy(
    resourceGroupName: string,
    accountName: string,
    containerName: string,
    immutabilityPolicyName: string,
    body?: ImmutabilityPolicy,
    ifMatch?: string
  ): Promise<ImmutabilityPolicy> {
    return this.request<ImmutabilityPolicy>("PUT", POLICY, {
      pathParams: { resourceGroupName, accountName, containerName, immutabilityPolicyName },
      headers: ifMatch ? { "If-Match": ifMatch } : undefined,
      body,
    });
  }

  blobContainersLease(
    resourceGroupName: string,
    accountName: string,
    containerName: string,
    body: LeaseContainerRequest
  ): Promise<LeaseContainerResponse> {
    return this.request<LeaseContainerResponse>("POST", `${CONTAINER}/lease`, {
      pathParams: { resourceGroupName, accountName, containerName },
      body,
    });
  }

  blobContainersSetLegalHold(
    resourceGroupName: string,
    accountName: string,
    containerName: string,
    body: LegalHold
  ): Promise<LegalHold> {
    return this.request<LegalHold>("POST", `${CONTAINER}/setLegalHold`, {
      pathParams: { resourceGroupName, accountName, containerName },
      body,
    });
  }

  blobServicesGetServiceProperties(
    resourceGroupName: string,
    accountName: string,
    blobServicesName = "default"
  ): Promise<BlobServiceProperties> {
    return this.request<BlobServiceProperties>("GET", SERVICE, {
      pathParams: { resourceGroupName, accountName, BlobServicesName: blobServicesName },
    });
  }

  blobServicesSetServiceProperties(
    resourceGroupName: string,
    accountName: string,
    body: BlobServiceProperties,
    blobServicesName = "default"
  ): Promise<BlobServiceProperties> {
    return this.request<BlobServiceProperties>("PUT", SERVICE, {
      pathParams: { resourceGroupName, accountName, BlobServicesName: blobServicesName },
      body,
    });
  }
}
