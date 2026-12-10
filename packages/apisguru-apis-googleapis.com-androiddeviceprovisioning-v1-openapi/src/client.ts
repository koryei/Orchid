/**
 * Zero-dependency TypeScript SDK for the Android Device Provisioning Partner API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of
 * `specs/valid/apisguru-apis-googleapis.com-androiddeviceprovisioning-v1-openapi.json`
 * is implemented and declared in {@link SDK_ENDPOINTS}.
 */
import type {
  ClaimDeviceRequest,
  ClaimDeviceResponse,
  ClaimDevicesRequest,
  Company,
  Configuration,
  CreateCustomerRequest,
  CustomerApplyConfigurationRequest,
  CustomerListConfigurationsResponse,
  CustomerListCustomersResponse,
  CustomerListDevicesResponse,
  CustomerListDpcsResponse,
  CustomerRemoveConfigurationRequest,
  CustomerUnclaimDeviceRequest,
  Device,
  DeviceMetadata,
  Empty,
  FindDevicesByDeviceIdentifierRequest,
  FindDevicesByDeviceIdentifierResponse,
  FindDevicesByOwnerRequest,
  FindDevicesByOwnerResponse,
  GetDeviceSimLockStateRequest,
  GetDeviceSimLockStateResponse,
  GoogleApiCommonParams,
  ListCustomersResponse,
  ListVendorCustomersResponse,
  ListVendorsResponse,
  Operation,
  UnclaimDeviceRequest,
  UnclaimDevicesRequest,
  UpdateDeviceMetadataInBatchRequest,
  UpdateDeviceMetadataRequest,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link DeviceProvisioningClient}. */
