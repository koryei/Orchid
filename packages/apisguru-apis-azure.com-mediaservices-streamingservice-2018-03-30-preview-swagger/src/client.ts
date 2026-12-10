/**
 * Zero-dependency TypeScript SDK for the Azure Media Services streaming
 * resources API (`apisguru-apis-azure.com-mediaservices-streamingservice-2018-03-30-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** API version query value used by every operation of this document. */
export const API_VERSION = "2018-03-30-preview";

const LIVE_EVENTS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/liveEvents";
const LIVE_EVENT = `${LIVE_EVENTS}/{liveEventName}`;
const LIVE_OUTPUTS = `${LIVE_EVENT}/liveOutputs`;
const LIVE_OUTPUT = `${LIVE_OUTPUTS}/{liveOutputName}`;
const STREAMING_ENDPOINTS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/streamingEndpoints";
const STREAMING_ENDPOINT = `${STREAMING_ENDPOINTS}/{streamingEndpointName}`;

/** 100% of the operations defined in the streaming service OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: LIVE_EVENTS, operationId: "LiveEvents_List" },
  { method: "DELETE", path: LIVE_EVENT, operationId: "LiveEvents_Delete" },
  { method: "GET", path: LIVE_EVENT, operationId: "LiveEvents_Get" },
  { method: "PATCH", path: LIVE_EVENT, operationId: "LiveEvents_Update" },
  { method: "PUT", path: LIVE_EVENT, operationId: "LiveEvents_Create" },
  { method: "GET", path: LIVE_OUTPUTS, operationId: "LiveOutputs_List" },
  { method: "DELETE", path: LIVE_OUTPUT, operationId: "LiveOutputs_Delete" },
  { method: "GET", path: LIVE_OUTPUT, operationId: "LiveOutputs_Get" },
  { method: "PUT", path: LIVE_OUTPUT, operationId: "LiveOutputs_Create" },
  { method: "POST", path: `${LIVE_EVENT}/reset`, operationId: "LiveEvents_Reset" },
  { method: "POST", path: `${LIVE_EVENT}/start`, operationId: "LiveEvents_Start" },
  { method: "POST", path: `${LIVE_EVENT}/stop`, operationId: "LiveEvents_Stop" },
  { method: "GET", path: STREAMING_ENDPOINTS, operationId: "StreamingEndpoints_List" },
  { method: "DELETE", path: STREAMING_ENDPOINT, operationId: "StreamingEndpoints_Delete" },
  { method: "GET", path: STREAMING_ENDPOINT, operationId: "StreamingEndpoints_Get" },
  { method: "PATCH", path: STREAMING_ENDPOINT, operationId: "StreamingEndpoints_Update" },
  { method: "PUT", path: STREAMING_ENDPOINT, operationId: "StreamingEndpoints_Create" },
  { method: "POST", path: `${STREAMING_ENDPOINT}/scale`, operationId: "StreamingEndpoints_Scale" },
  { method: "POST", path: `${STREAMING_ENDPOINT}/start`, operationId: "StreamingEndpoints_Start" },
  { method: "POST", path: `${STREAMING_ENDPOINT}/stop`, operationId: "StreamingEndpoints_Stop" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Common ARM resource envelope. */
