/**
 * Zero-dependency TypeScript SDK for the Azure Media Services streaming
 * resources API
 * (`apisguru-apis-azure.com-mediaservices-streamingservice-2019-05-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ACCOUNT_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}";
const LIVE_EVENTS = `${ACCOUNT_ROOT}/liveEvents`;
const LIVE_EVENT = `${LIVE_EVENTS}/{liveEventName}`;
const LIVE_OUTPUTS = `${LIVE_EVENT}/liveOutputs`;
const LIVE_OUTPUT = `${LIVE_OUTPUTS}/{liveOutputName}`;
const STREAMING_ENDPOINTS = `${ACCOUNT_ROOT}/streamingEndpoints`;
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

/** The client access policy documents consumed by legacy players. */
export interface CrossSiteAccessPolicies {
  readonly clientAccessPolicy?: string;
  readonly crossDomainPolicy?: string;
}

/** One allowed IP range in CIDR form. */
export interface IPRange {
  readonly address?: string;
  readonly name?: string;
  readonly subnetPrefixLength?: number;
}

/** The IP allow list. */
export interface IPAccessControl {
  readonly allow?: readonly IPRange[];
}

/** One ingest or preview endpoint of a live event. */
export interface LiveEventEndpoint {
  readonly protocol?: string;
  readonly url?: string;
}

/** The live event input definition. */
export interface LiveEventInput {
  readonly accessToken?: string;
  readonly endpoints?: readonly LiveEventEndpoint[];
  readonly keyFrameIntervalDuration?: string;
  readonly streamingProtocol?: string;
}

/** The live event input access control. */
export interface LiveEventInputAccessControl {
  readonly ip?: IPAccessControl;
}

/** The live event preview access control. */
export interface LiveEventPreviewAccessControl {
  readonly ip?: IPAccessControl;
}

/** The live event preview definition. */
export interface LiveEventPreview {
  readonly accessControl?: LiveEventPreviewAccessControl;
  readonly alternativeMediaId?: string;
  readonly endpoints?: readonly LiveEventEndpoint[];
  readonly previewLocator?: string;
  readonly streamingPolicyName?: string;
}

/** The live event encoding settings. */
export interface LiveEventEncoding {
  readonly encodingType?: string;
  readonly presetName?: string;
}

/** A track selection condition used by transcription. */
export interface LiveEventInputTrackSelection {
  readonly operation?: string;
  readonly property?: string;
  readonly value?: string;
}

/** The transcription output track. */
export interface LiveEventOutputTranscriptionTrack {
  readonly trackName?: string;
}

/** A transcription track of a live event. */
export interface LiveEventTranscription {
  readonly inputTrackSelection?: readonly LiveEventInputTrackSelection[];
  readonly language?: string;
  readonly outputTranscriptionTrack?: LiveEventOutputTranscriptionTrack;
}

/** The live event properties. */
export interface LiveEventProperties {
  readonly created?: string;
  readonly crossSiteAccessPolicies?: CrossSiteAccessPolicies;
  readonly description?: string;
  readonly encoding?: LiveEventEncoding;
  readonly input?: LiveEventInput;
  readonly lastModified?: string;
  readonly preview?: LiveEventPreview;
  readonly provisioningState?: string;
  readonly resourceState?: string;
  readonly streamOptions?: readonly string[];
  readonly transcriptions?: readonly LiveEventTranscription[];
  readonly vanityUrl?: boolean;
}

/** A live event resource. */
export interface LiveEvent {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly properties?: LiveEventProperties;
}

/** A page of live events. */
export interface LiveEventListResult {
  readonly value?: readonly LiveEvent[];
  readonly "@odata.count"?: number;
  readonly "@odata.nextLink"?: string;
}

/** The HLS packaging configuration. */
export interface Hls {
  readonly fragmentsPerTsSegment?: number;
}

/** The live output properties. */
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
  readonly resourceState?: string;
}

/** A live output resource. */
export interface LiveOutput {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: LiveOutputProperties;
}

/** A page of live outputs. */
export interface LiveOutputListResult {
  readonly value?: readonly LiveOutput[];
  readonly "@odata.count"?: number;
  readonly "@odata.nextLink"?: string;
}

/** The Akamai signature authentication key. */
export interface AkamaiSignatureHeaderAuthenticationKey {
  readonly base64Key?: string;
  readonly expiration?: string;
  readonly identifier?: string;
}

/** The Akamai access control settings. */
export interface AkamaiAccessControl {
  readonly akamaiSignatureHeaderAuthenticationKeyList?: readonly AkamaiSignatureHeaderAuthenticationKey[];
}

/** The streaming endpoint access control definition. */
export interface StreamingEndpointAccessControl {
  readonly akamai?: AkamaiAccessControl;
  readonly ip?: IPAccessControl;
}

/** The streaming endpoint properties. */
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
  readonly resourceState?: string;
  readonly scaleUnits?: number;
}

/** A streaming endpoint resource. */
export interface StreamingEndpoint {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly properties?: StreamingEndpointProperties;
}

