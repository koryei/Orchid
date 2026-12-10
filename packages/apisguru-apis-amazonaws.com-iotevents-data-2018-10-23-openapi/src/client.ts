/**
 * Zero-dependency TypeScript SDK for the AWS IoT Events Data Plane API
 * (2018-10-23).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation maps 1:1 to the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-iotevents-data-2018-10-23-openapi.json`.
 */
import { appendQuery, expandPath, resolveSameOrigin } from "./url";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link IotEventsDataClient}. */
export interface IotEventsDataClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class IotEventsDataApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "IotEventsDataApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://data.iotevents.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Name of the alarm model. */
export type AlarmModelName = string;
/** Name of the detector model. */
export type DetectorModelName = string;
/** Key value identifying a device or system. */
export type KeyValue = string;
/** Unique request identifier inside one batch. */
export type RequestId = string;
/** Unique message identifier inside one batch. */
export type MessageId = string;
/** Human readable note attached to an alarm action. */
export type Note = string;
/** A cursor returned by a paginated list operation. */
export type NextToken = string;
/** Error codes reported per entry of a batch operation. */
export type ErrorCode =
  | "ResourceNotFoundException"
  | "InvalidRequestException"
  | "InternalFailureException"
  | "ServiceUnavailableException"
  | "ThrottlingException";
/** Lifecycle state of an alarm. */
export type AlarmStateName =
  | "DISABLED"
  | "NORMAL"
  | "ACTIVE"
  | "ACKNOWLEDGED"
  | "SNOOZE_DISABLED"
  | "LATCHED";
/** Comparison operator used by a simple rule evaluation. */
export type ComparisonOperator =
  | "GREATER"
  | "GREATER_OR_EQUAL"
  | "LESS"
  | "LESS_OR_EQUAL"
  | "EQUAL"
  | "NOT_EQUAL";
/** Action a customer may take in response to an alarm. */
export type CustomerActionName = "SNOOZE" | "ENABLE" | "DISABLE" | "ACKNOWLEDGE" | "RESET";
/** System event trigger type. */
export type TriggerType = "SNOOZE_TIMEOUT";
/** Event type emitted by the alarm state machine. */
export type EventType = "STATE_CHANGE";

/** Acknowledge one alarm. */
export interface AcknowledgeAlarmActionRequest {
  requestId: RequestId;
  alarmModelName: AlarmModelName;
  keyValue?: KeyValue;
  note?: Note;
}

/** Disable one alarm. */
export interface DisableAlarmActionRequest {
  requestId: RequestId;
  alarmModelName: AlarmModelName;
  keyValue?: KeyValue;
  note?: Note;
}

/** Enable one alarm. */
export interface EnableAlarmActionRequest {
  requestId: RequestId;
  alarmModelName: AlarmModelName;
  keyValue?: KeyValue;
  note?: Note;
}

/** Reset one alarm. */
export interface ResetAlarmActionRequest {
  requestId: RequestId;
  alarmModelName: AlarmModelName;
  keyValue?: KeyValue;
  note?: Note;
}

/** Snooze one alarm for a duration. */
export interface SnoozeAlarmActionRequest {
  requestId: RequestId;
  alarmModelName: AlarmModelName;
  keyValue?: KeyValue;
  note?: Note;
  snoozeDuration: number;
}

/** Delete one detector. */
export interface DeleteDetectorRequest {
  messageId: MessageId;
  detectorModelName: DetectorModelName;
  keyValue?: KeyValue;
}

/** Message ingested by an input. */
export interface Message {
  messageId: MessageId;
  inputName: string;
  payload: string;
  timestamp?: { timeInMillis?: number };
}

/** New timer setting. */
export interface TimerDefinition {
  name: string;
  seconds: number;
}

/** New variable setting. */
export interface VariableDefinition {
  name: string;
  value: string;
}

/** New state of a detector instance. */
export interface DetectorStateDefinition {
  stateName: string;
  variables: VariableDefinition[];
  timers: TimerDefinition[];
}

/** Update one detector instance. */
export interface UpdateDetectorRequest {
  messageId: MessageId;
  detectorModelName: DetectorModelName;
  keyValue?: KeyValue;
  state: DetectorStateDefinition;
}

/** Per-entry error returned by a batch alarm action. */
export interface BatchAlarmActionErrorEntry {
  requestId?: RequestId;
  errorCode?: ErrorCode;
  errorMessage?: string;
}

/** Per-entry error returned by a batch detector operation. */
export interface BatchErrorEntry {
  messageId?: MessageId;
  errorCode?: ErrorCode;
  errorMessage?: string;
}

export interface BatchAcknowledgeAlarmRequest {
  acknowledgeActionRequests: AcknowledgeAlarmActionRequest[];
}

export interface BatchAcknowledgeAlarmResponse extends JsonObject {
  errorEntries?: BatchAlarmActionErrorEntry[];
}

