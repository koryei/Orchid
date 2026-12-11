import { redactSecrets } from "./redact";
import { sanitizeHeaderName, sanitizeHeaderValue } from "./import-fix";

/**
 * Zero-dependency TypeScript SDK for the Twilio Verify API (`v2`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `URLSearchParams` and
 * `AbortController`. Authentication is HTTP Basic (`accountSid:authToken`).
 *
 * The runtime is a single compact route table plus one generic dispatcher; the
 * 53 typed method signatures are declared on a merged interface and therefore
 * cost nothing in the emitted bundle.
 *
 * Every outbound value passes through a hostile-input guard: origin-pinned
 * URLs, traversal-safe path segments, prototype-pollution key rejection,
 * CRLF-free headers, bounded payload size/depth and credential redaction on
 * every escaping error.
 */

/** JSON object returned by most Twilio Verify resources. */
export type JsonObject = Record<string, unknown>;

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Shared pagination query parameters used by every Twilio list resource. */
export type PageParams = {
  PageSize?: number;
  Page?: number;
  PageToken?: string;
};

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://verify.twilio.com`. */
  baseUrl?: string;
  /** Twilio Account SID used as the Basic auth user. */
  accountSid?: string;
  /** Twilio Auth Token used as the Basic auth password. */
  authToken?: string;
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

const DEFAULT_BASE_URL = "https://verify.twilio.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Keys that would rewrite an object prototype when merged into a payload. */
const POLLUTION_KEYS = new Set<string>(["__proto__", "prototype", "constructor"]);

/** Hard bounds that keep hostile payloads from exhausting the runtime. */
const MAX_DEPTH = 32;
const MAX_NODES = 20_000;
const MAX_SEGMENT_LENGTH = 2_048;
const MAX_VALUE_LENGTH = 65_536;
const MAX_BODY_LENGTH = 4_000_000;

interface GuardOptions {
  /** Reject control characters inside string values (request payloads only). */
  strictStrings: boolean;
}

const REQUEST_GUARD: GuardOptions = { strictStrings: true };
const RESPONSE_GUARD: GuardOptions = { strictStrings: false };

function encodePathSegment(value: string | number): string {
  const raw = String(value);
  if (!raw || /[/\\]|\.\.|[\r\n\u0000]/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  if (/%2e|%2f|%5c/i.test(raw)) {
    throw new Error(`Unsafe path parameter encoding: ${raw}`);
  }
  if (raw.length > MAX_SEGMENT_LENGTH) {
    throw new Error("Path parameter exceeds the maximum length");
  }
  return encodeURIComponent(raw);
}

function fillPath(template: string, params: Record<string, string | number> | undefined): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const value = params?.[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePathSegment(value);
  });
}

function buildUrl(baseUrl: string, path: string): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${path}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  return url;
}

/**
 * Walk an untrusted value, rejecting prototype-pollution keys and
 * pathological size, depth or control characters before it can reach a
 * request payload (or be trusted as a response).
 */
function assertSafeValue(value: unknown, options: GuardOptions, depth = 0, budget = { nodes: 0 }): void {
  budget.nodes += 1;
  if (budget.nodes > MAX_NODES) {
    throw new Error("Payload exceeds the node budget");
  }
  if (depth > MAX_DEPTH) {
    throw new Error("Payload exceeds the maximum nesting depth");
  }
  if (typeof value === "string") {
    if (value.length > MAX_VALUE_LENGTH) {
      throw new Error("Payload value exceeds the maximum length");
    }
    if (options.strictStrings && /[\r\n\u0000]/.test(value)) {
      throw new Error("Invalid CRLF sequence in payload value");
    }
    return;
  }
  if (typeof value !== "object" || value === null) {
    return;
  }
  const isArray = Array.isArray(value);
  const entries: readonly (readonly [string, unknown])[] = isArray
    ? (value as readonly unknown[]).map((item, index) => [String(index), item] as const)
    : Object.entries(value as Record<string, unknown>);
  for (const [key, item] of entries) {
    if (!isArray && POLLUTION_KEYS.has(key)) {
      throw new Error(`Unsafe object key: ${key}`);
    }
    assertSafeValue(item, options, depth + 1, budget);
  }
}

