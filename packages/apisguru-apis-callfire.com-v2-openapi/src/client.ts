/**
 * Zero-dependency TypeScript SDK for the CallFire API v2
 * (`apisguru-apis-callfire.com-v2-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `AbortController`, `FormData`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS = [
  { method: "GET", path: "/calls", operationId: "findCalls" },
  { method: "POST", path: "/calls", operationId: "sendCalls" },
  { method: "GET", path: "/calls/broadcasts", operationId: "findCallBroadcasts" },
  { method: "POST", path: "/calls/broadcasts", operationId: "createCallBroadcast" },
  { method: "GET", path: "/calls/broadcasts/{id}", operationId: "getCallBroadcast" },
  { method: "PUT", path: "/calls/broadcasts/{id}", operationId: "updateCallBroadcast" },
  { method: "POST", path: "/calls/broadcasts/{id}/archive", operationId: "archiveVoiceBroadcast" },
  { method: "GET", path: "/calls/broadcasts/{id}/batches", operationId: "getCallBroadcastBatches" },
  { method: "POST", path: "/calls/broadcasts/{id}/batches", operationId: "addCallBroadcastBatch" },
  { method: "GET", path: "/calls/broadcasts/{id}/calls", operationId: "getCallBroadcastCalls" },
  { method: "POST", path: "/calls/broadcasts/{id}/recipients", operationId: "addCallBroadcastRecipients" },
  { method: "POST", path: "/calls/broadcasts/{id}/start", operationId: "startVoiceBroadcast" },
  { method: "GET", path: "/calls/broadcasts/{id}/stats", operationId: "getCallBroadcastStats" },
  { method: "POST", path: "/calls/broadcasts/{id}/stop", operationId: "stopVoiceBroadcast" },
  { method: "POST", path: "/calls/broadcasts/{id}/toggleRecipientsStatus", operationId: "toggleCallBroadcastRecipientsStatus" },
  { method: "GET", path: "/calls/recordings/{id}", operationId: "getCallRecording" },
  { method: "GET", path: "/calls/recordings/{id}.mp3", operationId: "getCallRecordingMp3" },
  { method: "GET", path: "/calls/{id}", operationId: "getCall" },
  { method: "GET", path: "/calls/{id}/recordings", operationId: "getCallRecordings" },
  { method: "GET", path: "/calls/{id}/recordings/{name}", operationId: "getCallRecordingByName" },
  { method: "GET", path: "/calls/{id}/recordings/{name}.mp3", operationId: "getCallRecordingMp3ByName" },
  { method: "GET", path: "/campaigns/batches/{id}", operationId: "getCampaignBatch" },
  { method: "PUT", path: "/campaigns/batches/{id}", operationId: "updateCampaignBatch" },
  { method: "GET", path: "/campaigns/sounds", operationId: "findCampaignSounds" },
  { method: "POST", path: "/campaigns/sounds/calls", operationId: "postCallCampaignSound" },
  { method: "POST", path: "/campaigns/sounds/files", operationId: "postFileCampaignSound" },
  { method: "POST", path: "/campaigns/sounds/tts", operationId: "postTTSCampaignSound" },
  { method: "DELETE", path: "/campaigns/sounds/{id}", operationId: "deleteCampaignSound" },
  { method: "GET", path: "/campaigns/sounds/{id}", operationId: "getCampaignSound" },
  { method: "GET", path: "/campaigns/sounds/{id}.mp3", operationId: "getCampaignSoundDataMp3" },
  { method: "GET", path: "/campaigns/sounds/{id}.wav", operationId: "getCampaignSoundDataWav" },
  { method: "GET", path: "/contacts", operationId: "findContacts" },
  { method: "POST", path: "/contacts", operationId: "createContacts" },
  { method: "GET", path: "/contacts/dncs", operationId: "findDoNotContacts" },
  { method: "POST", path: "/contacts/dncs", operationId: "addDoNotContacts" },
  { method: "DELETE", path: "/contacts/dncs/sources/{source}", operationId: "deleteDoNotContactsBySource" },
  { method: "GET", path: "/contacts/dncs/universals/{toNumber}", operationId: "getUniversalDoNotContacts" },
  { method: "DELETE", path: "/contacts/dncs/{number}", operationId: "deleteDoNotContact" },
  { method: "GET", path: "/contacts/dncs/{number}", operationId: "getDoNotContact" },
  { method: "PUT", path: "/contacts/dncs/{number}", operationId: "updateDoNotContact" },
  { method: "GET", path: "/contacts/lists", operationId: "findContactLists" },
  { method: "POST", path: "/contacts/lists", operationId: "createContactList" },
  { method: "POST", path: "/contacts/lists/upload", operationId: "createContactListFromFile" },
  { method: "DELETE", path: "/contacts/lists/{id}", operationId: "deleteContactList" },
  { method: "GET", path: "/contacts/lists/{id}", operationId: "getContactList" },
  { method: "PUT", path: "/contacts/lists/{id}", operationId: "updateContactList" },
  { method: "DELETE", path: "/contacts/lists/{id}/items", operationId: "removeContactListItems" },
  { method: "GET", path: "/contacts/lists/{id}/items", operationId: "getContactListItems" },
  { method: "POST", path: "/contacts/lists/{id}/items", operationId: "addContactListItems" },
  { method: "DELETE", path: "/contacts/lists/{id}/items/{contactId}", operationId: "removeContactListItem" },
  { method: "DELETE", path: "/contacts/{id}", operationId: "deleteContact" },
  { method: "GET", path: "/contacts/{id}", operationId: "getContact" },
  { method: "PUT", path: "/contacts/{id}", operationId: "updateContact" },
  { method: "GET", path: "/contacts/{id}/history", operationId: "getContactHistory" },
  { method: "GET", path: "/keywords", operationId: "findKeywords" },
  { method: "GET", path: "/keywords/leases", operationId: "findKeywordLeases" },
  { method: "GET", path: "/keywords/leases/configs", operationId: "findKeywordLeaseConfigs" },
  { method: "GET", path: "/keywords/leases/configs/{keyword}", operationId: "getKeywordLeaseConfig" },
  { method: "PUT", path: "/keywords/leases/configs/{keyword}", operationId: "updateKeywordLeaseConfig" },
  { method: "GET", path: "/keywords/leases/id/{id}", operationId: "getKeywordLeaseById" },
  { method: "GET", path: "/keywords/leases/{keyword}", operationId: "getKeywordLease" },
  { method: "PUT", path: "/keywords/leases/{keyword}", operationId: "updateKeywordLease" },
  { method: "GET", path: "/keywords/{keyword}/available", operationId: "isKeywordAvailable" },
  { method: "GET", path: "/me/account", operationId: "getAccount" },
  { method: "GET", path: "/me/api/credentials", operationId: "findApiCredentials" },
  { method: "POST", path: "/me/api/credentials", operationId: "createApiCredential" },
  { method: "DELETE", path: "/me/api/credentials/{id}", operationId: "deleteApiCredential" },
  { method: "GET", path: "/me/api/credentials/{id}", operationId: "getApiCredential" },
  { method: "POST", path: "/me/api/credentials/{id}/disable", operationId: "disableApiCredentials" },
  { method: "POST", path: "/me/api/credentials/{id}/enable", operationId: "enableApiCredentials" },
  { method: "GET", path: "/me/billing/credit-usage", operationId: "getCreditUsage" },
  { method: "GET", path: "/me/billing/plan-usage", operationId: "getBillingPlanUsage" },
  { method: "GET", path: "/me/callerids", operationId: "getCallerIds" },
  { method: "POST", path: "/me/callerids/{callerid}", operationId: "sendVerificationCodeToCallerId" },
  { method: "POST", path: "/me/callerids/{callerid}/verification-code", operationId: "verifyCallerId" },
  { method: "GET", path: "/media", operationId: "findMedia" },
  { method: "POST", path: "/media", operationId: "createMedia" },
  { method: "GET", path: "/media/public/{key}.{extension}", operationId: "getMediaDataByKey" },
  { method: "GET", path: "/media/{id}", operationId: "getMedia" },
  { method: "GET", path: "/media/{id}.{extension}", operationId: "getMediaData" },
  { method: "GET", path: "/media/{id}/file", operationId: "getMediaDataBinary" },
  { method: "GET", path: "/numbers/leases", operationId: "findNumberLeases" },
  { method: "GET", path: "/numbers/leases/configs", operationId: "findNumberLeaseConfigs" },
  { method: "GET", path: "/numbers/leases/configs/{number}", operationId: "getNumberLeaseConfig" },
  { method: "PUT", path: "/numbers/leases/configs/{number}", operationId: "updateNumberLeaseConfig" },
  { method: "GET", path: "/numbers/leases/{number}", operationId: "getNumberLease" },
  { method: "PUT", path: "/numbers/leases/{number}", operationId: "updateNumberLease" },
  { method: "GET", path: "/numbers/local", operationId: "findNumbersLocal" },
  { method: "GET", path: "/numbers/regions", operationId: "findNumberRegions" },
  { method: "GET", path: "/numbers/tollfree", operationId: "findNumbersTollfree" },
  { method: "GET", path: "/orders", operationId: "findOrders" },
  { method: "POST", path: "/orders/keywords", operationId: "orderKeywords" },
  { method: "POST", path: "/orders/numbers", operationId: "orderNumbers" },
  { method: "GET", path: "/orders/{id}", operationId: "getOrder" },
  { method: "GET", path: "/reports/delivery", operationId: "getDeliveryReports" },
  { method: "GET", path: "/texts", operationId: "findTexts" },
  { method: "POST", path: "/texts", operationId: "sendTexts" },
  { method: "GET", path: "/texts/auto-replys", operationId: "findTextAutoReplys" },
  { method: "POST", path: "/texts/auto-replys", operationId: "createTextAutoReply" },
  { method: "DELETE", path: "/texts/auto-replys/{id}", operationId: "deleteTextAutoReply" },
  { method: "GET", path: "/texts/auto-replys/{id}", operationId: "getTextAutoReply" },
  { method: "GET", path: "/texts/broadcasts", operationId: "findTextBroadcasts" },
  { method: "POST", path: "/texts/broadcasts", operationId: "createTextBroadcast" },
  { method: "GET", path: "/texts/broadcasts/{id}", operationId: "getTextBroadcast" },
  { method: "PUT", path: "/texts/broadcasts/{id}", operationId: "updateTextBroadcast" },
  { method: "POST", path: "/texts/broadcasts/{id}/archive", operationId: "archiveTextBroadcast" },
  { method: "GET", path: "/texts/broadcasts/{id}/batches", operationId: "getTextBroadcastBatches" },
  { method: "POST", path: "/texts/broadcasts/{id}/batches", operationId: "addTextBroadcastBatch" },
  { method: "POST", path: "/texts/broadcasts/{id}/recipients", operationId: "addTextBroadcastRecipients" },
  { method: "POST", path: "/texts/broadcasts/{id}/start", operationId: "startTextBroadcast" },
  { method: "GET", path: "/texts/broadcasts/{id}/stats", operationId: "getTextBroadcastStats" },
  { method: "POST", path: "/texts/broadcasts/{id}/stop", operationId: "stopTextBroadcast" },
  { method: "GET", path: "/texts/broadcasts/{id}/texts", operationId: "getTextBroadcastTexts" },
  { method: "POST", path: "/texts/broadcasts/{id}/toggleRecipientsStatus", operationId: "toggleTextBroadcastRecipientsStatus" },
  { method: "GET", path: "/texts/{id}", operationId: "getText" },
  { method: "GET", path: "/webhooks", operationId: "findWebhooks" },
  { method: "POST", path: "/webhooks", operationId: "createWebhook" },
  { method: "GET", path: "/webhooks/resources", operationId: "findWebhookResources" },
  { method: "GET", path: "/webhooks/resources/{resource}", operationId: "getWebhookResource" },
  { method: "DELETE", path: "/webhooks/{id}", operationId: "deleteWebhook" },
  { method: "GET", path: "/webhooks/{id}", operationId: "getWebhook" },
  { method: "PUT", path: "/webhooks/{id}", operationId: "updateWebhook" },
] as const satisfies readonly EndpointSpec[];

/** Union of every operation id supported by this SDK. */
export type OperationId = (typeof SDK_ENDPOINTS)[number]["operationId"];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Scalar or list value accepted as a query-string parameter. */
export type QueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly (string | number | boolean)[];