export interface BatchDeleteDetectorRequest {
  detectors: DeleteDetectorRequest[];
}

export interface BatchDeleteDetectorResponse extends JsonObject {
  batchDeleteDetectorErrorEntries?: BatchErrorEntry[];
}

export interface BatchDisableAlarmRequest {
  disableActionRequests: DisableAlarmActionRequest[];
}

export interface BatchDisableAlarmResponse extends JsonObject {
  errorEntries?: BatchAlarmActionErrorEntry[];
}

export interface BatchEnableAlarmRequest {
  enableActionRequests: EnableAlarmActionRequest[];
}

export interface BatchEnableAlarmResponse extends JsonObject {
  errorEntries?: BatchAlarmActionErrorEntry[];
}

export interface BatchPutMessageRequest {
  messages: Message[];
}

export interface BatchPutMessageResponse extends JsonObject {
  BatchPutMessageErrorEntries?: BatchErrorEntry[];
}

export interface BatchResetAlarmRequest {
  resetActionRequests: ResetAlarmActionRequest[];
}

export interface BatchResetAlarmResponse extends JsonObject {
  errorEntries?: BatchAlarmActionErrorEntry[];
}

export interface BatchSnoozeAlarmRequest {
  snoozeActionRequests: SnoozeAlarmActionRequest[];
}

export interface BatchSnoozeAlarmResponse extends JsonObject {
  errorEntries?: BatchAlarmActionErrorEntry[];
}

export interface BatchUpdateDetectorRequest {
  detectors: UpdateDetectorRequest[];
}

export interface BatchUpdateDetectorResponse extends JsonObject {
  batchUpdateDetectorErrorEntries?: BatchErrorEntry[];
}

export interface DescribeAlarmRequest {
  alarmModelName: AlarmModelName;
  keyValue?: KeyValue;
}

export interface DescribeAlarmResponse extends JsonObject {
  alarm?: JsonObject;
}

export interface DescribeDetectorRequest {
  detectorModelName: DetectorModelName;
  keyValue?: KeyValue;
}

export interface DescribeDetectorResponse extends JsonObject {
  detector?: JsonObject;
}

export interface ListAlarmsRequest {
  alarmModelName: AlarmModelName;
  nextToken?: NextToken;
  maxResults?: number;
}

export interface ListAlarmsResponse extends JsonObject {
  alarmSummaries?: JsonObject[];
  nextToken?: NextToken;
}

export interface ListDetectorsRequest {
  detectorModelName: DetectorModelName;
  stateName?: string;
  nextToken?: NextToken;
  maxResults?: number;
}

