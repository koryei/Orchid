/**
 * Zero-dependency TypeScript SDK for the Azure SQL capabilities REST API
 * (Microsoft.Sql 2018-06-01-preview). Uses only Web Standards:
 * fetch, URL, Headers and AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type CapabilityStatus = "Visible" | "Available" | "Default" | "Disabled";

export type MaxSizeUnit = "Megabytes" | "Gigabytes" | "Terabytes" | "Petabytes";

export type LogSizeUnit = MaxSizeUnit | "Percent";

export type PerformanceLevelUnit = "DTU" | "VCores";

export interface MaxSizeCapability {
  limit?: number;
  unit?: MaxSizeUnit;
}

export interface LogSizeCapability {
  limit?: number;
  unit?: LogSizeUnit;
}

export interface MaxSizeRangeCapability {
  logSize?: LogSizeCapability;
  maxValue?: MaxSizeCapability;
  minValue?: MaxSizeCapability;
  reason?: string;
  scaleSize?: MaxSizeCapability;
  status?: CapabilityStatus;
}

export interface PerformanceLevelCapability {
  unit?: PerformanceLevelUnit;
  value?: number;
}

export interface LicenseTypeCapability {
  name?: string;
  reason?: string;
  status?: CapabilityStatus;
}

export interface MinCapacityCapability {
  reason?: string;
  status?: CapabilityStatus;
  value?: number;
}

export interface AutoPauseDelayTimeRange {
  default?: number;
  doNotPauseValue?: number;
  maxValue?: number;
  minValue?: number;
  stepSize?: number;
  unit?: "Minutes";
}

export interface ReadScaleCapability {
  maxNumberOfReplicas?: number;
  reason?: string;
  status?: CapabilityStatus;
}

export interface Sku {
  capacity?: number;
  family?: string;
  name: string;
  size?: string;
  tier?: string;
}

export interface StorageCapability {
  reason?: string;
  status?: CapabilityStatus;
  storageAccountType?: "GRS" | "LRS" | "ZRS";
}

export interface ServiceObjectiveCapability {
  computeModel?: string;
  id?: string;
  includedMaxSize?: MaxSizeCapability;
  name?: string;
  performanceLevel?: PerformanceLevelCapability;
  reason?: string;
  sku?: Sku;
  status?: CapabilityStatus;
  supportedAutoPauseDelay?: AutoPauseDelayTimeRange;
  supportedLicenseTypes?: LicenseTypeCapability[];
  supportedMaxSizes?: MaxSizeRangeCapability[];
  supportedMinCapacities?: MinCapacityCapability[];
  zoneRedundant?: boolean;
}

export interface EditionCapability {
  name?: string;
  readScale?: ReadScaleCapability;
  reason?: string;
  status?: CapabilityStatus;
  supportedServiceLevelObjectives?: ServiceObjectiveCapability[];
  supportedStorageCapabilities?: StorageCapability[];
  zoneRedundant?: boolean;
}

export interface ElasticPoolPerDatabaseMinPerformanceLevelCapability {
  limit?: number;
  reason?: string;
  status?: CapabilityStatus;
  unit?: PerformanceLevelUnit;
}

export interface ElasticPoolPerDatabaseMaxPerformanceLevelCapability {
  limit?: number;
  reason?: string;
  status?: CapabilityStatus;
  supportedPerDatabaseMinPerformanceLevels?: ElasticPoolPerDatabaseMinPerformanceLevelCapability[];
  unit?: PerformanceLevelUnit;
}

export interface ElasticPoolPerformanceLevelCapability {
  includedMaxSize?: MaxSizeCapability;
  maxDatabaseCount?: number;
  performanceLevel?: PerformanceLevelCapability;
  reason?: string;
  sku?: Sku;
  status?: CapabilityStatus;
  supportedLicenseTypes?: LicenseTypeCapability[];
  supportedMaxSizes?: MaxSizeRangeCapability[];
  supportedPerDatabaseMaxPerformanceLevels?: ElasticPoolPerDatabaseMaxPerformanceLevelCapability[];
  supportedPerDatabaseMaxSizes?: MaxSizeRangeCapability[];
  zoneRedundant?: boolean;
}

export interface ElasticPoolEditionCapability {
  name?: string;
  reason?: string;
  status?: CapabilityStatus;
  supportedElasticPoolPerformanceLevels?: ElasticPoolPerformanceLevelCapability[];
  zoneRedundant?: boolean;
}

export interface InstancePoolVcoresCapability {
  name?: string;
  reason?: string;
  status?: CapabilityStatus;
  storageLimit?: MaxSizeCapability;
  value?: number;
}

export interface InstancePoolFamilyCapability {
  name?: string;
  reason?: string;
  status?: CapabilityStatus;
  supportedLicenseTypes?: LicenseTypeCapability[];
  supportedVcoresValues?: InstancePoolVcoresCapability[];
}

export interface InstancePoolEditionCapability {
  name?: string;
  reason?: string;
  status?: CapabilityStatus;
  supportedFamilies?: InstancePoolFamilyCapability[];
}

export interface ManagedInstanceVcoresCapability {
  includedMaxSize?: MaxSizeCapability;
  instancePoolSupported?: boolean;
  name?: string;
  reason?: string;
  standaloneSupported?: boolean;
  status?: CapabilityStatus;
  supportedStorageSizes?: MaxSizeRangeCapability[];
  value?: number;
}

export interface ManagedInstanceFamilyCapability {
  name?: string;
  reason?: string;
  sku?: string;
  status?: CapabilityStatus;
  supportedLicenseTypes?: LicenseTypeCapability[];
  supportedVcoresValues?: ManagedInstanceVcoresCapability[];
}

export interface ManagedInstanceEditionCapability {
  name?: string;
  reason?: string;
  status?: CapabilityStatus;
  supportedFamilies?: ManagedInstanceFamilyCapability[];
}

export interface ManagedInstanceVersionCapability {
  name?: string;
  reason?: string;
  status?: CapabilityStatus;
  supportedEditions?: ManagedInstanceEditionCapability[];
  supportedInstancePoolEditions?: InstancePoolEditionCapability[];
}

export interface ServerVersionCapability {
  name?: string;
  reason?: string;
  status?: CapabilityStatus;
  supportedEditions?: EditionCapability[];
  supportedElasticPoolEditions?: ElasticPoolEditionCapability[];
}

export interface LocationCapabilities {
  name?: string;
  reason?: string;
  status?: CapabilityStatus;
  supportedManagedInstanceVersions?: ManagedInstanceVersionCapability[];
  supportedServerVersions?: ServerVersionCapability[];
}

export type CapabilityGroup =
  | "supportedEditions"
  | "supportedElasticPoolEditions"
  | "supportedManagedInstanceVersions"
  | "supportedInstancePoolEditions"
  | "supportedManagedInstanceEditions";

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiVersion?: string;
}

export interface ListByLocationParams {
  subscriptionId: string;
  locationName: string;
  include?: CapabilityGroup;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/capabilities",
    operationId: "Capabilities_ListByLocation",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-06-01-preview";

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("\\") ||
    /[\r\n\u0000]/.test(raw) ||
    /%2e/i.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class SqlCapabilitiesClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
  }

  private buildUrl(path: string, query: Record<string, string | number | undefined>): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | number | undefined>,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        if (/[\r\n]/.test(value)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set(key, value);
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /**
   * Gets the subscription capabilities available for the specified location.
   * GET /subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/capabilities
   */
  async listByLocation(params: ListByLocationParams): Promise<LocationCapabilities | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const locationName = requireValue("locationName", params.locationName);
    return this.request<LocationCapabilities | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/capabilities",
        { subscriptionId, locationName }
      ),
      { include: params.include }
    );
  }
}

export function createClient(options: ClientOptions = {}): SqlCapabilitiesClient {
  return new SqlCapabilitiesClient(options);
}
