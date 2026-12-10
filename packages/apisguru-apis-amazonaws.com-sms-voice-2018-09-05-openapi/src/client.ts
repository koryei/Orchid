/**
 * Zero-dependency TypeScript SDK for the Amazon Pinpoint SMS and Voice
 * Service (2018-09-05).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Requests
 * follow the AWS REST-JSON protocol: JSON bodies, `{Placeholder}` path
 * templates and optional query parameters.
 */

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

/** Configuration for {@link SmsVoiceClient}. */
export interface SmsVoiceClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class SmsVoiceApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "SmsVoiceApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://sms-voice.pinpoint.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_NAME = "sms-voice";

/** A plain string value. */
export type StringValue = string;
/** A non-empty string value. */
export type NonEmptyString = string;
/** Word characters with delimiters, used for configuration set names. */
export type WordCharactersWithDelimiters = string;

/** The types of events that are sent to an event destination. */
export type EventType =
  | "INITIATED_CALL"
  | "RINGING"
  | "ANSWERED"
  | "COMPLETED_CALL"
  | "BUSY"
  | "FAILED"
  | "NO_ANSWER";

/** An object that contains information about a CloudWatch Logs destination. */
export interface CloudWatchLogsDestination {
  IamRoleArn?: StringValue;
  LogGroupArn?: StringValue;
}

/** An object that contains information about a Kinesis Firehose destination. */
export interface KinesisFirehoseDestination {
  DeliveryStreamArn?: StringValue;
  IamRoleArn?: StringValue;
}

/** An object that contains information about an SNS destination.
 *
 * Note: the specification documents the SNS topic under `TopicArn`.
 */
export interface SnsDestination {
  TopicArn?: StringValue;
}

/** A definition of one event destination used in create/update bodies. */
export interface EventDestinationDefinition {
  CloudWatchLogsDestination?: CloudWatchLogsDestination;
  Enabled?: boolean;
  KinesisFirehoseDestination?: KinesisFirehoseDestination;
  MatchingEventTypes?: EventType[];
  SnsDestination?: SnsDestination;
}

/** An event destination as returned by the read operation. */
export interface EventDestination extends EventDestinationDefinition {
  Name?: StringValue;
}

/** A text message rendered with Amazon Pinpoint Voice Instructions markup. */
export interface CallInstructionsMessageType {
  Text?: NonEmptyString;
}

/** A message that contains unformatted text. */
export interface PlainTextMessageType {
  LanguageCode?: StringValue;
  Text?: NonEmptyString;
  VoiceId?: StringValue;
}

/** A message that contains SSML-formatted text. */
export interface SSMLMessageType {
  LanguageCode?: StringValue;
  Text?: NonEmptyString;
  VoiceId?: StringValue;
}

/** A voice message plus information about the recipient. */
export interface VoiceMessageContent {
  CallInstructionsMessage?: CallInstructionsMessageType;
  PlainTextMessage?: PlainTextMessageType;
  SSMLMessage?: SSMLMessageType;
}

/** Body of {@link SmsVoiceClient.createConfigurationSet}. */
export interface CreateConfigurationSetRequest extends JsonObject {
  ConfigurationSetName?: WordCharactersWithDelimiters;
}

/** Body of {@link SmsVoiceClient.createConfigurationSetEventDestination}. */
export interface CreateConfigurationSetEventDestinationRequest extends JsonObject {
  EventDestination?: EventDestinationDefinition;
  EventDestinationName?: NonEmptyString;
}

/** Body of {@link SmsVoiceClient.updateConfigurationSetEventDestination}. */
export interface UpdateConfigurationSetEventDestinationRequest extends JsonObject {
  EventDestination?: EventDestinationDefinition;
}

/** Body of {@link SmsVoiceClient.sendVoiceMessage}. */
export interface SendVoiceMessageRequest extends JsonObject {
  CallerId?: StringValue;
  ConfigurationSetName?: WordCharactersWithDelimiters;
  Content?: VoiceMessageContent;
  DestinationPhoneNumber?: NonEmptyString;
  OriginationPhoneNumber?: NonEmptyString;
}

/** Query parameters of {@link SmsVoiceClient.listConfigurationSets}. */
export interface ListConfigurationSetsQuery {
  NextToken?: string;
  PageSize?: string;
}

