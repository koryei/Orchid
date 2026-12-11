/**
 * Zero-dependency TypeScript SDK for the Microsoft NetApp Azure Resource
 * Provider API (`apisguru-apis-azure.com-netapp-2019-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every request is passed through the hardenings in `./security` and
 * `./placeholder` so hostile input (SSRF origins, traversal, CRLF, prototype
 * pollution) is refused before a socket is ever opened.
 */
import {
  SecurityError,
  SingleFlight,
  assertNoSsrfHost,
  assertSafeBaseUrl,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathParam,
  sanitizeQueryParam,
} from "./security";
import { serializeBody } from "./placeholder";
import type {
  CapacityPool,
  CapacityPoolList,
  CapacityPoolPatch,
  ClientOptions,
  FetchLike,
  MountTargetList,
  NetAppAccount,
  NetAppAccountList,
  NetAppAccountPatch,
  OperationListResult,
  ParamValue,
  RequestOptions,
  ResourceNameAvailability,
  ResourceNameAvailabilityRequest,
  Snapshot,
  SnapshotPatch,
  SnapshotsList,
  Volume,
  VolumeList,
  VolumePatch,
} from "./types";

export type * from "./types";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUB = "/subscriptions/{subscriptionId}";
const RG = "/resourceGroups/{resourceGroupName}";
const ACCOUNTS = `${SUB}${RG}/providers/Microsoft.NetApp/netAppAccounts`;
const POOLS = `${ACCOUNTS}/{accountName}/capacityPools`;
const VOLUMES = `${POOLS}/{poolName}/volumes`;
const SNAPSHOTS = `${VOLUMES}/{volumeName}/snapshots`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.NetApp/operations", operationId: "Operations_List" },
  { method: "POST", path: `${SUB}/providers/Microsoft.NetApp/locations/{location}/checkFilePathAvailability`, operationId: "NetAppResource_CheckFilePathAvailability" },
  { method: "POST", path: `${SUB}/providers/Microsoft.NetApp/locations/{location}/checkNameAvailability`, operationId: "NetAppResource_CheckNameAvailability" },
  { method: "GET", path: ACCOUNTS, operationId: "Accounts_List" },
  { method: "GET", path: `${ACCOUNTS}/{accountName}`, operationId: "Accounts_Get" },
  { method: "PUT", path: `${ACCOUNTS}/{accountName}`, operationId: "Accounts_CreateOrUpdate" },
  { method: "PATCH", path: `${ACCOUNTS}/{accountName}`, operationId: "Accounts_Update" },
  { method: "DELETE", path: `${ACCOUNTS}/{accountName}`, operationId: "Accounts_Delete" },
  { method: "GET", path: POOLS, operationId: "Pools_List" },
  { method: "GET", path: `${POOLS}/{poolName}`, operationId: "Pools_Get" },
  { method: "PUT", path: `${POOLS}/{poolName}`, operationId: "Pools_CreateOrUpdate" },
  { method: "PATCH", path: `${POOLS}/{poolName}`, operationId: "Pools_Update" },
  { method: "DELETE", path: `${POOLS}/{poolName}`, operationId: "Pools_Delete" },
  { method: "GET", path: VOLUMES, operationId: "Volumes_List" },
  { method: "GET", path: `${VOLUMES}/{volumeName}`, operationId: "Volumes_Get" },
  { method: "PUT", path: `${VOLUMES}/{volumeName}`, operationId: "Volumes_CreateOrUpdate" },
  { method: "PATCH", path: `${VOLUMES}/{volumeName}`, operationId: "Volumes_Update" },
  { method: "DELETE", path: `${VOLUMES}/{volumeName}`, operationId: "Volumes_Delete" },
  { method: "GET", path: `${VOLUMES}/{volumeName}/mountTargets`, operationId: "MountTargets_List" },
  { method: "GET", path: SNAPSHOTS, operationId: "Snapshots_List" },
  { method: "GET", path: `${SNAPSHOTS}/{snapshotName}`, operationId: "Snapshots_Get" },
  { method: "PUT", path: `${SNAPSHOTS}/{snapshotName}`, operationId: "Snapshots_Create" },
  { method: "PATCH", path: `${SNAPSHOTS}/{snapshotName}`, operationId: "Snapshots_Update" },
  { method: "DELETE", path: `${SNAPSHOTS}/{snapshotName}`, operationId: "Snapshots_Delete" },
];

