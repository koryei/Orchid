/**
 * Zero-dependency TypeScript SDK for the Azure Media Services Streaming
 * Policies & Streaming Locators resource provider
 * (`apisguru-apis-azure.com-mediaservices-streamingpoliciesandstreaminglocators-2018-06-01-pre`).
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/streamingLocators",
    operationId: "StreamingLocators_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/streamingLocators/{streamingLocatorName}",
    operationId: "StreamingLocators_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/streamingLocators/{streamingLocatorName}",
    operationId: "StreamingLocators_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/streamingLocators/{streamingLocatorName}",
    operationId: "StreamingLocators_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/streamingLocators/{streamingLocatorName}/listContentKeys",
    operationId: "StreamingLocators_ListContentKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/streamingLocators/{streamingLocatorName}/listPaths",
    operationId: "StreamingLocators_ListPaths",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/streamingPolicies",
    operationId: "StreamingPolicies_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/streamingPolicies/{streamingPolicyName}",
    operationId: "StreamingPolicies_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/streamingPolicies/{streamingPolicyName}",
    operationId: "StreamingPolicies_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/streamingPolicies/{streamingPolicyName}",
    operationId: "StreamingPolicies_Create",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Loose JSON object used for request/response payloads. */
export type JsonObject = Record<string, unknown>;

/** `ODataError` information about an error. */
export interface ODataError {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: readonly ODataError[];
}

/** `ApiError` payload returned on the default error response. */
export interface ApiErrorBody {
  readonly error?: ODataError;
}

/** Core ARM resource envelope shared by locators and policies. */
export interface ArmResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Content key type of a streaming locator key. */
export type StreamingLocatorContentKeyType =
  | "CommonEncryptionCenc"
  | "CommonEncryptionCbcs"
  | "EnvelopeEncryption";

/** Track property compare operation. */
export type TrackPropertyCompareOperation = "Unknown" | "Equal";

/** Track property type. */
export type TrackPropertyType = "Unknown" | "FourCC";

/** One track property condition. */
export interface TrackPropertyCondition {
  readonly operation: TrackPropertyCompareOperation;
  readonly property: TrackPropertyType;
  readonly value?: string;
}

/** Track selection helper. */
export interface TrackSelection {
  readonly trackSelections?: readonly TrackPropertyCondition[];
}

/** Content key used by a streaming locator. */
export interface StreamingLocatorContentKey {
  readonly id: string;
  readonly label?: string;
  readonly policyName?: string;
  readonly tracks?: readonly TrackSelection[];
  readonly type?: StreamingLocatorContentKeyType;
  readonly value?: string;
}

/** Properties of a streaming locator. */
export interface StreamingLocatorProperties {
  readonly alternativeMediaId?: string;
  readonly assetName: string;
  readonly contentKeys?: readonly StreamingLocatorContentKey[];
  readonly created?: string;
  readonly defaultContentKeyPolicyName?: string;
  readonly endTime?: string;
  readonly startTime?: string;
  readonly streamingLocatorId?: string;
  readonly streamingPolicyName: string;
}

/** A Streaming Locator resource. */
export interface StreamingLocator extends ArmResource {
  readonly properties?: StreamingLocatorProperties;
}

/** A collection of StreamingLocator items. */
export interface StreamingLocatorCollection {
  readonly "@odata.nextLink"?: string;
  readonly value?: readonly StreamingLocator[];
}

/** A collection of StreamingPolicy items. */
export interface StreamingPolicyCollection {
  readonly "@odata.nextLink"?: string;
  readonly value?: readonly StreamingPolicy[];
}

/** Enabled protocols for a streaming policy. */
export interface EnabledProtocols {
  readonly dash: boolean;
  readonly download: boolean;
  readonly hls: boolean;
  readonly smoothStreaming: boolean;
}

/** Default content key of a streaming policy. */
export interface DefaultKey {
  readonly label?: string;
  readonly policyName?: string;
}

/** Content key description inside a streaming policy. */
export interface StreamingPolicyContentKey {
  readonly label?: string;
  readonly policyName?: string;
  readonly tracks?: readonly TrackSelection[];
}

/** All content keys of a streaming policy. */
export interface StreamingPolicyContentKeys {
  readonly defaultKey?: DefaultKey;
  readonly keyToTrackMappings?: readonly StreamingPolicyContentKey[];
}

/** FairPlay configuration. */
export interface StreamingPolicyFairPlayConfiguration {
  readonly allowPersistentLicense: boolean;
  readonly customLicenseAcquisitionUrlTemplate?: string;
}

