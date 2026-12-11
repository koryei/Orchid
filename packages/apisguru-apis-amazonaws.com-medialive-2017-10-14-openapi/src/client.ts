/**
 * Zero-dependency TypeScript SDK for the AWS Elemental MediaLive API
 * (2017-10-14).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. The OpenAPI surface lives in one compact route table; each
 * operation method is generated from it and delegates to a single shared
 * transport that resolves the path template, query parameters and optional
 * JSON body.
 */
import { appendQuery, fillPath, resolveSameOrigin, type QueryParams } from "./url";
import { SecurityError, assertSafeHeader, ownValue, redactSecrets, serializeBody } from "./security";

/** Free-form JSON object used for request and response payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link MediaLiveClient}. */
export interface MediaLiveClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class MediaLiveApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "MediaLiveApiError";
    this.status = status;
    this.body = body;
  }
}

/** Channel class: a standard channel has two pipelines, single pipeline has one. */
export type ChannelClass = "STANDARD" | "SINGLE_PIPELINE";
/** Channel lifecycle state. */
export type ChannelState =
  | "CREATING"
  | "CREATE_FAILED"
  | "IDLE"
  | "STARTING"
  | "RUNNING"
  | "RECOVERING"
  | "STOPPING"
  | "DELETING"
  | "DELETED"
  | "UPDATING"
  | "UPDATE_FAILED";
/** Multiplex lifecycle state. */
export type MultiplexState =
  | "CREATING"
  | "CREATE_FAILED"
  | "IDLE"
  | "STARTING"
  | "RUNNING"
  | "RECOVERING"
  | "STOPPING"
  | "DELETING"
  | "DELETED";
/** Verbosity of the channel logs written to CloudWatch Logs. */
export type LogLevel = "ERROR" | "WARNING" | "INFO" | "DEBUG" | "DISABLED";
/** Kind of source attached to an input. */
export type InputType =
  | "UDP_PUSH"
  | "RTP_PUSH"
  | "RTMP_PUSH"
  | "RTMP_PULL"
  | "URL_PULL"
  | "MP4_FILE"
  | "MEDIACONNECT"
  | "INPUT_DEVICE"
  | "AWS_CDI"
  | "TS_FILE";
/** Kind of physical input device. */
export type InputDeviceType = "HD" | "UHD";
/** Connection state of an input device. */
export type InputDeviceConnectionState = "DISCONNECTED" | "CONNECTED";
/** Billing model of an offering. */
export type OfferingType = "NO_UPFRONT";
/** Current state of a reservation. */
export type ReservationState = "ACTIVE" | "EXPIRED" | "CANCELED" | "DELETED";
/** Unit in which an offering duration is expressed. */
export type OfferingDurationUnits = "MONTHS";
/** Map of tag key to tag value. */
export type Tags = Record<string, string>;

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://medialive.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/**
 * Every operation of the OpenAPI document as
 * `[operationId, method, path template]`, in document order. The path
 * template may carry a `#` fragment naming query parameters.
 */