/** A page of streaming endpoints. */
export interface StreamingEndpointListResult {
  readonly value?: readonly StreamingEndpoint[];
  readonly "@odata.count"?: number;
  readonly "@odata.nextLink"?: string;
}

/** Scale unit payload for the scale operation. */
export interface StreamingEntityScaleUnit {
  readonly scaleUnit?: number;
}

/** Payload of the live event stop operation. */
export interface LiveEventActionInput {
  readonly removeOutputsOnStop?: boolean;
}

/** One entry of an OData error response. */
export interface ODataError {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: readonly ODataError[];
}

/** The API error envelope. */
export interface ApiErrorBody {
  readonly error?: ODataError;
}

/** Constructor options for {@link MediaStreamingClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2019-05-01-preview`. */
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
const DEFAULT_API_VERSION = "2019-05-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

/** Path parameters shared by every operation of this API. */
export interface AccountScope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly accountName: string;
}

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

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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
 * Typed client for the Azure Media Services live event and streaming
 * endpoint management API.
 *
 * @example
 * const client = new MediaStreamingClient({ token: process.env.AZURE_TOKEN });
 * const events = await client.listLiveEvents({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   accountName: "account",
 * });
 */
export class MediaStreamingClient {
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
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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

  /** `GET .../liveEvents` - list the live events of an account. */
  async listLiveEvents(scope: AccountScope, options: RequestOptions = {}): Promise<LiveEventListResult> {
    return this.request<LiveEventListResult>("GET", fillPath(LIVE_EVENTS, scopeEntries(scope)), {
      signal: options.signal,
    });
  }

  /** `DELETE .../liveEvents/{liveEventName}` - delete a live event. */
  async deleteLiveEvent(
    scope: AccountScope,
    liveEventName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw("DELETE", fillPath(LIVE_EVENT, { ...scopeEntries(scope), liveEventName }), {
      signal: options.signal,
    });
  }

  /** `GET .../liveEvents/{liveEventName}` - get a live event. */
  async getLiveEvent(
    scope: AccountScope,
    liveEventName: string,
    options: RequestOptions = {}
  ): Promise<LiveEvent> {
    return this.request<LiveEvent>("GET", fillPath(LIVE_EVENT, { ...scopeEntries(scope), liveEventName }), {
      signal: options.signal,
    });
  }

  /** `PATCH .../liveEvents/{liveEventName}` - update an existing live event. */
  async updateLiveEvent(
    scope: AccountScope,
    liveEventName: string,
    body: LiveEvent,
    options: RequestOptions = {}
  ): Promise<LiveEvent> {
    return this.request<LiveEvent>("PATCH", fillPath(LIVE_EVENT, { ...scopeEntries(scope), liveEventName }), {
      body,
      signal: options.signal,
    });
  }

  /** `PUT .../liveEvents/{liveEventName}` - create a live event. */
  async createLiveEvent(
    scope: AccountScope,
    liveEventName: string,
    body: LiveEvent,
    autoStart?: boolean,
    options: RequestOptions = {}
  ): Promise<LiveEvent> {
    return this.request<LiveEvent>("PUT", fillPath(LIVE_EVENT, { ...scopeEntries(scope), liveEventName }), {
      query: { autoStart },
      body,
      signal: options.signal,
    });
  }

  /** `GET .../liveEvents/{liveEventName}/liveOutputs` - list the live outputs of an event. */
  async listLiveOutputs(
    scope: AccountScope,
    liveEventName: string,
    options: RequestOptions = {}
  ): Promise<LiveOutputListResult> {
    return this.request<LiveOutputListResult>(
      "GET",
      fillPath(LIVE_OUTPUTS, { ...scopeEntries(scope), liveEventName }),
      { signal: options.signal }
    );
  }

  /** `DELETE .../liveOutputs/{liveOutputName}` - delete a live output. */
  async deleteLiveOutput(
    scope: AccountScope,
    liveEventName: string,
    liveOutputName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw(
      "DELETE",
      fillPath(LIVE_OUTPUT, { ...scopeEntries(scope), liveEventName, liveOutputName }),
      { signal: options.signal }
    );
  }

  /** `GET .../liveOutputs/{liveOutputName}` - get a live output. */
  async getLiveOutput(
    scope: AccountScope,
    liveEventName: string,
    liveOutputName: string,
    options: RequestOptions = {}
  ): Promise<LiveOutput> {
    return this.request<LiveOutput>(
      "GET",
      fillPath(LIVE_OUTPUT, { ...scopeEntries(scope), liveEventName, liveOutputName }),
      { signal: options.signal }
    );
  }

  /** `PUT .../liveOutputs/{liveOutputName}` - create a live output. */
  async createLiveOutput(
    scope: AccountScope,
    liveEventName: string,
    liveOutputName: string,
    body: LiveOutput,
    options: RequestOptions = {}
  ): Promise<LiveOutput> {
    return this.request<LiveOutput>(
      "PUT",
      fillPath(LIVE_OUTPUT, { ...scopeEntries(scope), liveEventName, liveOutputName }),
      { body, signal: options.signal }
    );
  }

