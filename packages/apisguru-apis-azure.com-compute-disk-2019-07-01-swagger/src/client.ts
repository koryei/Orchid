/**
 * Zero-dependency TypeScript SDK for the Azure Compute Disk Resource Provider
 * (`apisguru-apis-azure.com-compute-disk-2019-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/diskEncryptionSets",
    operationId: "DiskEncryptionSets_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/disks",
    operationId: "Disks_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/snapshots",
    operationId: "Snapshots_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/diskEncryptionSets",
    operationId: "DiskEncryptionSets_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/diskEncryptionSets/{diskEncryptionSetName}",
    operationId: "DiskEncryptionSets_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/diskEncryptionSets/{diskEncryptionSetName}",
    operationId: "DiskEncryptionSets_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/diskEncryptionSets/{diskEncryptionSetName}",
    operationId: "DiskEncryptionSets_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/diskEncryptionSets/{diskEncryptionSetName}",
    operationId: "DiskEncryptionSets_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks",
    operationId: "Disks_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}",
    operationId: "Disks_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}",
    operationId: "Disks_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}",
    operationId: "Disks_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}",
    operationId: "Disks_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}/beginGetAccess",
    operationId: "Disks_GrantAccess",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}/endGetAccess",
    operationId: "Disks_RevokeAccess",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots",
    operationId: "Snapshots_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}",
    operationId: "Snapshots_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}",
    operationId: "Snapshots_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}",
    operationId: "Snapshots_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}",
    operationId: "Snapshots_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}/beginGetAccess",
    operationId: "Snapshots_GrantAccess",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}/endGetAccess",
    operationId: "Snapshots_RevokeAccess",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object accepted as a request body. */
export type JsonObject = Record<string, unknown>;

/** Disk resource (see `Disk` in the OpenAPI document). */
export type Disk = JsonObject;

/** Disk update resource (see `DiskUpdate`). */
export type DiskUpdate = JsonObject;

/** Snapshot resource (see `Snapshot`). */
export type Snapshot = JsonObject;

/** Snapshot update resource (see `SnapshotUpdate`). */
export type SnapshotUpdate = JsonObject;

/** Disk encryption set resource (see `DiskEncryptionSet`). */
export type DiskEncryptionSet = JsonObject;

/** Disk encryption set update resource (see `DiskEncryptionSetUpdate`). */
export type DiskEncryptionSetUpdate = JsonObject;

/** The List Disks operation response. */
export interface DiskList {
  readonly value: readonly Disk[];
  readonly nextLink?: string;
}

/** The List Snapshots operation response. */
export interface SnapshotList {
  readonly value: readonly Snapshot[];
  readonly nextLink?: string;
}

/** The List disk encryption set operation response. */
export interface DiskEncryptionSetList {
  readonly value: readonly DiskEncryptionSet[];
  readonly nextLink?: string;
}

/** A disk access SAS uri. */
export interface AccessUri {
  readonly accessSAS?: string;
}

/** Data used for requesting a SAS. */
export interface GrantAccessData {
  readonly access: "None" | "Read" | "Write";
  readonly durationInSeconds: number;
}

/** An error response from the Compute service. */
export interface CloudError {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
    readonly target?: string;
  };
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

/** Options accepted by subscription-wide list operations. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by resource-group-wide list operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Options accepted by disk encryption set operations. */
export interface DiskEncryptionSetParams extends ResourceGroupParams {
  diskEncryptionSetName: string;
}

/** Options accepted by disk operations. */
export interface DiskParams extends ResourceGroupParams {
  diskName: string;
}