function appendFields(target: URLSearchParams, source: object | undefined): void {
  assertSafeValue(source ?? {}, REQUEST_GUARD);
  for (const [key, value] of Object.entries(source ?? {})) {
    if (POLLUTION_KEYS.has(key)) {
      throw new Error(`Unsafe object key: ${key}`);
    }
    if (value === undefined || value === null) {
      continue;
    }
    for (const item of Array.isArray(value) ? value : [value]) {
      target.append(
        key,
        typeof item === "object" && item !== null ? JSON.stringify(item) : String(item)
      );
    }
  }
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    const parsed: unknown = JSON.parse(text);
    assertSafeValue(parsed, RESPONSE_GUARD);
    return parsed;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, isHostileText(text) ? undefined : text);
    }
    return isHostileText(text) ? undefined : text;
  }
}

/** Cheap structural probe used to keep hostile payloads out of error bodies. */
function isHostileText(text: string): boolean {
  if (text.length > MAX_BODY_LENGTH) {
    return true;
  }
  if (/"__proto__"|"constructor"|"prototype"/.test(text)) {
    return true;
  }
  let depth = 0;
  for (const char of text) {
    if (char === "{" || char === "[") {
      depth += 1;
      if (depth > MAX_DEPTH) {
        return true;
      }
    } else if (char === "}" || char === "]") {
      depth -= 1;
    }
  }
  return false;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function operationIdOf(name: string): string {
  return name.replace(/(^|_)([a-z])/g, (_match: string, _sep: string, letter: string) =>
    letter.toUpperCase()
  );
}

/** `[method name, HTTP verb, OpenAPI path]` for 100% of the specification. */
const ROUTES = [
  ["listVerificationAttempt", "GET", "/v2/Attempts"],
  ["fetchVerificationAttemptsSummary", "GET", "/v2/Attempts/Summary"],
  ["fetchVerificationAttempt", "GET", "/v2/Attempts/{Sid}"],
  ["fetchForm", "GET", "/v2/Forms/{FormType}"],
  ["createSafelist", "POST", "/v2/SafeList/Numbers"],
  ["deleteSafelist", "DELETE", "/v2/SafeList/Numbers/{PhoneNumber}"],
  ["fetchSafelist", "GET", "/v2/SafeList/Numbers/{PhoneNumber}"],
  ["listService", "GET", "/v2/Services"],
  ["createService", "POST", "/v2/Services"],
  ["createAccessToken", "POST", "/v2/Services/{ServiceSid}/AccessTokens"],
  ["fetchAccessToken", "GET", "/v2/Services/{ServiceSid}/AccessTokens/{Sid}"],
  ["listEntity", "GET", "/v2/Services/{ServiceSid}/Entities"],
  ["createEntity", "POST", "/v2/Services/{ServiceSid}/Entities"],
  ["deleteEntity", "DELETE", "/v2/Services/{ServiceSid}/Entities/{Identity}"],
  ["fetchEntity", "GET", "/v2/Services/{ServiceSid}/Entities/{Identity}"],
  ["listChallenge", "GET", "/v2/Services/{ServiceSid}/Entities/{Identity}/Challenges"],
  ["createChallenge", "POST", "/v2/Services/{ServiceSid}/Entities/{Identity}/Challenges"],
  [
    "createNotification",
    "POST",
    "/v2/Services/{ServiceSid}/Entities/{Identity}/Challenges/{ChallengeSid}/Notifications",
  ],
  ["fetchChallenge", "GET", "/v2/Services/{ServiceSid}/Entities/{Identity}/Challenges/{Sid}"],
  ["updateChallenge", "POST", "/v2/Services/{ServiceSid}/Entities/{Identity}/Challenges/{Sid}"],
  ["listFactor", "GET", "/v2/Services/{ServiceSid}/Entities/{Identity}/Factors"],
  ["createNewFactor", "POST", "/v2/Services/{ServiceSid}/Entities/{Identity}/Factors"],
  ["deleteFactor", "DELETE", "/v2/Services/{ServiceSid}/Entities/{Identity}/Factors/{Sid}"],
  ["fetchFactor", "GET", "/v2/Services/{ServiceSid}/Entities/{Identity}/Factors/{Sid}"],
  ["updateFactor", "POST", "/v2/Services/{ServiceSid}/Entities/{Identity}/Factors/{Sid}"],
  ["listMessagingConfiguration", "GET", "/v2/Services/{ServiceSid}/MessagingConfigurations"],
  ["createMessagingConfiguration", "POST", "/v2/Services/{ServiceSid}/MessagingConfigurations"],
  [
    "deleteMessagingConfiguration",
    "DELETE",
    "/v2/Services/{ServiceSid}/MessagingConfigurations/{Country}",
  ],
  ["fetchMessagingConfiguration", "GET", "/v2/Services/{ServiceSid}/MessagingConfigurations/{Country}"],
  [
    "updateMessagingConfiguration",
    "POST",
    "/v2/Services/{ServiceSid}/MessagingConfigurations/{Country}",
  ],
  ["listRateLimit", "GET", "/v2/Services/{ServiceSid}/RateLimits"],
  ["createRateLimit", "POST", "/v2/Services/{ServiceSid}/RateLimits"],
  ["listBucket", "GET", "/v2/Services/{ServiceSid}/RateLimits/{RateLimitSid}/Buckets"],
  ["createBucket", "POST", "/v2/Services/{ServiceSid}/RateLimits/{RateLimitSid}/Buckets"],
  ["deleteBucket", "DELETE", "/v2/Services/{ServiceSid}/RateLimits/{RateLimitSid}/Buckets/{Sid}"],
  ["fetchBucket", "GET", "/v2/Services/{ServiceSid}/RateLimits/{RateLimitSid}/Buckets/{Sid}"],
  ["updateBucket", "POST", "/v2/Services/{ServiceSid}/RateLimits/{RateLimitSid}/Buckets/{Sid}"],
  ["deleteRateLimit", "DELETE", "/v2/Services/{ServiceSid}/RateLimits/{Sid}"],
  ["fetchRateLimit", "GET", "/v2/Services/{ServiceSid}/RateLimits/{Sid}"],
  ["updateRateLimit", "POST", "/v2/Services/{ServiceSid}/RateLimits/{Sid}"],
  ["createVerificationCheck", "POST", "/v2/Services/{ServiceSid}/VerificationCheck"],
  ["createVerification", "POST", "/v2/Services/{ServiceSid}/Verifications"],
  ["fetchVerification", "GET", "/v2/Services/{ServiceSid}/Verifications/{Sid}"],
  ["updateVerification", "POST", "/v2/Services/{ServiceSid}/Verifications/{Sid}"],
  ["listWebhook", "GET", "/v2/Services/{ServiceSid}/Webhooks"],
  ["createWebhook", "POST", "/v2/Services/{ServiceSid}/Webhooks"],
  ["deleteWebhook", "DELETE", "/v2/Services/{ServiceSid}/Webhooks/{Sid}"],
  ["fetchWebhook", "GET", "/v2/Services/{ServiceSid}/Webhooks/{Sid}"],
  ["updateWebhook", "POST", "/v2/Services/{ServiceSid}/Webhooks/{Sid}"],
  ["deleteService", "DELETE", "/v2/Services/{Sid}"],
  ["fetchService", "GET", "/v2/Services/{Sid}"],
  ["updateService", "POST", "/v2/Services/{Sid}"],
  ["listVerificationTemplate", "GET", "/v2/Templates"],
] as const;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([name, method, path]) => ({
  method,
  path,
  operationId: operationIdOf(name),
}));