export interface ArmResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** ARM tracked resource (adds location and tags). */
export interface TrackedResource extends ArmResource {
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

/** The HLS configuration. */
export interface Hls {
  readonly fragmentsPerTsSegment?: number;
}

/** The IP address range in the CIDR scheme. */
export interface IPRange {
  readonly address?: string;
  readonly name?: string;
  readonly subnetPrefixLength?: number;
}

/** The IP access control. */
export interface IPAccessControl {
  readonly allow?: readonly IPRange[];
}

/** The client access policy documents. */
export interface CrossSiteAccessPolicies {
  readonly clientAccessPolicy?: string;
  readonly crossDomainPolicy?: string;
}

/** The Live Event endpoint. */
export interface LiveEventEndpoint {
  readonly protocol?: string;
  readonly url?: string;
}

/** The Live Event input. */
export interface LiveEventInput {
  readonly accessToken?: string;
  readonly endpoints?: readonly LiveEventEndpoint[];
  readonly keyFrameIntervalDuration?: string;
  readonly streamingProtocol: "FragmentedMP4" | "RTMP";
}

/** The Live Event encoding. */
export interface LiveEventEncoding {
  readonly encodingType?: "None" | "Basic";
  readonly presetName?: string;
}

/** The IP access control for Live Event preview. */
export interface LiveEventPreviewAccessControl {
  readonly ip?: IPAccessControl;
}

/** The Live Event preview. */
export interface LiveEventPreview {
  readonly accessControl?: LiveEventPreviewAccessControl;
  readonly endpoints?: readonly LiveEventEndpoint[];
  readonly previewLocator?: string;
  readonly streamingPolicyName?: string;
}

/** The Live Event properties. */
export interface LiveEventProperties {
  readonly created?: string;
  readonly crossSiteAccessPolicies?: CrossSiteAccessPolicies;
  readonly description?: string;
  readonly encoding?: LiveEventEncoding;
  readonly input: LiveEventInput;
  readonly lastModified?: string;
  readonly preview?: LiveEventPreview;
  readonly provisioningState?: string;
  readonly resourceState?: "Stopped" | "Starting" | "Running" | "Stopping" | "Deleting";
  readonly streamOptions?: readonly ("Default" | "LowLatency")[];
  readonly vanityUrl?: boolean;
}

/** The Live Event. */
export interface LiveEvent extends TrackedResource {
  readonly properties?: LiveEventProperties;
}

/** The LiveEvent action input parameter definition. */
export interface LiveEventActionInput {
  readonly removeOutputsOnStop?: boolean;
}

/** The LiveEvent list result. */
export interface LiveEventListResult {
  readonly "@odata.count"?: number;
  readonly "@odata.nextLink"?: string;
  readonly value?: readonly LiveEvent[];
}

/** The JSON object that contains the properties required to create a Live Output. */
export interface LiveOutputProperties {
  readonly archiveWindowLength: string;
  readonly assetName: string;
  readonly created?: string;
  readonly description?: string;
  readonly hls?: Hls;
  readonly lastModified?: string;
  readonly manifestName?: string;
  readonly outputSnapTime?: number;
  readonly provisioningState?: string;
  readonly resourceState?: "Creating" | "Running" | "Deleting";
}

/** The Live Output. */
export interface LiveOutput extends ArmResource {
  readonly properties?: LiveOutputProperties;
}

/** The LiveOutput list result. */
export interface LiveOutputListResult {
  readonly "@odata.count"?: number;
  readonly "@odata.nextLink"?: string;
  readonly value?: readonly LiveOutput[];
}

/** Akamai Signature Header authentication key. */
export interface AkamaiSignatureHeaderAuthenticationKey {
  readonly base64Key?: string;
  readonly expiration?: string;
  readonly identifier?: string;
}

/** Akamai access control. */
export interface AkamaiAccessControl {
  readonly akamaiSignatureHeaderAuthenticationKeyList?: readonly AkamaiSignatureHeaderAuthenticationKey[];
}

/** StreamingEndpoint access control definition. */
export interface StreamingEndpointAccessControl {
  readonly akamai?: AkamaiAccessControl;
  readonly ip?: IPAccessControl;
}

/** The StreamingEndpoint properties. */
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

/** The StreamingEndpoint. */
export interface StreamingEndpoint extends TrackedResource {
  readonly properties?: StreamingEndpointProperties;
}

/** The StreamingEndpoint list result. */
export interface StreamingEndpointListResult {
  readonly "@odata.count"?: number;
  readonly "@odata.nextLink"?: string;
  readonly value?: readonly StreamingEndpoint[];
}

/** Scale units definition. */
export interface StreamingEntityScaleUnit {
  readonly scaleUnit?: number;
}

/** An error response body from Media Services. */
export interface ApiErrorBody {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: readonly unknown[];
}

/** An error response from Media Services. */
export interface ApiErrorResponse {
  readonly error?: ApiErrorBody;
}

/** Path parameters shared by every operation. */
export interface AccountParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly accountName: string;
}

/** Path parameters addressing a single Live Event. */
export interface LiveEventParams extends AccountParams {
  readonly liveEventName: string;
}

/** Path parameters addressing a single Live Output. */
export interface LiveOutputParams extends LiveEventParams {
  readonly liveOutputName: string;
}

/** Path parameters addressing a single StreamingEndpoint. */
export interface StreamingEndpointParams extends AccountParams {
  readonly streamingEndpointName: string;
}

/** Constructor options for {@link StreamingClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-03-30-preview`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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

/** Options for create operations exposing the optional `autoStart` query flag. */
export interface CreateOptions extends RequestOptions {
  readonly autoStart?: boolean;
}