const ROUTES = [
  ["AcceptInputDeviceTransfer", "POST", "/prod/inputDevices/{inputDeviceId}/accept"],
  ["BatchDelete", "POST", "/prod/batch/delete"],
  ["BatchStart", "POST", "/prod/batch/start"],
  ["BatchStop", "POST", "/prod/batch/stop"],
  ["BatchUpdateSchedule", "PUT", "/prod/channels/{channelId}/schedule"],
  ["DeleteSchedule", "DELETE", "/prod/channels/{channelId}/schedule"],
  ["DescribeSchedule", "GET", "/prod/channels/{channelId}/schedule"],
  ["CancelInputDeviceTransfer", "POST", "/prod/inputDevices/{inputDeviceId}/cancel"],
  ["ClaimDevice", "POST", "/prod/claimDevice"],
  ["CreateChannel", "POST", "/prod/channels"],
  ["ListChannels", "GET", "/prod/channels"],
  ["CreateInput", "POST", "/prod/inputs"],
  ["ListInputs", "GET", "/prod/inputs"],
  ["CreateInputSecurityGroup", "POST", "/prod/inputSecurityGroups"],
  ["ListInputSecurityGroups", "GET", "/prod/inputSecurityGroups"],
  ["CreateMultiplex", "POST", "/prod/multiplexes"],
  ["ListMultiplexes", "GET", "/prod/multiplexes"],
  ["CreateMultiplexProgram", "POST", "/prod/multiplexes/{multiplexId}/programs"],
  ["ListMultiplexPrograms", "GET", "/prod/multiplexes/{multiplexId}/programs"],
  ["CreatePartnerInput", "POST", "/prod/inputs/{inputId}/partners"],
  ["CreateTags", "POST", "/prod/tags/{resource-arn}"],
  ["ListTagsForResource", "GET", "/prod/tags/{resource-arn}"],
  ["DeleteChannel", "DELETE", "/prod/channels/{channelId}"],
  ["DescribeChannel", "GET", "/prod/channels/{channelId}"],
  ["UpdateChannel", "PUT", "/prod/channels/{channelId}"],
  ["DeleteInput", "DELETE", "/prod/inputs/{inputId}"],
  ["DescribeInput", "GET", "/prod/inputs/{inputId}"],
  ["UpdateInput", "PUT", "/prod/inputs/{inputId}"],
  ["DeleteInputSecurityGroup", "DELETE", "/prod/inputSecurityGroups/{inputSecurityGroupId}"],
  ["DescribeInputSecurityGroup", "GET", "/prod/inputSecurityGroups/{inputSecurityGroupId}"],
  ["UpdateInputSecurityGroup", "PUT", "/prod/inputSecurityGroups/{inputSecurityGroupId}"],
  ["DeleteMultiplex", "DELETE", "/prod/multiplexes/{multiplexId}"],
  ["DescribeMultiplex", "GET", "/prod/multiplexes/{multiplexId}"],
  ["UpdateMultiplex", "PUT", "/prod/multiplexes/{multiplexId}"],
  ["DeleteMultiplexProgram", "DELETE", "/prod/multiplexes/{multiplexId}/programs/{programName}"],
  ["DescribeMultiplexProgram", "GET", "/prod/multiplexes/{multiplexId}/programs/{programName}"],
  ["UpdateMultiplexProgram", "PUT", "/prod/multiplexes/{multiplexId}/programs/{programName}"],
  ["DeleteReservation", "DELETE", "/prod/reservations/{reservationId}"],
  ["DescribeReservation", "GET", "/prod/reservations/{reservationId}"],
  ["UpdateReservation", "PUT", "/prod/reservations/{reservationId}"],
  ["DeleteTags", "DELETE", "/prod/tags/{resource-arn}#tagKeys"],
  ["DescribeInputDevice", "GET", "/prod/inputDevices/{inputDeviceId}"],
  ["UpdateInputDevice", "PUT", "/prod/inputDevices/{inputDeviceId}"],
  ["DescribeInputDeviceThumbnail", "GET", "/prod/inputDevices/{inputDeviceId}/thumbnailData#accept"],
  ["DescribeOffering", "GET", "/prod/offerings/{offeringId}"],
  ["DescribeAccountConfiguration", "GET", "/prod/accountConfiguration"],
  ["UpdateAccountConfiguration", "PUT", "/prod/accountConfiguration"],
  ["DescribeThumbnails", "GET", "/prod/channels/{channelId}/thumbnails#pipelineId&thumbnailType"],
  ["ListInputDeviceTransfers", "GET", "/prod/inputDeviceTransfers#transferType"],
  ["ListInputDevices", "GET", "/prod/inputDevices"],
  ["ListOfferings", "GET", "/prod/offerings"],
  ["ListReservations", "GET", "/prod/reservations"],
  ["PurchaseOffering", "POST", "/prod/offerings/{offeringId}/purchase"],
  ["RebootInputDevice", "POST", "/prod/inputDevices/{inputDeviceId}/reboot"],
  ["RejectInputDeviceTransfer", "POST", "/prod/inputDevices/{inputDeviceId}/reject"],
  ["StartChannel", "POST", "/prod/channels/{channelId}/start"],
  ["StartInputDeviceMaintenanceWindow", "POST", "/prod/inputDevices/{inputDeviceId}/startInputDeviceMaintenanceWindow"],
  ["StartMultiplex", "POST", "/prod/multiplexes/{multiplexId}/start"],
  ["StopChannel", "POST", "/prod/channels/{channelId}/stop"],
  ["StopMultiplex", "POST", "/prod/multiplexes/{multiplexId}/stop"],
  ["TransferInputDevice", "POST", "/prod/inputDevices/{inputDeviceId}/transfer"],
  ["UpdateChannelClass", "PUT", "/prod/channels/{channelId}/channelClass"],
] as const;