interface SendOptions extends RequestOptions {
  path?: Record<string, string | number>;
  query?: object;
  form?: object;
}

/**
 * Typed client for the Twilio Verify API.
 *
 * @example
 * const client = new OrchidClient({ accountSid, authToken });
 * const services = await client.listService({ PageSize: 20 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accountSid: string | undefined;
  private readonly authToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accountSid = options.accountSid;
    this.authToken = options.authToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const dispatch: Record<string, unknown> = {};
    for (const [name, method, path] of ROUTES) {
      dispatch[name] = (params?: unknown, callOptions?: RequestOptions) =>
        this.invoke(method, path, params, callOptions);
    }
    Object.assign(this, dispatch);
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: object): URL {
    const url = buildUrl(this.baseUrl, path);
    appendFields(url.searchParams, query);
    return url;
  }

  private invoke(
    method: string,
    path: string,
    params: unknown,
    options: RequestOptions | undefined
  ): Promise<JsonObject> {
    const pathParams: Record<string, string | number> = {};
    const rest: Record<string, unknown> = {};
    for (const [key, value] of Object.entries((params ?? {}) as Record<string, unknown>)) {
      if (POLLUTION_KEYS.has(key)) {
        throw new Error(`Unsafe object key: ${key}`);
      }
      if (path.includes(`{${key}}`)) {
        pathParams[key] = value as string | number;
      } else {
        rest[key] = value;
      }
    }
    const payload = method === "POST" ? { form: rest } : { query: rest };
    return this.send(method, path, { path: pathParams, ...payload, ...options });
  }

  private async send(method: string, template: string, options: SendOptions = {}): Promise<JsonObject> {
    const resolved = fillPath(template, options.path);
    const url = this.buildUrl(resolved, options.query);
    let body: string | undefined;
    if (options.form) {
      const form = new URLSearchParams();
      appendFields(form, options.form);
      body = form.toString();
    }
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accountSid && this.authToken) {
          const credentials = `${sanitizeHeaderValue(this.accountSid)}:${sanitizeHeaderValue(this.authToken)}`;
          headers.set("Authorization", `Basic ${btoa(credentials)}`);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
        }
        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as JsonObject;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${resolved}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          const message = error instanceof Error ? error.message : String(error);
          throw new Error(redactSecrets(message, this.secrets()));
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private secrets(): readonly string[] {
    const values: string[] = [];
    for (const candidate of [this.authToken, this.accountSid]) {
      if (candidate && candidate.length > 0) {
        values.push(candidate);
      }
    }
    return values;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/**
 * Typed surface of every OpenAPI operation, installed by the constructor.
 * Declaration merging keeps the signatures type-checked while adding zero
 * bytes to the emitted bundle.
 */