export interface DeviceProvisioningClientOptions {
  /** API root, defaults to `https://androiddeviceprovisioning.googleapis.com`. */
  baseUrl?: string;
  /** Static OAuth 2.0 access token. Prefer {@link DeviceProvisioningClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async access token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Google API key sent as the `key` query parameter when set. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: BodyInit | unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class DeviceProvisioningApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "DeviceProvisioningApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://androiddeviceprovisioning.googleapis.com";

/** Path parameters that carry a multi-segment Google resource name. */
const RESOURCE_NAME_PARAMS = new Set(["name", "parent"]);

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodeSegment(raw: string, param: string): string {
  if (raw.length === 0) {
    throw new Error(`Path parameter ${param} must not be empty`);
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error(`Path parameter ${param} must not contain CR or LF`);
  }
  if (raw === "." || raw === ".." || raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter ${param}: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function encodePathValue(raw: string, param: string): string {
  if (!RESOURCE_NAME_PARAMS.has(param)) {
    return encodeSegment(raw, param);
  }
  return raw
    .split("/")
    .map((segment) => encodeSegment(segment, param))
    .join("/");
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value), name);
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof DeviceProvisioningApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Android Device Provisioning Partner API v1. */
export class DeviceProvisioningClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly apiKey?: string;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: DeviceProvisioningClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const query: Record<string, string | number | boolean | undefined> = { ...opts.query };
    if (this.apiKey !== undefined && query["key"] === undefined) {
      query["key"] = this.apiKey;
    }
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof DeviceProvisioningApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (typeof opts.body === "string" || opts.body instanceof FormData) {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new DeviceProvisioningApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- customers ----------------------------------------------------------

  /** `GET /v1/customers` - Lists the user's customer accounts. */
  listCustomers(
    params?: { pageSize?: number; pageToken?: string } & GoogleApiCommonParams
  ): Promise<CustomerListCustomersResponse> {
    return this.request<CustomerListCustomersResponse>("GET", "/v1/customers", { query: params });
  }

  // ---- partners -----------------------------------------------------------

  /** `POST /v1/partners/{metadataOwnerId}/devices/{deviceId}/metadata` - Updates reseller metadata for a device. */
  updateDeviceMetadata(
    metadataOwnerId: string,
    deviceId: string,
    body: UpdateDeviceMetadataRequest,
    params?: GoogleApiCommonParams
  ): Promise<DeviceMetadata> {
    return this.request<DeviceMetadata>("POST", "/v1/partners/{metadataOwnerId}/devices/{deviceId}/metadata", {
      pathParams: { metadataOwnerId, deviceId },
      query: params,
      body,
    });
  }

  /** `GET /v1/partners/{partnerId}/customers` - Lists the customers enrolled to a reseller. */
  listPartnerCustomers(
    partnerId: string,
    params?: { pageSize?: number; pageToken?: string } & GoogleApiCommonParams
  ): Promise<ListCustomersResponse> {
    return this.request<ListCustomersResponse>("GET", "/v1/partners/{partnerId}/customers", {
      pathParams: { partnerId },
      query: params,
    });
  }

  /** `POST /v1/partners/{partnerId}/devices:claim` - Claims a device for a customer. */
  claimDevice(partnerId: string, body: ClaimDeviceRequest, params?: GoogleApiCommonParams): Promise<ClaimDeviceResponse> {
    return this.request<ClaimDeviceResponse>("POST", "/v1/partners/{partnerId}/devices:claim", {
      pathParams: { partnerId },
      query: params,
      body,
    });
  }

  /** `POST /v1/partners/{partnerId}/devices:claimAsync` - Claims a batch of devices asynchronously. */
  claimDevicesAsync(partnerId: string, body: ClaimDevicesRequest, params?: GoogleApiCommonParams): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/partners/{partnerId}/devices:claimAsync", {
      pathParams: { partnerId },
      query: params,
      body,
    });
  }

  /** `POST /v1/partners/{partnerId}/devices:findByIdentifier` - Finds devices by hardware identifier. */
  findDevicesByIdentifier(
    partnerId: string,
    body: FindDevicesByDeviceIdentifierRequest,
    params?: GoogleApiCommonParams
  ): Promise<FindDevicesByDeviceIdentifierResponse> {
    return this.request<FindDevicesByDeviceIdentifierResponse>(
      "POST",
      "/v1/partners/{partnerId}/devices:findByIdentifier",
      { pathParams: { partnerId }, query: params, body }
    );
  }

  /** `POST /v1/partners/{partnerId}/devices:findByOwner` - Finds devices claimed for customers. */
  findDevicesByOwner(
    partnerId: string,
    body: FindDevicesByOwnerRequest,
    params?: GoogleApiCommonParams
  ): Promise<FindDevicesByOwnerResponse> {
    return this.request<FindDevicesByOwnerResponse>("POST", "/v1/partners/{partnerId}/devices:findByOwner", {
      pathParams: { partnerId },
      query: params,
      body,
    });
  }

  /** `POST /v1/partners/{partnerId}/devices:getSimLockState` - Gets a device's SIM lock state. */
  getDeviceSimLockState(
    partnerId: string,
    body: GetDeviceSimLockStateRequest,
    params?: GoogleApiCommonParams
  ): Promise<GetDeviceSimLockStateResponse> {
    return this.request<GetDeviceSimLockStateResponse>("POST", "/v1/partners/{partnerId}/devices:getSimLockState", {
      pathParams: { partnerId },
      query: params,
      body,
    });
  }

  /** `POST /v1/partners/{partnerId}/devices:unclaim` - Unclaims a device from a customer. */
  unclaimDevice(partnerId: string, body: UnclaimDeviceRequest, params?: GoogleApiCommonParams): Promise<Empty> {
    return this.request<Empty>("POST", "/v1/partners/{partnerId}/devices:unclaim", {
      pathParams: { partnerId },
      query: params,
      body,
    });
  }

  /** `POST /v1/partners/{partnerId}/devices:unclaimAsync` - Unclaims a batch of devices asynchronously. */
  unclaimDevicesAsync(partnerId: string, body: UnclaimDevicesRequest, params?: GoogleApiCommonParams): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/partners/{partnerId}/devices:unclaimAsync", {
      pathParams: { partnerId },
      query: params,
      body,
    });
  }

  /** `POST /v1/partners/{partnerId}/devices:updateMetadataAsync` - Updates reseller metadata in batch. */
  updateDeviceMetadataAsync(
    partnerId: string,
    body: UpdateDeviceMetadataInBatchRequest,
    params?: GoogleApiCommonParams
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/partners/{partnerId}/devices:updateMetadataAsync", {
      pathParams: { partnerId },
      query: params,
      body,
    });
  }

  // ---- configurations -----------------------------------------------------

  /** `DELETE /v1/{name}` - Deletes an unused configuration. */
  deleteConfiguration(name: string, params?: GoogleApiCommonParams): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1/{name}", { pathParams: { name }, query: params });
  }

  /** `GET /v1/{name}` - Gets a device by resource name. */
  getDevice(name: string, params?: GoogleApiCommonParams): Promise<Device> {
    return this.request<Device>("GET", "/v1/{name}", { pathParams: { name }, query: params });
  }

  /** `PATCH /v1/{name}` - Updates a configuration's field values. */
  updateConfiguration(
    name: string,
    body: Configuration,
    params?: { updateMask?: string } & GoogleApiCommonParams
  ): Promise<Configuration> {
    return this.request<Configuration>("PATCH", "/v1/{name}", { pathParams: { name }, query: params, body });
  }

  /** `GET /v1/{parent}/configurations` - Lists a customer's configurations. */
  listConfigurations(parent: string, params?: GoogleApiCommonParams): Promise<CustomerListConfigurationsResponse> {
    return this.request<CustomerListConfigurationsResponse>("GET", "/v1/{parent}/configurations", {
      pathParams: { parent },
      query: params,
    });
  }

  /** `POST /v1/{parent}/configurations` - Creates a new configuration. */
  createConfiguration(parent: string, body: Configuration, params?: GoogleApiCommonParams): Promise<Configuration> {
    return this.request<Configuration>("POST", "/v1/{parent}/configurations", {
      pathParams: { parent },
      query: params,
      body,
    });
  }

  // ---- customers (vendor scoped) -----------------------------------------

  /** `GET /v1/{parent}/customers` - Lists the customers of the vendor. */
  listVendorCustomers(
    parent: string,
    params?: { pageSize?: number; pageToken?: string } & GoogleApiCommonParams
  ): Promise<ListVendorCustomersResponse> {
    return this.request<ListVendorCustomersResponse>("GET", "/v1/{parent}/customers", {
      pathParams: { parent },
      query: params,
    });
  }

  /** `POST /v1/{parent}/customers` - Creates a customer for zero-touch enrollment. */
  createCustomer(parent: string, body: CreateCustomerRequest, params?: GoogleApiCommonParams): Promise<Company> {
    return this.request<Company>("POST", "/v1/{parent}/customers", { pathParams: { parent }, query: params, body });
  }

  // ---- devices ------------------------------------------------------------

  /** `GET /v1/{parent}/devices` - Lists a customer's devices. */
  listDevices(
    parent: string,
    params?: { pageSize?: string; pageToken?: string } & GoogleApiCommonParams
  ): Promise<CustomerListDevicesResponse> {
    return this.request<CustomerListDevicesResponse>("GET", "/v1/{parent}/devices", {
      pathParams: { parent },
      query: params,
    });
  }

  /** `POST /v1/{parent}/devices:applyConfiguration` - Applies a configuration to a device. */
  applyConfiguration(
    parent: string,
    body: CustomerApplyConfigurationRequest,
    params?: GoogleApiCommonParams
  ): Promise<Empty> {
    return this.request<Empty>("POST", "/v1/{parent}/devices:applyConfiguration", {
      pathParams: { parent },
      query: params,
      body,
    });
  }

  /** `POST /v1/{parent}/devices:removeConfiguration` - Removes a configuration from a device. */
  removeConfiguration(
    parent: string,
    body: CustomerRemoveConfigurationRequest,
    params?: GoogleApiCommonParams
  ): Promise<Empty> {
    return this.request<Empty>("POST", "/v1/{parent}/devices:removeConfiguration", {
      pathParams: { parent },
      query: params,
      body,
    });
  }

  /** `POST /v1/{parent}/devices:unclaim` - Unclaims a device from a customer. */
  unclaimCustomerDevice(
    parent: string,
    body: CustomerUnclaimDeviceRequest,
    params?: GoogleApiCommonParams
  ): Promise<Empty> {
    return this.request<Empty>("POST", "/v1/{parent}/devices:unclaim", {
      pathParams: { parent },
      query: params,
      body,
    });
  }

  // ---- dpcs & vendors -----------------------------------------------------

  /** `GET /v1/{parent}/dpcs` - Lists the DPCs that support zero-touch enrollment. */
  listDpcs(parent: string, params?: GoogleApiCommonParams): Promise<CustomerListDpcsResponse> {
    return this.request<CustomerListDpcsResponse>("GET", "/v1/{parent}/dpcs", { pathParams: { parent }, query: params });
  }

  /** `GET /v1/{parent}/vendors` - Lists the vendors of the partner. */
  listVendors(
    parent: string,
    params?: { pageSize?: number; pageToken?: string } & GoogleApiCommonParams
  ): Promise<ListVendorsResponse> {
    return this.request<ListVendorsResponse>("GET", "/v1/{parent}/vendors", { pathParams: { parent }, query: params });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/v1/customers", operationId: "androiddeviceprovisioning.customers.list" },
  {
    method: "POST",
    path: "/v1/partners/{metadataOwnerId}/devices/{deviceId}/metadata",
    operationId: "androiddeviceprovisioning.partners.devices.metadata",
  },
  { method: "GET", path: "/v1/partners/{partnerId}/customers", operationId: "androiddeviceprovisioning.partners.customers.list" },
  { method: "POST", path: "/v1/partners/{partnerId}/devices:claim", operationId: "androiddeviceprovisioning.partners.devices.claim" },
  {
    method: "POST",
    path: "/v1/partners/{partnerId}/devices:claimAsync",
    operationId: "androiddeviceprovisioning.partners.devices.claimAsync",
  },
  {
    method: "POST",
    path: "/v1/partners/{partnerId}/devices:findByIdentifier",
    operationId: "androiddeviceprovisioning.partners.devices.findByIdentifier",
  },
  {
    method: "POST",
    path: "/v1/partners/{partnerId}/devices:findByOwner",
    operationId: "androiddeviceprovisioning.partners.devices.findByOwner",
  },
  {
    method: "POST",
    path: "/v1/partners/{partnerId}/devices:getSimLockState",
    operationId: "androiddeviceprovisioning.partners.devices.getSimLockState",
  },
  {
    method: "POST",
    path: "/v1/partners/{partnerId}/devices:unclaim",
    operationId: "androiddeviceprovisioning.partners.devices.unclaim",
  },
  {
    method: "POST",
    path: "/v1/partners/{partnerId}/devices:unclaimAsync",
    operationId: "androiddeviceprovisioning.partners.devices.unclaimAsync",
  },
  {
    method: "POST",
    path: "/v1/partners/{partnerId}/devices:updateMetadataAsync",
    operationId: "androiddeviceprovisioning.partners.devices.updateMetadataAsync",
  },
  { method: "DELETE", path: "/v1/{name}", operationId: "androiddeviceprovisioning.customers.configurations.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "androiddeviceprovisioning.partners.devices.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "androiddeviceprovisioning.customers.configurations.patch" },
  { method: "GET", path: "/v1/{parent}/configurations", operationId: "androiddeviceprovisioning.customers.configurations.list" },
  {
    method: "POST",
    path: "/v1/{parent}/configurations",
    operationId: "androiddeviceprovisioning.customers.configurations.create",
  },
  { method: "GET", path: "/v1/{parent}/customers", operationId: "androiddeviceprovisioning.partners.vendors.customers.list" },
  { method: "POST", path: "/v1/{parent}/customers", operationId: "androiddeviceprovisioning.partners.customers.create" },
  { method: "GET", path: "/v1/{parent}/devices", operationId: "androiddeviceprovisioning.customers.devices.list" },
  {
    method: "POST",
    path: "/v1/{parent}/devices:applyConfiguration",
    operationId: "androiddeviceprovisioning.customers.devices.applyConfiguration",
  },
  {
    method: "POST",
    path: "/v1/{parent}/devices:removeConfiguration",
    operationId: "androiddeviceprovisioning.customers.devices.removeConfiguration",
  },
  {
    method: "POST",
    path: "/v1/{parent}/devices:unclaim",
    operationId: "androiddeviceprovisioning.customers.devices.unclaim",
  },
  { method: "GET", path: "/v1/{parent}/dpcs", operationId: "androiddeviceprovisioning.customers.dpcs.list" },
  { method: "GET", path: "/v1/{parent}/vendors", operationId: "androiddeviceprovisioning.partners.vendors.list" },
];