/** Every (method, path) pair exposed by this SDK, in OpenAPI document order. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([operationId, method, path]) => ({
  method,
  path,
  operationId,
}));

/** One entry of {@link ROUTES}. */
type Route = (typeof ROUTES)[number];

/** Extracts the `{placeholder}` names of a path template. */
type PathParams<S extends string> = S extends `${string}{${infer P}}${infer R}` ? P | PathParams<R> : never;

/** Splits a string on a separator into a union of the parts. */
type Split<S extends string, D extends string> = S extends `${infer A}${D}${infer B}` ? A | Split<B, D> : S;

/** The HTTP path portion of a template (everything before `#`). */
type PathOf<S extends string> = S extends `${infer A}#${string}` ? A : S;

/** The query parameter names encoded in a template fragment. */
type FragmentOf<S extends string> = S extends `${string}#${infer B}` ? Split<B, "&"> : never;

/** Converts a dashed OpenAPI name to the camelCase key used by SDK inputs. */
type Camel<S extends string> = S extends `${infer A}-${infer B}` ? `${A}${Capitalize<Camel<B>>}` : S;

/** Input accepted by the generated operation method of one route. */
export type OperationInput<S extends string> = { [K in Camel<PathParams<PathOf<S>>>]: string } & {
  [K in Camel<FragmentOf<S>>]: string | readonly string[];
} & {
  /** Query string values; arrays are repeated once per element. */
  query?: QueryParams;
  /** JSON request body. */
  body?: JsonObject;
  /** Extra request headers merged over the client defaults. */
  headers?: Record<string, string>;
  /** Per-call abort signal. */
  signal?: AbortSignal;
};

/** The operation methods generated for every route. */
type Operations = {
  [R in Route as Uncapitalize<R[0]>]: (input?: OperationInput<R[2]>) => Promise<JsonObject>;
};

/** Values pulled out of an operation input by the shared transport. */
interface TransportInput {
  query?: QueryParams;
  body?: JsonObject;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  [key: string]: unknown;
}