export interface OrchidClient {
  listVerificationAttempt(
    params?: ListVerificationAttemptParams,
    options?: RequestOptions
  ): Promise<JsonObject>;
  fetchVerificationAttemptsSummary(
    params?: FetchVerificationAttemptsSummaryParams,
    options?: RequestOptions
  ): Promise<JsonObject>;
  fetchVerificationAttempt(
    params: FetchVerificationAttemptParams,
    options?: RequestOptions
  ): Promise<JsonObject>;
  fetchForm(params: FetchFormParams, options?: RequestOptions): Promise<JsonObject>;
  createSafelist(params: CreateSafelistParams, options?: RequestOptions): Promise<JsonObject>;
  deleteSafelist(params: DeleteSafelistParams, options?: RequestOptions): Promise<void>;
  fetchSafelist(params: FetchSafelistParams, options?: RequestOptions): Promise<JsonObject>;
  listService(params?: ListServiceParams, options?: RequestOptions): Promise<JsonObject>;
  createService(params: CreateServiceParams, options?: RequestOptions): Promise<JsonObject>;
  deleteService(params: DeleteServiceParams, options?: RequestOptions): Promise<void>;
  fetchService(params: FetchServiceParams, options?: RequestOptions): Promise<JsonObject>;
  updateService(params: UpdateServiceParams, options?: RequestOptions): Promise<JsonObject>;
  createAccessToken(params: CreateAccessTokenParams, options?: RequestOptions): Promise<JsonObject>;
  fetchAccessToken(params: FetchAccessTokenParams, options?: RequestOptions): Promise<JsonObject>;
  listEntity(params: ListEntityParams, options?: RequestOptions): Promise<JsonObject>;
  createEntity(params: CreateEntityParams, options?: RequestOptions): Promise<JsonObject>;
  deleteEntity(params: DeleteEntityParams, options?: RequestOptions): Promise<void>;
  fetchEntity(params: FetchEntityParams, options?: RequestOptions): Promise<JsonObject>;
  listChallenge(params: ListChallengeParams, options?: RequestOptions): Promise<JsonObject>;
  createChallenge(params: CreateChallengeParams, options?: RequestOptions): Promise<JsonObject>;
  fetchChallenge(params: FetchChallengeParams, options?: RequestOptions): Promise<JsonObject>;
  updateChallenge(params: UpdateChallengeParams, options?: RequestOptions): Promise<JsonObject>;
  createNotification(
    params: CreateNotificationParams,
    options?: RequestOptions
  ): Promise<JsonObject>;
  listFactor(params: ListFactorParams, options?: RequestOptions): Promise<JsonObject>;
  createNewFactor(params: CreateNewFactorParams, options?: RequestOptions): Promise<JsonObject>;
  deleteFactor(params: DeleteFactorParams, options?: RequestOptions): Promise<void>;
  fetchFactor(params: FetchFactorParams, options?: RequestOptions): Promise<JsonObject>;
  updateFactor(params: UpdateFactorParams, options?: RequestOptions): Promise<JsonObject>;
  listMessagingConfiguration(
    params: ListMessagingConfigurationParams,
    options?: RequestOptions
  ): Promise<JsonObject>;
  createMessagingConfiguration(
    params: CreateMessagingConfigurationParams,
    options?: RequestOptions
  ): Promise<JsonObject>;
  deleteMessagingConfiguration(
    params: DeleteMessagingConfigurationParams,
    options?: RequestOptions
  ): Promise<void>;
  fetchMessagingConfiguration(
    params: FetchMessagingConfigurationParams,
    options?: RequestOptions
  ): Promise<JsonObject>;
  updateMessagingConfiguration(
    params: UpdateMessagingConfigurationParams,
    options?: RequestOptions
  ): Promise<JsonObject>;
  listRateLimit(params: ListRateLimitParams, options?: RequestOptions): Promise<JsonObject>;
  createRateLimit(params: CreateRateLimitParams, options?: RequestOptions): Promise<JsonObject>;
  deleteRateLimit(params: DeleteRateLimitParams, options?: RequestOptions): Promise<void>;
  fetchRateLimit(params: FetchRateLimitParams, options?: RequestOptions): Promise<JsonObject>;
  updateRateLimit(params: UpdateRateLimitParams, options?: RequestOptions): Promise<JsonObject>;
  listBucket(params: ListBucketParams, options?: RequestOptions): Promise<JsonObject>;
  createBucket(params: CreateBucketParams, options?: RequestOptions): Promise<JsonObject>;
  deleteBucket(params: DeleteBucketParams, options?: RequestOptions): Promise<void>;
  fetchBucket(params: FetchBucketParams, options?: RequestOptions): Promise<JsonObject>;
  updateBucket(params: UpdateBucketParams, options?: RequestOptions): Promise<JsonObject>;
  createVerificationCheck(
    params: CreateVerificationCheckParams,
    options?: RequestOptions
  ): Promise<JsonObject>;
  createVerification(params: CreateVerificationParams, options?: RequestOptions): Promise<JsonObject>;
  fetchVerification(params: FetchVerificationParams, options?: RequestOptions): Promise<JsonObject>;
  updateVerification(params: UpdateVerificationParams, options?: RequestOptions): Promise<JsonObject>;
  listWebhook(params: ListWebhookParams, options?: RequestOptions): Promise<JsonObject>;
  createWebhook(params: CreateWebhookParams, options?: RequestOptions): Promise<JsonObject>;
  deleteWebhook(params: DeleteWebhookParams, options?: RequestOptions): Promise<void>;
  fetchWebhook(params: FetchWebhookParams, options?: RequestOptions): Promise<JsonObject>;
  updateWebhook(params: UpdateWebhookParams, options?: RequestOptions): Promise<JsonObject>;
  listVerificationTemplate(
    params?: ListVerificationTemplateParams,
    options?: RequestOptions
  ): Promise<JsonObject>;
}

