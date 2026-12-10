/**
 * Zero-dependency TypeScript SDK for Amazon Simple Notification Service (2010-03-31).
 *
 * Built on Web Standards only: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. The Amazon SNS query protocol is signed by the caller:
 * AWS Signature V4 headers are supplied through the `Authorization` header.
 */

/** Loose JSON object shape used for free-form Amazon SNS payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link SnsClient}. */
export interface SnsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** A scalar, list or structure value accepted as an Amazon SNS parameter. */
export type SnsParamValue =
  | string
  | number
  | boolean
  | readonly SnsParamValue[]
  | { readonly [key: string]: SnsParamValue };

/** Free-form parameter bag for one Amazon SNS action. */
export interface SnsParams {
  [key: string]: SnsParamValue | undefined;
}

/** Every Amazon SNS action name implemented by this SDK. */
export const SNS_ACTIONS = [
  "AddPermission",
  "CheckIfPhoneNumberIsOptedOut",
  "ConfirmSubscription",
  "CreatePlatformApplication",
  "CreatePlatformEndpoint",
  "CreateSMSSandboxPhoneNumber",
  "CreateTopic",
  "DeleteEndpoint",
  "DeletePlatformApplication",
  "DeleteSMSSandboxPhoneNumber",
  "DeleteTopic",
  "GetDataProtectionPolicy",
  "GetEndpointAttributes",
  "GetPlatformApplicationAttributes",
  "GetSMSAttributes",
  "GetSMSSandboxAccountStatus",
  "GetSubscriptionAttributes",
  "GetTopicAttributes",
  "ListEndpointsByPlatformApplication",
  "ListOriginationNumbers",
  "ListPhoneNumbersOptedOut",
  "ListPlatformApplications",
  "ListSMSSandboxPhoneNumbers",
  "ListSubscriptions",
  "ListSubscriptionsByTopic",
  "ListTagsForResource",
  "ListTopics",
  "OptInPhoneNumber",
  "Publish",
  "PublishBatch",
  "PutDataProtectionPolicy",
  "RemovePermission",
  "SetEndpointAttributes",
  "SetPlatformApplicationAttributes",
  "SetSMSAttributes",
  "SetSubscriptionAttributes",
  "SetTopicAttributes",
  "Subscribe",
  "TagResource",
  "Unsubscribe",
  "UntagResource",
  "VerifySMSSandboxPhoneNumber",
] as const;

/** Union of every Amazon SNS action name. */
export type SnsAction = (typeof SNS_ACTIONS)[number];

/** The API version sent with every request. */
export const API_VERSION = "2010-03-31";

/** Region used when none is configured. */
export const DEFAULT_REGION = "us-east-1";

/** Base URL used when none is configured. */
export const DEFAULT_BASE_URL = `https://sns.${DEFAULT_REGION}.amazonaws.com`;

/**
 * Every (method, path) pair exposed by this SDK: the Amazon SNS query protocol
 * serves both a `GET` and a `POST` variant for each action on `/`.
 */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = SNS_ACTIONS.flatMap((action) => [
  { method: "GET", path: `/#Action=${action}`, operationId: `GET_${action}` },
  { method: "POST", path: `/#Action=${action}`, operationId: `POST_${action}` },
]);