function endpoint(index: number): string {
  const spec = SDK_ENDPOINTS[index];
  if (spec === undefined) {
    throw new SecurityError("Unknown endpoint index");
  }
  return spec.path;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const METHOD_RE = /^[A-Z]+$/;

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
 * Typed client for the Microsoft NetApp Azure Resource Provider API.
 *
 * @example
 * const client = new OrchidClient({ headers: { Authorization: "Bearer token" } });
 * const accounts = await client.accountsList("subscriptionId", "myRG");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly tokenProvider: (() => Promise<string>) | null;
  private readonly tokenFlight = new SingleFlight<string>();
  private cachedToken: string | null = null;

  constructor(options: ClientOptions = {}) {
    assertNoSsrfHost(options.baseUrl ?? DEFAULT_BASE_URL);
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.tokenProvider = options.tokenProvider ?? null;
  }

  /** Resolve the bearer token, coalescing concurrent refreshes into one. */
  private async authToken(): Promise<string> {
    const cached = this.cachedToken;
    if (cached !== null) {
      return cached;
    }
    const provider = this.tokenProvider;
    if (provider === null) {
      throw new SecurityError("No token provider configured");
    }
    return this.tokenFlight.run(async () => {
      const token = await provider();
      this.cachedToken = token;
      return token;
    });
  }

  /** Drop the cached bearer token (used after a 401 response). */
  invalidateToken(): void {
    this.cachedToken = null;
  }

  /** Number of real token refreshes performed so far. */
  get tokenRefreshes(): number {
    return this.tokenFlight.executions;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, ParamValue> = {},
    query: Record<string, ParamValue | undefined> = {}
  ): URL {
    const base = assertSafeBaseUrl(this.baseUrl);
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new SecurityError(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    if (!resolved.startsWith("/") || resolved.includes("..") || resolved.includes("\\")) {
      throw new SecurityError("Unsafe request path");
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${resolved}`);
    if (url.origin !== base.origin) {
      throw new SecurityError("URL origin mismatch (SSRF blocked)");
    }
    const version = sanitizeQueryParam("api-version", this.apiVersion);
    url.searchParams.set(version[0], version[1]);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        const pair = sanitizeQueryParam(key, value);
        url.searchParams.set(pair[0], pair[1]);
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.NetApp/operations` — list all available operations. */
  operationsList(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", endpoint(0), {}, {}, undefined, options);
  }

  /** `POST .../locations/{location}/checkFilePathAvailability` — check a file path. */
  checkFilePathAvailability(subscriptionId: string, location: string, body: ResourceNameAvailabilityRequest, options: RequestOptions = {}): Promise<ResourceNameAvailability> {
    return this.request<ResourceNameAvailability>("POST", endpoint(1), { subscriptionId, location }, {}, body, options);
  }

  /** `POST .../locations/{location}/checkNameAvailability` — check a resource name. */
  checkNameAvailability(subscriptionId: string, location: string, body: ResourceNameAvailabilityRequest, options: RequestOptions = {}): Promise<ResourceNameAvailability> {
    return this.request<ResourceNameAvailability>("POST", endpoint(2), { subscriptionId, location }, {}, body, options);
  }

  /** `GET .../netAppAccounts` — list all NetApp accounts in a resource group. */
  accountsList(subscriptionId: string, resourceGroupName: string, options: RequestOptions = {}): Promise<NetAppAccountList> {
    return this.request<NetAppAccountList>("GET", endpoint(3), { subscriptionId, resourceGroupName }, {}, undefined, options);
  }

  /** `GET .../netAppAccounts/{accountName}` — get one NetApp account. */
  accountsGet(subscriptionId: string, resourceGroupName: string, accountName: string, options: RequestOptions = {}): Promise<NetAppAccount> {
    return this.request<NetAppAccount>("GET", endpoint(4), { subscriptionId, resourceGroupName, accountName }, {}, undefined, options);
  }

  /** `PUT .../netAppAccounts/{accountName}` — create or update a NetApp account. */
  accountsCreateOrUpdate(subscriptionId: string, resourceGroupName: string, accountName: string, body: NetAppAccount, options: RequestOptions = {}): Promise<NetAppAccount> {
    return this.request<NetAppAccount>("PUT", endpoint(5), { subscriptionId, resourceGroupName, accountName }, {}, body, options);
  }

  /** `PATCH .../netAppAccounts/{accountName}` — patch a NetApp account. */
  accountsUpdate(subscriptionId: string, resourceGroupName: string, accountName: string, body: NetAppAccountPatch, options: RequestOptions = {}): Promise<NetAppAccount> {
    return this.request<NetAppAccount>("PATCH", endpoint(6), { subscriptionId, resourceGroupName, accountName }, {}, body, options);
  }

  /** `DELETE .../netAppAccounts/{accountName}` — delete a NetApp account. */
  accountsDelete(subscriptionId: string, resourceGroupName: string, accountName: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", endpoint(7), { subscriptionId, resourceGroupName, accountName }, {}, undefined, options);
  }

  /** `GET .../capacityPools` — list all capacity pools of an account. */
  poolsList(subscriptionId: string, resourceGroupName: string, accountName: string, options: RequestOptions = {}): Promise<CapacityPoolList> {
    return this.request<CapacityPoolList>("GET", endpoint(8), { subscriptionId, resourceGroupName, accountName }, {}, undefined, options);
  }

  /** `GET .../capacityPools/{poolName}` — get one capacity pool. */
  poolsGet(subscriptionId: string, resourceGroupName: string, accountName: string, poolName: string, options: RequestOptions = {}): Promise<CapacityPool> {
    return this.request<CapacityPool>("GET", endpoint(9), { subscriptionId, resourceGroupName, accountName, poolName }, {}, undefined, options);
  }

  /** `PUT .../capacityPools/{poolName}` — create or update a capacity pool. */
  poolsCreateOrUpdate(subscriptionId: string, resourceGroupName: string, accountName: string, poolName: string, body: CapacityPool, options: RequestOptions = {}): Promise<CapacityPool> {
    return this.request<CapacityPool>("PUT", endpoint(10), { subscriptionId, resourceGroupName, accountName, poolName }, {}, body, options);
  }

  /** `PATCH .../capacityPools/{poolName}` — patch a capacity pool. */
  poolsUpdate(subscriptionId: string, resourceGroupName: string, accountName: string, poolName: string, body: CapacityPoolPatch, options: RequestOptions = {}): Promise<CapacityPool> {
    return this.request<CapacityPool>("PATCH", endpoint(11), { subscriptionId, resourceGroupName, accountName, poolName }, {}, body, options);
  }

  /** `DELETE .../capacityPools/{poolName}` — delete a capacity pool. */
  poolsDelete(subscriptionId: string, resourceGroupName: string, accountName: string, poolName: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", endpoint(12), { subscriptionId, resourceGroupName, accountName, poolName }, {}, undefined, options);
  }

  /** `GET .../volumes` — list all volumes within a capacity pool. */
  volumesList(subscriptionId: string, resourceGroupName: string, accountName: string, poolName: string, options: RequestOptions = {}): Promise<VolumeList> {
    return this.request<VolumeList>("GET", endpoint(13), { subscriptionId, resourceGroupName, accountName, poolName }, {}, undefined, options);
  }

  /** `GET .../volumes/{volumeName}` — get one volume. */
  volumesGet(subscriptionId: string, resourceGroupName: string, accountName: string, poolName: string, volumeName: string, options: RequestOptions = {}): Promise<Volume> {
    return this.request<Volume>("GET", endpoint(14), { subscriptionId, resourceGroupName, accountName, poolName, volumeName }, {}, undefined, options);
  }

  /** `PUT .../volumes/{volumeName}` — create or update a volume. */
  volumesCreateOrUpdate(subscriptionId: string, resourceGroupName: string, accountName: string, poolName: string, volumeName: string, body: Volume, options: RequestOptions = {}): Promise<Volume> {
    return this.request<Volume>("PUT", endpoint(15), { subscriptionId, resourceGroupName, accountName, poolName, volumeName }, {}, body, options);
  }

  /** `PATCH .../volumes/{volumeName}` — patch a volume. */
  volumesUpdate(subscriptionId: string, resourceGroupName: string, accountName: string, poolName: string, volumeName: string, body: VolumePatch, options: RequestOptions = {}): Promise<Volume> {
    return this.request<Volume>("PATCH", endpoint(16), { subscriptionId, resourceGroupName, accountName, poolName, volumeName }, {}, body, options);
  }

  /** `DELETE .../volumes/{volumeName}` — delete a volume. */
  volumesDelete(subscriptionId: string, resourceGroupName: string, accountName: string, poolName: string, volumeName: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", endpoint(17), { subscriptionId, resourceGroupName, accountName, poolName, volumeName }, {}, undefined, options);
  }

  /** `GET .../volumes/{volumeName}/mountTargets` — list mount targets of a volume. */
  mountTargetsList(subscriptionId: string, resourceGroupName: string, accountName: string, poolName: string, volumeName: string, options: RequestOptions = {}): Promise<MountTargetList> {
    return this.request<MountTargetList>("GET", endpoint(18), { subscriptionId, resourceGroupName, accountName, poolName, volumeName }, {}, undefined, options);
  }

  /** `GET .../volumes/{volumeName}/snapshots` — list snapshots of a volume. */
  snapshotsList(subscriptionId: string, resourceGroupName: string, accountName: string, poolName: string, volumeName: string, options: RequestOptions = {}): Promise<SnapshotsList> {
    return this.request<SnapshotsList>("GET", endpoint(19), { subscriptionId, resourceGroupName, accountName, poolName, volumeName }, {}, undefined, options);
  }

  /** `GET .../snapshots/{snapshotName}` — get one snapshot. */
  snapshotsGet(subscriptionId: string, resourceGroupName: string, accountName: string, poolName: string, volumeName: string, snapshotName: string, options: RequestOptions = {}): Promise<Snapshot> {
    return this.request<Snapshot>("GET", endpoint(20), { subscriptionId, resourceGroupName, accountName, poolName, volumeName, snapshotName }, {}, undefined, options);
  }

  /** `PUT .../snapshots/{snapshotName}` — create a snapshot. */
  snapshotsCreate(subscriptionId: string, resourceGroupName: string, accountName: string, poolName: string, volumeName: string, snapshotName: string, body: Snapshot, options: RequestOptions = {}): Promise<Snapshot> {
    return this.request<Snapshot>("PUT", endpoint(21), { subscriptionId, resourceGroupName, accountName, poolName, volumeName, snapshotName }, {}, body, options);
  }

  /** `PATCH .../snapshots/{snapshotName}` — patch a snapshot. */
  snapshotsUpdate(subscriptionId: string, resourceGroupName: string, accountName: string, poolName: string, volumeName: string, snapshotName: string, body: SnapshotPatch, options: RequestOptions = {}): Promise<Snapshot> {
    return this.request<Snapshot>("PATCH", endpoint(22), { subscriptionId, resourceGroupName, accountName, poolName, volumeName, snapshotName }, {}, body, options);
  }

  /** `DELETE .../snapshots/{snapshotName}` — delete a snapshot. */
  snapshotsDelete(subscriptionId: string, resourceGroupName: string, accountName: string, poolName: string, volumeName: string, snapshotName: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", endpoint(23), { subscriptionId, resourceGroupName, accountName, poolName, volumeName, snapshotName }, {}, undefined, options);
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, ParamValue>,
    query: Record<string, ParamValue | undefined>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
    const safeMethod = method.toUpperCase();
    if (!METHOD_RE.test(safeMethod)) {
      throw new SecurityError("Invalid HTTP method");
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          const name = sanitizeHeaderName(key);
          headers.set(name, sanitizeHeaderValue(name, value));
        }
        if (this.tokenProvider !== null) {
          const token = await this.authToken();
          headers.set("Authorization", sanitizeHeaderValue("Authorization", `Bearer ${token}`));
        }
        headers.set("Accept", "application/json");
        const payload = serializeBody(body);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, { method: safeMethod, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401) {
          this.invalidateToken();
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${safeMethod} ${pathTemplate}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || error instanceof SecurityError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        const message = error instanceof Error ? redactSecrets(error.message) : "Request failed";
        throw new Error(message);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(redactSecrets(lastError.message));
    }
    throw new Error(`Request failed: ${safeMethod} ${pathTemplate}`);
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
