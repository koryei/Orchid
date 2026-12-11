/**
 * Zero-dependency TypeScript SDK for the AWS License Manager API (2018-08-01).
 *
 * The service speaks the AWS JSON 1.1 protocol: every operation is a `POST` to
 * `/` with the operation name carried in the `X-Amz-Target` header. Only Web
 * Standards are used (`fetch`, `URL`, `Headers`, `AbortController`), and every
 * operation maps to exactly one entry of {@link SDK_ENDPOINTS}, mirroring
 * `specs/valid/apisguru-apis-amazonaws.com-license-manager-2018-08-01-openapi.json`.
 */
import { resolveSameOrigin } from "./url";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link LicenseManagerClient}. */
export interface LicenseManagerClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class LicenseManagerApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "LicenseManagerApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://license-manager.${DEFAULT_REGION}.amazonaws.com`;
export const TARGET_PREFIX = "AWSLicenseManager.";

/** Every operation declared by the OpenAPI document, in document order. */
export const OPERATION_IDS = [
  "AcceptGrant",
  "CheckInLicense",
  "CheckoutBorrowLicense",
  "CheckoutLicense",
  "CreateGrant",
  "CreateGrantVersion",
  "CreateLicense",
  "CreateLicenseConfiguration",
  "CreateLicenseConversionTaskForResource",
  "CreateLicenseManagerReportGenerator",
  "CreateLicenseVersion",
  "CreateToken",
  "DeleteGrant",
  "DeleteLicense",
  "DeleteLicenseConfiguration",
  "DeleteLicenseManagerReportGenerator",
  "DeleteToken",
  "ExtendLicenseConsumption",
  "GetAccessToken",
  "GetGrant",
  "GetLicense",
  "GetLicenseConfiguration",
  "GetLicenseConversionTask",
  "GetLicenseManagerReportGenerator",
  "GetLicenseUsage",
  "GetServiceSettings",
  "ListAssociationsForLicenseConfiguration",
  "ListDistributedGrants",
  "ListFailuresForLicenseConfigurationOperations",
  "ListLicenseConfigurations",
  "ListLicenseConversionTasks",
  "ListLicenseManagerReportGenerators",
  "ListLicenseSpecificationsForResource",
  "ListLicenseVersions",
  "ListLicenses",
  "ListReceivedGrants",
  "ListReceivedGrantsForOrganization",
  "ListReceivedLicenses",
  "ListReceivedLicensesForOrganization",
  "ListResourceInventory",
  "ListTagsForResource",
  "ListTokens",
  "ListUsageForLicenseConfiguration",
  "RejectGrant",
  "TagResource",
  "UntagResource",
  "UpdateLicenseConfiguration",
  "UpdateLicenseManagerReportGenerator",
  "UpdateLicenseSpecificationsForResource",
  "UpdateServiceSettings",
] as const;

/** Union of every operation name exposed by this SDK. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** The OpenAPI path template of an operation (the target lives in the fragment). */
export function endpointPath(operationId: string): string {
  return `/#X-Amz-Target=${TARGET_PREFIX}${operationId}`;
}

/** Every (method, path) pair exposed by this SDK, exactly as the OpenAPI spec declares them. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: endpointPath(operationId),
  operationId,
}));

/** Amazon Resource Name. */
export type Arn = string;
/** Unique, case-sensitive idempotency token. */
export type ClientToken = string;
/** Opaque pagination token. */
export type NextToken = string;
/** ISO-8601 timestamp. */
export type Iso8601DateTime = string;

/** License lifecycle status. */
export type LicenseStatus =
  | "AVAILABLE"
  | "PENDING_AVAILABLE"
  | "DEACTIVATED"
  | "SUSPENDED"
  | "EXPIRED"
  | "PENDING_DELETE"
  | "DELETED";

/** Grant lifecycle status. */
export type GrantStatus =
  | "PENDING_WORKFLOW"
  | "PENDING_ACCEPT"
  | "REJECTED"
  | "ACTIVE"
  | "FAILED_WORKFLOW"
  | "DELETED"
  | "PENDING_DELETE"
  | "DISABLED"
  | "WORKFLOW_COMPLETED";

/** Dimension used to track a license inventory. */
export type LicenseCountingType = "vCPU" | "Instance" | "Core" | "Socket";

/** Checkout mode for a license. */
export type CheckoutType = "PROVISIONAL" | "PERPETUAL";

/** Resource type tracked by License Manager. */
export type ResourceType =
  | "EC2_INSTANCE"
  | "EC2_HOST"
  | "EC2_AMI"
  | "RDS"
  | "SYSTEMS_MANAGER_MANAGED_INSTANCE";

/** A key/value tag. */
export interface Tag {
  Key?: string;
  Value?: string;
}