/** Response of the create configuration set operation. */
export type CreateConfigurationSetResponse = JsonObject;
/** Response of the list configuration sets operation. */
export interface ListConfigurationSetsResponse extends JsonObject {
  ConfigurationSets?: WordCharactersWithDelimiters[];
  NextToken?: string;
}
/** Response of the create event destination operation. */
export type CreateConfigurationSetEventDestinationResponse = JsonObject;
/** Response of the get event destinations operation. */
export interface GetConfigurationSetEventDestinationsResponse extends JsonObject {
  EventDestinations?: EventDestination[];
}
/** Response of the delete configuration set operation. */
export type DeleteConfigurationSetResponse = JsonObject;
/** Response of the delete event destination operation. */
export type DeleteConfigurationSetEventDestinationResponse = JsonObject;
/** Response of the update event destination operation. */
export type UpdateConfigurationSetEventDestinationResponse = JsonObject;
/** Response of the send voice message operation. */
export interface SendVoiceMessageResponse extends JsonObject {
  MessageId?: StringValue;
}

/** Path of the configuration sets collection. */
export const CONFIGURATION_SETS_PATH = "/v1/sms-voice/configuration-sets";
/** Path template of one configuration set. */
export const CONFIGURATION_SET_PATH = "/v1/sms-voice/configuration-sets/{ConfigurationSetName}";
/** Path template of the event destination collection of one configuration set. */
export const EVENT_DESTINATIONS_PATH =
  "/v1/sms-voice/configuration-sets/{ConfigurationSetName}/event-destinations";
/** Path template of one event destination. */
export const EVENT_DESTINATION_PATH =
  "/v1/sms-voice/configuration-sets/{ConfigurationSetName}/event-destinations/{EventDestinationName}";
/** Path of the voice message operation. */
export const VOICE_MESSAGE_PATH = "/v1/sms-voice/voice/message";

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "CreateConfigurationSet",
  "ListConfigurationSets",
  "CreateConfigurationSetEventDestination",
  "GetConfigurationSetEventDestinations",
  "DeleteConfigurationSet",
  "DeleteConfigurationSetEventDestination",
  "UpdateConfigurationSetEventDestination",
  "SendVoiceMessage",
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = [
  { method: "POST", path: CONFIGURATION_SETS_PATH, operationId: "CreateConfigurationSet" },
  { method: "GET", path: CONFIGURATION_SETS_PATH, operationId: "ListConfigurationSets" },
  {
    method: "POST",
    path: EVENT_DESTINATIONS_PATH,
    operationId: "CreateConfigurationSetEventDestination",
  },
  {
    method: "GET",
    path: EVENT_DESTINATIONS_PATH,
    operationId: "GetConfigurationSetEventDestinations",
  },
  { method: "DELETE", path: CONFIGURATION_SET_PATH, operationId: "DeleteConfigurationSet" },
  {
    method: "DELETE",
    path: EVENT_DESTINATION_PATH,
    operationId: "DeleteConfigurationSetEventDestination",
  },
  {
    method: "PUT",
    path: EVENT_DESTINATION_PATH,
    operationId: "UpdateConfigurationSetEventDestination",
  },
  { method: "POST", path: VOICE_MESSAGE_PATH, operationId: "SendVoiceMessage" },
];

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/**
 * Substitutes `{Placeholder}` segments of `path` with encoded path parameters,
 * refusing values that could escape their segment (traversal, separators).
 */
