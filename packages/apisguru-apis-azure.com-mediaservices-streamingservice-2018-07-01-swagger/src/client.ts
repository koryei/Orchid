/**
 * Zero-dependency TypeScript SDK for the Azure Media Services streaming
 * service API (`2018-07-01`).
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/liveEvents",
    operationId: "LiveEvents_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/liveEvents/{liveEventName}",
    operationId: "LiveEvents_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/liveEvents/{liveEventName}",
    operationId: "LiveEvents_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/liveEvents/{liveEventName}",
    operationId: "LiveEvents_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/liveEvents/{liveEventName}",
    operationId: "LiveEvents_Create",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/liveEvents/{liveEventName}/liveOutputs",
    operationId: "LiveOutputs_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/liveEvents/{liveEventName}/liveOutputs/{liveOutputName}",
    operationId: "LiveOutputs_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/liveEvents/{liveEventName}/liveOutputs/{liveOutputName}",
    operationId: "LiveOutputs_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/liveEvents/{liveEventName}/liveOutputs/{liveOutputName}",
    operationId: "LiveOutputs_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/liveEvents/{liveEventName}/reset",
    operationId: "LiveEvents_Reset",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/liveEvents/{liveEventName}/start",
    operationId: "LiveEvents_Start",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/liveEvents/{liveEventName}/stop",
    operationId: "LiveEvents_Stop",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/streamingEndpoints",
    operationId: "StreamingEndpoints_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/streamingEndpoints/{streamingEndpointName}",
    operationId: "StreamingEndpoints_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/streamingEndpoints/{streamingEndpointName}",
    operationId: "StreamingEndpoints_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/streamingEndpoints/{streamingEndpointName}",
    operationId: "StreamingEndpoints_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/streamingEndpoints/{streamingEndpointName}",
    operationId: "StreamingEndpoints_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/streamingEndpoints/{streamingEndpointName}/scale",
    operationId: "StreamingEndpoints_Scale",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/streamingEndpoints/{streamingEndpointName}/start",
    operationId: "StreamingEndpoints_Start",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/streamingEndpoints/{streamingEndpointName}/stop",
    operationId: "StreamingEndpoints_Stop",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Default version used for the mandatory `api-version` query parameter. */
export const DEFAULT_API_VERSION = "2018-07-01";

/** Default API root taken from the OpenAPI `servers` block. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Core ARM resource properties shared by every tracked resource. */
export interface ArmResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

/** An IP address range in CIDR notation. */
export interface IpRange {
  readonly address?: string;
  readonly name?: string;
  readonly subnetPrefixLength?: number;
}

/** IP based access control list. */
export interface IpAccessControl {
  readonly allow?: readonly IpRange[];
}

/** Akamai signature header authentication key. */
export interface AkamaiSignatureHeaderAuthenticationKey {
  readonly base64Key?: string;
  readonly expiration?: string;
  readonly identifier?: string;
}

/** Akamai access control settings. */
export interface AkamaiAccessControl {
  readonly akamaiSignatureHeaderAuthenticationKeyList?: readonly AkamaiSignatureHeaderAuthenticationKey[];
}

/** Silverlight cross site access policies. */
export interface CrossSiteAccessPolicies {
  readonly clientAccessPolicy?: string;
  readonly crossDomainPolicy?: string;
}

/** HLS packaging configuration. */
export interface Hls {
  readonly fragmentsPerTsSegment?: number;
}

/** A single Live Event ingest or preview endpoint. */
export interface LiveEventEndpoint {
  readonly protocol?: string;
  readonly url?: string;
}

/** Live Event encoding configuration. */
export interface LiveEventEncoding {
  readonly encodingType?: "None" | "Basic" | "Standard" | "Premium1080p";
  readonly presetName?: string;
}

/** Input access control for a Live Event. */
export interface LiveEventInputAccessControl {
  readonly ip?: IpAccessControl;
}

/** Live Event input configuration. */
export interface LiveEventInput {
  readonly accessControl?: LiveEventInputAccessControl;
  readonly accessToken?: string;
  readonly endpoints?: readonly LiveEventEndpoint[];
  readonly keyFrameIntervalDuration?: string;
  readonly streamingProtocol?: "FragmentedMP4" | "RTMP";
}

