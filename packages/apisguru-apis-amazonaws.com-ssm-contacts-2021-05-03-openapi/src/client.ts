/**
 * Zero-dependency TypeScript SDK for AWS Systems Manager Incident Manager
 * Contacts (API version 2021-05-03).
 *
 * Every operation is a JSON POST to the service root whose `X-Amz-Target`
 * header selects the SSM Contacts action, exactly as described by the OpenAPI
 * document. Only Web Standards are used: fetch, URL, URLSearchParams, Headers
 * and AbortController.
 */

/** Loose JSON object shape used for free-form request and response payloads. */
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

/** Configuration for {@link SsmContactsClient}. */
export interface SsmContactsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class SsmContactsApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string;

  constructor(message: string, status: number, body: unknown, code: string) {
    super(message);
    this.name = "SsmContactsApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const API_VERSION = "2021-05-03";
export const TARGET_PREFIX = "SSMContacts";
export const TARGET_PATH = `/#X-Amz-Target=${TARGET_PREFIX}.`;
export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://ssm-contacts.${DEFAULT_REGION}.amazonaws.com`;

/** Every SSM Contacts action described by the OpenAPI document. */
export const OPERATION_IDS = [
  "AcceptPage",
  "ActivateContactChannel",
  "CreateContact",
  "CreateContactChannel",
  "CreateRotation",
  "CreateRotationOverride",
  "DeactivateContactChannel",
  "DeleteContact",
  "DeleteContactChannel",
  "DeleteRotation",
  "DeleteRotationOverride",
  "DescribeEngagement",
  "DescribePage",
  "GetContact",
  "GetContactChannel",
  "GetContactPolicy",
  "GetRotation",
  "GetRotationOverride",
  "ListContactChannels",
  "ListContacts",
  "ListEngagements",
  "ListPageReceipts",
  "ListPageResolutions",
  "ListPagesByContact",
  "ListPagesByEngagement",
  "ListPreviewRotationShifts",
  "ListRotationOverrides",
  "ListRotationShifts",
  "ListRotations",
  "ListTagsForResource",
  "PutContactPolicy",
  "SendActivationCode",
  "StartEngagement",
  "StopEngagement",
  "TagResource",
  "UntagResource",
  "UpdateContact",
  "UpdateContactChannel",
  "UpdateRotation",
] as const;

/** Name of any SSM Contacts operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: `${TARGET_PATH}${operationId}`,
  operationId,
}));

/** A key/value tag attached to a contact, escalation plan or rotation. */
export interface Tag {
  Key?: string;
  Value?: string;
}

/** The address Incident Manager uses to reach a contact channel. */
export interface ContactChannelAddress {
  SimpleAddress?: string;
}

/** A paginated page of results: a list plus an optional continuation token. */
export interface Paginated<T> {
  NextToken?: string;
  Items: T[];
}

const RETRYABLE_STATUS = new Set([429, 480, 481, 482, 483, 484, 485, 486, 487, 500, 502, 503, 504]);
const RETRYABLE_CODES = new Set([
  "InternalServerException",
  "ThrottlingException",
  "ServiceQuotaExceededException",
  "ServiceUnavailable",
  "RequestLimitExceeded",
]);

/** Query parameters documented per operation, forwarded from the request body. */
const QUERY_PARAMS: Record<string, string[]> = {
  ListContactChannels: ["MaxResults", "NextToken"],
  ListContacts: ["MaxResults", "NextToken"],
  ListEngagements: ["MaxResults", "NextToken"],
  ListPageReceipts: ["MaxResults", "NextToken"],
  ListPageResolutions: ["NextToken"],
  ListPagesByContact: ["MaxResults", "NextToken"],
  ListPagesByEngagement: ["MaxResults", "NextToken"],
  ListPreviewRotationShifts: ["MaxResults", "NextToken"],
  ListRotationOverrides: ["MaxResults", "NextToken"],
  ListRotationShifts: ["MaxResults", "NextToken"],
  ListRotations: ["MaxResults", "NextToken"],
};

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

function errorCode(parsed: unknown, status: number): string {
  if (parsed !== null && typeof parsed === "object") {
    const record = parsed as Record<string, unknown>;
    const raw = record["__type"] ?? record["code"] ?? record["Code"];
    if (typeof raw === "string" && raw.length > 0) {
      const parts = raw.split("#");
      return parts[parts.length - 1] ?? raw;
    }
  }
  return `HttpStatus${status}`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return Math.min(25 * 2 ** attempt, 1000);
}

/**
 * Resolves `path` against the origin of `baseUrl`, refusing protocol-relative,
 * absolute or backslash-smuggled paths that would escape it (SSRF guard).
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
 * Appends query parameters to `path`, preserving any fragment. `undefined`
 * and empty values are dropped.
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
  const separator = head.includes("?") ? "&" : "?";
  return `${head}${separator}${qs}${tail}`;
}

function queryValue(value: unknown): string | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return JSON.stringify(value);
}

function pickQuery(operationId: string, body: unknown): Record<string, string | undefined> {
  const names = QUERY_PARAMS[operationId];
  if (names === undefined) {
    return {};
  }
  const record =
    body !== null && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const out: Record<string, string | undefined> = {};
  for (const name of names) {
    out[name] = queryValue(record[name]);
  }
  return out;
}

/**
 * Client for AWS Systems Manager Incident Manager Contacts (2021-05-03).
 *
 * URL origin locking, timeouts, abort signals and retry with exponential
 * backoff live in {@link SsmContactsClient.call} so each operation method stays
 * a thin, typed wrapper.
 */
export class SsmContactsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: SsmContactsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://ssm-contacts.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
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

  /** Resolves an operation path against the configured base URL, locked to its origin. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Invokes any SSM Contacts action by its operation id. */
  async call<T = JsonObject>(
    operationId: string,
    body: unknown = {},
    options?: RequestOptions
  ): Promise<T> {
    const path = appendQuery(`${TARGET_PATH}${operationId}`, pickQuery(operationId, body));
    const url = this.buildUrl(path);
    const payload = JSON.stringify(body ?? {});
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        const code = errorCode(parsed, response.status);
        const retryable = RETRYABLE_STATUS.has(response.status) || RETRYABLE_CODES.has(code);
        if (retryable && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new SsmContactsApiError(
          `HTTP ${response.status} ${code} for ${operationId}`,
          response.status,
          parsed,
          code
        );
      } catch (error) {
        lastError = error;
        if (error instanceof SsmContactsApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, null));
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

  /** Acknowledges an engagement to a contact channel during an incident. */
  acceptPage(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("AcceptPage", body, options);
  }

  /** Activates a contact's contact channel so engagements can reach it. */
  activateContactChannel(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ActivateContactChannel", body, options);
  }

  /** Creates a contact or an escalation plan. */
  createContact(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateContact", body, options);
  }

  /** Creates a contact channel for an existing contact. */
  createContactChannel(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateContactChannel", body, options);
  }

  /** Creates a rotation in an on-call schedule. */
  createRotation(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateRotation", body, options);
  }

  /** Creates an override for a rotation in an on-call schedule. */
  createRotationOverride(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateRotationOverride", body, options);
  }

  /** Deactivates a contact channel so it stops receiving engagements. */
  deactivateContactChannel(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeactivateContactChannel", body, options);
  }

  /** Deletes a contact or escalation plan. */
  deleteContact(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteContact", body, options);
  }

  /** Deletes a contact channel from its contact. */
  deleteContactChannel(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteContactChannel", body, options);
  }

  /** Deletes a rotation from the system. */
  deleteRotation(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteRotation", body, options);
  }

  /** Deletes an existing override for an on-call rotation. */
  deleteRotationOverride(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteRotationOverride", body, options);
  }

  /** Describes the engagement that occurred during an incident. */
  describeEngagement(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeEngagement", body, options);
  }

  /** Lists details of the engagement to a contact channel. */
  describePage(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribePage", body, options);
  }

  /** Retrieves information about a contact or escalation plan. */
  getContact(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("GetContact", body, options);
  }

  /** Lists details about a specific contact channel. */
  getContactChannel(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("GetContactChannel", body, options);
  }

  /** Retrieves the resource policy attached to a contact or escalation plan. */
  getContactPolicy(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("GetContactPolicy", body, options);
  }

  /** Retrieves information about an on-call rotation. */
  getRotation(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("GetRotation", body, options);
  }

  /** Retrieves information about an override to an on-call rotation. */
  getRotationOverride(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("GetRotationOverride", body, options);
  }

  /** Lists all contact channels for the specified contact. */
  listContactChannels(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListContactChannels", body, options);
  }

  /** Lists all contacts and escalation plans in Incident Manager. */
  listContacts(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListContacts", body, options);
  }

  /** Lists all engagements that happened in an incident. */
  listEngagements(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListEngagements", body, options);
  }

  /** Lists all engagements to contact channels that were acknowledged. */
  listPageReceipts(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListPageReceipts", body, options);
  }

  /** Returns the resolution path of an engagement. */
  listPageResolutions(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListPageResolutions", body, options);
  }

  /** Lists the engagements to a contact's contact channels. */
  listPagesByContact(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListPagesByContact", body, options);
  }

  /** Lists the engagements to contact channels of an engagement. */
  listPagesByEngagement(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListPagesByEngagement", body, options);
  }

  /** Returns a preview of rotation shifts for a hypothetical rotation. */
  listPreviewRotationShifts(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListPreviewRotationShifts", body, options);
  }

  /** Retrieves the overrides currently specified for an on-call rotation. */
  listRotationOverrides(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListRotationOverrides", body, options);
  }

  /** Returns the shifts generated by an existing rotation. */
  listRotationShifts(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListRotationShifts", body, options);
  }

  /** Retrieves a list of on-call rotations. */
  listRotations(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListRotations", body, options);
  }

  /** Lists the tags of an escalation plan or contact. */
  listTagsForResource(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListTagsForResource", body, options);
  }

  /** Adds a resource policy to a contact or escalation plan. */
  putContactPolicy(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("PutContactPolicy", body, options);
  }

  /** Sends an activation code to a contact channel. */
  sendActivationCode(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("SendActivationCode", body, options);
  }

  /** Starts an engagement to a contact or escalation plan. */
  startEngagement(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("StartEngagement", body, options);
  }

  /** Stops an engagement before it finishes its final stage. */
  stopEngagement(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("StopEngagement", body, options);
  }

  /** Tags a contact or escalation plan. */
  tagResource(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("TagResource", body, options);
  }

  /** Removes tags from the specified resource. */
  untagResource(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UntagResource", body, options);
  }

  /** Updates an existing contact or escalation plan. */
  updateContact(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateContact", body, options);
  }

  /** Updates a contact's contact channel. */
  updateContactChannel(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateContactChannel", body, options);
  }

  /** Updates the information of an on-call rotation. */
  updateRotation(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateRotation", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: SsmContactsClientConfig = {}): SsmContactsClient {
  return new SsmContactsClient(config);
}