/** Query string parameters of an operation. */
export type QueryInput = Readonly<Record<string, QueryValue>>;

/** Path template parameters of an operation. */
export type PathValues = Readonly<Record<string, string | number>>;

/** Parameters accepted by {@link CallfireClient.call}. */
export interface OperationParams {
  /** Values for `{placeholders}` in the operation path template. */
  readonly path?: PathValues;
  /** Query string parameters. */
  readonly query?: QueryInput;
  /** JSON body or `FormData` for multipart operations. */
  readonly body?: unknown;
}

/** Successful (2xx) response of an operation. */
export interface OperationResult {
  readonly status: number;
  /** Parsed JSON, text, or `undefined` for empty bodies. */
  readonly data: unknown;
  /** Raw response, useful for binary endpoints. */
  readonly response: Response;
}

/** Constructor options for {@link CallfireClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Basic authentication user name. */
  username?: string;
  /** Basic authentication password. */
  password?: string;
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
  signal?: AbortSignal;
}

/** A bound operation function. */
export type OperationCall = (params?: OperationParams, options?: RequestOptions) => Promise<OperationResult>;

/** Every operation of the OpenAPI document, keyed by operation id. */
export type Operations = { readonly [K in OperationId]: OperationCall };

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

const DEFAULT_BASE_URL = "https://api.callfire.com/v2";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ENDPOINTS_BY_ID = new Map<string, EndpointSpec>(SDK_ENDPOINTS.map((ep) => [ep.operationId, ep]));