/** True for errors that must never be retried (hostile input, not a transient fault). */
function isFatal(error: unknown): boolean {
  return error instanceof MediaLiveApiError || error instanceof SecurityError;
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
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Camel-cases a dashed OpenAPI parameter name. */
function camelKey(name: string): string {
  return name.replace(/-([a-z])/g, (_match, letter: string) => letter.toUpperCase());
}

/**
 * Re-wraps `error` with every credential-looking substring redacted, so a
 * token embedded in a URL or header never reaches a log or an error message.
 * Already-typed errors keep their class, status and code so callers can branch
 * on them; only their message is scrubbed.
 */
function redactedError(error: unknown): Error {
  const raw = error instanceof Error ? error.message : "";
  const message = redactSecrets(raw.length > 0 ? raw : "Request failed");
  if (error instanceof MediaLiveApiError) {
    return new MediaLiveApiError(message, error.status, error.body);
  }
  if (error instanceof SecurityError) {
    return new SecurityError(error.code, message);
  }
  const out = new Error(message);
  out.name = error instanceof Error ? error.name : "Error";
  return out;
}

/**
 * Client for the AWS Elemental MediaLive API.
 *
 * Transport concerns (origin locking, header/query validation, body
 * sanitisation, timeouts, abort signals and retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper generated from
 * {@link ROUTES}.
 */
export class MediaLiveClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: MediaLiveClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://medialive.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    for (const [name, value] of Object.entries(this.defaultHeaders)) {
      assertSafeHeader(name, value);
    }
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    for (const [operationId, method, template] of ROUTES) {
      Object.assign(this, {
        [operationId.charAt(0).toLowerCase() + operationId.slice(1)]: (input?: TransportInput) =>
          this.invoke(method, operationId, template, input),
      });
    }
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  private invoke(
    method: string,
    operationId: string,
    template: string,
    input: TransportInput = {}
  ): Promise<JsonObject> {
    const query = ownValue(input, "query") as QueryParams | undefined;
    const body = ownValue(input, "body") as JsonObject | undefined;
    const headers = ownValue(input, "headers") as Record<string, string> | undefined;
    const signal = ownValue(input, "signal") as AbortSignal | undefined;
    const hashAt = template.indexOf("#");
    const path = hashAt < 0 ? template : template.slice(0, hashAt);
    const queryParams: QueryParams = { ...query };
    for (const key of hashAt < 0 ? [] : template.slice(hashAt + 1).split("&")) {
      const value = ownValue(input, key);
      if (typeof value === "string" || Array.isArray(value)) {
        queryParams[key] = value as string | ReadonlyArray<string>;
      }
      if (queryParams[key] === undefined || queryParams[key] === null) {
        throw new Error(`Missing required query parameter: ${key}`);
      }
    }
    const pathParams: Record<string, string> = {};
    for (const match of path.matchAll(/\{([^}]+)\}/g)) {
      const name = match[1];
      const value = name === undefined ? undefined : ownValue(input, camelKey(name));
      if (name !== undefined && typeof value === "string") {
        pathParams[name] = value;
      }
    }
    const payload = body === undefined ? undefined : serializeBody(body);
    return this.send(
      method,
      operationId,
      this.buildUrl(fillPath(path, pathParams), queryParams),
      payload,
      headers,
      signal ?? this.signal
    );
  }

  private async send(
    method: string,
    operationId: string,
    url: string,
    payload: string | undefined,
    extraHeaders: Record<string, string> | undefined,
    external: AbortSignal | undefined
  ): Promise<JsonObject> {
    let lastError: Error | undefined;
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers();
        for (const [name, value] of Object.entries(this.defaultHeaders)) {
          assertSafeHeader(name, value);
          headers.set(name, value);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [name, value] of Object.entries(extraHeaders ?? {})) {
          assertSafeHeader(name, String(value));
          headers.set(name, String(value));
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as JsonObject;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new MediaLiveApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        if (error instanceof SecurityError) {
          throw redactedError(error);
        }
        lastError = redactedError(error);
        if (isFatal(error) || attempt >= this.maxRetries) {
          throw lastError;
        }
        await sleep(backoffMs(attempt, 50, null));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError ?? new Error("Request failed");
  }
}

/** The generated operation methods, merged into {@link MediaLiveClient}. */
export interface MediaLiveClient extends Operations {}

/** One entry of {@link SDK_ENDPOINTS}. */
export type SdkEndpoint = EndpointSpec;

/** Creates a client with the given configuration. */
export function createClient(config: MediaLiveClientConfig = {}): MediaLiveClient {
  return new MediaLiveClient(config);
}