/** Preview access control for a Live Event. */
export interface LiveEventPreviewAccessControl {
  readonly ip?: IpAccessControl;
}

/** Live Event preview configuration. */
export interface LiveEventPreview {
  readonly accessControl?: LiveEventPreviewAccessControl;
  readonly alternativeMediaId?: string;
  readonly endpoints?: readonly LiveEventEndpoint[];
  readonly previewLocator?: string;
  readonly streamingPolicyName?: string;
}

/** Mutable and read-only properties of a Live Event. */
export interface LiveEventProperties {
  readonly created?: string;
  readonly crossSiteAccessPolicies?: CrossSiteAccessPolicies;
  readonly description?: string;
  readonly encoding?: LiveEventEncoding;
  readonly input?: LiveEventInput;
  readonly lastModified?: string;
  readonly preview?: LiveEventPreview;
  readonly provisioningState?: string;
  readonly resourceState?: "Stopped" | "Starting" | "Running" | "Stopping" | "Deleting";
  readonly streamOptions?: readonly ("Default" | "LowLatency")[];
  readonly vanityUrl?: boolean;
}

/** The Live Event resource. */
export interface LiveEvent extends ArmResource {
  readonly properties?: LiveEventProperties;
}

/** Body accepted by the Live Event stop operation. */
export interface LiveEventActionInput {
  readonly removeOutputsOnStop?: boolean;
}

/** The Live Output resource properties. */
export interface LiveOutputProperties {
  readonly archiveWindowLength?: string;
  readonly assetName?: string;
  readonly created?: string;
  readonly description?: string;
  readonly hls?: Hls;
  readonly lastModified?: string;
  readonly manifestName?: string;
  readonly outputSnapTime?: number;
  readonly provisioningState?: string;
  readonly resourceState?: "Creating" | "Running" | "Deleting";
}

/** The Live Output resource. */
export interface LiveOutput extends ArmResource {
  readonly properties?: LiveOutputProperties;
}

/** Paged Live Event list payload. */
export interface LiveEventListResult {
  readonly "@odata.count"?: number;
  readonly "@odata.nextLink"?: string;
  readonly value?: readonly LiveEvent[];
}

/** Paged Live Output list payload. */
export interface LiveOutputListResult {
  readonly "@odata.count"?: number;
  readonly "@odata.nextLink"?: string;
  readonly value?: readonly LiveOutput[];
}

/** Streaming endpoint access control settings. */
export interface StreamingEndpointAccessControl {
  readonly akamai?: AkamaiAccessControl;
  readonly ip?: IpAccessControl;
}

/** Mutable and read-only properties of a Streaming Endpoint. */
export interface StreamingEndpointProperties {
  readonly accessControl?: StreamingEndpointAccessControl;
  readonly availabilitySetName?: string;
  readonly cdnEnabled?: boolean;
  readonly cdnProfile?: string;
  readonly cdnProvider?: string;
  readonly created?: string;
  readonly crossSiteAccessPolicies?: CrossSiteAccessPolicies;
  readonly customHostNames?: readonly string[];
  readonly description?: string;
  readonly freeTrialEndTime?: string;
  readonly hostName?: string;
  readonly lastModified?: string;
  readonly maxCacheAge?: number;
  readonly provisioningState?: string;
  readonly resourceState?: "Stopped" | "Starting" | "Running" | "Stopping" | "Deleting" | "Scaling";
  readonly scaleUnits?: number;
}

/** The Streaming Endpoint resource. */
export interface StreamingEndpoint extends ArmResource {
  readonly properties?: StreamingEndpointProperties;
}

/** Paged Streaming Endpoint list payload. */
export interface StreamingEndpointListResult {
  readonly "@odata.count"?: number;
  readonly "@odata.nextLink"?: string;
  readonly value?: readonly StreamingEndpoint[];
}

/** Body accepted by the Streaming Endpoint scale operation. */
export interface StreamingEntityScaleUnit {
  readonly scaleUnit?: number;
}