export interface ListDetectorsResponse extends JsonObject {
  detectorSummaries?: JsonObject[];
  nextToken?: NextToken;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = [
  { method: "POST", path: "/alarms/acknowledge", operationId: "BatchAcknowledgeAlarm" },
  { method: "POST", path: "/detectors/delete", operationId: "BatchDeleteDetector" },
  { method: "POST", path: "/alarms/disable", operationId: "BatchDisableAlarm" },
  { method: "POST", path: "/alarms/enable", operationId: "BatchEnableAlarm" },
  { method: "POST", path: "/inputs/messages", operationId: "BatchPutMessage" },
  { method: "POST", path: "/alarms/reset", operationId: "BatchResetAlarm" },
  { method: "POST", path: "/alarms/snooze", operationId: "BatchSnoozeAlarm" },
  { method: "POST", path: "/detectors", operationId: "BatchUpdateDetector" },
  { method: "GET", path: "/alarms/{alarmModelName}/keyValues/", operationId: "DescribeAlarm" },
  { method: "GET", path: "/detectors/{detectorModelName}/keyValues/", operationId: "DescribeDetector" },
  { method: "GET", path: "/alarms/{alarmModelName}", operationId: "ListAlarms" },
  { method: "GET", path: "/detectors/{detectorModelName}", operationId: "ListDetectors" },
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
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for the AWS IoT Events Data Plane API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class IotEventsDataClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: IotEventsDataClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://data.iotevents.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async request<T>(
    operationId: string,
    method: string,
    path: string,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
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
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new IotEventsDataApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof IotEventsDataApiError) {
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

  /** Acknowledges one or more alarms. */
  batchAcknowledgeAlarm(
    input: BatchAcknowledgeAlarmRequest,
    options?: RequestOptions
  ): Promise<BatchAcknowledgeAlarmResponse> {
    return this.request<BatchAcknowledgeAlarmResponse>(
      "BatchAcknowledgeAlarm",
      "POST",
      "/alarms/acknowledge",
      { acknowledgeActionRequests: input.acknowledgeActionRequests },
      options
    );
  }

  /** Deletes one or more detectors. */
  batchDeleteDetector(
    input: BatchDeleteDetectorRequest,
    options?: RequestOptions
  ): Promise<BatchDeleteDetectorResponse> {
    return this.request<BatchDeleteDetectorResponse>(
      "BatchDeleteDetector",
      "POST",
      "/detectors/delete",
      { detectors: input.detectors },
      options
    );
  }

  /** Disables one or more alarms. */
  batchDisableAlarm(
    input: BatchDisableAlarmRequest,
    options?: RequestOptions
  ): Promise<BatchDisableAlarmResponse> {
    return this.request<BatchDisableAlarmResponse>(
      "BatchDisableAlarm",
      "POST",
      "/alarms/disable",
      { disableActionRequests: input.disableActionRequests },
      options
    );
  }

  /** Enables one or more alarms. */
  batchEnableAlarm(
    input: BatchEnableAlarmRequest,
    options?: RequestOptions
  ): Promise<BatchEnableAlarmResponse> {
    return this.request<BatchEnableAlarmResponse>(
      "BatchEnableAlarm",
      "POST",
      "/alarms/enable",
      { enableActionRequests: input.enableActionRequests },
      options
    );
  }

  /** Sends a set of messages to the IoT Events system. */
  batchPutMessage(
    input: BatchPutMessageRequest,
    options?: RequestOptions
  ): Promise<BatchPutMessageResponse> {
    return this.request<BatchPutMessageResponse>(
      "BatchPutMessage",
      "POST",
      "/inputs/messages",
      { messages: input.messages },
      options
    );
  }

  /** Resets one or more alarms. */
  batchResetAlarm(
    input: BatchResetAlarmRequest,
    options?: RequestOptions
  ): Promise<BatchResetAlarmResponse> {
    return this.request<BatchResetAlarmResponse>(
      "BatchResetAlarm",
      "POST",
      "/alarms/reset",
      { resetActionRequests: input.resetActionRequests },
      options
    );
  }

  /** Changes one or more alarms to snooze mode. */
  batchSnoozeAlarm(
    input: BatchSnoozeAlarmRequest,
    options?: RequestOptions
  ): Promise<BatchSnoozeAlarmResponse> {
    return this.request<BatchSnoozeAlarmResponse>(
      "BatchSnoozeAlarm",
      "POST",
      "/alarms/snooze",
      { snoozeActionRequests: input.snoozeActionRequests },
      options
    );
  }

  /** Updates the state, variable values and timers of one or more detectors. */
  batchUpdateDetector(
    input: BatchUpdateDetectorRequest,
    options?: RequestOptions
  ): Promise<BatchUpdateDetectorResponse> {
    return this.request<BatchUpdateDetectorResponse>(
      "BatchUpdateDetector",
      "POST",
      "/detectors",
      { detectors: input.detectors },
      options
    );
  }

  /** Retrieves information about an alarm. */
  describeAlarm(
    input: DescribeAlarmRequest,
    options?: RequestOptions
  ): Promise<DescribeAlarmResponse> {
    const path = appendQuery(
      expandPath("/alarms/{alarmModelName}/keyValues/", { alarmModelName: input.alarmModelName }),
      { keyValue: input.keyValue }
    );
    return this.request<DescribeAlarmResponse>("DescribeAlarm", "GET", path, undefined, options);
  }

  /** Returns information about the specified detector instance. */
  describeDetector(
    input: DescribeDetectorRequest,
    options?: RequestOptions
  ): Promise<DescribeDetectorResponse> {
    const path = appendQuery(
      expandPath("/detectors/{detectorModelName}/keyValues/", {
        detectorModelName: input.detectorModelName,
      }),
      { keyValue: input.keyValue }
    );
    return this.request<DescribeDetectorResponse>("DescribeDetector", "GET", path, undefined, options);
  }

  /** Lists one or more alarms. */
  listAlarms(input: ListAlarmsRequest, options?: RequestOptions): Promise<ListAlarmsResponse> {
    const path = appendQuery(expandPath("/alarms/{alarmModelName}", { alarmModelName: input.alarmModelName }), {
      nextToken: input.nextToken,
      maxResults: input.maxResults,
    });
    return this.request<ListAlarmsResponse>("ListAlarms", "GET", path, undefined, options);
  }

  /** Lists detectors (the instances of a detector model). */
  listDetectors(
    input: ListDetectorsRequest,
    options?: RequestOptions
  ): Promise<ListDetectorsResponse> {
    const path = appendQuery(
      expandPath("/detectors/{detectorModelName}", { detectorModelName: input.detectorModelName }),
      { stateName: input.stateName, nextToken: input.nextToken, maxResults: input.maxResults }
    );
    return this.request<ListDetectorsResponse>("ListDetectors", "GET", path, undefined, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: IotEventsDataClientConfig = {}): IotEventsDataClient {
  return new IotEventsDataClient(config);
}