/** Result shapes returned by the Amazon SNS actions. */
export interface SnsResults {
  AddPermission: JsonObject | undefined;
  CheckIfPhoneNumberIsOptedOut: { isOptedOut?: boolean };
  ConfirmSubscription: { SubscriptionArn?: string };
  CreatePlatformApplication: { PlatformApplicationArn?: string };
  CreatePlatformEndpoint: { EndpointArn?: string };
  CreateSMSSandboxPhoneNumber: JsonObject | undefined;
  CreateTopic: { TopicArn?: string };
  DeleteEndpoint: JsonObject | undefined;
  DeletePlatformApplication: JsonObject | undefined;
  DeleteSMSSandboxPhoneNumber: JsonObject | undefined;
  DeleteTopic: JsonObject | undefined;
  GetDataProtectionPolicy: { DataProtectionPolicy?: string };
  GetEndpointAttributes: { Attributes?: Record<string, string> };
  GetPlatformApplicationAttributes: { Attributes?: Record<string, string> };
  GetSMSAttributes: { attributes?: Record<string, string> };
  GetSMSSandboxAccountStatus: { IsInSandbox?: boolean };
  GetSubscriptionAttributes: { Attributes?: Record<string, string> };
  GetTopicAttributes: { Attributes?: Record<string, string> };
  ListEndpointsByPlatformApplication: { Endpoints?: JsonObject[]; NextToken?: string };
  ListOriginationNumbers: { NextToken?: string; PhoneNumbers?: JsonObject[] };
  ListPhoneNumbersOptedOut: { phoneNumbers?: string[]; nextToken?: string };
  ListPlatformApplications: { PlatformApplications?: JsonObject[]; NextToken?: string };
  ListSMSSandboxPhoneNumbers: { PhoneNumbers?: JsonObject[]; NextToken?: string };
  ListSubscriptions: { Subscriptions?: JsonObject[]; NextToken?: string };
  ListSubscriptionsByTopic: { Subscriptions?: JsonObject[]; NextToken?: string };
  ListTagsForResource: { Tags?: JsonObject[] };
  ListTopics: { Topics?: JsonObject[]; NextToken?: string };
  OptInPhoneNumber: JsonObject | undefined;
  Publish: { MessageId?: string; SequenceNumber?: string };
  PublishBatch: { Successful?: JsonObject[]; Failed?: JsonObject[] };
  PutDataProtectionPolicy: JsonObject | undefined;
  RemovePermission: JsonObject | undefined;
  SetEndpointAttributes: JsonObject | undefined;
  SetPlatformApplicationAttributes: JsonObject | undefined;
  SetSMSAttributes: JsonObject | undefined;
  SetSubscriptionAttributes: JsonObject | undefined;
  SetTopicAttributes: JsonObject | undefined;
  Subscribe: { SubscriptionArn?: string };
  TagResource: JsonObject | undefined;
  Unsubscribe: JsonObject | undefined;
  UntagResource: JsonObject | undefined;
  VerifySMSSandboxPhoneNumber: JsonObject | undefined;
}

/** Parameters shared by every topic-scoped action. */
export interface TopicParams extends SnsParams {
  TopicArn: string;
}

/** Parameters of the `Publish` action. */
export interface PublishParams extends SnsParams {
  Message: string;
  TopicArn?: string;
  TargetArn?: string;
  PhoneNumber?: string;
  Subject?: string;
  MessageStructure?: string;
  MessageGroupId?: string;
  MessageDeduplicationId?: string;
}

/** Parameters of the `Subscribe` action. */
export interface SubscribeParams extends SnsParams {
  TopicArn: string;
  Protocol: string;
  Endpoint?: string;
  ReturnSubscriptionArn?: boolean;
}

/** Error thrown for every non-2xx response. */
export class SnsApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "SnsApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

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

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  const trimmed = text.trim();
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      return JSON.parse(trimmed) as unknown;
    } catch {
      return text;
    }
  }
  return text;
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin (SSRF guard).
 * The `#fragment` of OpenAPI paths is documentation only and is never sent.
 *
 * @throws Error when the resolved URL is not on the base origin.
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
  url.hash = "";
  return url.toString();
}

/**
 * Serialises one parameter value for the query protocol: scalars stringify,
 * lists expand into repeated entries and structures are sent as JSON.
 */
export function serializeParam(value: SnsParamValue): string[] {
  if (Array.isArray(value)) {
    const items = value as readonly SnsParamValue[];
    return items.flatMap((item) => serializeParam(item));
  }
  if (typeof value === "object" && value !== null) {
    return [JSON.stringify(value)];
  }
  return [String(value)];
}

/** Appends `Action`, `Version` and every defined parameter to `searchParams`. */
export function appendParams(
  searchParams: URLSearchParams,
  params: SnsParams,
  action: string
): void {
  searchParams.set("Action", action);
  searchParams.set("Version", API_VERSION);
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    for (const serialized of serializeParam(value)) {
      searchParams.append(key, serialized);
    }
  }
}

/**
 * Client for Amazon SNS.
 *
 * Transport concerns (timeouts, abort signals, retry with exponential backoff)
 * live in one place so every action stays a thin typed wrapper around
 * {@link SnsClient.call}.
 */
