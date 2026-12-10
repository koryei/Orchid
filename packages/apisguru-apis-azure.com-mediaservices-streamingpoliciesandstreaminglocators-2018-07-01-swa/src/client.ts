/**
 * Zero-dependency TypeScript SDK for Azure Media Services Streaming Policies
 * and Streaming Locators (`api-version=2018-07-01`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const LOCATORS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/streamingLocators";
const LOCATOR = `${LOCATORS}/{streamingLocatorName}`;
const POLICIES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/streamingPolicies";
const POLICY = `${POLICIES}/{streamingPolicyName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: LOCATORS, operationId: "StreamingLocators_List" },
  { method: "DELETE", path: LOCATOR, operationId: "StreamingLocators_Delete" },
  { method: "GET", path: LOCATOR, operationId: "StreamingLocators_Get" },
  { method: "PUT", path: LOCATOR, operationId: "StreamingLocators_Create" },
  { method: "POST", path: `${LOCATOR}/listContentKeys`, operationId: "StreamingLocators_ListContentKeys" },
  { method: "POST", path: `${LOCATOR}/listPaths`, operationId: "StreamingLocators_ListPaths" },
  { method: "GET", path: POLICIES, operationId: "StreamingPolicies_List" },
  { method: "DELETE", path: POLICY, operationId: "StreamingPolicies_Delete" },
  { method: "GET", path: POLICY, operationId: "StreamingPolicies_Get" },
  { method: "PUT", path: POLICY, operationId: "StreamingPolicies_Create" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** ARM resource envelope shared by streaming policies and locators. */
export interface ArmResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Which streaming protocols are enabled for an encryption scheme. */
export interface EnabledProtocols {
  readonly dash?: boolean;
  readonly download?: boolean;
  readonly hls?: boolean;
  readonly smoothStreaming?: boolean;
}

/** A track property condition used to select tracks. */
export interface TrackPropertyCondition {
  readonly operation?: "Unknown" | "Equal";
  readonly property?: "Unknown" | "FourCC";
  readonly value?: string;
}

/** A track selection entry. */
export interface TrackSelection {
  readonly trackSelections?: readonly TrackPropertyCondition[];
}

/** Default content key of an encryption scheme. */
export interface DefaultKey {
  readonly label?: string;
  readonly policyName?: string;
}

/** Content key bound to a set of tracks. */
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

/** PlayReady configuration of a streaming policy. */
export interface StreamingPolicyPlayReadyConfiguration {
  readonly customLicenseAcquisitionUrlTemplate?: string;
  readonly playReadyCustomAttributes?: string;
}

/** Widevine configuration of a streaming policy. */
export interface StreamingPolicyWidevineConfiguration {
  readonly customLicenseAcquisitionUrlTemplate?: string;
}

/** FairPlay configuration of a streaming policy. */
export interface StreamingPolicyFairPlayConfiguration {
  readonly allowPersistentLicense: boolean;
  readonly customLicenseAcquisitionUrlTemplate?: string;
}

/** DRM configuration of the CommonEncryptionCbcs scheme. */
export interface CbcsDrmConfiguration {
  readonly fairPlay?: StreamingPolicyFairPlayConfiguration;
  readonly playReady?: StreamingPolicyPlayReadyConfiguration;
  readonly widevine?: StreamingPolicyWidevineConfiguration;
}

/** DRM configuration of the CommonEncryptionCenc scheme. */
export interface CencDrmConfiguration {
  readonly playReady?: StreamingPolicyPlayReadyConfiguration;
  readonly widevine?: StreamingPolicyWidevineConfiguration;
}

/** CommonEncryptionCbcs encryption scheme. */
export interface CommonEncryptionCbcs {
  readonly clearTracks?: readonly TrackSelection[];
  readonly contentKeys?: StreamingPolicyContentKeys;
  readonly drm?: CbcsDrmConfiguration;
  readonly enabledProtocols?: EnabledProtocols;
}