/** PlayReady configuration. */
export interface StreamingPolicyPlayReadyConfiguration {
  readonly customLicenseAcquisitionUrlTemplate?: string;
  readonly playReadyCustomAttributes?: string;
}

/** Widevine configuration. */
export interface StreamingPolicyWidevineConfiguration {
  readonly customLicenseAcquisitionUrlTemplate?: string;
}

/** DRM configuration of the CBCS scheme. */
export interface CbcsDrmConfiguration {
  readonly fairPlay?: StreamingPolicyFairPlayConfiguration;
  readonly playReady?: StreamingPolicyPlayReadyConfiguration;
  readonly widevine?: StreamingPolicyWidevineConfiguration;
}

/** DRM configuration of the CENC scheme. */
export interface CencDrmConfiguration {
  readonly playReady?: StreamingPolicyPlayReadyConfiguration;
  readonly widevine?: StreamingPolicyWidevineConfiguration;
}

/** CommonEncryptionCbcs scheme. */
export interface CommonEncryptionCbcs {
  readonly clearTracks?: readonly TrackSelection[];
  readonly contentKeys?: StreamingPolicyContentKeys;
  readonly drm?: CbcsDrmConfiguration;
  readonly enabledProtocols?: EnabledProtocols;
}

/** CommonEncryptionCenc scheme. */
export interface CommonEncryptionCenc {
  readonly clearTracks?: readonly TrackSelection[];
  readonly contentKeys?: StreamingPolicyContentKeys;
  readonly drm?: CencDrmConfiguration;
  readonly enabledProtocols?: EnabledProtocols;
}

/** EnvelopeEncryption scheme. */
export interface EnvelopeEncryption {
  readonly clearTracks?: readonly TrackSelection[];
  readonly contentKeys?: StreamingPolicyContentKeys;
  readonly customKeyAcquisitionUrlTemplate?: string;
  readonly enabledProtocols?: EnabledProtocols;
}

/** NoEncryption scheme. */
export interface NoEncryption {
  readonly enabledProtocols?: EnabledProtocols;
}

/** Properties of a streaming policy. */
export interface StreamingPolicyProperties {
  readonly commonEncryptionCbcs?: CommonEncryptionCbcs;
  readonly commonEncryptionCenc?: CommonEncryptionCenc;
  readonly created?: string;
  readonly defaultContentKeyPolicyName?: string;
  readonly envelopeEncryption?: EnvelopeEncryption;
  readonly noEncryption?: NoEncryption;
}

/** A Streaming Policy resource. */
export interface StreamingPolicy extends ArmResource {
  readonly properties?: StreamingPolicyProperties;
}

/** Response of the listContentKeys action. */
export interface ListContentKeysResponse {
  readonly contentKeys?: readonly StreamingLocatorContentKey[];
}

/** Encryption scheme of a streaming path. */
export type EncryptionScheme =
  | "NoEncryption"
  | "EnvelopeEncryption"
  | "CommonEncryptionCenc"
  | "CommonEncryptionCbcs";

/** Streaming protocol of a streaming path. */
export type StreamingPolicyStreamingProtocol = "Hls" | "Dash" | "SmoothStreaming" | "Download";

/** Paths for one protocol/encryption scheme pair. */
export interface StreamingPath {
  readonly encryptionScheme: EncryptionScheme;
  readonly paths?: readonly string[];
  readonly streamingProtocol: StreamingPolicyStreamingProtocol;
}

/** Response of the listPaths action. */
export interface ListPathsResponse {
  readonly downloadPaths?: readonly string[];
  readonly streamingPaths?: readonly StreamingPath[];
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

/** Path parameters shared by every operation. */
export interface AccountScope {
  subscriptionId: string;
  resourceGroupName: string;
  accountName: string;
}

/** Path parameters for a single streaming locator. */
export interface StreamingLocatorScope extends AccountScope {
  streamingLocatorName: string;
}

/** Path parameters for a single streaming policy. */
export interface StreamingPolicyScope extends AccountScope {
  streamingPolicyName: string;
}

/** Options accepted by the collection list operations. */
export interface ListParams extends AccountScope {
  filter?: string;
  top?: number;
  orderby?: string;
  apiVersion?: string;
}

/** Options accepted by the single-resource operations. */
export interface ResourceParams extends AccountScope {
  apiVersion?: string;
}

/** Options accepted by the streaming locator create operation. */
export interface StreamingLocatorCreateParams extends StreamingLocatorScope {
  body: StreamingLocator;
  apiVersion?: string;
}

/** Options accepted by the streaming policy create operation. */
export interface StreamingPolicyCreateParams extends StreamingPolicyScope {
  body: StreamingPolicy;
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2018-06-01-preview";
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
 * Typed client for the Azure Media Services streaming policies and locators
 * resource provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const locators = await client.streamingLocatorsList({ ...scope });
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

