/**
 * Zero-dependency TypeScript SDK for the Bare Metal Solution API
 * (`apisguru-apis-googleapis.com-baremetalsolution-v1alpha1-openapi`).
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
  { method: "GET", path: "/v1alpha1/{parent}/provisioningQuotas", operationId: "baremetalsolution.projects.provisioningQuotas.list" },
  { method: "POST", path: "/v1alpha1/{project}/{location}:submitProvisioningConfig", operationId: "baremetalsolution.projects.locations.submitProvisioningConfig" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A network address used by an instance configuration. */
export interface NetworkAddress {
  address?: string;
  existingNetworkId?: string;
  networkId?: string;
}

/** Configuration parameters for a new instance. */
export interface InstanceConfig {
  clientNetwork?: NetworkAddress;
  hyperthreading?: boolean;
  id?: string;
  instanceType?: string;
  location?: string;
  osImage?: string;
  privateNetwork?: NetworkAddress;
  userNote?: string;
}

/** A GCP vlan attachment. */
export interface VlanAttachment {
  id?: string;
  pairingKey?: string;
}

/** Configuration parameters for a new network. */
export interface NetworkConfig {
  bandwidth?: string;
  cidr?: string;
  id?: string;
  location?: string;
  serviceCidr?: string;
  type?: string;
  userNote?: string;
  vlanAttachments?: VlanAttachment[];
}

/** A LUN range. */
export interface LunRange {
  quantity?: number;
  sizeGb?: number;
}

/** A NFS export entry. */
export interface NfsExport {
  allowDev?: boolean;
  allowSuid?: boolean;
  cidr?: string;
  machineId?: string;
  networkId?: string;
  noRootSquash?: boolean;
  permissions?: string;
}

/** Configuration parameters for a new volume. */
export interface VolumeConfig {
  id?: string;
  location?: string;
  lunRanges?: LunRange[];
  machineIds?: string[];
  nfsExports?: NfsExport[];
  protocol?: string;
  sizeGb?: number;
  snapshotsEnabled?: boolean;
  type?: string;
  userNote?: string;
}

/** A provisioning configuration. */
export interface ProvisioningConfig {
  instances?: InstanceConfig[];
  networks?: NetworkConfig[];
  ticketId?: string;
  volumes?: VolumeConfig[];
}

/** A resource budget for a location/instance type pair. */
export interface InstanceQuota {
  availableMachineCount?: number;
  instanceType?: string;
  location?: string;
}

/** A provisioning quota for a given project. */
export interface ProvisioningQuota {
  instanceQuota?: InstanceQuota;
}

/** Response for ListProvisioningQuotas. */
export interface ListProvisioningQuotasResponse {
  nextPageToken?: string;
  provisioningQuotas?: ProvisioningQuota[];
}

/** Request for SubmitProvisioningConfig. */
export interface SubmitProvisioningConfigRequest {
  email?: string;
  provisioningConfig?: ProvisioningConfig;
}

/** Parameters accepted by {@link OrchidClient.listProvisioningQuotas}. */
export interface ListProvisioningQuotasParams {
  /** Required. The parent project containing the provisioning quotas. */
  parent: string;
  /** The maximum number of items to return. */
  pageSize?: number;
  /** The next_page_token value returned from a previous List request, if any. */
  pageToken?: string;
}

/** Parameters accepted by {@link OrchidClient.submitProvisioningConfig}. */
export interface SubmitProvisioningConfigParams {
  /** Required. The target project of the provisioning request. */
  project: string;
  /** Required. The target location of the provisioning request. */
  location: string;
  /** The request body. */
  body?: SubmitProvisioningConfigRequest;
}

/** System query parameters shared by every Google API operation. */
export interface SystemParams {
  /** V1 error format (`$.xgafv`). */
  xgafv?: "1" | "2";
  /** OAuth access token (`access_token`). */
  accessToken?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key (`key`). */
  key?: string;
  /** OAuth 2.0 token for the current user (`oauth_token`). */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota-purpose opaque string, at most 40 characters. */
  quotaUser?: string;
  /** Upload protocol (`upload_protocol`). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media (`uploadType`). */
  uploadType?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions extends SystemParams {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Alias for {@link SystemParams.key}. */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "https://baremetalsolution.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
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

/**
 * Encode one path parameter. Google resource names legitimately contain `/`
 * (`projects/demo`), so slashes are preserved while every other character is
 * percent-encoded and dot segments (`.` / `..`) are rejected outright.
 */
function encodePathSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  const segments = value.split("/");
  return segments
    .map((segment) => {
      if (segment === "" || segment === "." || segment === "..") {
        throw new Error("Invalid path parameter segment");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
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
 * Typed client for the Bare Metal Solution API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.GOOGLE_API_KEY });
 * const quotas = await client.listProvisioningQuotas({ parent: "projects/my-project" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly config: Readonly<ClientOptions>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.config = options;
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Clone this client with additional system query parameters merged on top,
   * keeping the base URL, transport, retry policy and headers.
   */
  withSystem(params: SystemParams): OrchidClient {
    const merged: ClientOptions = { ...this.config, ...params };
    for (const [name, value] of Object.entries(params)) {
      if (value === undefined) {
        delete merged[name as keyof ClientOptions];
      }
    }
    return new OrchidClient(merged);
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (!path.startsWith("/") || path.startsWith("//")) {
      throw new Error("Path must be absolute and same-origin");
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${path}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [name, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(name, String(value));
      }
    }
    return url;
  }

  /** `GET /v1alpha1/{parent}/provisioningQuotas` — list the provisioning quotas of a project. */
  async listProvisioningQuotas(
    params: ListProvisioningQuotasParams,
    options: RequestOptions = {}
  ): Promise<ListProvisioningQuotasResponse> {
    return this.request<ListProvisioningQuotasResponse>(
      "GET",
      `/v1alpha1/${encodePathSegment(params.parent)}/provisioningQuotas`,
      { pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `POST /v1alpha1/{project}/{location}:submitProvisioningConfig` — submit a provisioning configuration. */
  async submitProvisioningConfig(
    params: SubmitProvisioningConfigParams,
    options: RequestOptions = {}
  ): Promise<ProvisioningConfig> {
    return this.request<ProvisioningConfig>(
      "POST",
      `/v1alpha1/${encodePathSegment(params.project)}/${encodePathSegment(params.location)}:submitProvisioningConfig`,
      {},
      params.body ?? {},
      options
    );
  }

  private systemQuery(): Record<string, QueryValue> {
    const c = this.config;
    return {
      "$.xgafv": c.xgafv,
      access_token: c.accessToken,
      alt: c.alt,
      callback: c.callback,
      fields: c.fields,
      key: c.key ?? c.apiKey,
      oauth_token: c.oauthToken,
      prettyPrint: c.prettyPrint,
      quotaUser: c.quotaUser,
      upload_protocol: c.uploadProtocol,
      uploadType: c.uploadType,
    };
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...this.systemQuery(), ...query });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [name, value] of Object.entries(this.config.headers ?? {})) {
          headers.set(name, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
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