// ---------------------------------------------------------------------------
// Parameter types (query params for reads, form fields for writes)
// ---------------------------------------------------------------------------

/** Parameters for `ListVerificationAttempt`. */
export interface ListVerificationAttemptParams extends PageParams {
  DateCreatedAfter?: string;
  DateCreatedBefore?: string;
  "ChannelData.To"?: string;
  Country?: string;
  Channel?: string;
  VerifyServiceSid?: string;
  VerificationSid?: string;
  Status?: string;
}

/** Parameters for `FetchVerificationAttemptsSummary`. */
export interface FetchVerificationAttemptsSummaryParams {
  VerifyServiceSid?: string;
  DateCreatedAfter?: string;
  DateCreatedBefore?: string;
  Country?: string;
  Channel?: string;
  DestinationPrefix?: string;
}

/** Parameters for `FetchVerificationAttempt`. */
export interface FetchVerificationAttemptParams {
  Sid: string;
}

/** Parameters for `FetchForm`. */
export interface FetchFormParams {
  FormType: string;
}

/** Parameters for `CreateSafelist`. */
export interface CreateSafelistParams {
  PhoneNumber: string;
}

/** Parameters for `DeleteSafelist`. */
export interface DeleteSafelistParams {
  PhoneNumber: string;
}

/** Parameters for `FetchSafelist`. */
export interface FetchSafelistParams {
  PhoneNumber: string;
}