/** CommonEncryptionCenc encryption scheme. */
export interface CommonEncryptionCenc {
  readonly clearTracks?: readonly TrackSelection[];
  readonly contentKeys?: StreamingPolicyContentKeys;
  readonly drm?: CencDrmConfiguration;
  readonly enabledProtocols?: EnabledProtocols;
}

/** EnvelopeEncryption encryption scheme. */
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

/** A collection of streaming policies. */
export interface StreamingPolicyCollection {
  readonly "@odata.nextLink"?: string;
  readonly value?: readonly StreamingPolicy[];
}

/** Content key used by a streaming locator. */
export interface StreamingLocatorContentKey {
  readonly id: string;
  readonly labelReferenceInStreamingPolicy?: string;
  readonly policyName?: string;
  readonly tracks?: readonly TrackSelection[];
  readonly type?: "CommonEncryptionCenc" | "CommonEncryptionCbcs" | "EnvelopeEncryption";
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
  readonly filters?: readonly string[];
  readonly startTime?: string;
  readonly streamingLocatorId?: string;
  readonly streamingPolicyName: string;
}

/** A Streaming Locator resource. */
export interface StreamingLocator extends ArmResource {
  readonly properties?: StreamingLocatorProperties;
}

/** A collection of streaming locators. */
export interface StreamingLocatorCollection {
  readonly "@odata.nextLink"?: string;
  readonly value?: readonly StreamingLocator[];
}

/** Response of the `listContentKeys` action. */
export interface ListContentKeysResponse {
  readonly contentKeys?: readonly StreamingLocatorContentKey[];
}

/** One streaming path of a locator. */
export interface StreamingPath {
  readonly encryptionScheme: "NoEncryption" | "EnvelopeEncryption" | "CommonEncryptionCenc" | "CommonEncryptionCbcs";
  readonly paths?: readonly string[];
  readonly streamingProtocol: "Hls" | "Dash" | "SmoothStreaming" | "Download";
}

/** Response of the `listPaths` action. */
export interface ListPathsResponse {
  readonly downloadPaths?: readonly string[];
  readonly streamingPaths?: readonly StreamingPath[];
}

/** Error body returned by ARM. */
export interface ODataError {
  readonly code?: string;
  readonly details?: readonly ODataError[];
  readonly message?: string;
  readonly target?: string;
}

/** Top-level API error payload. */
export interface ApiErrorBody {
  readonly error?: ODataError;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** ARM endpoint, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription id used to fill `{subscriptionId}`. */
  subscriptionId?: string;
  /** Resource group used to fill `{resourceGroupName}`. */
  resourceGroupName?: string;
  /** Media Services account used to fill `{accountName}`. */
  accountName?: string;
  /** `api-version` query value (default `2018-07-01`). */
  apiVersion?: string;
  /** OAuth bearer token sent as `Authorization`. */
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
  readonly signal?: AbortSignal;
}

/** Filtering options accepted by the list operations. */
export interface ListOptions {
  readonly filter?: string;
  readonly top?: number;
  readonly orderby?: string;
}