/** Options accepted by snapshot operations. */
export interface SnapshotParams extends ResourceGroupParams {
  snapshotName: string;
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
const DEFAULT_API_VERSION = "2019-07-01";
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
 * Typed client for the Azure Compute Disk Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const disks = await client.disksList({ subscriptionId: "sub" });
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/diskEncryptionSets`. */
  diskEncryptionSetsList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<DiskEncryptionSetList> {
    return this.send(
      "GET",
      `${subscriptionPath(params.subscriptionId)}/diskEncryptionSets`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/disks`. */
  disksList(params: SubscriptionParams, options: RequestOptions = {}): Promise<DiskList> {
    return this.send(
      "GET",
      `${subscriptionPath(params.subscriptionId)}/disks`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/snapshots`. */
  snapshotsList(params: SubscriptionParams, options: RequestOptions = {}): Promise<SnapshotList> {
    return this.send(
      "GET",
      `${subscriptionPath(params.subscriptionId)}/snapshots`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/diskEncryptionSets`. */
  diskEncryptionSetsListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<DiskEncryptionSetList> {
    return this.send(
      "GET",
      `${groupPath(params)}/diskEncryptionSets`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `DELETE .../diskEncryptionSets/{diskEncryptionSetName}`. */
  diskEncryptionSetsDelete(
    params: DiskEncryptionSetParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send(
      "DELETE",
      diskEncryptionSetPath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../diskEncryptionSets/{diskEncryptionSetName}`. */
  diskEncryptionSetsGet(
    params: DiskEncryptionSetParams,
    options: RequestOptions = {}
  ): Promise<DiskEncryptionSet> {
    return this.send(
      "GET",
      diskEncryptionSetPath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PATCH .../diskEncryptionSets/{diskEncryptionSetName}`. */
  diskEncryptionSetsUpdate(
    params: DiskEncryptionSetParams,
    body: DiskEncryptionSetUpdate,
    options: RequestOptions = {}
  ): Promise<DiskEncryptionSet> {
    return this.send(
      "PATCH",
      diskEncryptionSetPath(params),
      this.versionQuery(params.apiVersion),
      body,
      options
    );
  }

  /** `PUT .../diskEncryptionSets/{diskEncryptionSetName}`. */
  diskEncryptionSetsCreateOrUpdate(
    params: DiskEncryptionSetParams,
    body: DiskEncryptionSet,
    options: RequestOptions = {}
  ): Promise<DiskEncryptionSet> {
    return this.send(
      "PUT",
      diskEncryptionSetPath(params),
      this.versionQuery(params.apiVersion),
      body,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks`. */
  disksListByResourceGroup(params: ResourceGroupParams, options: RequestOptions = {}): Promise<DiskList> {
    return this.send(
      "GET",
      `${groupPath(params)}/disks`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `DELETE .../disks/{diskName}`. */
  disksDelete(params: DiskParams, options: RequestOptions = {}): Promise<void> {
    return this.send("DELETE", diskPath(params), this.versionQuery(params.apiVersion), undefined, options);
  }

  /** `GET .../disks/{diskName}`. */
  disksGet(params: DiskParams, options: RequestOptions = {}): Promise<Disk> {
    return this.send("GET", diskPath(params), this.versionQuery(params.apiVersion), undefined, options);
  }

  /** `PATCH .../disks/{diskName}`. */
  disksUpdate(params: DiskParams, body: DiskUpdate, options: RequestOptions = {}): Promise<Disk> {
    return this.send("PATCH", diskPath(params), this.versionQuery(params.apiVersion), body, options);
  }

  /** `PUT .../disks/{diskName}`. */
  disksCreateOrUpdate(params: DiskParams, body: Disk, options: RequestOptions = {}): Promise<Disk> {
    return this.send("PUT", diskPath(params), this.versionQuery(params.apiVersion), body, options);
  }

  /** `POST .../disks/{diskName}/beginGetAccess`. */
  disksGrantAccess(
    params: DiskParams,
    body: GrantAccessData,
    options: RequestOptions = {}
  ): Promise<AccessUri | undefined> {
    return this.send(
      "POST",
      `${diskPath(params)}/beginGetAccess`,
      this.versionQuery(params.apiVersion),
      body,
      options
    );
  }

  /** `POST .../disks/{diskName}/endGetAccess`. */
  disksRevokeAccess(params: DiskParams, options: RequestOptions = {}): Promise<void> {
    return this.send(
      "POST",
      `${diskPath(params)}/endGetAccess`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots`. */
  snapshotsListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<SnapshotList> {
    return this.send(
      "GET",
      `${groupPath(params)}/snapshots`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `DELETE .../snapshots/{snapshotName}`. */
  snapshotsDelete(params: SnapshotParams, options: RequestOptions = {}): Promise<void> {
    return this.send(
      "DELETE",
      snapshotPath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../snapshots/{snapshotName}`. */
  snapshotsGet(params: SnapshotParams, options: RequestOptions = {}): Promise<Snapshot> {
    return this.send("GET", snapshotPath(params), this.versionQuery(params.apiVersion), undefined, options);
  }

  /** `PATCH .../snapshots/{snapshotName}`. */
  snapshotsUpdate(
    params: SnapshotParams,
    body: SnapshotUpdate,
    options: RequestOptions = {}
  ): Promise<Snapshot> {
    return this.send("PATCH", snapshotPath(params), this.versionQuery(params.apiVersion), body, options);
  }

  /** `PUT .../snapshots/{snapshotName}`. */
  snapshotsCreateOrUpdate(
    params: SnapshotParams,
    body: Snapshot,
    options: RequestOptions = {}
  ): Promise<Snapshot> {
    return this.send("PUT", snapshotPath(params), this.versionQuery(params.apiVersion), body, options);
  }

  /** `POST .../snapshots/{snapshotName}/beginGetAccess`. */
  snapshotsGrantAccess(
    params: SnapshotParams,
    body: GrantAccessData,
    options: RequestOptions = {}
  ): Promise<AccessUri | undefined> {
    return this.send(
      "POST",
      `${snapshotPath(params)}/beginGetAccess`,
      this.versionQuery(params.apiVersion),
      body,
      options
    );
  }

  /** `POST .../snapshots/{snapshotName}/endGetAccess`. */
  snapshotsRevokeAccess(params: SnapshotParams, options: RequestOptions = {}): Promise<void> {
    return this.send(
      "POST",
      `${snapshotPath(params)}/endGetAccess`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  private versionQuery(apiVersion?: string): Record<string, QueryValue> {
    return { "api-version": apiVersion ?? this.apiVersion };
  }

  private async send<T>(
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

function subscriptionPath(subscriptionId: string): string {
  return `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}/providers/Microsoft.Compute`;
}

function groupPath(params: ResourceGroupParams): string {
  return (
    `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
    `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
    "/providers/Microsoft.Compute"
  );
}

function diskEncryptionSetPath(params: DiskEncryptionSetParams): string {
  return `${groupPath(params)}/diskEncryptionSets/${encodeSegment(
    params.diskEncryptionSetName,
    "diskEncryptionSetName"
  )}`;
}

function diskPath(params: DiskParams): string {
  return `${groupPath(params)}/disks/${encodeSegment(params.diskName, "diskName")}`;
}

function snapshotPath(params: SnapshotParams): string {
  return `${groupPath(params)}/snapshots/${encodeSegment(params.snapshotName, "snapshotName")}`;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