/** Parameters for `ListService`. */
export interface ListServiceParams extends PageParams {}

/** Parameters for `CreateService`. */
export interface CreateServiceParams {
  FriendlyName: string;
  CodeLength?: number;
  CustomCodeEnabled?: boolean;
  DefaultTemplateSid?: string;
  DoNotShareWarningEnabled?: boolean;
  DtmfInputRequired?: boolean;
  LookupEnabled?: boolean;
  Psd2Enabled?: boolean;
  "Push.ApnCredentialSid"?: string;
  "Push.FcmCredentialSid"?: string;
  "Push.IncludeDate"?: boolean;
  SkipSmsToLandlines?: boolean;
  "Totp.CodeLength"?: number;
  "Totp.Issuer"?: string;
  "Totp.Skew"?: number;
  "Totp.TimeStep"?: number;
  TtsName?: string;
  VerifyEventSubscriptionEnabled?: boolean;
}

/** Parameters for `DeleteService`. */
export interface DeleteServiceParams {
  Sid: string;
}

/** Parameters for `FetchService`. */
export interface FetchServiceParams {
  Sid: string;
}

/** Parameters for `UpdateService`. */
export interface UpdateServiceParams extends Omit<CreateServiceParams, "FriendlyName"> {
  Sid: string;
  FriendlyName?: string;
}

/** Parameters for `CreateAccessToken`. */
export interface CreateAccessTokenParams {
  ServiceSid: string;
  Identity: string;
  FactorType: string;
  FactorFriendlyName?: string;
  Ttl?: number;
}

/** Parameters for `FetchAccessToken`. */
export interface FetchAccessTokenParams {
  ServiceSid: string;
  Sid: string;
}

