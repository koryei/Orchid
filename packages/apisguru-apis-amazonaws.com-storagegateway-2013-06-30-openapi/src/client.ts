/**
 * Zero-dependency TypeScript SDK for AWS Storage Gateway (2013-06-30).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. The service speaks the AWS JSON 1.1 protocol: every
 * operation is a `POST` to the service root `/#X-Amz-Target=...` selector with
 * an `X-Amz-Target` header naming the operation and a JSON request body.
 */

/** Loose JSON object shape used for free-form request payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Any JSON value. */
export type JsonValue = string | number | boolean | null | JsonObject | JsonValue[];

/** One entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Optional pagination parameters accepted by pageable operations. */
export interface PageQuery {
  readonly Limit?: number;
  readonly Marker?: string;
}

/** Options accepted by every SDK call. */
export interface RequestOptions {
  readonly headers?: Record<string, string>;
  readonly signal?: AbortSignal;
  readonly query?: Record<string, string | number | undefined>;
}

/** Configuration for {@link StorageGatewayClient}. */
export interface StorageGatewayClientConfig {
  readonly baseUrl?: string;
  readonly region?: string;
  readonly headers?: Record<string, string>;
  readonly fetch?: typeof globalThis.fetch;
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class StorageGatewayApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "StorageGatewayApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

/** Default AWS region used when none is configured. */
export const DEFAULT_REGION = "us-east-1";
/** Default service endpoint for the configured region. */
export const DEFAULT_BASE_URL = `https://storagegateway.${DEFAULT_REGION}.amazonaws.com`;
/** `X-Amz-Target` prefix shared by every operation of this service. */
export const SERVICE_TARGET_PREFIX = "StorageGateway_20130630";
/** JSON protocol content type of the service. */
export const CONTENT_TYPE = "application/x-amz-json-1.1";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/**
 * Inserts query parameters before the `#fragment` of `path` so pagination
 * parameters stay on the wire without disturbing the operation selector.
 */
export function appendQuery(
  path: string,
  params: Record<string, string | number | undefined>
): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    entries.push([key, String(value)]);
  }
  if (entries.length === 0) {
    return path;
  }
  const qs = new URLSearchParams(entries).toString();
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const separator = head.includes("?") ? "&" : "?";
  return `${head}${separator}${qs}${tail}`;
}