  /** `POST .../liveEvents/{liveEventName}/reset` - reset a live event. */
  async resetLiveEvent(
    scope: AccountScope,
    liveEventName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw(
      "POST",
      fillPath(`${LIVE_EVENT}/reset`, { ...scopeEntries(scope), liveEventName }),
      { signal: options.signal }
    );
  }

  /** `POST .../liveEvents/{liveEventName}/start` - start a live event. */
  async startLiveEvent(
    scope: AccountScope,
    liveEventName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw(
      "POST",
      fillPath(`${LIVE_EVENT}/start`, { ...scopeEntries(scope), liveEventName }),
      { signal: options.signal }
    );
  }

  /** `POST .../liveEvents/{liveEventName}/stop` - stop a live event. */
  async stopLiveEvent(
    scope: AccountScope,
    liveEventName: string,
    body: LiveEventActionInput,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw(
      "POST",
      fillPath(`${LIVE_EVENT}/stop`, { ...scopeEntries(scope), liveEventName }),
      { body, signal: options.signal }
    );
  }

  /** `GET .../streamingEndpoints` - list the streaming endpoints of an account. */
  async listStreamingEndpoints(
    scope: AccountScope,
    options: RequestOptions = {}
  ): Promise<StreamingEndpointListResult> {
    return this.request<StreamingEndpointListResult>(
      "GET",
      fillPath(STREAMING_ENDPOINTS, scopeEntries(scope)),
      { signal: options.signal }
    );
  }

  /** `DELETE .../streamingEndpoints/{streamingEndpointName}` - delete a streaming endpoint. */
  async deleteStreamingEndpoint(
    scope: AccountScope,
    streamingEndpointName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw(
      "DELETE",
      fillPath(STREAMING_ENDPOINT, { ...scopeEntries(scope), streamingEndpointName }),
      { signal: options.signal }
    );
  }

  /** `GET .../streamingEndpoints/{streamingEndpointName}` - get a streaming endpoint. */
  async getStreamingEndpoint(
    scope: AccountScope,
    streamingEndpointName: string,
    options: RequestOptions = {}
  ): Promise<StreamingEndpoint> {
    return this.request<StreamingEndpoint>(
      "GET",
      fillPath(STREAMING_ENDPOINT, { ...scopeEntries(scope), streamingEndpointName }),
      { signal: options.signal }
    );
  }

  /** `PATCH .../streamingEndpoints/{streamingEndpointName}` - update a streaming endpoint. */
  async updateStreamingEndpoint(
    scope: AccountScope,
    streamingEndpointName: string,
    body: StreamingEndpoint,
    options: RequestOptions = {}
  ): Promise<StreamingEndpoint> {
    return this.request<StreamingEndpoint>(
      "PATCH",
      fillPath(STREAMING_ENDPOINT, { ...scopeEntries(scope), streamingEndpointName }),
      { body, signal: options.signal }
    );
  }

  /** `PUT .../streamingEndpoints/{streamingEndpointName}` - create a streaming endpoint. */
  async createStreamingEndpoint(
    scope: AccountScope,
    streamingEndpointName: string,
    body: StreamingEndpoint,
    autoStart?: boolean,
    options: RequestOptions = {}
  ): Promise<StreamingEndpoint> {
    return this.request<StreamingEndpoint>(
      "PUT",
      fillPath(STREAMING_ENDPOINT, { ...scopeEntries(scope), streamingEndpointName }),
      { query: { autoStart }, body, signal: options.signal }
    );
  }

  /** `POST .../streamingEndpoints/{streamingEndpointName}/scale` - scale a streaming endpoint. */
  async scaleStreamingEndpoint(
    scope: AccountScope,
    streamingEndpointName: string,
    body: StreamingEntityScaleUnit,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw(
      "POST",
      fillPath(`${STREAMING_ENDPOINT}/scale`, { ...scopeEntries(scope), streamingEndpointName }),
      { body, signal: options.signal }
    );
  }

  /** `POST .../streamingEndpoints/{streamingEndpointName}/start` - start a streaming endpoint. */
  async startStreamingEndpoint(
    scope: AccountScope,
    streamingEndpointName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw(
      "POST",
      fillPath(`${STREAMING_ENDPOINT}/start`, { ...scopeEntries(scope), streamingEndpointName }),
      { signal: options.signal }
    );
  }

  /** `POST .../streamingEndpoints/{streamingEndpointName}/stop` - stop a streaming endpoint. */
  async stopStreamingEndpoint(
    scope: AccountScope,
    streamingEndpointName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw(
      "POST",
      fillPath(`${STREAMING_ENDPOINT}/stop`, { ...scopeEntries(scope), streamingEndpointName }),
      { signal: options.signal }
    );
  }

  private async request<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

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

function scopeEntries(scope: AccountScope): Record<string, string> {
  return {
    subscriptionId: scope.subscriptionId,
    resourceGroupName: scope.resourceGroupName,
    accountName: scope.accountName,
  };
}

/** Convenience factory mirroring `new MediaStreamingClient(options)`. */
export function createClient(options: ClientOptions = {}): MediaStreamingClient {
  return new MediaStreamingClient(options);
}