export class SnsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: SnsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://sns.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** The origin every request is locked to. */
  get origin(): string {
    return new URL(this.baseUrl).origin;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /**
   * Builds the request URL and init for one action without sending it.
   *
   * `GET` variants put every parameter in the query string; `POST` variants
   * keep only `Action`/`Version` in the query and send the rest as an
   * `application/x-www-form-urlencoded` body.
   */
  buildRequest(
    action: SnsAction,
    params: SnsParams = {},
    method: "GET" | "POST" = "GET",
    options?: RequestOptions
  ): { url: string; init: RequestInit } {
    const url = new URL(this.buildUrl("/"));
    url.hash = "";
    const headers = new Headers(this.defaultHeaders);
    for (const [key, value] of Object.entries(options?.headers ?? {})) {
      headers.set(key, value);
    }
    const init: RequestInit = { method, headers };
    if (method === "GET") {
      appendParams(url.searchParams, params, action);
    } else {
      url.searchParams.set("Action", action);
      url.searchParams.set("Version", API_VERSION);
      const body = new URLSearchParams();
      for (const [key, value] of Object.entries(params)) {
        if (value === undefined || value === null || value === "") {
          continue;
        }
        for (const serialized of serializeParam(value)) {
          body.append(key, serialized);
        }
      }
      headers.set("Content-Type", "application/x-www-form-urlencoded");
      init.body = body.toString();
    }
    if (options?.signal !== undefined) {
      init.signal = options.signal;
    }
    return { url: url.toString(), init };
  }

  /**
   * Invokes one Amazon SNS action and returns its parsed response.
   *
   * Retries `429`/`5xx` responses with exponential backoff (honouring
   * `Retry-After`) and aborts after `timeoutMs`.
   */
  async call<A extends SnsAction>(
    action: A,
    params: SnsParams = {},
    method: "GET" | "POST" = "GET",
    options?: RequestOptions
  ): Promise<SnsResults[A]> {
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      if (external?.aborted === true) {
        controller.abort();
      }
      try {
        const { url, init } = this.buildRequest(action, params, method, options);
        init.signal = controller.signal;
        const response = await this.fetchImpl(url, init);
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as SnsResults[A];
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new SnsApiError(`HTTP ${response.status} for ${action}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof SnsApiError) {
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

  /** Adds a statement to a topic's access control policy. */
  addPermission(params: SnsParams, options?: RequestOptions): Promise<SnsResults["AddPermission"]> {
    return this.call("AddPermission", params, "GET", options);
  }

  /** Reports whether a phone number has opted out of SMS messages. */
  checkIfPhoneNumberIsOptedOut(
    params: SnsParams,
    options?: RequestOptions
  ): Promise<SnsResults["CheckIfPhoneNumberIsOptedOut"]> {
    return this.call("CheckIfPhoneNumberIsOptedOut", params, "GET", options);
  }

  /** Confirms a subscription from the token sent to an endpoint. */
  confirmSubscription(
    params: SnsParams,
    options?: RequestOptions
  ): Promise<SnsResults["ConfirmSubscription"]> {
    return this.call("ConfirmSubscription", params, "GET", options);
  }

  /** Creates a platform application object for a push notification service. */
  createPlatformApplication(
    params: SnsParams,
    options?: RequestOptions
  ): Promise<SnsResults["CreatePlatformApplication"]> {
    return this.call("CreatePlatformApplication", params, "GET", options);
  }

  /** Creates an endpoint for a device and mobile app. */
  createPlatformEndpoint(
    params: SnsParams,
    options?: RequestOptions
  ): Promise<SnsResults["CreatePlatformEndpoint"]> {
    return this.call("CreatePlatformEndpoint", params, "GET", options);
  }

  /** Adds a destination phone number to the SMS sandbox. */
  createSMSSandboxPhoneNumber(
    params: SnsParams,
    options?: RequestOptions
  ): Promise<SnsResults["CreateSMSSandboxPhoneNumber"]> {
    return this.call("CreateSMSSandboxPhoneNumber", params, "GET", options);
  }

  /** Creates a topic to which notifications can be published. */
  createTopic(params: SnsParams, options?: RequestOptions): Promise<SnsResults["CreateTopic"]> {
    return this.call("CreateTopic", params, "GET", options);
  }

  /** Deletes the endpoint for a device and mobile app. */
  deleteEndpoint(params: SnsParams, options?: RequestOptions): Promise<SnsResults["DeleteEndpoint"]> {
    return this.call("DeleteEndpoint", params, "GET", options);
  }

  /** Deletes a platform application object. */
  deletePlatformApplication(
    params: SnsParams,
    options?: RequestOptions
  ): Promise<SnsResults["DeletePlatformApplication"]> {
    return this.call("DeletePlatformApplication", params, "GET", options);
  }

  /** Deletes a verified or pending SMS sandbox phone number. */
  deleteSMSSandboxPhoneNumber(
    params: SnsParams,
    options?: RequestOptions
  ): Promise<SnsResults["DeleteSMSSandboxPhoneNumber"]> {
    return this.call("DeleteSMSSandboxPhoneNumber", params, "GET", options);
  }

  /** Deletes a topic and all its subscriptions. */
  deleteTopic(params: SnsParams, options?: RequestOptions): Promise<SnsResults["DeleteTopic"]> {
    return this.call("DeleteTopic", params, "GET", options);
  }

  /** Retrieves a topic's inline data protection policy. */
  getDataProtectionPolicy(
    params: SnsParams,
    options?: RequestOptions
  ): Promise<SnsResults["GetDataProtectionPolicy"]> {
    return this.call("GetDataProtectionPolicy", params, "GET", options);
  }

  /** Retrieves the attributes of a platform endpoint. */
  getEndpointAttributes(
    params: SnsParams,
    options?: RequestOptions
  ): Promise<SnsResults["GetEndpointAttributes"]> {
    return this.call("GetEndpointAttributes", params, "GET", options);
  }

  /** Retrieves the attributes of a platform application. */
  getPlatformApplicationAttributes(
    params: SnsParams,
    options?: RequestOptions
  ): Promise<SnsResults["GetPlatformApplicationAttributes"]> {
    return this.call("GetPlatformApplicationAttributes", params, "GET", options);
  }

  /** Retrieves the SMS settings of the account. */
  getSMSAttributes(
    params: SnsParams = {},
    options?: RequestOptions
  ): Promise<SnsResults["GetSMSAttributes"]> {
    return this.call("GetSMSAttributes", params, "GET", options);
  }

  /** Reports whether the account is in the SMS sandbox. */
  getSMSSandboxAccountStatus(
    params: SnsParams = {},
    options?: RequestOptions
  ): Promise<SnsResults["GetSMSSandboxAccountStatus"]> {
    return this.call("GetSMSSandboxAccountStatus", params, "GET", options);
  }

  /** Returns the properties of a subscription. */
  getSubscriptionAttributes(
    params: SnsParams,
    options?: RequestOptions
  ): Promise<SnsResults["GetSubscriptionAttributes"]> {
    return this.call("GetSubscriptionAttributes", params, "GET", options);
  }

  /** Returns the properties of a topic. */
  getTopicAttributes(
    params: SnsParams,
    options?: RequestOptions
  ): Promise<SnsResults["GetTopicAttributes"]> {
    return this.call("GetTopicAttributes", params, "GET", options);
  }

  /** Lists the endpoints of a platform application. */
  listEndpointsByPlatformApplication(
    params: SnsParams,
    options?: RequestOptions
  ): Promise<SnsResults["ListEndpointsByPlatformApplication"]> {
    return this.call("ListEndpointsByPlatformApplication", params, "GET", options);
  }

  /** Lists the account's origination numbers. */
  listOriginationNumbers(
    params: SnsParams = {},
    options?: RequestOptions
  ): Promise<SnsResults["ListOriginationNumbers"]> {
    return this.call("ListOriginationNumbers", params, "GET", options);
  }

  /** Lists phone numbers that opted out of SMS messages. */
  listPhoneNumbersOptedOut(
    params: SnsParams = {},
    options?: RequestOptions
  ): Promise<SnsResults["ListPhoneNumbersOptedOut"]> {
    return this.call("ListPhoneNumbersOptedOut", params, "GET", options);
  }

  /** Lists the platform applications. */
  listPlatformApplications(
    params: SnsParams = {},
    options?: RequestOptions
  ): Promise<SnsResults["ListPlatformApplications"]> {
    return this.call("ListPlatformApplications", params, "GET", options);
  }

  /** Lists the SMS sandbox phone numbers. */
  listSMSSandboxPhoneNumbers(
    params: SnsParams = {},
    options?: RequestOptions
  ): Promise<SnsResults["ListSMSSandboxPhoneNumbers"]> {
    return this.call("ListSMSSandboxPhoneNumbers", params, "GET", options);
  }

  /** Lists the requester's subscriptions. */
  listSubscriptions(
    params: SnsParams = {},
    options?: RequestOptions
  ): Promise<SnsResults["ListSubscriptions"]> {
    return this.call("ListSubscriptions", params, "GET", options);
  }

  /** Lists the subscriptions of one topic. */
  listSubscriptionsByTopic(
    params: SnsParams,
    options?: RequestOptions
  ): Promise<SnsResults["ListSubscriptionsByTopic"]> {
    return this.call("ListSubscriptionsByTopic", params, "GET", options);
  }

  /** Lists the tags of a topic. */
  listTagsForResource(
    params: SnsParams,
    options?: RequestOptions
  ): Promise<SnsResults["ListTagsForResource"]> {
    return this.call("ListTagsForResource", params, "GET", options);
  }

  /** Lists the requester's topics. */
  listTopics(params: SnsParams = {}, options?: RequestOptions): Promise<SnsResults["ListTopics"]> {
    return this.call("ListTopics", params, "GET", options);
  }

  /** Opts a phone number back in to receive SMS messages. */
  optInPhoneNumber(
    params: SnsParams,
    options?: RequestOptions
  ): Promise<SnsResults["OptInPhoneNumber"]> {
    return this.call("OptInPhoneNumber", params, "GET", options);
  }

  /** Sends a message to a topic, a phone number or an endpoint. */
  publish(params: PublishParams, options?: RequestOptions): Promise<SnsResults["Publish"]> {
    return this.call("Publish", params, "GET", options);
  }

  /** Publishes up to ten messages to one topic. */
  publishBatch(params: SnsParams, options?: RequestOptions): Promise<SnsResults["PublishBatch"]> {
    return this.call("PublishBatch", params, "GET", options);
  }

  /** Adds or updates a topic's data protection policy. */
  putDataProtectionPolicy(
    params: SnsParams,
    options?: RequestOptions
  ): Promise<SnsResults["PutDataProtectionPolicy"]> {
    return this.call("PutDataProtectionPolicy", params, "GET", options);
  }

  /** Removes a statement from a topic's access control policy. */
  removePermission(
    params: SnsParams,
    options?: RequestOptions
  ): Promise<SnsResults["RemovePermission"]> {
    return this.call("RemovePermission", params, "GET", options);
  }

  /** Sets the attributes of a platform endpoint. */
  setEndpointAttributes(
    params: SnsParams,
    options?: RequestOptions
  ): Promise<SnsResults["SetEndpointAttributes"]> {
    return this.call("SetEndpointAttributes", params, "GET", options);
  }

  /** Sets the attributes of a platform application. */
  setPlatformApplicationAttributes(
    params: SnsParams,
    options?: RequestOptions
  ): Promise<SnsResults["SetPlatformApplicationAttributes"]> {
    return this.call("SetPlatformApplicationAttributes", params, "GET", options);
  }

  /** Sets the default SMS settings of the account. */
  setSMSAttributes(
    params: SnsParams,
    options?: RequestOptions
  ): Promise<SnsResults["SetSMSAttributes"]> {
    return this.call("SetSMSAttributes", params, "GET", options);
  }

  /** Sets an attribute of a subscription. */
  setSubscriptionAttributes(
    params: SnsParams,
    options?: RequestOptions
  ): Promise<SnsResults["SetSubscriptionAttributes"]> {
    return this.call("SetSubscriptionAttributes", params, "GET", options);
  }

  /** Sets an attribute of a topic. */
  setTopicAttributes(
    params: SnsParams,
    options?: RequestOptions
  ): Promise<SnsResults["SetTopicAttributes"]> {
    return this.call("SetTopicAttributes", params, "GET", options);
  }

  /** Subscribes an endpoint to a topic. */
  subscribe(params: SubscribeParams, options?: RequestOptions): Promise<SnsResults["Subscribe"]> {
    return this.call("Subscribe", params, "GET", options);
  }

  /** Adds tags to a topic. */
  tagResource(params: SnsParams, options?: RequestOptions): Promise<SnsResults["TagResource"]> {
    return this.call("TagResource", params, "GET", options);
  }

  /** Deletes a subscription. */
  unsubscribe(params: SnsParams, options?: RequestOptions): Promise<SnsResults["Unsubscribe"]> {
    return this.call("Unsubscribe", params, "GET", options);
  }

  /** Removes tags from a topic. */
  untagResource(params: SnsParams, options?: RequestOptions): Promise<SnsResults["UntagResource"]> {
    return this.call("UntagResource", params, "GET", options);
  }

  /** Verifies an SMS sandbox phone number with a one-time password. */
  verifySMSSandboxPhoneNumber(
    params: SnsParams,
    options?: RequestOptions
  ): Promise<SnsResults["VerifySMSSandboxPhoneNumber"]> {
    return this.call("VerifySMSSandboxPhoneNumber", params, "GET", options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: SnsClientConfig = {}): SnsClient {
  return new SnsClient(config);
}