/** Parameters for `ListEntity`. */
export interface ListEntityParams extends PageParams {
  ServiceSid: string;
}

/** Parameters for `CreateEntity`. */
export interface CreateEntityParams {
  ServiceSid: string;
  Identity: string;
}

/** Parameters for `DeleteEntity`. */
export interface DeleteEntityParams {
  ServiceSid: string;
  Identity: string;
}

/** Parameters for `FetchEntity`. */
export interface FetchEntityParams {
  ServiceSid: string;
  Identity: string;
}

/** Parameters for `ListChallenge`. */
export interface ListChallengeParams extends PageParams {
  ServiceSid: string;
  Identity: string;
  FactorSid?: string;
  Status?: string;
  Order?: string;
}

/** Parameters for `CreateChallenge`. */
export interface CreateChallengeParams {
  ServiceSid: string;
  Identity: string;
  FactorSid: string;
  AuthPayload?: string;
  "Details.Fields"?: readonly unknown[];
  "Details.Message"?: string;
  ExpirationDate?: string;
  HiddenDetails?: string;
}

/** Parameters for `FetchChallenge`. */
export interface FetchChallengeParams {
  ServiceSid: string;
  Identity: string;
  Sid: string;
}

/** Parameters for `UpdateChallenge`. */
export interface UpdateChallengeParams {
  ServiceSid: string;
  Identity: string;
  Sid: string;
  AuthPayload?: string;
  Metadata?: string;
}

/** Parameters for `CreateNotification`. */
export interface CreateNotificationParams {
  ServiceSid: string;
  Identity: string;
  ChallengeSid: string;
  Ttl?: number;
}

/** Parameters for `ListFactor`. */
export interface ListFactorParams extends PageParams {
  ServiceSid: string;
  Identity: string;
}

/** Parameters for `CreateNewFactor`. */
export interface CreateNewFactorParams {
  ServiceSid: string;
  Identity: string;
  FriendlyName: string;
  FactorType: string;
  "Binding.Alg"?: string;
  "Binding.PublicKey"?: string;
  "Binding.Secret"?: string;
  "Config.Alg"?: string;
  "Config.AppId"?: string;
  "Config.CodeLength"?: number;
  "Config.NotificationPlatform"?: string;
  "Config.NotificationToken"?: string;
  "Config.SdkVersion"?: string;
  "Config.Skew"?: number;
  "Config.TimeStep"?: number;
  Metadata?: string;
}

/** Parameters for `DeleteFactor`. */
export interface DeleteFactorParams {
  ServiceSid: string;
  Identity: string;
  Sid: string;
}

/** Parameters for `FetchFactor`. */
export interface FetchFactorParams {
  ServiceSid: string;
  Identity: string;
  Sid: string;
}

/** Parameters for `UpdateFactor`. */
export interface UpdateFactorParams {
  ServiceSid: string;
  Identity: string;
  Sid: string;
  AuthPayload?: string;
  "Config.Alg"?: string;
  "Config.CodeLength"?: number;
  "Config.NotificationPlatform"?: string;
  "Config.NotificationToken"?: string;
  "Config.SdkVersion"?: string;
  "Config.Skew"?: number;
  "Config.TimeStep"?: number;
  FriendlyName?: string;
}

/** Parameters for `ListMessagingConfiguration`. */
export interface ListMessagingConfigurationParams extends PageParams {
  ServiceSid: string;
}

/** Parameters for `CreateMessagingConfiguration`. */
export interface CreateMessagingConfigurationParams {
  ServiceSid: string;
  Country: string;
  MessagingServiceSid: string;
}

/** Parameters for `DeleteMessagingConfiguration`. */
export interface DeleteMessagingConfigurationParams {
  ServiceSid: string;
  Country: string;
}

/** Parameters for `FetchMessagingConfiguration`. */
export interface FetchMessagingConfigurationParams {
  ServiceSid: string;
  Country: string;
}

