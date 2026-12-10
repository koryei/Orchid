/**
 * Zero-dependency TypeScript SDK for Amazon Pinpoint SMS and Voice, version 2
 * (API version 2022-03-31).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. The service speaks the AWS JSON 1.1 protocol: every
 * operation is a POST to the service root carrying an `X-Amz-Target` header
 * that selects the operation, plus a JSON request body.
 */

/** Free-form JSON object used for request and response payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Payload accepted by an operation. */
export interface OperationInput extends JsonObject {}

/** Payload returned by an operation. */
export type OperationOutput = JsonObject;

/** One entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-request options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link SmsVoiceV2Client}. */
export interface SmsVoiceV2ClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class SmsVoiceV2ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "SmsVoiceV2ApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

/** Default AWS region used when none is configured. */
export const DEFAULT_REGION = "us-east-1";
/** Default service endpoint for {@link DEFAULT_REGION}. */
export const DEFAULT_BASE_URL = `https://sms-voice.${DEFAULT_REGION}.amazonaws.com`;
/** Prefix of the `X-Amz-Target` operation selector. */
export const SERVICE_TARGET_PREFIX = "PinpointSMSVoiceV2";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "AssociateOriginationIdentity",
  "CreateConfigurationSet",
  "CreateEventDestination",
  "CreateOptOutList",
  "CreatePool",
  "DeleteConfigurationSet",
  "DeleteDefaultMessageType",
  "DeleteDefaultSenderId",
  "DeleteEventDestination",
  "DeleteKeyword",
  "DeleteOptOutList",
  "DeleteOptedOutNumber",
  "DeletePool",
  "DeleteTextMessageSpendLimitOverride",
  "DeleteVoiceMessageSpendLimitOverride",
  "DescribeAccountAttributes",
  "DescribeAccountLimits",
  "DescribeConfigurationSets",
  "DescribeKeywords",
  "DescribeOptOutLists",
  "DescribeOptedOutNumbers",
  "DescribePhoneNumbers",
  "DescribePools",
  "DescribeSenderIds",
  "DescribeSpendLimits",
  "DisassociateOriginationIdentity",
  "ListPoolOriginationIdentities",
  "ListTagsForResource",
  "PutKeyword",
  "PutOptedOutNumber",
  "ReleasePhoneNumber",
  "RequestPhoneNumber",
  "SendTextMessage",
  "SendVoiceMessage",
  "SetDefaultMessageType",
  "SetDefaultSenderId",
  "SetTextMessageSpendLimitOverride",
  "SetVoiceMessageSpendLimitOverride",
  "TagResource",
  "UntagResource",
  "UpdateEventDestination",
  "UpdatePhoneNumber",
  "UpdatePool",
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`,
  operationId,
}));

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the configured origin (SSRF guard).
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

/**
 * Inserts query parameters before the `#fragment` of `path` so they stay on the
 * wire without disturbing the `X-Amz-Target` selector. Empty values are dropped.
 */
export function appendQuery(
  path: string,
  params: Record<string, string | number | undefined>
): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    entries.push([key, String(value)]);
  }
  if (entries.length === 0) {
    return path;
  }
  const qs = new URLSearchParams(entries).toString();
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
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