/** Error thrown for non-2xx responses. */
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
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly jsonBody?: unknown;
  readonly signal?: AbortSignal;
}

interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

function rejectUnsafe(value: string, what: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in ${what}`);
  }
  if (value.split(/[/\\]/).includes("..")) {
    throw new Error(`Path traversal segment rejected in ${what}`);
  }
  return value;
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(rejectUnsafe(value, `path parameter ${key}`));
  });
}

function accountRecord(params: AccountParams): Record<string, string> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    accountName: params.accountName,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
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

/**
 * Typed client for the Azure Media Services streaming resources API.
 *
 * @example
 * const client = new StreamingClient({ token });
 * const events = await client.listLiveEvents({ subscriptionId, resourceGroupName, accountName });
 */
export class StreamingClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = rejectUnsafe(path.startsWith("/") ? path : `/${path}`, "path");
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, rejectUnsafe(String(value), "query"));
      }
    }
    return url;
  }

  /** `GET` live events list. */
  async listLiveEvents(params: AccountParams, options: RequestOptions = {}): Promise<LiveEventListResult> {
    return this.request<LiveEventListResult>("GET", fillPath(LIVE_EVENTS, accountRecord(params)), {
      signal: options.signal,
    });
  }

  /** `GET` a single live event. */
  async getLiveEvent(params: LiveEventParams, options: RequestOptions = {}): Promise<LiveEvent> {
    return this.request<LiveEvent>("GET", fillPath(LIVE_EVENT, this.liveEventRecord(params)), {
      signal: options.signal,
    });
  }

  /** `PUT` (create) a live event. */
  async createLiveEvent(
    params: LiveEventParams,
    body: LiveEvent,
    options: CreateOptions = {}
  ): Promise<LiveEvent> {
    return this.request<LiveEvent>("PUT", fillPath(LIVE_EVENT, this.liveEventRecord(params)), {
      query: { autoStart: options.autoStart },
      jsonBody: body,
      signal: options.signal,
    });
  }

  /** `PATCH` (update) a live event. */
  async updateLiveEvent(params: LiveEventParams, body: LiveEvent, options: RequestOptions = {}): Promise<LiveEvent> {
    return this.request<LiveEvent>("PATCH", fillPath(LIVE_EVENT, this.liveEventRecord(params)), {
      jsonBody: body,
      signal: options.signal,
    });
  }

  /** `DELETE` a live event. */
  async deleteLiveEvent(params: LiveEventParams, options: RequestOptions = {}): Promise<void> {
    await this.requestRaw("DELETE", fillPath(LIVE_EVENT, this.liveEventRecord(params)), {
      signal: options.signal,
    });
  }

  /** `POST` reset on a live event. */
  async resetLiveEvent(params: LiveEventParams, options: RequestOptions = {}): Promise<void> {
    await this.requestRaw("POST", fillPath(`${LIVE_EVENT}/reset`, this.liveEventRecord(params)), {
      signal: options.signal,
    });
  }

  /** `POST` start on a live event. */
  async startLiveEvent(params: LiveEventParams, options: RequestOptions = {}): Promise<void> {
    await this.requestRaw("POST", fillPath(`${LIVE_EVENT}/start`, this.liveEventRecord(params)), {
      signal: options.signal,
    });
  }

  /** `POST` stop on a live event. */
  async stopLiveEvent(
    params: LiveEventParams,
    body: LiveEventActionInput,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.requestRaw("POST", fillPath(`${LIVE_EVENT}/stop`, this.liveEventRecord(params)), {
      jsonBody: body,
      signal: options.signal,
    });
  }

  /** `GET` live outputs list. */
  async listLiveOutputs(params: LiveEventParams, options: RequestOptions = {}): Promise<LiveOutputListResult> {
    return this.request<LiveOutputListResult>("GET", fillPath(LIVE_OUTPUTS, this.liveEventRecord(params)), {
      signal: options.signal,
    });
  }

  /** `GET` a single live output. */
  async getLiveOutput(params: LiveOutputParams, options: RequestOptions = {}): Promise<LiveOutput> {
    return this.request<LiveOutput>("GET", fillPath(LIVE_OUTPUT, this.liveOutputRecord(params)), {
      signal: options.signal,
    });
  }

  /** `PUT` (create) a live output. */
  async createLiveOutput(
    params: LiveOutputParams,
    body: LiveOutput,
    options: RequestOptions = {}
  ): Promise<LiveOutput> {
    return this.request<LiveOutput>("PUT", fillPath(LIVE_OUTPUT, this.liveOutputRecord(params)), {
      jsonBody: body,
      signal: options.signal,
    });
  }

  /** `DELETE` a live output. */
  async deleteLiveOutput(params: LiveOutputParams, options: RequestOptions = {}): Promise<void> {
    await this.requestRaw("DELETE", fillPath(LIVE_OUTPUT, this.liveOutputRecord(params)), {
      signal: options.signal,
    });
  }

  /** `GET` streaming endpoints list. */
  async listStreamingEndpoints(
    params: AccountParams,
    options: RequestOptions = {}
  ): Promise<StreamingEndpointListResult> {
    return this.request<StreamingEndpointListResult>(
      "GET",
      fillPath(STREAMING_ENDPOINTS, accountRecord(params)),
      { signal: options.signal }
    );
  }

  /** `GET` a single streaming endpoint. */
  async getStreamingEndpoint(
    params: StreamingEndpointParams,
    options: RequestOptions = {}
  ): Promise<StreamingEndpoint> {
    return this.request<StreamingEndpoint>(
      "GET",
      fillPath(STREAMING_ENDPOINT, this.streamingEndpointRecord(params)),
      { signal: options.signal }
    );
  }

  /** `PUT` (create) a streaming endpoint. */
  async createStreamingEndpoint(
    params: StreamingEndpointParams,
    body: StreamingEndpoint,
    options: CreateOptions = {}
  ): Promise<StreamingEndpoint> {
    return this.request<StreamingEndpoint>(
      "PUT",
      fillPath(STREAMING_ENDPOINT, this.streamingEndpointRecord(params)),
      { query: { autoStart: options.autoStart }, jsonBody: body, signal: options.signal }
    );
  }

  /** `PATCH` (update) a streaming endpoint. */
  async updateStreamingEndpoint(
    params: StreamingEndpointParams,
    body: StreamingEndpoint,
    options: RequestOptions = {}
  ): Promise<StreamingEndpoint> {
    return this.request<StreamingEndpoint>(
      "PATCH",
      fillPath(STREAMING_ENDPOINT, this.streamingEndpointRecord(params)),
      { jsonBody: body, signal: options.signal }
    );
  }

  /** `DELETE` a streaming endpoint. */
  async deleteStreamingEndpoint(params: StreamingEndpointParams, options: RequestOptions = {}): Promise<void> {
    await this.requestRaw("DELETE", fillPath(STREAMING_ENDPOINT, this.streamingEndpointRecord(params)), {
      signal: options.signal,
    });
  }

  /** `POST` scale on a streaming endpoint. */
  async scaleStreamingEndpoint(
    params: StreamingEndpointParams,
    body: StreamingEntityScaleUnit,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.requestRaw("POST", fillPath(`${STREAMING_ENDPOINT}/scale`, this.streamingEndpointRecord(params)), {
      jsonBody: body,
      signal: options.signal,
    });
  }

  /** `POST` start on a streaming endpoint. */
  async startStreamingEndpoint(params: StreamingEndpointParams, options: RequestOptions = {}): Promise<void> {
    await this.requestRaw("POST", fillPath(`${STREAMING_ENDPOINT}/start`, this.streamingEndpointRecord(params)), {
      signal: options.signal,
    });
  }

  /** `POST` stop on a streaming endpoint. */
  async stopStreamingEndpoint(params: StreamingEndpointParams, options: RequestOptions = {}): Promise<void> {
    await this.requestRaw("POST", fillPath(`${STREAMING_ENDPOINT}/stop`, this.streamingEndpointRecord(params)), {
      signal: options.signal,
    });
  }

  private liveEventRecord(params: LiveEventParams): Record<string, string> {
    return { ...accountRecord(params), liveEventName: params.liveEventName };
  }

  private liveOutputRecord(params: LiveOutputParams): Record<string, string> {
    return { ...this.liveEventRecord(params), liveOutputName: params.liveOutputName };
  }

  private streamingEndpointRecord(params: StreamingEndpointParams): Record<string, string> {
    return { ...accountRecord(params), streamingEndpointName: params.streamingEndpointName };
  }

  private async request<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.requestRaw(method, path, options);
    return result.data as T;
  }

  private async requestRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.jsonBody === undefined ? undefined : JSON.stringify(options.jsonBody);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, rejectUnsafe(value, "header"));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${rejectUnsafe(this.token, "header")}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new StreamingClient(options)`. */
export function createClient(options: ClientOptions = {}): StreamingClient {
  return new StreamingClient(options);
}
