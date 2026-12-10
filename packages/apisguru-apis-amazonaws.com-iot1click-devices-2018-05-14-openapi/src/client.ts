/**
 * Zero-dependency TypeScript SDK for the AWS IoT 1-Click Devices Service
 * (`apisguru-apis-amazonaws.com-iot1click-devices-2018-05-14-openapi`).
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
  { method: "PUT", path: "/claims/{claimCode}", operationId: "ClaimDevicesByClaimCode" },
  { method: "GET", path: "/devices/{deviceId}", operationId: "DescribeDevice" },
  { method: "PUT", path: "/devices/{deviceId}/finalize-claim", operationId: "FinalizeDeviceClaim" },
  { method: "GET", path: "/devices/{deviceId}/methods", operationId: "GetDeviceMethods" },
  { method: "POST", path: "/devices/{deviceId}/methods", operationId: "InvokeDeviceMethod" },
  { method: "PUT", path: "/devices/{deviceId}/initiate-claim", operationId: "InitiateDeviceClaim" },
  {
    method: "GET",
    path: "/devices/{deviceId}/events#fromTimeStamp&toTimeStamp",
    operationId: "ListDeviceEvents",
  },
  { method: "GET", path: "/devices", operationId: "ListDevices" },
  { method: "GET", path: "/tags/{resource-arn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resource-arn}", operationId: "TagResource" },
  { method: "PUT", path: "/devices/{deviceId}/unclaim", operationId: "UnclaimDevice" },
  { method: "DELETE", path: "/tags/{resource-arn}#tagKeys", operationId: "UntagResource" },
  { method: "PUT", path: "/devices/{deviceId}/state", operationId: "UpdateDeviceState" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link Iot1ClickDevicesClient}. */
