/**
 * Zero-dependency TypeScript SDK for the Azure Security Center device security
 * groups API (`apisguru-apis-azure.com-security-devicesecuritygroups-2019-08-01-swagger`).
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
    path: "/{resourceId}/providers/Microsoft.Security/deviceSecurityGroups",
    operationId: "DeviceSecurityGroups_List",
  },
  {
    method: "DELETE",
    path: "/{resourceId}/providers/Microsoft.Security/deviceSecurityGroups/{deviceSecurityGroupName}",
    operationId: "DeviceSecurityGroups_Delete",
  },
  {
    method: "GET",
    path: "/{resourceId}/providers/Microsoft.Security/deviceSecurityGroups/{deviceSecurityGroupName}",
    operationId: "DeviceSecurityGroups_Get",
  },
  {
    method: "PUT",
    path: "/{resourceId}/providers/Microsoft.Security/deviceSecurityGroups/{deviceSecurityGroupName}",
    operationId: "DeviceSecurityGroups_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Rule type of a time-window custom alert rule. */
export type ThresholdRuleType =
  | "ActiveConnectionsNotInAllowedRange"
  | "AmqpC2DMessagesNotInAllowedRange"
  | "MqttC2DMessagesNotInAllowedRange"
  | "HttpC2DMessagesNotInAllowedRange"
  | "AmqpC2DRejectedMessagesNotInAllowedRange"
  | "MqttC2DRejectedMessagesNotInAllowedRange"
  | "HttpC2DRejectedMessagesNotInAllowedRange"
  | "AmqpD2CMessagesNotInAllowedRange"
  | "MqttD2CMessagesNotInAllowedRange"
  | "HttpD2CMessagesNotInAllowedRange"
  | "DirectMethodInvokesNotInAllowedRange"
  | "FailedLocalLoginsNotInAllowedRange"
  | "FileUploadsNotInAllowedRange"
  | "QueuePurgesNotInAllowedRange"
  | "TwinUpdatesNotInAllowedRange"
  | "UnauthorizedOperationsNotInAllowedRange";

/** Rule type of an allow-list custom alert rule. */
export type AllowListRuleType = "ConnectionToIpNotAllowed" | "LocalUserNotAllowed" | "ProcessNotAllowed";

/** Value type of the items in a list custom alert rule. */
export type ListValueType = "IpCidr" | "String";

/** A custom alert rule. */
export interface CustomAlertRule {
  description?: string;
  displayName?: string;
  isEnabled: boolean;
  ruleType: string;
}

/** A list custom alert rule. */
export interface ListCustomAlertRule extends CustomAlertRule {
  valueType?: ListValueType;
}

/** A custom alert rule that checks if a value is allowed. */
export interface AllowlistCustomAlertRule extends ListCustomAlertRule {
  allowlistValues: string[];
  ruleType: AllowListRuleType;
}

/** A custom alert rule that checks if a value is denied. */
export interface DenylistCustomAlertRule extends ListCustomAlertRule {
  denylistValues: string[];
}

/** A custom alert rule checking a numeric threshold range. */
export interface ThresholdCustomAlertRule extends CustomAlertRule {
  maxThreshold: number;
  minThreshold: number;
}

/** A custom alert rule checking activity counts inside a time window. */
export interface TimeWindowCustomAlertRule extends ThresholdCustomAlertRule {
  ruleType: ThresholdRuleType;
  timeWindowSize: string;
}

/** Properties of a device security group. */
export interface DeviceSecurityGroupProperties {
  allowlistRules?: AllowlistCustomAlertRule[];
  denylistRules?: DenylistCustomAlertRule[];
  thresholdRules?: ThresholdCustomAlertRule[];
  timeWindowRules?: TimeWindowCustomAlertRule[];
}

/** The device security group resource. */
export interface DeviceSecurityGroup {
  id?: string;
  name?: string;
  type?: string;
  properties?: DeviceSecurityGroupProperties;
}

/** List of device security groups. */
export interface DeviceSecurityGroupList {
  nextLink?: string;
  value?: DeviceSecurityGroup[];
}

/** Error details returned by the ARM resource provider. */
export interface ErrorDetails {
  code?: string;
  message?: string;
}

/** Error response structure. */
export interface ErrorResponse {
  error?: ErrorDetails;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2019-08-01`. */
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
const DEFAULT_API_VERSION = "2019-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (raw.includes("..") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function encodeResourceId(value: string): string {
  return value
    .split("/")
    .filter((segment) => segment.length > 0)
    .map((segment) => encodeSegment(segment))
    .join("/");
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
 * Typed client for the Azure Security Center device security groups API.
 *
 * @example
 * const client = new OrchidClient();
 * const groups = await client.listDeviceSecurityGroups(
 *   "subscriptions/20ff7fc3-e762-44dd-bd96-b71116dcdc23/resourceGroups/SampleRG/providers/Microsoft.Devices/iotHubs/sampleiothub"
 * );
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
    const base = this.baseUrl.replace(/\/+$/, "");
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

  private collectionPath(resourceId: string): string {
    return `/${encodeResourceId(resourceId)}/providers/Microsoft.Security/deviceSecurityGroups`;
  }

  private itemPath(resourceId: string, deviceSecurityGroupName: string): string {
    return `${this.collectionPath(resourceId)}/${encodeSegment(deviceSecurityGroupName)}`;
  }

  /**
   * `GET /{resourceId}/providers/Microsoft.Security/deviceSecurityGroups`
   * List the device security groups of an IoT Hub resource.
   */
  async listDeviceSecurityGroups(resourceId: string, options: RequestOptions = {}): Promise<DeviceSecurityGroupList> {
    return this.request<DeviceSecurityGroupList>("GET", this.collectionPath(resourceId), {}, undefined, options);
  }

  /**
   * `DELETE /{resourceId}/providers/Microsoft.Security/deviceSecurityGroups/{deviceSecurityGroupName}`
   * Delete a device security group.
   */
  async deleteDeviceSecurityGroup(
    resourceId: string,
    deviceSecurityGroupName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.itemPath(resourceId, deviceSecurityGroupName),
      {},
      undefined,
      options
    );
  }

  /**
   * `GET /{resourceId}/providers/Microsoft.Security/deviceSecurityGroups/{deviceSecurityGroupName}`
   * Get a device security group.
   */
  async getDeviceSecurityGroup(
    resourceId: string,
    deviceSecurityGroupName: string,
    options: RequestOptions = {}
  ): Promise<DeviceSecurityGroup> {
    return this.request<DeviceSecurityGroup>(
      "GET",
      this.itemPath(resourceId, deviceSecurityGroupName),
      {},
      undefined,
      options
    );
  }

  /**
   * `PUT /{resourceId}/providers/Microsoft.Security/deviceSecurityGroups/{deviceSecurityGroupName}`
   * Create or update a device security group.
   */
  async createOrUpdateDeviceSecurityGroup(
    resourceId: string,
    deviceSecurityGroupName: string,
    body: DeviceSecurityGroup,
    options: RequestOptions = {}
  ): Promise<DeviceSecurityGroup> {
    return this.request<DeviceSecurityGroup>(
      "PUT",
      this.itemPath(resourceId, deviceSecurityGroupName),
      {},
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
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