export function expandPath(
  path: string,
  params?: Record<string, string | number | boolean>
): string {
  return path.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const value = params?.[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    const raw = String(value);
    if (
      raw.length === 0 ||
      raw.includes("..") ||
      raw.includes("/") ||
      raw.includes("\\") ||
      raw.includes("%2e") ||
      raw.includes("%2E")
    ) {
      throw new Error(`Unsafe path parameter ${key}: ${raw}`);
    }
    return encodeURIComponent(raw);
  });
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.trim().length === 0) {
    return {};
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

function assertNoCrlf(name: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in header ${name}`);
  }
  return value;
}

interface InvokeOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | undefined>;
  body?: JsonObject;
  options?: RequestOptions;
}

/**
 * Client for Amazon Pinpoint SMS and Voice.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff, header
 * hygiene) live in one place so each endpoint method stays a thin, typed
 * wrapper.
 */
export class SmsVoiceClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: SmsVoiceClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://sms-voice.pinpoint.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Path template of one operation. */
  operationPath(operationId: OperationId): string {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    return endpoint === undefined ? "/" : endpoint.path;
  }

  private async invoke<T>(
    operationId: OperationId,
    method: string,
    path: string,
    config: InvokeOptions = {}
  ): Promise<T> {
    const expanded = expandPath(path, config.pathParams);
    const url = new URL(this.buildUrl(expanded));
    if (config.query !== undefined) {
      for (const [key, value] of Object.entries(config.query)) {
        if (value !== undefined) {
          url.searchParams.set(key, value);
        }
      }
    }
    const payload = config.body === undefined ? undefined : JSON.stringify(config.body);
    const external = config.options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        if (external.aborted) {
          controller.abort();
        }
        external.addEventListener("abort", onAbort);
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(config.options?.headers ?? {})) {
          headers.set(key, assertNoCrlf(key, value));
        }
        const response = await this.fetchImpl(url.toString(), {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (
          external?.aborted !== true &&
          RETRYABLE_STATUS.has(response.status) &&
          attempt < this.maxRetries
        ) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new SmsVoiceApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof SmsVoiceApiError || external?.aborted === true) {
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

  /** Creates a new configuration set. */
  createConfigurationSet(
    input: CreateConfigurationSetRequest = {},
    options?: RequestOptions
  ): Promise<CreateConfigurationSetResponse> {
    return this.invoke<CreateConfigurationSetResponse>(
      "CreateConfigurationSet",
      "POST",
      CONFIGURATION_SETS_PATH,
      { body: input, options }
    );
  }

  /** Lists the configuration sets of the account in the current region. */
  listConfigurationSets(
    query: ListConfigurationSetsQuery = {},
    options?: RequestOptions
  ): Promise<ListConfigurationSetsResponse> {
    return this.invoke<ListConfigurationSetsResponse>(
      "ListConfigurationSets",
      "GET",
      CONFIGURATION_SETS_PATH,
      { query: { NextToken: query.NextToken, PageSize: query.PageSize }, options }
    );
  }

  /** Creates a new event destination in a configuration set. */
  createConfigurationSetEventDestination(
    configurationSetName: string,
    input: CreateConfigurationSetEventDestinationRequest = {},
    options?: RequestOptions
  ): Promise<CreateConfigurationSetEventDestinationResponse> {
    return this.invoke<CreateConfigurationSetEventDestinationResponse>(
      "CreateConfigurationSetEventDestination",
      "POST",
      EVENT_DESTINATIONS_PATH,
      { pathParams: { ConfigurationSetName: configurationSetName }, body: input, options }
    );
  }

  /** Describes the event destinations of a configuration set. */
  getConfigurationSetEventDestinations(
    configurationSetName: string,
    options?: RequestOptions
  ): Promise<GetConfigurationSetEventDestinationsResponse> {
    return this.invoke<GetConfigurationSetEventDestinationsResponse>(
      "GetConfigurationSetEventDestinations",
      "GET",
      EVENT_DESTINATIONS_PATH,
      { pathParams: { ConfigurationSetName: configurationSetName }, options }
    );
  }

  /** Deletes an existing configuration set. */
  deleteConfigurationSet(
    configurationSetName: string,
    options?: RequestOptions
  ): Promise<DeleteConfigurationSetResponse> {
    return this.invoke<DeleteConfigurationSetResponse>(
      "DeleteConfigurationSet",
      "DELETE",
      CONFIGURATION_SET_PATH,
      { pathParams: { ConfigurationSetName: configurationSetName }, options }
    );
  }

  /** Deletes an event destination from a configuration set. */
  deleteConfigurationSetEventDestination(
    configurationSetName: string,
    eventDestinationName: string,
    options?: RequestOptions
  ): Promise<DeleteConfigurationSetEventDestinationResponse> {
    return this.invoke<DeleteConfigurationSetEventDestinationResponse>(
      "DeleteConfigurationSetEventDestination",
      "DELETE",
      EVENT_DESTINATION_PATH,
      {
        pathParams: {
          ConfigurationSetName: configurationSetName,
          EventDestinationName: eventDestinationName,
        },
        options,
      }
    );
  }

  /** Updates an event destination in a configuration set. */
  updateConfigurationSetEventDestination(
    configurationSetName: string,
    eventDestinationName: string,
    input: UpdateConfigurationSetEventDestinationRequest = {},
    options?: RequestOptions
  ): Promise<UpdateConfigurationSetEventDestinationResponse> {
    return this.invoke<UpdateConfigurationSetEventDestinationResponse>(
      "UpdateConfigurationSetEventDestination",
      "PUT",
      EVENT_DESTINATION_PATH,
      {
        pathParams: {
          ConfigurationSetName: configurationSetName,
          EventDestinationName: eventDestinationName,
        },
        body: input,
        options,
      }
    );
  }

  /** Creates a voice message and sends it to a recipient's phone number. */
  sendVoiceMessage(
    input: SendVoiceMessageRequest = {},
    options?: RequestOptions
  ): Promise<SendVoiceMessageResponse> {
    return this.invoke<SendVoiceMessageResponse>(
      "SendVoiceMessage",
      "POST",
      VOICE_MESSAGE_PATH,
      { body: input, options }
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: SmsVoiceClientConfig = {}): SmsVoiceClient {
  return new SmsVoiceClient(config);
}