  /** `GET .../streamingLocators` — list the streaming locators in the account. */
  async streamingLocatorsList(
    params: ListParams,
    options: RequestOptions = {}
  ): Promise<StreamingLocatorCollection> {
    return this.request<StreamingLocatorCollection>(
      "GET",
      this.locatorsPath(params),
      this.listQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../streamingLocators/{streamingLocatorName}` — get one streaming locator. */
  async streamingLocatorsGet(
    params: StreamingLocatorScope & { apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<StreamingLocator> {
    return this.request<StreamingLocator>(
      "GET",
      this.locatorPath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `PUT .../streamingLocators/{streamingLocatorName}` — create a streaming locator. */
  async streamingLocatorsCreate(
    params: StreamingLocatorCreateParams,
    options: RequestOptions = {}
  ): Promise<StreamingLocator> {
    return this.request<StreamingLocator>(
      "PUT",
      this.locatorPath(params),
      this.versionQuery(params),
      params.body,
      options
    );
  }

  /** `DELETE .../streamingLocators/{streamingLocatorName}` — delete a streaming locator. */
  async streamingLocatorsDelete(
    params: StreamingLocatorScope & { apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.locatorPath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `POST .../streamingLocators/{streamingLocatorName}/listContentKeys` — content keys of a locator. */
  async streamingLocatorsListContentKeys(
    params: StreamingLocatorScope & { apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<ListContentKeysResponse> {
    return this.request<ListContentKeysResponse>(
      "POST",
      `${this.locatorPath(params)}/listContentKeys`,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `POST .../streamingLocators/{streamingLocatorName}/listPaths` — paths supported by a locator. */
  async streamingLocatorsListPaths(
    params: StreamingLocatorScope & { apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<ListPathsResponse> {
    return this.request<ListPathsResponse>(
      "POST",
      `${this.locatorPath(params)}/listPaths`,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../streamingPolicies` — list the streaming policies in the account. */
  async streamingPoliciesList(
    params: ListParams,
    options: RequestOptions = {}
  ): Promise<StreamingPolicyCollection> {
    return this.request<StreamingPolicyCollection>(
      "GET",
      this.policiesPath(params),
      this.listQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../streamingPolicies/{streamingPolicyName}` — get one streaming policy. */
  async streamingPoliciesGet(
    params: StreamingPolicyScope & { apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<StreamingPolicy> {
    return this.request<StreamingPolicy>(
      "GET",
      this.policyPath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `PUT .../streamingPolicies/{streamingPolicyName}` — create a streaming policy. */
  async streamingPoliciesCreate(
    params: StreamingPolicyCreateParams,
    options: RequestOptions = {}
  ): Promise<StreamingPolicy> {
    return this.request<StreamingPolicy>(
      "PUT",
      this.policyPath(params),
      this.versionQuery(params),
      params.body,
      options
    );
  }

  /** `DELETE .../streamingPolicies/{streamingPolicyName}` — delete a streaming policy. */
  async streamingPoliciesDelete(
    params: StreamingPolicyScope & { apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.policyPath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  private accountPath(scope: AccountScope): string {
    return (
      `/subscriptions/${encodeSegment(scope.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(scope.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Media/mediaServices/" +
      `${encodeSegment(scope.accountName, "accountName")}`
    );
  }

  private locatorsPath(scope: AccountScope): string {
    return `${this.accountPath(scope)}/streamingLocators`;
  }

  private locatorPath(scope: StreamingLocatorScope): string {
    return `${this.locatorsPath(scope)}/${encodeSegment(scope.streamingLocatorName, "streamingLocatorName")}`;
  }

  private policiesPath(scope: AccountScope): string {
    return `${this.accountPath(scope)}/streamingPolicies`;
  }

  private policyPath(scope: StreamingPolicyScope): string {
    return `${this.policiesPath(scope)}/${encodeSegment(scope.streamingPolicyName, "streamingPolicyName")}`;
  }

  private versionQuery(params: { apiVersion?: string }): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion };
  }

  private listQuery(params: ListParams): Record<string, QueryValue> {
    return {
      "api-version": params.apiVersion ?? this.apiVersion,
      $filter: params.filter,
      $top: params.top,
      $orderby: params.orderby,
    };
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
