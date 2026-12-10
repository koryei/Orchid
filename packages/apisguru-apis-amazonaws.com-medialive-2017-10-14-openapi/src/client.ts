/**
 * Zero-dependency TypeScript SDK for the AWS Elemental MediaLive API
 * (2017-10-14).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a thin typed wrapper over one shared
 * transport that resolves the OpenAPI path template, query parameters and
 * optional JSON body described by
 * `specs/valid/apisguru-apis-amazonaws.com-medialive-2017-10-14-openapi.json`.
 */
import { appendQuery, fillPath, resolveSameOrigin, splitTemplate, type QueryParams } from "./url";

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

/** Input accepted by every SDK operation method. */
export interface MediaLiveRequest<
  PathParams extends Record<string, string | number | boolean> = Record<string, never>
> {
  /** Values for the `{placeholders}` of the OpenAPI path template. */
  pathParams?: PathParams;
  /** Query string values; arrays are repeated once per element. */
  query?: QueryParams;
  /** JSON request body. */
  body?: JsonObject;
  /** Extra request headers merged over the client defaults. */
  headers?: Record<string, string>;
  /** Per-call abort signal. */
  signal?: AbortSignal;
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
    super(message);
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
export type MultiplexState = "CREATING" | "CREATE_FAILED" | "IDLE" | "STARTING" | "RUNNING" | "RECOVERING" | "STOPPING" | "DELETING" | "DELETED";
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

/** Every (method, path) pair exposed by this SDK, in OpenAPI document order. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/prod/inputDevices/{inputDeviceId}/accept", operationId: "AcceptInputDeviceTransfer" },
  { method: "POST", path: "/prod/batch/delete", operationId: "BatchDelete" },
  { method: "POST", path: "/prod/batch/start", operationId: "BatchStart" },
  { method: "POST", path: "/prod/batch/stop", operationId: "BatchStop" },
  { method: "PUT", path: "/prod/channels/{channelId}/schedule", operationId: "BatchUpdateSchedule" },
  { method: "DELETE", path: "/prod/channels/{channelId}/schedule", operationId: "DeleteSchedule" },
  { method: "GET", path: "/prod/channels/{channelId}/schedule", operationId: "DescribeSchedule" },
  { method: "POST", path: "/prod/inputDevices/{inputDeviceId}/cancel", operationId: "CancelInputDeviceTransfer" },
  { method: "POST", path: "/prod/claimDevice", operationId: "ClaimDevice" },
  { method: "POST", path: "/prod/channels", operationId: "CreateChannel" },
  { method: "GET", path: "/prod/channels", operationId: "ListChannels" },
  { method: "POST", path: "/prod/inputs", operationId: "CreateInput" },
  { method: "GET", path: "/prod/inputs", operationId: "ListInputs" },
  { method: "POST", path: "/prod/inputSecurityGroups", operationId: "CreateInputSecurityGroup" },
  { method: "GET", path: "/prod/inputSecurityGroups", operationId: "ListInputSecurityGroups" },
  { method: "POST", path: "/prod/multiplexes", operationId: "CreateMultiplex" },
  { method: "GET", path: "/prod/multiplexes", operationId: "ListMultiplexes" },
  { method: "POST", path: "/prod/multiplexes/{multiplexId}/programs", operationId: "CreateMultiplexProgram" },
  { method: "GET", path: "/prod/multiplexes/{multiplexId}/programs", operationId: "ListMultiplexPrograms" },
  { method: "POST", path: "/prod/inputs/{inputId}/partners", operationId: "CreatePartnerInput" },
  { method: "POST", path: "/prod/tags/{resource-arn}", operationId: "CreateTags" },
  { method: "GET", path: "/prod/tags/{resource-arn}", operationId: "ListTagsForResource" },
  { method: "DELETE", path: "/prod/channels/{channelId}", operationId: "DeleteChannel" },
  { method: "GET", path: "/prod/channels/{channelId}", operationId: "DescribeChannel" },
  { method: "PUT", path: "/prod/channels/{channelId}", operationId: "UpdateChannel" },
  { method: "DELETE", path: "/prod/inputs/{inputId}", operationId: "DeleteInput" },
  { method: "GET", path: "/prod/inputs/{inputId}", operationId: "DescribeInput" },
  { method: "PUT", path: "/prod/inputs/{inputId}", operationId: "UpdateInput" },
  { method: "DELETE", path: "/prod/inputSecurityGroups/{inputSecurityGroupId}", operationId: "DeleteInputSecurityGroup" },
  { method: "GET", path: "/prod/inputSecurityGroups/{inputSecurityGroupId}", operationId: "DescribeInputSecurityGroup" },
  { method: "PUT", path: "/prod/inputSecurityGroups/{inputSecurityGroupId}", operationId: "UpdateInputSecurityGroup" },
  { method: "DELETE", path: "/prod/multiplexes/{multiplexId}", operationId: "DeleteMultiplex" },
  { method: "GET", path: "/prod/multiplexes/{multiplexId}", operationId: "DescribeMultiplex" },
  { method: "PUT", path: "/prod/multiplexes/{multiplexId}", operationId: "UpdateMultiplex" },
  { method: "DELETE", path: "/prod/multiplexes/{multiplexId}/programs/{programName}", operationId: "DeleteMultiplexProgram" },
  { method: "GET", path: "/prod/multiplexes/{multiplexId}/programs/{programName}", operationId: "DescribeMultiplexProgram" },
  { method: "PUT", path: "/prod/multiplexes/{multiplexId}/programs/{programName}", operationId: "UpdateMultiplexProgram" },
  { method: "DELETE", path: "/prod/reservations/{reservationId}", operationId: "DeleteReservation" },
  { method: "GET", path: "/prod/reservations/{reservationId}", operationId: "DescribeReservation" },
  { method: "PUT", path: "/prod/reservations/{reservationId}", operationId: "UpdateReservation" },
  { method: "DELETE", path: "/prod/tags/{resource-arn}#tagKeys", operationId: "DeleteTags" },
  { method: "GET", path: "/prod/inputDevices/{inputDeviceId}", operationId: "DescribeInputDevice" },
  { method: "PUT", path: "/prod/inputDevices/{inputDeviceId}", operationId: "UpdateInputDevice" },
  { method: "GET", path: "/prod/inputDevices/{inputDeviceId}/thumbnailData#accept", operationId: "DescribeInputDeviceThumbnail" },
  { method: "GET", path: "/prod/offerings/{offeringId}", operationId: "DescribeOffering" },
  { method: "GET", path: "/prod/accountConfiguration", operationId: "DescribeAccountConfiguration" },
  { method: "PUT", path: "/prod/accountConfiguration", operationId: "UpdateAccountConfiguration" },
  { method: "GET", path: "/prod/channels/{channelId}/thumbnails#pipelineId&thumbnailType", operationId: "DescribeThumbnails" },
  { method: "GET", path: "/prod/inputDeviceTransfers#transferType", operationId: "ListInputDeviceTransfers" },
  { method: "GET", path: "/prod/inputDevices", operationId: "ListInputDevices" },
  { method: "GET", path: "/prod/offerings", operationId: "ListOfferings" },
  { method: "GET", path: "/prod/reservations", operationId: "ListReservations" },
  { method: "POST", path: "/prod/offerings/{offeringId}/purchase", operationId: "PurchaseOffering" },
  { method: "POST", path: "/prod/inputDevices/{inputDeviceId}/reboot", operationId: "RebootInputDevice" },
  { method: "POST", path: "/prod/inputDevices/{inputDeviceId}/reject", operationId: "RejectInputDeviceTransfer" },
  { method: "POST", path: "/prod/channels/{channelId}/start", operationId: "StartChannel" },
  { method: "POST", path: "/prod/inputDevices/{inputDeviceId}/startInputDeviceMaintenanceWindow", operationId: "StartInputDeviceMaintenanceWindow" },
  { method: "POST", path: "/prod/multiplexes/{multiplexId}/start", operationId: "StartMultiplex" },
  { method: "POST", path: "/prod/channels/{channelId}/stop", operationId: "StopChannel" },
  { method: "POST", path: "/prod/multiplexes/{multiplexId}/stop", operationId: "StopMultiplex" },
  { method: "POST", path: "/prod/inputDevices/{inputDeviceId}/transfer", operationId: "TransferInputDevice" },
  { method: "PUT", path: "/prod/channels/{channelId}/channelClass", operationId: "UpdateChannelClass" },
];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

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

/**
 * Client for the AWS Elemental MediaLive API.
 *
 * Transport concerns (origin locking, timeouts, abort signals and retry with
 * backoff) live in one place so each endpoint method stays a thin, typed
 * wrapper.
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
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  private async send<T>(
    method: string,
    operationId: string,
    template: string,
    request: MediaLiveRequest<Record<string, string | number | boolean>> = {}
  ): Promise<T> {
    const parts = splitTemplate(template);
    const query: QueryParams = { ...request.query };
    for (const key of parts.fragmentKeys) {
      const value = query[key];
      if (value === undefined || value === null) {
        throw new Error(`Missing required query parameter: ${key}`);
      }
    }
    const url = this.buildUrl(fillPath(parts.path, request.pathParams ?? {}), query);
    const payload = request.body === undefined ? undefined : JSON.stringify(request.body);
    const external = request.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(request.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new MediaLiveApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof MediaLiveApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Accept an incoming input device transfer, taking ownership of the device. */
  acceptInputDeviceTransfer(input: { inputDeviceId: string; body?: JsonObject; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("POST", "AcceptInputDeviceTransfer", "/prod/inputDevices/{inputDeviceId}/accept", {
      pathParams: { inputDeviceId: input.inputDeviceId },
      body: input.body,
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** Start deletion of the resources listed in the request body. */
  batchDelete(input: { body: JsonObject; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("POST", "BatchDelete", "/prod/batch/delete", input);
  }

  /** Start the resources listed in the request body. */
  batchStart(input: { body: JsonObject; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("POST", "BatchStart", "/prod/batch/start", input);
  }

  /** Stop the resources listed in the request body. */
  batchStop(input: { body: JsonObject; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("POST", "BatchStop", "/prod/batch/stop", input);
  }

  /** Create and delete schedule actions on a channel in one request. */
  batchUpdateSchedule(input: { channelId: string; body: JsonObject; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("PUT", "BatchUpdateSchedule", "/prod/channels/{channelId}/schedule", {
      pathParams: { channelId: input.channelId },
      body: input.body,
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** Delete all schedule actions on a channel. */
  deleteSchedule(input: { channelId: string; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("DELETE", "DeleteSchedule", "/prod/channels/{channelId}/schedule", {
      pathParams: { channelId: input.channelId },
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** Describe the schedule of a channel, one page at a time. */
  describeSchedule(input: { channelId: string; query?: QueryParams; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("GET", "DescribeSchedule", "/prod/channels/{channelId}/schedule", {
      pathParams: { channelId: input.channelId },
      query: input.query,
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** Cancel an input device transfer that you requested. */
  cancelInputDeviceTransfer(input: { inputDeviceId: string; body?: JsonObject; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("POST", "CancelInputDeviceTransfer", "/prod/inputDevices/{inputDeviceId}/cancel", {
      pathParams: { inputDeviceId: input.inputDeviceId },
      body: input.body,
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** Claim a third-party AWS Elemental device you purchased. */
  claimDevice(input: { body: JsonObject; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("POST", "ClaimDevice", "/prod/claimDevice", input);
  }

  /** Create a channel. */
  createChannel(input: { body: JsonObject; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("POST", "CreateChannel", "/prod/channels", input);
  }

  /** List the channels in the account. */
  listChannels(input: { query?: QueryParams; headers?: Record<string, string>; signal?: AbortSignal } = {}): Promise<JsonObject> {
    return this.send("GET", "ListChannels", "/prod/channels", input);
  }

  /** Create an input. */
  createInput(input: { body: JsonObject; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("POST", "CreateInput", "/prod/inputs", input);
  }

  /** List the inputs in the account. */
  listInputs(input: { query?: QueryParams; headers?: Record<string, string>; signal?: AbortSignal } = {}): Promise<JsonObject> {
    return this.send("GET", "ListInputs", "/prod/inputs", input);
  }

  /** Create an input security group. */
  createInputSecurityGroup(input: { body: JsonObject; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("POST", "CreateInputSecurityGroup", "/prod/inputSecurityGroups", input);
  }

  /** List the input security groups in the account. */
  listInputSecurityGroups(input: { query?: QueryParams; headers?: Record<string, string>; signal?: AbortSignal } = {}): Promise<JsonObject> {
    return this.send("GET", "ListInputSecurityGroups", "/prod/inputSecurityGroups", input);
  }

  /** Create a multiplex. */
  createMultiplex(input: { body: JsonObject; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("POST", "CreateMultiplex", "/prod/multiplexes", input);
  }

  /** List the existing multiplexes. */
  listMultiplexes(input: { query?: QueryParams; headers?: Record<string, string>; signal?: AbortSignal } = {}): Promise<JsonObject> {
    return this.send("GET", "ListMultiplexes", "/prod/multiplexes", input);
  }

  /** Create a program in a multiplex. */
  createMultiplexProgram(input: { multiplexId: string; body: JsonObject; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("POST", "CreateMultiplexProgram", "/prod/multiplexes/{multiplexId}/programs", {
      pathParams: { multiplexId: input.multiplexId },
      body: input.body,
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** List the programs of a multiplex. */
  listMultiplexPrograms(input: { multiplexId: string; query?: QueryParams; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("GET", "ListMultiplexPrograms", "/prod/multiplexes/{multiplexId}/programs", {
      pathParams: { multiplexId: input.multiplexId },
      query: input.query,
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** Create a partner input from an existing input. */
  createPartnerInput(input: { inputId: string; body: JsonObject; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("POST", "CreatePartnerInput", "/prod/inputs/{inputId}/partners", {
      pathParams: { inputId: input.inputId },
      body: input.body,
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** Create tags for a resource. */
  createTags(input: { resourceArn: string; body: JsonObject; headers?: Record<string, string>; signal?: AbortSignal }): Promise<void> {
    return this.send("POST", "CreateTags", "/prod/tags/{resource-arn}", {
      pathParams: { "resource-arn": input.resourceArn },
      body: input.body,
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** List the tags of a resource. */
  listTagsForResource(input: { resourceArn: string; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("GET", "ListTagsForResource", "/prod/tags/{resource-arn}", {
      pathParams: { "resource-arn": input.resourceArn },
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** Start deletion of a channel and its outputs. */
  deleteChannel(input: { channelId: string; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("DELETE", "DeleteChannel", "/prod/channels/{channelId}", {
      pathParams: { channelId: input.channelId },
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** Get the details of a channel. */
  describeChannel(input: { channelId: string; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("GET", "DescribeChannel", "/prod/channels/{channelId}", {
      pathParams: { channelId: input.channelId },
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** Update a channel. */
  updateChannel(input: { channelId: string; body: JsonObject; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("PUT", "UpdateChannel", "/prod/channels/{channelId}", {
      pathParams: { channelId: input.channelId },
      body: input.body,
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** Delete an input endpoint. */
  deleteInput(input: { inputId: string; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("DELETE", "DeleteInput", "/prod/inputs/{inputId}", {
      pathParams: { inputId: input.inputId },
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** Get the details of an input. */
  describeInput(input: { inputId: string; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("GET", "DescribeInput", "/prod/inputs/{inputId}", {
      pathParams: { inputId: input.inputId },
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** Update an input. */
  updateInput(input: { inputId: string; body: JsonObject; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("PUT", "UpdateInput", "/prod/inputs/{inputId}", {
      pathParams: { inputId: input.inputId },
      body: input.body,
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** Delete an input security group. */
  deleteInputSecurityGroup(input: { inputSecurityGroupId: string; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("DELETE", "DeleteInputSecurityGroup", "/prod/inputSecurityGroups/{inputSecurityGroupId}", {
      pathParams: { inputSecurityGroupId: input.inputSecurityGroupId },
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** Describe an input security group. */
  describeInputSecurityGroup(input: { inputSecurityGroupId: string; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("GET", "DescribeInputSecurityGroup", "/prod/inputSecurityGroups/{inputSecurityGroupId}", {
      pathParams: { inputSecurityGroupId: input.inputSecurityGroupId },
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** Update the whitelist rules of an input security group. */
  updateInputSecurityGroup(input: { inputSecurityGroupId: string; body: JsonObject; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("PUT", "UpdateInputSecurityGroup", "/prod/inputSecurityGroups/{inputSecurityGroupId}", {
      pathParams: { inputSecurityGroupId: input.inputSecurityGroupId },
      body: input.body,
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** Delete an idle multiplex. */
  deleteMultiplex(input: { multiplexId: string; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("DELETE", "DeleteMultiplex", "/prod/multiplexes/{multiplexId}", {
      pathParams: { multiplexId: input.multiplexId },
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** Get the details of a multiplex. */
  describeMultiplex(input: { multiplexId: string; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("GET", "DescribeMultiplex", "/prod/multiplexes/{multiplexId}", {
      pathParams: { multiplexId: input.multiplexId },
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** Update a multiplex. */
  updateMultiplex(input: { multiplexId: string; body: JsonObject; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("PUT", "UpdateMultiplex", "/prod/multiplexes/{multiplexId}", {
      pathParams: { multiplexId: input.multiplexId },
      body: input.body,
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** Delete a program from a multiplex. */
  deleteMultiplexProgram(input: { multiplexId: string; programName: string; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("DELETE", "DeleteMultiplexProgram", "/prod/multiplexes/{multiplexId}/programs/{programName}", {
      pathParams: { multiplexId: input.multiplexId, programName: input.programName },
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** Get the details of a multiplex program. */
  describeMultiplexProgram(input: { multiplexId: string; programName: string; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("GET", "DescribeMultiplexProgram", "/prod/multiplexes/{multiplexId}/programs/{programName}", {
      pathParams: { multiplexId: input.multiplexId, programName: input.programName },
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** Update a program in a multiplex. */
  updateMultiplexProgram(input: { multiplexId: string; programName: string; body: JsonObject; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("PUT", "UpdateMultiplexProgram", "/prod/multiplexes/{multiplexId}/programs/{programName}", {
      pathParams: { multiplexId: input.multiplexId, programName: input.programName },
      body: input.body,
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** Delete an expired reservation. */
  deleteReservation(input: { reservationId: string; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("DELETE", "DeleteReservation", "/prod/reservations/{reservationId}", {
      pathParams: { reservationId: input.reservationId },
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** Get the details of a reservation. */
  describeReservation(input: { reservationId: string; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("GET", "DescribeReservation", "/prod/reservations/{reservationId}", {
      pathParams: { reservationId: input.reservationId },
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** Update a reservation. */
  updateReservation(input: { reservationId: string; body: JsonObject; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("PUT", "UpdateReservation", "/prod/reservations/{reservationId}", {
      pathParams: { reservationId: input.reservationId },
      body: input.body,
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** Remove tags from a resource. */
  deleteTags(input: { resourceArn: string; tagKeys: ReadonlyArray<string>; headers?: Record<string, string>; signal?: AbortSignal }): Promise<void> {
    return this.send("DELETE", "DeleteTags", "/prod/tags/{resource-arn}#tagKeys", {
      pathParams: { "resource-arn": input.resourceArn },
      query: { tagKeys: input.tagKeys },
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** Get the details of an input device. */
  describeInputDevice(input: { inputDeviceId: string; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("GET", "DescribeInputDevice", "/prod/inputDevices/{inputDeviceId}", {
      pathParams: { inputDeviceId: input.inputDeviceId },
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** Update the parameters of an input device. */
  updateInputDevice(input: { inputDeviceId: string; body: JsonObject; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("PUT", "UpdateInputDevice", "/prod/inputDevices/{inputDeviceId}", {
      pathParams: { inputDeviceId: input.inputDeviceId },
      body: input.body,
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** Get the latest thumbnail sent by an input device. */
  describeInputDeviceThumbnail(input: { inputDeviceId: string; accept: string; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("GET", "DescribeInputDeviceThumbnail", "/prod/inputDevices/{inputDeviceId}/thumbnailData#accept", {
      pathParams: { inputDeviceId: input.inputDeviceId },
      query: { accept: input.accept },
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** Get the details of an offering. */
  describeOffering(input: { offeringId: string; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("GET", "DescribeOffering", "/prod/offerings/{offeringId}", {
      pathParams: { offeringId: input.offeringId },
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** Get the account configuration. */
  describeAccountConfiguration(input: { headers?: Record<string, string>; signal?: AbortSignal } = {}): Promise<JsonObject> {
    return this.send("GET", "DescribeAccountConfiguration", "/prod/accountConfiguration", input);
  }

  /** Update the account configuration. */
  updateAccountConfiguration(input: { body: JsonObject; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("PUT", "UpdateAccountConfiguration", "/prod/accountConfiguration", input);
  }

  /** Describe the latest thumbnails of a channel pipeline. */
  describeThumbnails(input: { channelId: string; pipelineId: string; thumbnailType: string; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("GET", "DescribeThumbnails", "/prod/channels/{channelId}/thumbnails#pipelineId&thumbnailType", {
      pathParams: { channelId: input.channelId },
      query: { pipelineId: input.pipelineId, thumbnailType: input.thumbnailType },
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** List input devices that are currently being transferred. */
  listInputDeviceTransfers(input: { transferType: string; query?: QueryParams; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("GET", "ListInputDeviceTransfers", "/prod/inputDeviceTransfers#transferType", {
      query: { ...input.query, transferType: input.transferType },
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** List input devices. */
  listInputDevices(input: { query?: QueryParams; headers?: Record<string, string>; signal?: AbortSignal } = {}): Promise<JsonObject> {
    return this.send("GET", "ListInputDevices", "/prod/inputDevices", input);
  }

  /** List offerings available for purchase. */
  listOfferings(input: { query?: QueryParams; headers?: Record<string, string>; signal?: AbortSignal } = {}): Promise<JsonObject> {
    return this.send("GET", "ListOfferings", "/prod/offerings", input);
  }

  /** List purchased reservations. */
  listReservations(input: { query?: QueryParams; headers?: Record<string, string>; signal?: AbortSignal } = {}): Promise<JsonObject> {
    return this.send("GET", "ListReservations", "/prod/reservations", input);
  }

  /** Purchase an offering, creating a reservation. */
  purchaseOffering(input: { offeringId: string; body: JsonObject; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("POST", "PurchaseOffering", "/prod/offerings/{offeringId}/purchase", {
      pathParams: { offeringId: input.offeringId },
      body: input.body,
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** Send a reboot command to an input device. */
  rebootInputDevice(input: { inputDeviceId: string; body?: JsonObject; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("POST", "RebootInputDevice", "/prod/inputDevices/{inputDeviceId}/reboot", {
      pathParams: { inputDeviceId: input.inputDeviceId },
      body: input.body,
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** Reject the transfer of an input device to your account. */
  rejectInputDeviceTransfer(input: { inputDeviceId: string; body?: JsonObject; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("POST", "RejectInputDeviceTransfer", "/prod/inputDevices/{inputDeviceId}/reject", {
      pathParams: { inputDeviceId: input.inputDeviceId },
      body: input.body,
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** Start an existing channel. */
  startChannel(input: { channelId: string; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("POST", "StartChannel", "/prod/channels/{channelId}/start", {
      pathParams: { channelId: input.channelId },
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** Start a maintenance window for an input device. */
  startInputDeviceMaintenanceWindow(input: { inputDeviceId: string; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("POST", "StartInputDeviceMaintenanceWindow", "/prod/inputDevices/{inputDeviceId}/startInputDeviceMaintenanceWindow", {
      pathParams: { inputDeviceId: input.inputDeviceId },
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** Start (run) a multiplex. */
  startMultiplex(input: { multiplexId: string; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("POST", "StartMultiplex", "/prod/multiplexes/{multiplexId}/start", {
      pathParams: { multiplexId: input.multiplexId },
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** Stop a running channel. */
  stopChannel(input: { channelId: string; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("POST", "StopChannel", "/prod/channels/{channelId}/stop", {
      pathParams: { channelId: input.channelId },
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** Stop a running multiplex. */
  stopMultiplex(input: { multiplexId: string; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("POST", "StopMultiplex", "/prod/multiplexes/{multiplexId}/stop", {
      pathParams: { multiplexId: input.multiplexId },
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** Start a transfer of an input device to another AWS account. */
  transferInputDevice(input: { inputDeviceId: string; body?: JsonObject; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("POST", "TransferInputDevice", "/prod/inputDevices/{inputDeviceId}/transfer", {
      pathParams: { inputDeviceId: input.inputDeviceId },
      body: input.body,
      headers: input.headers,
      signal: input.signal,
    });
  }

  /** Change the class of a channel. */
  updateChannelClass(input: { channelId: string; body: JsonObject; headers?: Record<string, string>; signal?: AbortSignal }): Promise<JsonObject> {
    return this.send("PUT", "UpdateChannelClass", "/prod/channels/{channelId}/channelClass", {
      pathParams: { channelId: input.channelId },
      body: input.body,
      headers: input.headers,
      signal: input.signal,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: MediaLiveClientConfig = {}): MediaLiveClient {
  return new MediaLiveClient(config);
}