export interface ClientOptions {
  /** API root; defaults to `https://devices.iot1click.<region>.amazonaws.com`. */
  baseUrl?: string;
  /** Region substituted into the default endpoint (default `us-east-1`). */
  region?: string;
  /** Extra headers merged into every request (for example a SigV4 `Authorization`). */
  headers?: Record<string, string>;
  /** Temporary credential token sent as `X-Amz-Security-Token`. */
  sessionToken?: string;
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

/** String-to-string map used for device attributes and resource tags. */
export type DeviceAttributes = Record<string, string>;

/** A method invokable on a device. */
export interface DeviceMethod {
  DeviceType?: string;
  MethodName?: string;
}

/** Device referenced by an event. */
export interface Device {
  Attributes?: DeviceAttributes;
  DeviceId?: string;
  Type?: string;
}

/** A single device event. */
export interface DeviceEvent {
  Device?: Device;
  StdEvent?: string;
}

/** Details describing a device. */
export interface DeviceDescription {
  Arn?: string;
  Attributes?: DeviceAttributes;
  DeviceId?: string;
  Enabled?: boolean;
  RemainingLife?: number;
  Type?: string;
  Tags?: Record<string, string>;
}

/** `ClaimDevicesByClaimCode` response. */
export interface ClaimDevicesByClaimCodeResponse {
  ClaimCode?: string;
  Total?: number;
}

/** `DescribeDevice` response. */
export interface DescribeDeviceResponse {
  DeviceDescription?: DeviceDescription;
}

/** `FinalizeDeviceClaim` response. */
export interface FinalizeDeviceClaimResponse {
  State?: string;
}

/** `GetDeviceMethods` response. */
export interface GetDeviceMethodsResponse {
  DeviceMethods?: DeviceMethod[];
}

/** `InitiateDeviceClaim` response. */
export interface InitiateDeviceClaimResponse {
  State?: string;
}

/** `InvokeDeviceMethod` response. */
export interface InvokeDeviceMethodResponse {
  DeviceMethodResponse?: string;
}

/** `ListDeviceEvents` response. */
export interface ListDeviceEventsResponse {
  Events?: DeviceEvent[];
  NextToken?: string;
}

/** `ListDevices` response. */
export interface ListDevicesResponse {
  Devices?: DeviceDescription[];
  NextToken?: string;
}

/** `ListTagsForResource` response. */
export interface ListTagsForResourceResponse {
  Tags?: Record<string, string>;
}

/** `UnclaimDevice` response. */
export interface UnclaimDeviceResponse {
  State?: string;
}

/** `UpdateDeviceState` response (empty object schema). */
export type UpdateDeviceStateResponse = Record<string, unknown>;

/** Parameters for `PUT /claims/{claimCode}`. */
export interface ClaimDevicesByClaimCodeParams {
  claimCode: string;
}

/** Parameters for `GET /devices/{deviceId}`. */
export interface DescribeDeviceParams {
  deviceId: string;
}

/** Parameters for `PUT /devices/{deviceId}/finalize-claim`. */
export interface FinalizeDeviceClaimParams {
  deviceId: string;
  tags?: Record<string, string>;
}

/** Parameters for `GET /devices/{deviceId}/methods`. */
export interface GetDeviceMethodsParams {
  deviceId: string;
}

/** Parameters for `POST /devices/{deviceId}/methods`. */
export interface InvokeDeviceMethodParams {
  deviceId: string;
  deviceMethod?: DeviceMethod;
  deviceMethodParameters?: string;
}

/** Parameters for `GET /devices/{deviceId}/events`. */
export interface ListDeviceEventsParams {
  deviceId: string;
  fromTimeStamp: string;
  toTimeStamp: string;
  maxResults?: number;
  nextToken?: string;
}

/** Parameters for `GET /devices`. */
export interface ListDevicesParams {
  deviceType?: string;
  maxResults?: number;
  nextToken?: string;
}

/** Parameters for `GET /tags/{resource-arn}`. */
export interface ListTagsForResourceParams {
  resourceArn: string;
}

/** Parameters for `POST /tags/{resource-arn}`. */
export interface TagResourceParams {
  resourceArn: string;
  tags: Record<string, string>;
}

/** Parameters for `PUT /devices/{deviceId}/unclaim`. */
export interface UnclaimDeviceParams {
  deviceId: string;
}

/** Parameters for `DELETE /tags/{resource-arn}`. */
export interface UntagResourceParams {
  resourceArn: string;
  tagKeys: readonly string[];
}

/** Parameters for `PUT /devices/{deviceId}/state`. */
export interface UpdateDeviceStateParams {
  deviceId: string;
  enabled?: boolean;
}

const DEFAULT_BASE_URL = "https://devices.iot1click.{region}.amazonaws.com";
const DEFAULT_REGION = "us-east-1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: string | number): string {
  const raw = String(value);
  if (raw.length === 0 || raw.includes("..") || raw.includes("\\") || /[\u0000-\u001f\u007f]/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
 * Typed client for the AWS IoT 1-Click Devices Service.
 *
 * @example
 * const client = new Iot1ClickDevicesClient({ region: "eu-west-1" });
 * const devices = await client.listDevices({ maxResults: 10 });
 */
export class Iot1ClickDevicesClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly sessionToken: string | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    const region = options.region ?? DEFAULT_REGION;
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL.replace("{region}", region)).replace(/\/+$/, "");
    this.headers = options.headers ?? {};
    this.sessionToken = options.sessionToken;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string | number> = {},
    query: Record<string, QueryValue | readonly string[]> = {}
  ): URL {
    const hashIndex = pathTemplate.indexOf("#");
    const rawPath = hashIndex >= 0 ? pathTemplate.slice(0, hashIndex) : pathTemplate;
    const resolved = rawPath.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (typeof value === "object") {
        for (const item of value) {
          url.searchParams.append(key, item);
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `PUT /claims/{claimCode}` — claim one or more devices with a manufacturer claim code. */
  async claimDevicesByClaimCode(
    params: ClaimDevicesByClaimCodeParams,
    options: RequestOptions = {}
  ): Promise<ClaimDevicesByClaimCodeResponse> {
    return this.request<ClaimDevicesByClaimCodeResponse>(
      "PUT",
      "/claims/{claimCode}",
      { pathParams: { claimCode: params.claimCode } },
      options
    );
  }

  /** `GET /devices/{deviceId}` — describe a single device. */
  async describeDevice(
    params: DescribeDeviceParams,
    options: RequestOptions = {}
  ): Promise<DescribeDeviceResponse> {
    return this.request<DescribeDeviceResponse>(
      "GET",
      "/devices/{deviceId}",
      { pathParams: { deviceId: params.deviceId } },
      options
    );
  }

  /** `PUT /devices/{deviceId}/finalize-claim` — finalize the claim of a device. */
  async finalizeDeviceClaim(
    params: FinalizeDeviceClaimParams,
    options: RequestOptions = {}
  ): Promise<FinalizeDeviceClaimResponse> {
    return this.request<FinalizeDeviceClaimResponse>(
      "PUT",
      "/devices/{deviceId}/finalize-claim",
      {
        pathParams: { deviceId: params.deviceId },
        body: params.tags === undefined ? {} : { tags: params.tags },
      },
      options
    );
  }

  /** `GET /devices/{deviceId}/methods` — list the invokable methods of a device. */
  async getDeviceMethods(
    params: GetDeviceMethodsParams,
    options: RequestOptions = {}
  ): Promise<GetDeviceMethodsResponse> {
    return this.request<GetDeviceMethodsResponse>(
      "GET",
      "/devices/{deviceId}/methods",
      { pathParams: { deviceId: params.deviceId } },
      options
    );
  }

  /** `POST /devices/{deviceId}/methods` — invoke a named device method. */
  async invokeDeviceMethod(
    params: InvokeDeviceMethodParams,
    options: RequestOptions = {}
  ): Promise<InvokeDeviceMethodResponse> {
    const body: Record<string, unknown> = {};
    if (params.deviceMethod !== undefined) {
      body.deviceMethod = params.deviceMethod;
    }
    if (params.deviceMethodParameters !== undefined) {
      body.deviceMethodParameters = params.deviceMethodParameters;
    }
    return this.request<InvokeDeviceMethodResponse>(
      "POST",
      "/devices/{deviceId}/methods",
      { pathParams: { deviceId: params.deviceId }, body },
      options
    );
  }

  /** `PUT /devices/{deviceId}/initiate-claim` — initiate the claim of a device. */
  async initiateDeviceClaim(
    params: GetDeviceMethodsParams,
    options: RequestOptions = {}
  ): Promise<InitiateDeviceClaimResponse> {
    return this.request<InitiateDeviceClaimResponse>(
      "PUT",
      "/devices/{deviceId}/initiate-claim",
      { pathParams: { deviceId: params.deviceId } },
      options
    );
  }

  /** `GET /devices/{deviceId}/events` — list the events recorded for a device. */
  async listDeviceEvents(
    params: ListDeviceEventsParams,
    options: RequestOptions = {}
  ): Promise<ListDeviceEventsResponse> {
    return this.request<ListDeviceEventsResponse>(
      "GET",
      "/devices/{deviceId}/events#fromTimeStamp&toTimeStamp",
      {
        pathParams: { deviceId: params.deviceId },
        query: {
          fromTimeStamp: params.fromTimeStamp,
          toTimeStamp: params.toTimeStamp,
          maxResults: params.maxResults,
          nextToken: params.nextToken,
        },
      },
      options
    );
  }

  /** `GET /devices` — list the 1-Click compatible devices of the account. */
  async listDevices(
    params: ListDevicesParams = {},
    options: RequestOptions = {}
  ): Promise<ListDevicesResponse> {
    return this.request<ListDevicesResponse>(
      "GET",
      "/devices",
      {
        query: {
          deviceType: params.deviceType,
          maxResults: params.maxResults,
          nextToken: params.nextToken,
        },
      },
      options
    );
  }

  /** `GET /tags/{resource-arn}` — list the tags of a resource ARN. */
  async listTagsForResource(
    params: ListTagsForResourceParams,
    options: RequestOptions = {}
  ): Promise<ListTagsForResourceResponse> {
    return this.request<ListTagsForResourceResponse>(
      "GET",
      "/tags/{resource-arn}",
      { pathParams: { "resource-arn": params.resourceArn } },
      options
    );
  }

  /** `POST /tags/{resource-arn}` — add or update tags on a resource ARN. */
  async tagResource(params: TagResourceParams, options: RequestOptions = {}): Promise<void> {
    await this.request<void>(
      "POST",
      "/tags/{resource-arn}",
      { pathParams: { "resource-arn": params.resourceArn }, body: { tags: params.tags } },
      options
    );
  }

  /** `PUT /devices/{deviceId}/unclaim` — disassociate a device from the account. */
  async unclaimDevice(
    params: UnclaimDeviceParams,
    options: RequestOptions = {}
  ): Promise<UnclaimDeviceResponse> {
    return this.request<UnclaimDeviceResponse>(
      "PUT",
      "/devices/{deviceId}/unclaim",
      { pathParams: { deviceId: params.deviceId } },
      options
    );
  }

  /** `DELETE /tags/{resource-arn}` — delete the given tag keys from a resource ARN. */
  async untagResource(params: UntagResourceParams, options: RequestOptions = {}): Promise<void> {
    await this.request<void>(
      "DELETE",
      "/tags/{resource-arn}#tagKeys",
      {
        pathParams: { "resource-arn": params.resourceArn },
        query: { tagKeys: params.tagKeys },
      },
      options
    );
  }

  /** `PUT /devices/{deviceId}/state` — enable or disable a device. */
  async updateDeviceState(
    params: UpdateDeviceStateParams,
    options: RequestOptions = {}
  ): Promise<UpdateDeviceStateResponse> {
    return this.request<UpdateDeviceStateResponse>(
      "PUT",
      "/devices/{deviceId}/state",
      {
        pathParams: { deviceId: params.deviceId },
        body: params.enabled === undefined ? {} : { enabled: params.enabled },
      },
      options
    );
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    options: {
      pathParams?: Record<string, string | number>;
      query?: Record<string, QueryValue | readonly string[]>;
      body?: unknown;
      headers?: Record<string, string>;
    },
    requestOptions: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, options.pathParams ?? {}, options.query ?? {});
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      requestOptions.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.sessionToken !== undefined) {
          headers.set("X-Amz-Security-Token", sanitizeHeaderValue(this.sessionToken));
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: options.body === undefined ? undefined : JSON.stringify(options.body),
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${pathTemplate}`,
          response.status,
          parsed
        );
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
        requestOptions.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new Iot1ClickDevicesClient(options)`. */
export function createClient(options: ClientOptions = {}): Iot1ClickDevicesClient {
  return new Iot1ClickDevicesClient(options);
}