/** Internal request options: per-call options plus query and body. */
interface CallOptions extends RequestOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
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
const DEFAULT_API_VERSION = "2018-07-01";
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

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    if (value.includes("..") || value.includes("/") || value.includes("\\")) {
      throw new Error(`Invalid path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function toListQuery(params: ListOptions): Record<string, QueryValue> {
  return { $filter: params.filter, $top: params.top, $orderby: params.orderby };
}

/**
 * Typed client for Azure Media Services streaming policies and locators.
 *
 * @example
 * const client = new OrchidClient({
 *   subscriptionId: "00000000-0000-0000-0000-000000000000",
 *   resourceGroupName: "contoso",
 *   accountName: "contosomedia",
 *   accessToken: token,
 * });
 * const locators = await client.listStreamingLocators();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly accountName: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "00000000-0000-0000-0000-000000000000";
    this.resourceGroupName = options.resourceGroupName ?? "default";
    this.accountName = options.accountName ?? "default";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Path parameters shared by every operation of this document. */
  private scope(): Record<string, string> {
    return {
      subscriptionId: this.subscriptionId,
      resourceGroupName: this.resourceGroupName,
      accountName: this.accountName,
    };
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /streamingLocators` — lists the streaming locators in the account. */
  async listStreamingLocators(
    params: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<StreamingLocatorCollection> {
    return this.request<StreamingLocatorCollection>("GET", LOCATORS, this.scope(), {
      signal: options.signal,
      query: toListQuery(params),
    });
  }

  /** `DELETE /streamingLocators/{streamingLocatorName}`. */
  async deleteStreamingLocator(streamingLocatorName: string, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      LOCATOR,
      { ...this.scope(), streamingLocatorName },
      { signal: options.signal }
    );
  }

  /** `GET /streamingLocators/{streamingLocatorName}`. */
  async getStreamingLocator(streamingLocatorName: string, options: RequestOptions = {}): Promise<StreamingLocator> {
    return this.request<StreamingLocator>(
      "GET",
      LOCATOR,
      { ...this.scope(), streamingLocatorName },
      { signal: options.signal }
    );
  }

  /** `PUT /streamingLocators/{streamingLocatorName}`. */
  async createStreamingLocator(
    streamingLocatorName: string,
    body: StreamingLocator,
    options: RequestOptions = {}
  ): Promise<StreamingLocator> {
    return this.request<StreamingLocator>(
      "PUT",
      LOCATOR,
      { ...this.scope(), streamingLocatorName },
      { signal: options.signal, body }
    );
  }

  /** `POST /streamingLocators/{streamingLocatorName}/listContentKeys`. */
  async listContentKeys(streamingLocatorName: string, options: RequestOptions = {}): Promise<ListContentKeysResponse> {
    return this.request<ListContentKeysResponse>(
      "POST",
      `${LOCATOR}/listContentKeys`,
      { ...this.scope(), streamingLocatorName },
      { signal: options.signal }
    );
  }

  /** `POST /streamingLocators/{streamingLocatorName}/listPaths`. */
  async listPaths(streamingLocatorName: string, options: RequestOptions = {}): Promise<ListPathsResponse> {
    return this.request<ListPathsResponse>(
      "POST",
      `${LOCATOR}/listPaths`,
      { ...this.scope(), streamingLocatorName },
      { signal: options.signal }
    );
  }

  /** `GET /streamingPolicies` — lists the streaming policies in the account. */
  async listStreamingPolicies(
    params: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<StreamingPolicyCollection> {
    return this.request<StreamingPolicyCollection>("GET", POLICIES, this.scope(), {
      signal: options.signal,
      query: toListQuery(params),
    });
  }

  /** `DELETE /streamingPolicies/{streamingPolicyName}`. */
  async deleteStreamingPolicy(streamingPolicyName: string, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      POLICY,
      { ...this.scope(), streamingPolicyName },
      { signal: options.signal }
    );
  }

  /** `GET /streamingPolicies/{streamingPolicyName}`. */
  async getStreamingPolicy(streamingPolicyName: string, options: RequestOptions = {}): Promise<StreamingPolicy> {
    return this.request<StreamingPolicy>(
      "GET",
      POLICY,
      { ...this.scope(), streamingPolicyName },
      { signal: options.signal }
    );
  }

  /** `PUT /streamingPolicies/{streamingPolicyName}`. */
  async createStreamingPolicy(
    streamingPolicyName: string,
    body: StreamingPolicy,
    options: RequestOptions = {}
  ): Promise<StreamingPolicy> {
    return this.request<StreamingPolicy>(
      "PUT",
      POLICY,
      { ...this.scope(), streamingPolicyName },
      { signal: options.signal, body }
    );
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    callOptions: CallOptions = {}
  ): Promise<T> {
    const path = fillPath(template, pathParams);
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...callOptions.query });
    const signal = callOptions.signal;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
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
        if (callOptions.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(callOptions.body);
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
        signal?.removeEventListener("abort", forwardAbort);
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
