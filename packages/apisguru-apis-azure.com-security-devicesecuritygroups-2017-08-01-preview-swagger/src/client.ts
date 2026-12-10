/**
 * Zero-dependency TypeScript SDK for the Azure Security Center device security
 * groups resource provider
 * (`apisguru-apis-azure.com-security-devicesecuritygroups-2017-08-01-preview-swagger`).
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

/** A custom alert rule shared by every rule flavour. */
export interface CustomAlertRule {
  readonly description?: string;
  readonly displayName?: string;
  readonly isEnabled: boolean;
  readonly ruleType: string;
}

/** The value type carried by a list based custom alert rule. */
export type ListCustomAlertRuleValueType = "IpCidr" | "String";

/** A list custom alert rule base shape. */
export interface ListCustomAlertRule extends CustomAlertRule {
  readonly valueType?: ListCustomAlertRuleValueType;
}

/** The allow-list rule type discriminator. */
export type AllowlistRuleType = "ConnectionToIpNotAllowed" | "LocalUserNotAllowed" | "ProcessNotAllowed";

/** A custom alert rule that checks if a value is allowed. */
export interface AllowlistCustomAlertRule extends ListCustomAlertRule {
  readonly allowlistValues: readonly string[];
  readonly ruleType: AllowlistRuleType | string;
}

/** A custom alert rule that checks if a value is denied. */
export interface DenylistCustomAlertRule extends ListCustomAlertRule {
  readonly denylistValues: readonly string[];
}

/** A custom alert rule that checks a value against a numeric range. */
export interface ThresholdCustomAlertRule extends CustomAlertRule {
  readonly maxThreshold: number;
  readonly minThreshold: number;
}

/** The rule type discriminator of a time-window custom alert rule. */
export type TimeWindowRuleType =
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

/** A custom alert rule that checks activity counts inside a time window. */
export interface TimeWindowCustomAlertRule extends ThresholdCustomAlertRule {
  readonly ruleType: TimeWindowRuleType | string;
  readonly timeWindowSize: string;
}

/** Properties of a device security group. */
export interface DeviceSecurityGroupProperties {
  readonly allowlistRules?: readonly AllowlistCustomAlertRule[];
  readonly denylistRules?: readonly DenylistCustomAlertRule[];
  readonly thresholdRules?: readonly ThresholdCustomAlertRule[];
  readonly timeWindowRules?: readonly TimeWindowCustomAlertRule[];
}

/** The device security group resource. */
export interface DeviceSecurityGroup {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: DeviceSecurityGroupProperties;
}

/** List of device security groups. */
export interface DeviceSecurityGroupList {
  readonly nextLink?: string;
  readonly value?: readonly DeviceSecurityGroup[];
}

/** Error details of a failed Azure Resource Manager call. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
}

/** Error response structure returned by the provider. */
export interface ErrorResponse {
  readonly error?: ErrorDetails;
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

/** Options accepted by `DeviceSecurityGroups_List`. */
export interface ListParams {
  /** ARM resource id of the IoT hub the security groups belong to. */
  resourceId: string;
  apiVersion?: string;
}

/** Options accepted by the per-group operations. */
export interface GroupParams extends ListParams {
  /** Name of the device security group (case insensitive). */
  deviceSecurityGroupName: string;
}

/** Options accepted by `DeviceSecurityGroups_CreateOrUpdate`. */
export interface CreateOrUpdateParams extends GroupParams {
  /** Security group object sent as the request body. */
  body: DeviceSecurityGroup;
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
const DEFAULT_API_VERSION = "2017-08-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PROVIDER_SUFFIX = "/providers/Microsoft.Security/deviceSecurityGroups";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Normalize an ARM resource id: keep its `/` separators, drop duplicate and
 * edge slashes, and reject empty, traversal, query and fragment segments.
 */
function normalizeResourceId(resourceId: string): string {
  if (resourceId.trim().length === 0) {
    throw new Error("Missing required path parameter: resourceId");
  }
  if (/[?#\\]/.test(resourceId) || /[\r\n]/.test(resourceId)) {
    throw new Error("Invalid characters in resourceId");
  }
  const segments = resourceId.split("/").filter((segment) => segment.length > 0);
  if (segments.length === 0) {
    throw new Error("Missing required path parameter: resourceId");
  }
  for (const segment of segments) {
    if (segment === "." || segment === "..") {
      throw new Error("Path traversal segment rejected in resourceId");
    }
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
}

function encodeSegment(value: string, label: string): string {
  if (value.trim().length === 0) {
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
 * Typed client for the Azure Security Center device security groups provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const groups = await client.deviceSecurityGroupsList({ resourceId: iotHubId });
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

  /** `GET /{resourceId}/providers/Microsoft.Security/deviceSecurityGroups` — list device security groups. */
  async deviceSecurityGroupsList(
    params: ListParams,
    options: RequestOptions = {}
  ): Promise<DeviceSecurityGroupList> {
    return this.request<DeviceSecurityGroupList>(
      "GET",
      this.collectionPath(params.resourceId),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../deviceSecurityGroups/{deviceSecurityGroupName}` — get one device security group. */
  async deviceSecurityGroupsGet(
    params: GroupParams,
    options: RequestOptions = {}
  ): Promise<DeviceSecurityGroup> {
    return this.request<DeviceSecurityGroup>(
      "GET",
      this.groupPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../deviceSecurityGroups/{deviceSecurityGroupName}` — create or update a device security group. */
  async deviceSecurityGroupsCreateOrUpdate(
    params: CreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<DeviceSecurityGroup> {
    return this.request<DeviceSecurityGroup>(
      "PUT",
      this.groupPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../deviceSecurityGroups/{deviceSecurityGroupName}` — delete a device security group. */
  async deviceSecurityGroupsDelete(
    params: GroupParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.groupPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private collectionPath(resourceId: string): string {
    return `/${normalizeResourceId(resourceId)}${PROVIDER_SUFFIX}`;
  }

  private groupPath(params: GroupParams): string {
    return `${this.collectionPath(params.resourceId)}/${encodeSegment(
      params.deviceSecurityGroupName,
      "deviceSecurityGroupName"
    )}`;
  }

  private async request<T>(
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