/** Path of one operation, including its `X-Amz-Target` selector. */
export function operationPath(operationId: OperationId): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
}

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "ActivateGateway",
  "AddCache",
  "AddTagsToResource",
  "AddUploadBuffer",
  "AddWorkingStorage",
  "AssignTapePool",
  "AssociateFileSystem",
  "AttachVolume",
  "CancelArchival",
  "CancelRetrieval",
  "CreateCachediSCSIVolume",
  "CreateNFSFileShare",
  "CreateSMBFileShare",
  "CreateSnapshot",
  "CreateSnapshotFromVolumeRecoveryPoint",
  "CreateStorediSCSIVolume",
  "CreateTapePool",
  "CreateTapeWithBarcode",
  "CreateTapes",
  "DeleteAutomaticTapeCreationPolicy",
  "DeleteBandwidthRateLimit",
  "DeleteChapCredentials",
  "DeleteFileShare",
  "DeleteGateway",
  "DeleteSnapshotSchedule",
  "DeleteTape",
  "DeleteTapeArchive",
  "DeleteTapePool",
  "DeleteVolume",
  "DescribeAvailabilityMonitorTest",
  "DescribeBandwidthRateLimit",
  "DescribeBandwidthRateLimitSchedule",
  "DescribeCache",
  "DescribeCachediSCSIVolumes",
  "DescribeChapCredentials",
  "DescribeFileSystemAssociations",
  "DescribeGatewayInformation",
  "DescribeMaintenanceStartTime",
  "DescribeNFSFileShares",
  "DescribeSMBFileShares",
  "DescribeSMBSettings",
  "DescribeSnapshotSchedule",
  "DescribeStorediSCSIVolumes",
  "DescribeTapeArchives",
  "DescribeTapeRecoveryPoints",
  "DescribeTapes",
  "DescribeUploadBuffer",
  "DescribeVTLDevices",
  "DescribeWorkingStorage",
  "DetachVolume",
  "DisableGateway",
  "DisassociateFileSystem",
  "JoinDomain",
  "ListAutomaticTapeCreationPolicies",
  "ListFileShares",
  "ListFileSystemAssociations",
  "ListGateways",
  "ListLocalDisks",
  "ListTagsForResource",
  "ListTapePools",
  "ListTapes",
  "ListVolumeInitiators",
  "ListVolumeRecoveryPoints",
  "ListVolumes",
  "NotifyWhenUploaded",
  "RefreshCache",
  "RemoveTagsFromResource",
  "ResetCache",
  "RetrieveTapeArchive",
  "RetrieveTapeRecoveryPoint",
  "SetLocalConsolePassword",
  "SetSMBGuestPassword",
  "ShutdownGateway",
  "StartAvailabilityMonitorTest",
  "StartGateway",
  "UpdateAutomaticTapeCreationPolicy",
  "UpdateBandwidthRateLimit",
  "UpdateBandwidthRateLimitSchedule",
  "UpdateChapCredentials",
  "UpdateFileSystemAssociation",
  "UpdateGatewayInformation",
  "UpdateGatewaySoftwareNow",
  "UpdateMaintenanceStartTime",
  "UpdateNFSFileShare",
  "UpdateSMBFileShare",
  "UpdateSMBFileShareVisibility",
  "UpdateSMBLocalGroups",
  "UpdateSMBSecurityStrategy",
  "UpdateSnapshotSchedule",
  "UpdateVTLDeviceType",
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Operations that accept `Limit` and `Marker` pagination parameters. */
export const PAGINATED_OPERATIONS: ReadonlySet<OperationId> = new Set<OperationId>([
  "DescribeTapeArchives",
  "DescribeTapeRecoveryPoints",
  "DescribeTapes",
  "DescribeVTLDevices",
  "ListFileShares",
  "ListFileSystemAssociations",
  "ListGateways",
  "ListTagsForResource",
  "ListTapePools",
  "ListTapes",
  "ListVolumes",
]);

/** Every `(method, path)` pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: operationPath(operationId),
  operationId,
}));

/** Callable signature of one operation method. */
export type OperationCall = (body?: JsonObject, options?: RequestOptions) => Promise<JsonObject>;

/** All operation methods, keyed by operation ID. */
export type OperationMethods = { readonly [K in OperationId]: OperationCall };

function parseBody(text: string): unknown {
  if (text.trim().length === 0) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function errorCode(body: unknown): string | undefined {
  if (body !== null && typeof body === "object" && "__type" in body) {
    const raw = (body as Record<string, unknown>)["__type"];
    if (typeof raw === "string") {
      const at = raw.indexOf("#");
      return at < 0 ? raw : raw.slice(at + 1);
    }
  }
  return undefined;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for AWS Storage Gateway.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place; each operation is a thin, typed wrapper.
 */
export class StorageGatewayClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  /** One typed method per OpenAPI operation. */
  readonly operations: OperationMethods;

  constructor(config: StorageGatewayClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://storagegateway.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": CONTENT_TYPE,
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    const operations = {} as { -readonly [K in OperationId]: OperationCall };
    for (const id of OPERATION_IDS) {
      operations[id] = (body, options) => this.invoke<JsonObject>(id, body, options);
    }
    this.operations = operations;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /**
   * Invokes one operation by ID.
   *
   * @param operationId Operation selector sent in `X-Amz-Target`.
   * @param body JSON request payload of the operation.
   * @param options Extra headers, pagination query parameters and abort signal.
   */
  async invoke<T = JsonObject>(
    operationId: OperationId,
    body?: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    const path = appendQuery(operationPath(operationId), options?.query ?? {});
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        if (external.aborted) {
          controller.abort();
        }
        external.addEventListener("abort", onAbort);
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${SERVICE_TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (external?.aborted !== true && RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new StorageGatewayApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof StorageGatewayApiError || external?.aborted === true) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: StorageGatewayClientConfig = {}): StorageGatewayClient {
  return new StorageGatewayClient(config);
}