/** A key/value metadata pair. */
export interface Metadata {
  Name?: string;
  Value?: string;
}

/** A filter name/value pair. */
export interface Filter {
  Name?: string;
  Values?: string[];
}

/** An inventory filter. */
export interface InventoryFilter {
  Name: string;
  Condition: "EQUALS" | "NOT_EQUALS" | "BEGINS_WITH" | "CONTAINS";
  Value?: string;
}

/** Entitlement declared on a license. */
export interface Entitlement {
  Name: string;
  Unit: string;
  Value?: string;
  MaxCount?: number;
  Overage?: boolean;
  AllowCheckIn?: boolean;
}

/** Entitlement data used when checking out a license. */
export interface EntitlementData {
  Name: string;
  Unit: string;
  Value?: string;
}

/** Entitlement usage reported for a license. */
export interface EntitlementUsage {
  Name: string;
  ConsumedValue: string;
  Unit: string;
  MaxCount?: string;
}

/** How a license may be consumed. */
export interface ConsumptionConfiguration {
  RenewType?: "None" | "Weekly" | "Monthly";
  ProvisionalConfiguration?: { MaxTimeToLiveInMinutes: number };
  BorrowConfiguration?: { AllowEarlyCheckIn: boolean; MaxTimeToLiveInMinutes: number };
}

/** Issuer of a license. */
export interface Issuer {
  Name: string;
  SignKey?: string;
}

/** Validity window of a license. */
export interface DatetimeRange {
  Begin: Iso8601DateTime;
  End?: Iso8601DateTime;
}

/** Options attached to a grant. */
export interface Options {
  ActivationOverrideBehavior?: "DISTRIBUTED_GRANTS_ONLY" | "ALL_GRANTS_PERMITTED_BY_ISSUER";
}

/** Organizations integration settings. */
export interface OrganizationConfiguration {
  EnableIntegration: boolean;
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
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

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/**
 * Client for the AWS License Manager API.
 *
 * Transport concerns (target header, timeouts, abort signals, retry with
 * backoff) live in {@link LicenseManagerClient.request} so each operation
 * method stays a thin, typed wrapper.
 */
export class LicenseManagerClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: LicenseManagerClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://license-manager.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/x-amz-json-1.1",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a spec path (fragment included) against the configured base URL. */
  buildUrl(path: string): string {
    const hashAt = path.indexOf("#");
    const requestPath = hashAt < 0 ? path : path.slice(0, hashAt);
    const relative = requestPath.startsWith("/") ? requestPath : `/${requestPath}`;
    if (relative.startsWith("//") || relative.includes("\\")) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    return resolveSameOrigin(this.baseUrl, relative);
  }