/** Look up an operation descriptor by operation id. */
export function findEndpoint(operationId: OperationId): EndpointSpec {
  const endpoint = ENDPOINTS_BY_ID.get(operationId);
  if (!endpoint) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return endpoint;
}

function sanitizeHeaderValue(name: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in header value: ${name}`);
  }
  return value;
}

function basicAuthHeader(username: string, password: string): string {
  const bytes = new TextEncoder().encode(`${username}:${password}`);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return `Basic ${btoa(binary)}`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function fillPath(template: string, values: PathValues = {}): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = values[name];
    const raw = value === undefined || value === null ? "" : String(value);
    if (raw.length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    if (/[\r\n]/.test(raw)) {
      throw new Error(`Invalid CRLF in path parameter: ${name}`);
    }
    if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
      throw new Error(`Invalid path parameter: ${name}`);
    }
    return encodeURIComponent(raw);
  });
}

function parseBody(text: string, contentType: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (/json/i.test(contentType)) {
    try {
      return JSON.parse(text);
    } catch {
      if (ok) {
        throw new ApiError("Malformed JSON response", 200, text);
      }
      return text;
    }
  }
  return text;
}

interface SerializedBody {
  readonly json?: unknown;
  readonly form?: FormData;
}

function serializeBody(body: unknown): SerializedBody {
  if (typeof FormData !== "undefined" && body instanceof FormData) {
    return { form: body };
  }
  return { json: body };
}

/**
 * Typed client for the CallFire API v2.
 *
 * @example
 * const client = new CallfireClient({ username, password });
 * const { data } = await client.call("getCall", { path: { id: 42 } });
 * const calls = await client.operations.findCalls({ query: { limit: 10 } });
 */
export class CallfireClient {
  readonly baseUrl: string;
  readonly operations: Operations;
  private readonly auth: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.auth =
      options.username !== undefined && options.password !== undefined
        ? basicAuthHeader(options.username, options.password)
        : undefined;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const operations = {} as Record<OperationId, OperationCall>;
    for (const endpoint of SDK_ENDPOINTS) {
      operations[endpoint.operationId] = (params, requestOptions) =>
        this.call(endpoint.operationId, params, requestOptions);
    }
    this.operations = operations;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: QueryInput = {}): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null) {
        continue;
      }
      if (typeof value === "object") {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute one operation of the OpenAPI document by id. */
  async call<Id extends OperationId>(
    operationId: Id,
    params: OperationParams = {},
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    const endpoint = findEndpoint(operationId);
    return this.request(endpoint, params, options);
  }

  private async request(
    endpoint: EndpointSpec,
    params: OperationParams,
    options: RequestOptions
  ): Promise<OperationResult> {
    const path = fillPath(endpoint.path, params.path);
    const url = this.buildUrl(path, params.query);
    const serialized = params.body === undefined ? undefined : serializeBody(params.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(key, value));
        }
        headers.set("Accept", "application/json");
        if (this.auth !== undefined) {
          headers.set("Authorization", this.auth);
        }
        let payload: BodyInit | undefined;
        if (serialized?.form !== undefined) {
          payload = serialized.form;
        } else if (serialized !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(serialized.json);
        }

        const response = await this.fetchFn(url, {
          method: endpoint.method,
          headers,
          signal: controller.signal,
          body: payload,
        });
        const contentType = response.headers.get("content-type") ?? "";
        const data = parseBody(await response.text(), contentType, response.ok);

        if (response.ok) {
          return { status: response.status, data, response };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${endpoint.method} ${endpoint.path}`,
          response.status,
          data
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
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${endpoint.method} ${endpoint.path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new CallfireClient(options)`. */
export function createClient(options: ClientOptions = {}): CallfireClient {
  return new CallfireClient(options);
}