function errorCode(body: unknown): string | undefined {
  if (body !== null && typeof body === "object" && "__type" in body) {
    const raw = (body as Record<string, unknown>)["__type"];
    if (typeof raw === "string") {
      const at = raw.indexOf("#");
      return at < 0 ? raw : raw.slice(at + 1);
    }
  }
  return undefined;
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

/** Request body of AssociateOriginationIdentity. */
export interface AssociateOriginationIdentityRequest extends OperationInput {
  PoolId: string;
  OriginationIdentity: string;
  IsoCountryCode: string;
}

/** Request body of CreateConfigurationSet. */
export interface CreateConfigurationSetRequest extends OperationInput {
  ConfigurationSetName: string;
}

/** Request body of CreateEventDestination. */
export interface CreateEventDestinationRequest extends OperationInput {
  ConfigurationSetName: string;
  EventDestinationName: string;
  MatchingEventTypes: string[];
}

/** Request body of CreateOptOutList. */
export interface CreateOptOutListRequest extends OperationInput {
  OptOutListName: string;
}

/** Request body of CreatePool. */
export interface CreatePoolRequest extends OperationInput {
  OriginationIdentity: string;
  IsoCountryCode: string;
  MessageType: string;
}

/** Request body of DeleteKeyword. */
export interface DeleteKeywordRequest extends OperationInput {
  OriginationIdentity: string;
  Keyword: string;
}

/** Request body of DeleteOptedOutNumber. */
export interface DeleteOptedOutNumberRequest extends OperationInput {
  OptOutListName: string;
  OptedOutNumber: string;
}

/** Request body of DisassociateOriginationIdentity. */
export interface DisassociateOriginationIdentityRequest extends OperationInput {
  PoolId: string;
  OriginationIdentity: string;
  IsoCountryCode: string;
}

/** Request body of ListPoolOriginationIdentities. */
export interface ListPoolOriginationIdentitiesRequest extends OperationInput {
  PoolId: string;
}

/** Request body of ListTagsForResource. */
export interface ListTagsForResourceRequest extends OperationInput {
  ResourceArn: string;
}

/** Request body of PutKeyword. */
export interface PutKeywordRequest extends OperationInput {
  OriginationIdentity: string;
  Keyword: string;
  KeywordMessage: string;
}

/** Request body of PutOptedOutNumber. */
export interface PutOptedOutNumberRequest extends OperationInput {
  OptOutListName: string;
  OptedOutNumber: string;
}

/** Request body of RequestPhoneNumber. */
export interface RequestPhoneNumberRequest extends OperationInput {
  IsoCountryCode: string;
  MessageType: string;
  NumberCapabilities: string[];
  NumberType: string;
}

/** Request body of SendTextMessage. */
export interface SendTextMessageRequest extends OperationInput {
  DestinationPhoneNumber: string;
}

/** Request body of SendVoiceMessage. */
export interface SendVoiceMessageRequest extends OperationInput {
  DestinationPhoneNumber: string;
  OriginationIdentity: string;
}

/** Request body of SetDefaultMessageType. */
export interface SetDefaultMessageTypeRequest extends OperationInput {
  ConfigurationSetName: string;
  MessageType: string;
}

/** Request body of SetDefaultSenderId. */
export interface SetDefaultSenderIdRequest extends OperationInput {
  ConfigurationSetName: string;
  SenderId: string;
}

/** Request body of the monthly spend limit override setters. */
export interface SpendLimitOverrideRequest extends OperationInput {
  MonthlyLimit: number;
}

/** Request body of TagResource. */
export interface TagResourceRequest extends OperationInput {
  ResourceArn: string;
  Tags: Array<{ Key: string; Value: string }>;
}

/** Request body of UntagResource. */
export interface UntagResourceRequest extends OperationInput {
  ResourceArn: string;
  TagKeys: string[];
}

/** Request body of UpdateEventDestination. */
export interface UpdateEventDestinationRequest extends OperationInput {
  ConfigurationSetName: string;
  EventDestinationName: string;
}

/** Request body of UpdatePhoneNumber. */
export interface UpdatePhoneNumberRequest extends OperationInput {
  PhoneNumberId: string;
}

/** Request body of UpdatePool. */
export interface UpdatePoolRequest extends OperationInput {
  PoolId: string;
}

/**
 * Client for Amazon Pinpoint SMS and Voice, version 2.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff, origin
 * locking) live in one place so each endpoint method stays a thin, typed
 * wrapper around {@link SmsVoiceV2Client.call}.
 */
export class SmsVoiceV2Client {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: SmsVoiceV2ClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://sms-voice.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      "Content-Type": "application/x-amz-json-1.1",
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

  /** Path of one operation, including its `X-Amz-Target` selector. */
  operationPath(operationId: OperationId): string {
    return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
  }

  /**
   * Invokes one operation. Pagination fields (`MaxResults`, `NextToken`) found
   * in the body are mirrored into the query string, as the service documents
   * them as query parameters as well.
   */
  async call(
    operationId: OperationId,
    body?: OperationInput,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    const query: Record<string, string | number | undefined> = {};
    if (body !== undefined) {
      const maxResults = body["MaxResults"];
      const nextToken = body["NextToken"];
      if (typeof maxResults === "number") {
        query["MaxResults"] = maxResults;
      }
      if (typeof nextToken === "string") {
        query["NextToken"] = nextToken;
      }
    }
    const url = this.buildUrl(appendQuery(this.operationPath(operationId), query));
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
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
        headers.set("X-Amz-Target", `${SERVICE_TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as OperationOutput;
        }
        if (
          external?.aborted !== true &&
          RETRYABLE_STATUS.has(response.status) &&
          attempt < this.maxRetries
        ) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new SmsVoiceV2ApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof SmsVoiceV2ApiError || external?.aborted === true) {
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

  /** Associates the specified origination identity with a pool. */
  associateOriginationIdentity(
    body: AssociateOriginationIdentityRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.call("AssociateOriginationIdentity", body, options);
  }

  /** Creates a new configuration set. */
  createConfigurationSet(
    body: CreateConfigurationSetRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.call("CreateConfigurationSet", body, options);
  }

  /** Creates a new event destination in a configuration set. */
  createEventDestination(
    body: CreateEventDestinationRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.call("CreateEventDestination", body, options);
  }

  /** Creates a new opt-out list. */
  createOptOutList(
    body: CreateOptOutListRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.call("CreateOptOutList", body, options);
  }

  /** Creates a new pool and associates an origination identity with it. */
  createPool(body: CreatePoolRequest, options?: RequestOptions): Promise<OperationOutput> {
    return this.call("CreatePool", body, options);
  }

  /** Deletes an existing configuration set. */
  deleteConfigurationSet(
    body: { ConfigurationSetName: string },
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.call("DeleteConfigurationSet", body, options);
  }

  /** Deletes the default message type of a configuration set. */
  deleteDefaultMessageType(
    body: { ConfigurationSetName: string },
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.call("DeleteDefaultMessageType", body, options);
  }

  /** Deletes the default sender ID of a configuration set. */
  deleteDefaultSenderId(
    body: { ConfigurationSetName: string },
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.call("DeleteDefaultSenderId", body, options);
  }

  /** Deletes an existing event destination. */
  deleteEventDestination(
    body: { ConfigurationSetName: string; EventDestinationName: string },
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.call("DeleteEventDestination", body, options);
  }

  /** Deletes an existing keyword from an origination phone number or pool. */
  deleteKeyword(body: DeleteKeywordRequest, options?: RequestOptions): Promise<OperationOutput> {
    return this.call("DeleteKeyword", body, options);
  }

  /** Deletes an existing opt-out list. */
  deleteOptOutList(
    body: { OptOutListName: string },
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.call("DeleteOptOutList", body, options);
  }

  /** Deletes an opted out destination number from an opt-out list. */
  deleteOptedOutNumber(
    body: DeleteOptedOutNumberRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.call("DeleteOptedOutNumber", body, options);
  }

  /** Deletes an existing pool. */
  deletePool(body: { PoolId: string }, options?: RequestOptions): Promise<OperationOutput> {
    return this.call("DeletePool", body, options);
  }

  /** Deletes the text message spend limit override. */
  deleteTextMessageSpendLimitOverride(
    body: OperationInput = {},
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.call("DeleteTextMessageSpendLimitOverride", body, options);
  }

  /** Deletes the voice message spend limit override. */
  deleteVoiceMessageSpendLimitOverride(
    body: OperationInput = {},
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.call("DeleteVoiceMessageSpendLimitOverride", body, options);
  }

  /** Describes the attributes of the AWS account. */
  describeAccountAttributes(
    body: OperationInput = {},
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.call("DescribeAccountAttributes", body, options);
  }

  /** Describes the current resource quotas for the account. */
  describeAccountLimits(
    body: OperationInput = {},
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.call("DescribeAccountLimits", body, options);
  }

  /** Describes configuration sets, optionally filtered. */
  describeConfigurationSets(
    body: OperationInput = {},
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.call("DescribeConfigurationSets", body, options);
  }

  /** Describes keywords on an origination phone number or pool. */
  describeKeywords(
    body: { OriginationIdentity: string },
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.call("DescribeKeywords", body, options);
  }

  /** Describes opt-out lists, optionally filtered. */
  describeOptOutLists(
    body: OperationInput = {},
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.call("DescribeOptOutLists", body, options);
  }

  /** Describes opted out destination numbers of an opt-out list. */
  describeOptedOutNumbers(
    body: { OptOutListName: string },
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.call("DescribeOptedOutNumbers", body, options);
  }

  /** Describes origination phone numbers, optionally filtered. */
  describePhoneNumbers(
    body: OperationInput = {},
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.call("DescribePhoneNumbers", body, options);
  }

  /** Describes pools, optionally filtered. */
  describePools(body: OperationInput = {}, options?: RequestOptions): Promise<OperationOutput> {
    return this.call("DescribePools", body, options);
  }

  /** Describes sender IDs, optionally filtered. */
  describeSenderIds(
    body: OperationInput = {},
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.call("DescribeSenderIds", body, options);
  }

  /** Describes the monthly spend limits for voice and text messages. */
  describeSpendLimits(
    body: OperationInput = {},
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.call("DescribeSpendLimits", body, options);
  }

  /** Removes an origination identity from an existing pool. */
  disassociateOriginationIdentity(
    body: DisassociateOriginationIdentityRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.call("DisassociateOriginationIdentity", body, options);
  }

  /** Lists the origination identities associated with a pool. */
  listPoolOriginationIdentities(
    body: ListPoolOriginationIdentitiesRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.call("ListPoolOriginationIdentities", body, options);
  }

  /** Lists the tags associated with a resource. */
  listTagsForResource(
    body: ListTagsForResourceRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.call("ListTagsForResource", body, options);
  }

  /** Creates or updates a keyword configuration. */
  putKeyword(body: PutKeywordRequest, options?: RequestOptions): Promise<OperationOutput> {
    return this.call("PutKeyword", body, options);
  }

  /** Creates an opted out destination phone number in an opt-out list. */
  putOptedOutNumber(
    body: PutOptedOutNumberRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.call("PutOptedOutNumber", body, options);
  }

  /** Releases an existing origination phone number. */
  releasePhoneNumber(
    body: { PhoneNumberId: string },
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.call("ReleasePhoneNumber", body, options);
  }

  /** Requests an origination phone number for the account. */
  requestPhoneNumber(
    body: RequestPhoneNumberRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.call("RequestPhoneNumber", body, options);
  }

  /** Sends a text message to a recipient phone number. */
  sendTextMessage(
    body: SendTextMessageRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.call("SendTextMessage", body, options);
  }

  /** Sends a voice message to a recipient phone number. */
  sendVoiceMessage(
    body: SendVoiceMessageRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.call("SendVoiceMessage", body, options);
  }

  /** Sets the default message type on a configuration set. */
  setDefaultMessageType(
    body: SetDefaultMessageTypeRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.call("SetDefaultMessageType", body, options);
  }

  /** Sets the default sender ID on a configuration set. */
  setDefaultSenderId(
    body: SetDefaultSenderIdRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.call("SetDefaultSenderId", body, options);
  }

  /** Sets the text message monthly spend limit override. */
  setTextMessageSpendLimitOverride(
    body: SpendLimitOverrideRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.call("SetTextMessageSpendLimitOverride", body, options);
  }

  /** Sets the voice message monthly spend limit override. */
  setVoiceMessageSpendLimitOverride(
    body: SpendLimitOverrideRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.call("SetVoiceMessageSpendLimitOverride", body, options);
  }

  /** Adds or overwrites tags for a resource. */
  tagResource(body: TagResourceRequest, options?: RequestOptions): Promise<OperationOutput> {
    return this.call("TagResource", body, options);
  }

  /** Removes tags from a resource. */
  untagResource(body: UntagResourceRequest, options?: RequestOptions): Promise<OperationOutput> {
    return this.call("UntagResource", body, options);
  }

  /** Updates an existing event destination. */
  updateEventDestination(
    body: UpdateEventDestinationRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.call("UpdateEventDestination", body, options);
  }

  /** Updates the configuration of an origination phone number. */
  updatePhoneNumber(
    body: UpdatePhoneNumberRequest,
    options?: RequestOptions
  ): Promise<OperationOutput> {
    return this.call("UpdatePhoneNumber", body, options);
  }

  /** Updates the configuration of an existing pool. */
  updatePool(body: UpdatePoolRequest, options?: RequestOptions): Promise<OperationOutput> {
    return this.call("UpdatePool", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: SmsVoiceV2ClientConfig = {}): SmsVoiceV2Client {
  return new SmsVoiceV2Client(config);
}