  /**
   * Invokes one AWS JSON 1.1 operation: `POST /` with `X-Amz-Target`.
   *
   * Retries retryable statuses honouring `Retry-After`, aborts on timeout or
   * an external signal, and throws {@link LicenseManagerApiError} otherwise.
   */
  async request<T>(operationId: string, body: JsonObject = {}, options?: RequestOptions): Promise<T> {
    const url = this.buildUrl(endpointPath(operationId));
    const payload = JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${TARGET_PREFIX}${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new LicenseManagerApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof LicenseManagerApiError) {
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

  /** Accepts the specified grant. */
  acceptGrant(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("AcceptGrant", body, options);
  }

  /** Checks in the specified license. */
  checkInLicense(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("CheckInLicense", body, options);
  }

  /** Checks out the specified license for offline use. */
  checkoutBorrowLicense(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("CheckoutBorrowLicense", body, options);
  }

  /** Checks out the specified license. */
  checkoutLicense(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("CheckoutLicense", body, options);
  }

  /** Creates a grant for the specified license. */
  createGrant(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("CreateGrant", body, options);
  }

  /** Creates a new version of the specified grant. */
  createGrantVersion(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("CreateGrantVersion", body, options);
  }

  /** Creates a license. */
  createLicense(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("CreateLicense", body, options);
  }

  /** Creates a license configuration. */
  createLicenseConfiguration(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("CreateLicenseConfiguration", body, options);
  }

  /** Creates a new license conversion task. */
  createLicenseConversionTaskForResource(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("CreateLicenseConversionTaskForResource", body, options);
  }

  /** Creates a report generator. */
  createLicenseManagerReportGenerator(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("CreateLicenseManagerReportGenerator", body, options);
  }

  /** Creates a new version of the specified license. */
  createLicenseVersion(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("CreateLicenseVersion", body, options);
  }

  /** Creates a long-lived token. */
  createToken(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("CreateToken", body, options);
  }

  /** Deletes the specified grant. */
  deleteGrant(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("DeleteGrant", body, options);
  }

  /** Deletes the specified license. */
  deleteLicense(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("DeleteLicense", body, options);
  }

  /** Deletes the specified license configuration. */
  deleteLicenseConfiguration(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("DeleteLicenseConfiguration", body, options);
  }

  /** Deletes the specified report generator. */
  deleteLicenseManagerReportGenerator(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("DeleteLicenseManagerReportGenerator", body, options);
  }

  /** Deletes the specified token. */
  deleteToken(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("DeleteToken", body, options);
  }

  /** Extends the expiration date for license consumption. */
  extendLicenseConsumption(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("ExtendLicenseConsumption", body, options);
  }

  /** Gets a temporary access token to use with AssumeRoleWithWebIdentity. */
  getAccessToken(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GetAccessToken", body, options);
  }

  /** Gets detailed information about the specified grant. */
  getGrant(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GetGrant", body, options);
  }

  /** Gets detailed information about the specified license. */
  getLicense(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GetLicense", body, options);
  }

  /** Gets detailed information about the specified license configuration. */
  getLicenseConfiguration(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GetLicenseConfiguration", body, options);
  }

  /** Gets information about the specified license type conversion task. */
  getLicenseConversionTask(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GetLicenseConversionTask", body, options);
  }

  /** Gets information about the specified report generator. */
  getLicenseManagerReportGenerator(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GetLicenseManagerReportGenerator", body, options);
  }

  /** Gets detailed information about the usage of the specified license. */
  getLicenseUsage(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GetLicenseUsage", body, options);
  }

  /** Gets the License Manager settings for the current Region. */
  getServiceSettings(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GetServiceSettings", body, options);
  }

  /** Lists the resource associations for the specified license configuration. */
  listAssociationsForLicenseConfiguration(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("ListAssociationsForLicenseConfiguration", body, options);
  }

  /** Lists the grants distributed for the specified license. */
  listDistributedGrants(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("ListDistributedGrants", body, options);
  }

  /** Lists the license configuration operations that failed. */
  listFailuresForLicenseConfigurationOperations(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("ListFailuresForLicenseConfigurationOperations", body, options);
  }

  /** Lists the license configurations for your account. */
  listLicenseConfigurations(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("ListLicenseConfigurations", body, options);
  }

  /** Lists the license type conversion tasks for your account. */
  listLicenseConversionTasks(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("ListLicenseConversionTasks", body, options);
  }

  /** Lists the report generators for your account. */
  listLicenseManagerReportGenerators(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("ListLicenseManagerReportGenerators", body, options);
  }

  /** Describes the license configurations for the specified resource. */
  listLicenseSpecificationsForResource(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("ListLicenseSpecificationsForResource", body, options);
  }

  /** Lists all versions of the specified license. */
  listLicenseVersions(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("ListLicenseVersions", body, options);
  }

  /** Lists the licenses for your account. */
  listLicenses(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("ListLicenses", body, options);
  }

  /** Lists grants that are received. */
  listReceivedGrants(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("ListReceivedGrants", body, options);
  }

  /** Lists the grants received for all accounts in the organization. */
  listReceivedGrantsForOrganization(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("ListReceivedGrantsForOrganization", body, options);
  }

  /** Lists received licenses. */
  listReceivedLicenses(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("ListReceivedLicenses", body, options);
  }

  /** Lists the licenses received for all accounts in the organization. */
  listReceivedLicensesForOrganization(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("ListReceivedLicensesForOrganization", body, options);
  }

  /** Lists resources managed using Systems Manager inventory. */
  listResourceInventory(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("ListResourceInventory", body, options);
  }

  /** Lists the tags for the specified license configuration. */
  listTagsForResource(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("ListTagsForResource", body, options);
  }

  /** Lists your tokens. */
  listTokens(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("ListTokens", body, options);
  }

  /** Lists all license usage records for a license configuration. */
  listUsageForLicenseConfiguration(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("ListUsageForLicenseConfiguration", body, options);
  }

  /** Rejects the specified grant. */
  rejectGrant(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("RejectGrant", body, options);
  }

  /** Adds the specified tags to the specified license configuration. */
  tagResource(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("TagResource", body, options);
  }

  /** Removes the specified tags from the specified license configuration. */
  untagResource(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("UntagResource", body, options);
  }

  /** Modifies the attributes of an existing license configuration. */
  updateLicenseConfiguration(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("UpdateLicenseConfiguration", body, options);
  }

  /** Updates a report generator. */
  updateLicenseManagerReportGenerator(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("UpdateLicenseManagerReportGenerator", body, options);
  }

  /** Adds or removes license configurations for a resource. */
  updateLicenseSpecificationsForResource(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("UpdateLicenseSpecificationsForResource", body, options);
  }

  /** Updates License Manager settings for the current Region. */
  updateServiceSettings(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("UpdateServiceSettings", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: LicenseManagerClientConfig = {}): LicenseManagerClient {
  return new LicenseManagerClient(config);
}