/** Parameters for `UpdateMessagingConfiguration`. */
export interface UpdateMessagingConfigurationParams {
  ServiceSid: string;
  Country: string;
  MessagingServiceSid: string;
}

/** Parameters for `ListRateLimit`. */
export interface ListRateLimitParams extends PageParams {
  ServiceSid: string;
}

/** Parameters for `CreateRateLimit`. */
export interface CreateRateLimitParams {
  ServiceSid: string;
  UniqueName: string;
  Description?: string;
}

/** Parameters for `DeleteRateLimit`. */
export interface DeleteRateLimitParams {
  ServiceSid: string;
  Sid: string;
}

/** Parameters for `FetchRateLimit`. */
export interface FetchRateLimitParams {
  ServiceSid: string;
  Sid: string;
}

/** Parameters for `UpdateRateLimit`. */
export interface UpdateRateLimitParams {
  ServiceSid: string;
  Sid: string;
  Description?: string;
}

/** Parameters for `ListBucket`. */
export interface ListBucketParams extends PageParams {
  ServiceSid: string;
  RateLimitSid: string;
}

/** Parameters for `CreateBucket`. */
export interface CreateBucketParams {
  ServiceSid: string;
  RateLimitSid: string;
  Max: number;
  Interval: number;
}

/** Parameters for `DeleteBucket`. */
export interface DeleteBucketParams {
  ServiceSid: string;
  RateLimitSid: string;
  Sid: string;
}

/** Parameters for `FetchBucket`. */
export interface FetchBucketParams {
  ServiceSid: string;
  RateLimitSid: string;
  Sid: string;
}

/** Parameters for `UpdateBucket`. */
export interface UpdateBucketParams {
  ServiceSid: string;
  RateLimitSid: string;
  Sid: string;
  Max?: number;
  Interval?: number;
}

/** Parameters for `CreateVerificationCheck`. */
export interface CreateVerificationCheckParams {
  ServiceSid: string;
  Code?: string;
  To?: string;
  VerificationSid?: string;
  Amount?: string;
  Payee?: string;
}

/** Parameters for `CreateVerification`. */
export interface CreateVerificationParams {
  ServiceSid: string;
  To: string;
  Channel: string;
  Amount?: string;
  AppHash?: string;
  ChannelConfiguration?: string;
  CustomCode?: string;
  CustomFriendlyName?: string;
  CustomMessage?: string;
  DeviceIp?: string;
  Locale?: string;
  Payee?: string;
  RateLimits?: string;
  RiskCheck?: string;
  SendDigits?: string;
  Tags?: string;
  TemplateCustomSubstitutions?: string;
  TemplateSid?: string;
}

/** Parameters for `FetchVerification`. */
export interface FetchVerificationParams {
  ServiceSid: string;
  Sid: string;
}

/** Parameters for `UpdateVerification`. */
export interface UpdateVerificationParams {
  ServiceSid: string;
  Sid: string;
  Status: string;
}

/** Parameters for `ListWebhook`. */
export interface ListWebhookParams extends PageParams {
  ServiceSid: string;
}

/** Parameters for `CreateWebhook`. */
export interface CreateWebhookParams {
  ServiceSid: string;
  FriendlyName: string;
  EventTypes: readonly string[];
  WebhookUrl: string;
  Status?: string;
  Version?: string;
}

/** Parameters for `DeleteWebhook`. */
export interface DeleteWebhookParams {
  ServiceSid: string;
  Sid: string;
}

/** Parameters for `FetchWebhook`. */
export interface FetchWebhookParams {
  ServiceSid: string;
  Sid: string;
}

/** Parameters for `UpdateWebhook`. */
export interface UpdateWebhookParams {
  ServiceSid: string;
  Sid: string;
  FriendlyName?: string;
  EventTypes?: readonly string[];
  WebhookUrl?: string;
  Status?: string;
  Version?: string;
}

/** Parameters for `ListVerificationTemplate`. */
export interface ListVerificationTemplateParams extends PageParams {
  FriendlyName?: string;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