/** Information about an API error. */
export interface ODataError {
  readonly code?: string;
  readonly details?: readonly ODataError[];
  readonly message?: string;
  readonly target?: string;
}

/** Envelope describing a failed request. */
export interface ApiErrorBody {
  readonly error?: ODataError;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /** Value of the mandatory `api-version` query parameter. */
  apiVersion?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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

/** Parameters shared by every operation of this service. */
export interface AccountScope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly accountName: string;
}

/** Scope addressing a single Live Event. */
export interface LiveEventScope extends AccountScope {
  readonly liveEventName: string;
}

/** Scope addressing a single Live Output. */
export interface LiveOutputScope extends LiveEventScope {
  readonly liveOutputName: string;
}

/** Scope addressing a single Streaming Endpoint. */
export interface StreamingEndpointScope extends AccountScope {
  readonly streamingEndpointName: string;
}

/** Options accepted by list operations. */
export interface ListOptions extends RequestOptions {
  /** Override the `api-version` query parameter for this call. */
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

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match, key: string) => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key} (in ${match})`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure Media Services streaming service API.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const events = await client.liveEventsList({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   accountName: "account",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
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

  /** `GET /liveEvents` — list the Live Events in the account. */
  async liveEventsList(
    scope: AccountScope,
    options: ListOptions = {}
  ): Promise<LiveEventListResult> {
    return this.request<LiveEventListResult>(
      "GET",
      fillPath(SDK_ENDPOINTS[0]!.path, { ...scope }),
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE /liveEvents/{liveEventName}` — delete a Live Event. */
  async liveEventsDelete(
    scope: LiveEventScope,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      fillPath(SDK_ENDPOINTS[1]!.path, { ...scope }),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /liveEvents/{liveEventName}` — get a Live Event. */
  async liveEventsGet(scope: LiveEventScope, options: RequestOptions = {}): Promise<LiveEvent> {
    return this.request<LiveEvent>(
      "GET",
      fillPath(SDK_ENDPOINTS[2]!.path, { ...scope }),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH /liveEvents/{liveEventName}` — update an existing Live Event. */
  async liveEventsUpdate(
    scope: LiveEventScope,
    body: LiveEvent,
    options: RequestOptions = {}
  ): Promise<LiveEvent> {
    return this.request<LiveEvent>(
      "PATCH",
      fillPath(SDK_ENDPOINTS[3]!.path, { ...scope }),
      { "api-version": this.apiVersion },
      body,
      options
    );
  }

  /** `PUT /liveEvents/{liveEventName}` — create a Live Event. */
  async liveEventsCreate(
    scope: LiveEventScope,
    body: LiveEvent,
    options: RequestOptions & { autoStart?: boolean } = {}
  ): Promise<LiveEvent> {
    return this.request<LiveEvent>(
      "PUT",
      fillPath(SDK_ENDPOINTS[4]!.path, { ...scope }),
      { "api-version": this.apiVersion, autoStart: options.autoStart },
      body,
      options
    );
  }

  /** `GET /liveEvents/{liveEventName}/liveOutputs` — list Live Outputs. */
  async liveOutputsList(
    scope: LiveEventScope,
    options: ListOptions = {}
  ): Promise<LiveOutputListResult> {
    return this.request<LiveOutputListResult>(
      "GET",
      fillPath(SDK_ENDPOINTS[5]!.path, { ...scope }),
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE /liveOutputs/{liveOutputName}` — delete a Live Output. */
  async liveOutputsDelete(
    scope: LiveOutputScope,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      fillPath(SDK_ENDPOINTS[6]!.path, { ...scope }),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /liveOutputs/{liveOutputName}` — get a Live Output. */
  async liveOutputsGet(
    scope: LiveOutputScope,
    options: RequestOptions = {}
  ): Promise<LiveOutput> {
    return this.request<LiveOutput>(
      "GET",
      fillPath(SDK_ENDPOINTS[7]!.path, { ...scope }),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT /liveOutputs/{liveOutputName}` — create a Live Output. */
  async liveOutputsCreate(
    scope: LiveOutputScope,
    body: LiveOutput,
    options: RequestOptions = {}
  ): Promise<LiveOutput> {
    return this.request<LiveOutput>(
      "PUT",
      fillPath(SDK_ENDPOINTS[8]!.path, { ...scope }),
      { "api-version": this.apiVersion },
      body,
      options
    );
  }

  /** `POST /liveEvents/{liveEventName}/reset` — reset a Live Event. */
  async liveEventsReset(scope: LiveEventScope, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "POST",
      fillPath(SDK_ENDPOINTS[9]!.path, { ...scope }),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST /liveEvents/{liveEventName}/start` — start a Live Event. */
  async liveEventsStart(scope: LiveEventScope, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "POST",
      fillPath(SDK_ENDPOINTS[10]!.path, { ...scope }),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST /liveEvents/{liveEventName}/stop` — stop a Live Event. */
  async liveEventsStop(
    scope: LiveEventScope,
    body: LiveEventActionInput = {},
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "POST",
      fillPath(SDK_ENDPOINTS[11]!.path, { ...scope }),
      { "api-version": this.apiVersion },
      body,
      options
    );
  }

  /** `GET /streamingEndpoints` — list the Streaming Endpoints in the account. */
  async streamingEndpointsList(
    scope: AccountScope,
    options: ListOptions = {}
  ): Promise<StreamingEndpointListResult> {
    return this.request<StreamingEndpointListResult>(
      "GET",
      fillPath(SDK_ENDPOINTS[12]!.path, { ...scope }),
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE /streamingEndpoints/{streamingEndpointName}` — delete an endpoint. */
  async streamingEndpointsDelete(
    scope: StreamingEndpointScope,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      fillPath(SDK_ENDPOINTS[13]!.path, { ...scope }),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /streamingEndpoints/{streamingEndpointName}` — get an endpoint. */
  async streamingEndpointsGet(
    scope: StreamingEndpointScope,
    options: RequestOptions = {}
  ): Promise<StreamingEndpoint> {
    return this.request<StreamingEndpoint>(
      "GET",
      fillPath(SDK_ENDPOINTS[14]!.path, { ...scope }),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH /streamingEndpoints/{streamingEndpointName}` — update an endpoint. */
  async streamingEndpointsUpdate(
    scope: StreamingEndpointScope,
    body: StreamingEndpoint,
    options: RequestOptions = {}
  ): Promise<StreamingEndpoint> {
    return this.request<StreamingEndpoint>(
      "PATCH",
      fillPath(SDK_ENDPOINTS[15]!.path, { ...scope }),
      { "api-version": this.apiVersion },
      body,
      options
    );
  }

  /** `PUT /streamingEndpoints/{streamingEndpointName}` — create an endpoint. */
  async streamingEndpointsCreate(
    scope: StreamingEndpointScope,
    body: StreamingEndpoint,
    options: RequestOptions & { autoStart?: boolean } = {}
  ): Promise<StreamingEndpoint> {
    return this.request<StreamingEndpoint>(
      "PUT",
      fillPath(SDK_ENDPOINTS[16]!.path, { ...scope }),
      { "api-version": this.apiVersion, autoStart: options.autoStart },
      body,
      options
    );
  }

  /** `POST /streamingEndpoints/{streamingEndpointName}/scale` — scale an endpoint. */
  async streamingEndpointsScale(
    scope: StreamingEndpointScope,
    body: StreamingEntityScaleUnit,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "POST",
      fillPath(SDK_ENDPOINTS[17]!.path, { ...scope }),
      { "api-version": this.apiVersion },
      body,
      options
    );
  }

  /** `POST /streamingEndpoints/{streamingEndpointName}/start` — start an endpoint. */
  async streamingEndpointsStart(
    scope: StreamingEndpointScope,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "POST",
      fillPath(SDK_ENDPOINTS[18]!.path, { ...scope }),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST /streamingEndpoints/{streamingEndpointName}/stop` — stop an endpoint. */
  async streamingEndpointsStop(
    scope: StreamingEndpointScope,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "POST",
      fillPath(SDK_ENDPOINTS[19]!.path, { ...scope }),
      { "api-version": this.apiVersion },
      undefined,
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
