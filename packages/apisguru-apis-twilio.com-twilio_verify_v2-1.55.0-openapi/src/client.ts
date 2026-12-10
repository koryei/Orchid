/**
 * Zero-dependency TypeScript SDK for the Twilio Verify API (`v2`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `URLSearchParams` and
 * `AbortController`. Authentication is HTTP Basic (`accountSid:authToken`).
 */

/** JSON object returned by most Twilio Verify resources. */
export type JsonObject = Record<string, unknown>;

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v2/Attempts", operationId: "ListVerificationAttempt" },
  { method: "GET", path: "/v2/Attempts/Summary", operationId: "FetchVerificationAttemptsSummary" },
  { method: "GET", path: "/v2/Attempts/{Sid}", operationId: "FetchVerificationAttempt" },
  { method: "GET", path: "/v2/Forms/{FormType}", operationId: "FetchForm" },
  { method: "POST", path: "/v2/SafeList/Numbers", operationId: "CreateSafelist" },
  { method: "DELETE", path: "/v2/SafeList/Numbers/{PhoneNumber}", operationId: "DeleteSafelist" },
  { method: "GET", path: "/v2/SafeList/Numbers/{PhoneNumber}", operationId: "FetchSafelist" },
  { method: "GET", path: "/v2/Services", operationId: "ListService" },
  { method: "POST", path: "/v2/Services", operationId: "CreateService" },
  { method: "POST", path: "/v2/Services/{ServiceSid}/AccessTokens", operationId: "CreateAccessToken" },
  { method: "GET", path: "/v2/Services/{ServiceSid}/AccessTokens/{Sid}", operationId: "FetchAccessToken" },
  { method: "GET", path: "/v2/Services/{ServiceSid}/Entities", operationId: "ListEntity" },
  { method: "POST", path: "/v2/Services/{ServiceSid}/Entities", operationId: "CreateEntity" },
  { method: "DELETE", path: "/v2/Services/{ServiceSid}/Entities/{Identity}", operationId: "DeleteEntity" },
  { method: "GET", path: "/v2/Services/{ServiceSid}/Entities/{Identity}", operationId: "FetchEntity" },
  {
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Entities/{Identity}/Challenges",
    operationId: "ListChallenge",
  },
  {
    method: "POST",
    path: "/v2/Services/{ServiceSid}/Entities/{Identity}/Challenges",
    operationId: "CreateChallenge",
  },
  {
    method: "POST",
    path: "/v2/Services/{ServiceSid}/Entities/{Identity}/Challenges/{ChallengeSid}/Notifications",
    operationId: "CreateNotification",
  },
  {
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Entities/{Identity}/Challenges/{Sid}",
    operationId: "FetchChallenge",
  },
  {
    method: "POST",
    path: "/v2/Services/{ServiceSid}/Entities/{Identity}/Challenges/{Sid}",
    operationId: "UpdateChallenge",
  },
  { method: "GET", path: "/v2/Services/{ServiceSid}/Entities/{Identity}/Factors", operationId: "ListFactor" },
  { method: "POST", path: "/v2/Services/{ServiceSid}/Entities/{Identity}/Factors", operationId: "CreateNewFactor" },
  {
    method: "DELETE",
    path: "/v2/Services/{ServiceSid}/Entities/{Identity}/Factors/{Sid}",
    operationId: "DeleteFactor",
  },
  {
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Entities/{Identity}/Factors/{Sid}",
    operationId: "FetchFactor",
  },
  {
    method: "POST",
    path: "/v2/Services/{ServiceSid}/Entities/{Identity}/Factors/{Sid}",
    operationId: "UpdateFactor",
  },
  {
    method: "GET",
    path: "/v2/Services/{ServiceSid}/MessagingConfigurations",
    operationId: "ListMessagingConfiguration",
  },
  {
    method: "POST",
    path: "/v2/Services/{ServiceSid}/MessagingConfigurations",
    operationId: "CreateMessagingConfiguration",
  },
  {
    method: "DELETE",
    path: "/v2/Services/{ServiceSid}/MessagingConfigurations/{Country}",
    operationId: "DeleteMessagingConfiguration",
  },
  {
    method: "GET",
    path: "/v2/Services/{ServiceSid}/MessagingConfigurations/{Country}",
    operationId: "FetchMessagingConfiguration",
  },
  {
    method: "POST",
    path: "/v2/Services/{ServiceSid}/MessagingConfigurations/{Country}",
    operationId: "UpdateMessagingConfiguration",
  },
  { method: "GET", path: "/v2/Services/{ServiceSid}/RateLimits", operationId: "ListRateLimit" },
  { method: "POST", path: "/v2/Services/{ServiceSid}/RateLimits", operationId: "CreateRateLimit" },
  { method: "GET", path: "/v2/Services/{ServiceSid}/RateLimits/{RateLimitSid}/Buckets", operationId: "ListBucket" },
  {
    method: "POST",
    path: "/v2/Services/{ServiceSid}/RateLimits/{RateLimitSid}/Buckets",
    operationId: "CreateBucket",
  },
  {
    method: "DELETE",
    path: "/v2/Services/{ServiceSid}/RateLimits/{RateLimitSid}/Buckets/{Sid}",
    operationId: "DeleteBucket",
  },
  {
    method: "GET",
    path: "/v2/Services/{ServiceSid}/RateLimits/{RateLimitSid}/Buckets/{Sid}",
    operationId: "FetchBucket",
  },
  {
    method: "POST",
    path: "/v2/Services/{ServiceSid}/RateLimits/{RateLimitSid}/Buckets/{Sid}",
    operationId: "UpdateBucket",
  },
  { method: "DELETE", path: "/v2/Services/{ServiceSid}/RateLimits/{Sid}", operationId: "DeleteRateLimit" },
  { method: "GET", path: "/v2/Services/{ServiceSid}/RateLimits/{Sid}", operationId: "FetchRateLimit" },
  { method: "POST", path: "/v2/Services/{ServiceSid}/RateLimits/{Sid}", operationId: "UpdateRateLimit" },
  {
    method: "POST",
    path: "/v2/Services/{ServiceSid}/VerificationCheck",
    operationId: "CreateVerificationCheck",
  },
  { method: "POST", path: "/v2/Services/{ServiceSid}/Verifications", operationId: "CreateVerification" },
  { method: "GET", path: "/v2/Services/{ServiceSid}/Verifications/{Sid}", operationId: "FetchVerification" },
  { method: "POST", path: "/v2/Services/{ServiceSid}/Verifications/{Sid}", operationId: "UpdateVerification" },
  { method: "GET", path: "/v2/Services/{ServiceSid}/Webhooks", operationId: "ListWebhook" },
  { method: "POST", path: "/v2/Services/{ServiceSid}/Webhooks", operationId: "CreateWebhook" },
  { method: "DELETE", path: "/v2/Services/{ServiceSid}/Webhooks/{Sid}", operationId: "DeleteWebhook" },
  { method: "GET", path: "/v2/Services/{ServiceSid}/Webhooks/{Sid}", operationId: "FetchWebhook" },
  { method: "POST", path: "/v2/Services/{ServiceSid}/Webhooks/{Sid}", operationId: "UpdateWebhook" },
  { method: "DELETE", path: "/v2/Services/{Sid}", operationId: "DeleteService" },
  { method: "GET", path: "/v2/Services/{Sid}", operationId: "FetchService" },
  { method: "POST", path: "/v2/Services/{Sid}", operationId: "UpdateService" },
  { method: "GET", path: "/v2/Templates", operationId: "ListVerificationTemplate" },
];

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

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathSegment(value: string | number): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw.includes("/") ||
    raw.includes("\\") ||
    raw.includes("..") ||
    /[\r\n]/.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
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
  const prefix = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${prefix}${path}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  return url;
}

function fieldToString(value: unknown): string {
  if (typeof value === "object" && value !== null) {
    return JSON.stringify(value);
  }
  return String(value);
}

function appendFields(target: URLSearchParams, source: object | undefined): void {
  if (!source) {
    return;
  }
  for (const [key, value] of Object.entries(source)) {
    if (value === undefined || value === null) {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        target.append(key, fieldToString(item));
      }
    } else {
      target.append(key, fieldToString(value));
    }
  }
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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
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
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: object): URL {
    const url = buildUrl(this.baseUrl, path);
    appendFields(url.searchParams, query);
    return url;
  }

  private async send<T>(
    method: string,
    pathTemplate: string,
    options: RequestOptions & {
      path?: Record<string, string | number>;
      query?: object;
      form?: object;
    } = {}
  ): Promise<T> {
    const resolved = fillPath(pathTemplate, options.path);
    const url = this.buildUrl(resolved, options.query);
    const formBody = options.form ? new URLSearchParams() : undefined;
    if (formBody) {
      appendFields(formBody, options.form);
    }
    const body = formBody ? formBody.toString() : undefined;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accountSid && this.authToken) {
          headers.set(
            "Authorization",
            `Basic ${btoa(`${sanitizeHeaderValue(this.accountSid)}:${sanitizeHeaderValue(this.authToken)}`)}`
          );
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body,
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${resolved}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${resolved}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  // Attempts

  /** `GET /v2/Attempts` — list verification attempts for the account. */
  async listVerificationAttempt(
    params: ListVerificationAttemptParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.send<JsonObject>("GET", "/v2/Attempts", { query: params, ...options });
  }

  /** `GET /v2/Attempts/Summary` — aggregate conversion summary of attempts. */
  async fetchVerificationAttemptsSummary(
    params: FetchVerificationAttemptsSummaryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.send<JsonObject>("GET", "/v2/Attempts/Summary", { query: params, ...options });
  }

  /** `GET /v2/Attempts/{Sid}` — fetch a single verification attempt. */
  async fetchVerificationAttempt(
    params: FetchVerificationAttemptParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    const { Sid, ...rest } = params;
    return this.send<JsonObject>("GET", "/v2/Attempts/{Sid}", { path: { Sid }, query: rest, ...options });
  }

  // Forms

  /** `GET /v2/Forms/{FormType}` — fetch the JSON schema of a form type. */
  async fetchForm(params: FetchFormParams, options: RequestOptions = {}): Promise<JsonObject> {
    const { FormType, ...rest } = params;
    return this.send<JsonObject>("GET", "/v2/Forms/{FormType}", {
      path: { FormType },
      query: rest,
      ...options,
    });
  }

  // SafeList

  /** `POST /v2/SafeList/Numbers` — add a phone number to the SafeList. */
  async createSafelist(params: CreateSafelistParams, options: RequestOptions = {}): Promise<JsonObject> {
    const { PhoneNumber, ...rest } = params;
    return this.send<JsonObject>("POST", "/v2/SafeList/Numbers", {
      form: { PhoneNumber, ...rest },
      ...options,
    });
  }

  /** `DELETE /v2/SafeList/Numbers/{PhoneNumber}` — remove a number from the SafeList. */
  async deleteSafelist(params: DeleteSafelistParams, options: RequestOptions = {}): Promise<void> {
    const { PhoneNumber } = params;
    return this.send<void>("DELETE", "/v2/SafeList/Numbers/{PhoneNumber}", {
      path: { PhoneNumber },
      ...options,
    });
  }

  /** `GET /v2/SafeList/Numbers/{PhoneNumber}` — check whether a number is safe-listed. */
  async fetchSafelist(params: FetchSafelistParams, options: RequestOptions = {}): Promise<JsonObject> {
    const { PhoneNumber, ...rest } = params;
    return this.send<JsonObject>("GET", "/v2/SafeList/Numbers/{PhoneNumber}", {
      path: { PhoneNumber },
      query: rest,
      ...options,
    });
  }

  // Services

  /** `GET /v2/Services` — list verification services. */
  async listService(params: ListServiceParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.send<JsonObject>("GET", "/v2/Services", { query: params, ...options });
  }

  /** `POST /v2/Services` — create a verification service. */
  async createService(params: CreateServiceParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.send<JsonObject>("POST", "/v2/Services", { form: params, ...options });
  }

  /** `DELETE /v2/Services/{Sid}` — delete a verification service. */
  async deleteService(params: DeleteServiceParams, options: RequestOptions = {}): Promise<void> {
    const { Sid } = params;
    return this.send<void>("DELETE", "/v2/Services/{Sid}", { path: { Sid }, ...options });
  }

  /** `GET /v2/Services/{Sid}` — fetch a verification service. */
  async fetchService(params: FetchServiceParams, options: RequestOptions = {}): Promise<JsonObject> {
    const { Sid, ...rest } = params;
    return this.send<JsonObject>("GET", "/v2/Services/{Sid}", { path: { Sid }, query: rest, ...options });
  }

  /** `POST /v2/Services/{Sid}` — update a verification service. */
  async updateService(params: UpdateServiceParams, options: RequestOptions = {}): Promise<JsonObject> {
    const { Sid, ...rest } = params;
    return this.send<JsonObject>("POST", "/v2/Services/{Sid}", { path: { Sid }, form: rest, ...options });
  }

  // Access tokens

  /** `POST /v2/Services/{ServiceSid}/AccessTokens` — create an enrollment access token. */
  async createAccessToken(
    params: CreateAccessTokenParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    const { ServiceSid, ...rest } = params;
    return this.send<JsonObject>("POST", "/v2/Services/{ServiceSid}/AccessTokens", {
      path: { ServiceSid },
      form: rest,
      ...options,
    });
  }

  /** `GET /v2/Services/{ServiceSid}/AccessTokens/{Sid}` — fetch an access token. */
  async fetchAccessToken(
    params: FetchAccessTokenParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    const { ServiceSid, Sid, ...rest } = params;
    return this.send<JsonObject>("GET", "/v2/Services/{ServiceSid}/AccessTokens/{Sid}", {
      path: { ServiceSid, Sid },
      query: rest,
      ...options,
    });
  }

  // Entities

  /** `GET /v2/Services/{ServiceSid}/Entities` — list entities of a service. */
  async listEntity(params: ListEntityParams, options: RequestOptions = {}): Promise<JsonObject> {
    const { ServiceSid, ...rest } = params;
    return this.send<JsonObject>("GET", "/v2/Services/{ServiceSid}/Entities", {
      path: { ServiceSid },
      query: rest,
      ...options,
    });
  }

  /** `POST /v2/Services/{ServiceSid}/Entities` — create an entity. */
  async createEntity(params: CreateEntityParams, options: RequestOptions = {}): Promise<JsonObject> {
    const { ServiceSid, ...rest } = params;
    return this.send<JsonObject>("POST", "/v2/Services/{ServiceSid}/Entities", {
      path: { ServiceSid },
      form: rest,
      ...options,
    });
  }

  /** `DELETE /v2/Services/{ServiceSid}/Entities/{Identity}` — delete an entity. */
  async deleteEntity(params: DeleteEntityParams, options: RequestOptions = {}): Promise<void> {
    const { ServiceSid, Identity } = params;
    return this.send<void>("DELETE", "/v2/Services/{ServiceSid}/Entities/{Identity}", {
      path: { ServiceSid, Identity },
      ...options,
    });
  }

  /** `GET /v2/Services/{ServiceSid}/Entities/{Identity}` — fetch an entity. */
  async fetchEntity(params: FetchEntityParams, options: RequestOptions = {}): Promise<JsonObject> {
    const { ServiceSid, Identity, ...rest } = params;
    return this.send<JsonObject>("GET", "/v2/Services/{ServiceSid}/Entities/{Identity}", {
      path: { ServiceSid, Identity },
      query: rest,
      ...options,
    });
  }

  // Challenges

  /** `GET /v2/Services/{ServiceSid}/Entities/{Identity}/Challenges` — list challenges. */
  async listChallenge(params: ListChallengeParams, options: RequestOptions = {}): Promise<JsonObject> {
    const { ServiceSid, Identity, ...rest } = params;
    return this.send<JsonObject>("GET", "/v2/Services/{ServiceSid}/Entities/{Identity}/Challenges", {
      path: { ServiceSid, Identity },
      query: rest,
      ...options,
    });
  }

  /** `POST /v2/Services/{ServiceSid}/Entities/{Identity}/Challenges` — create a challenge. */
  async createChallenge(params: CreateChallengeParams, options: RequestOptions = {}): Promise<JsonObject> {
    const { ServiceSid, Identity, ...rest } = params;
    return this.send<JsonObject>("POST", "/v2/Services/{ServiceSid}/Entities/{Identity}/Challenges", {
      path: { ServiceSid, Identity },
      form: rest,
      ...options,
    });
  }

  /** `GET /v2/Services/{ServiceSid}/Entities/{Identity}/Challenges/{Sid}` — fetch a challenge. */
  async fetchChallenge(params: FetchChallengeParams, options: RequestOptions = {}): Promise<JsonObject> {
    const { ServiceSid, Identity, Sid, ...rest } = params;
    return this.send<JsonObject>("GET", "/v2/Services/{ServiceSid}/Entities/{Identity}/Challenges/{Sid}", {
      path: { ServiceSid, Identity, Sid },
      query: rest,
      ...options,
    });
  }

  /** `POST /v2/Services/{ServiceSid}/Entities/{Identity}/Challenges/{Sid}` — verify a challenge. */
  async updateChallenge(params: UpdateChallengeParams, options: RequestOptions = {}): Promise<JsonObject> {
    const { ServiceSid, Identity, Sid, ...rest } = params;
    return this.send<JsonObject>("POST", "/v2/Services/{ServiceSid}/Entities/{Identity}/Challenges/{Sid}", {
      path: { ServiceSid, Identity, Sid },
      form: rest,
      ...options,
    });
  }

  /** `POST /v2/Services/{ServiceSid}/Entities/{Identity}/Challenges/{ChallengeSid}/Notifications` — notify a challenge. */
  async createNotification(
    params: CreateNotificationParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    const { ServiceSid, Identity, ChallengeSid, ...rest } = params;
    return this.send<JsonObject>(
      "POST",
      "/v2/Services/{ServiceSid}/Entities/{Identity}/Challenges/{ChallengeSid}/Notifications",
      {
        path: { ServiceSid, Identity, ChallengeSid },
        form: rest,
        ...options,
      }
    );
  }

  // Factors

  /** `GET /v2/Services/{ServiceSid}/Entities/{Identity}/Factors` — list factors. */
  async listFactor(params: ListFactorParams, options: RequestOptions = {}): Promise<JsonObject> {
    const { ServiceSid, Identity, ...rest } = params;
    return this.send<JsonObject>("GET", "/v2/Services/{ServiceSid}/Entities/{Identity}/Factors", {
      path: { ServiceSid, Identity },
      query: rest,
      ...options,
    });
  }

  /** `POST /v2/Services/{ServiceSid}/Entities/{Identity}/Factors` — create a factor. */
  async createNewFactor(params: CreateNewFactorParams, options: RequestOptions = {}): Promise<JsonObject> {
    const { ServiceSid, Identity, ...rest } = params;
    return this.send<JsonObject>("POST", "/v2/Services/{ServiceSid}/Entities/{Identity}/Factors", {
      path: { ServiceSid, Identity },
      form: rest,
      ...options,
    });
  }

  /** `DELETE /v2/Services/{ServiceSid}/Entities/{Identity}/Factors/{Sid}` — delete a factor. */
  async deleteFactor(params: DeleteFactorParams, options: RequestOptions = {}): Promise<void> {
    const { ServiceSid, Identity, Sid } = params;
    return this.send<void>("DELETE", "/v2/Services/{ServiceSid}/Entities/{Identity}/Factors/{Sid}", {
      path: { ServiceSid, Identity, Sid },
      ...options,
    });
  }

  /** `GET /v2/Services/{ServiceSid}/Entities/{Identity}/Factors/{Sid}` — fetch a factor. */
  async fetchFactor(params: FetchFactorParams, options: RequestOptions = {}): Promise<JsonObject> {
    const { ServiceSid, Identity, Sid, ...rest } = params;
    return this.send<JsonObject>("GET", "/v2/Services/{ServiceSid}/Entities/{Identity}/Factors/{Sid}", {
      path: { ServiceSid, Identity, Sid },
      query: rest,
      ...options,
    });
  }

  /** `POST /v2/Services/{ServiceSid}/Entities/{Identity}/Factors/{Sid}` — update a factor. */
  async updateFactor(params: UpdateFactorParams, options: RequestOptions = {}): Promise<JsonObject> {
    const { ServiceSid, Identity, Sid, ...rest } = params;
    return this.send<JsonObject>("POST", "/v2/Services/{ServiceSid}/Entities/{Identity}/Factors/{Sid}", {
      path: { ServiceSid, Identity, Sid },
      form: rest,
      ...options,
    });
  }

  // Messaging configurations

  /** `GET /v2/Services/{ServiceSid}/MessagingConfigurations` — list messaging configurations. */
  async listMessagingConfiguration(
    params: ListMessagingConfigurationParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    const { ServiceSid, ...rest } = params;
    return this.send<JsonObject>("GET", "/v2/Services/{ServiceSid}/MessagingConfigurations", {
      path: { ServiceSid },
      query: rest,
      ...options,
    });
  }

  /** `POST /v2/Services/{ServiceSid}/MessagingConfigurations` — create a messaging configuration. */
  async createMessagingConfiguration(
    params: CreateMessagingConfigurationParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    const { ServiceSid, ...rest } = params;
    return this.send<JsonObject>("POST", "/v2/Services/{ServiceSid}/MessagingConfigurations", {
      path: { ServiceSid },
      form: rest,
      ...options,
    });
  }

  /** `DELETE /v2/Services/{ServiceSid}/MessagingConfigurations/{Country}` — delete a configuration. */
  async deleteMessagingConfiguration(
    params: DeleteMessagingConfigurationParams,
    options: RequestOptions = {}
  ): Promise<void> {
    const { ServiceSid, Country } = params;
    return this.send<void>("DELETE", "/v2/Services/{ServiceSid}/MessagingConfigurations/{Country}", {
      path: { ServiceSid, Country },
      ...options,
    });
  }

  /** `GET /v2/Services/{ServiceSid}/MessagingConfigurations/{Country}` — fetch a configuration. */
  async fetchMessagingConfiguration(
    params: FetchMessagingConfigurationParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    const { ServiceSid, Country, ...rest } = params;
    return this.send<JsonObject>("GET", "/v2/Services/{ServiceSid}/MessagingConfigurations/{Country}", {
      path: { ServiceSid, Country },
      query: rest,
      ...options,
    });
  }

  /** `POST /v2/Services/{ServiceSid}/MessagingConfigurations/{Country}` — update a configuration. */
  async updateMessagingConfiguration(
    params: UpdateMessagingConfigurationParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    const { ServiceSid, Country, ...rest } = params;
    return this.send<JsonObject>("POST", "/v2/Services/{ServiceSid}/MessagingConfigurations/{Country}", {
      path: { ServiceSid, Country },
      form: rest,
      ...options,
    });
  }

  // Rate limits

  /** `GET /v2/Services/{ServiceSid}/RateLimits` — list rate limits. */
  async listRateLimit(params: ListRateLimitParams, options: RequestOptions = {}): Promise<JsonObject> {
    const { ServiceSid, ...rest } = params;
    return this.send<JsonObject>("GET", "/v2/Services/{ServiceSid}/RateLimits", {
      path: { ServiceSid },
      query: rest,
      ...options,
    });
  }

  /** `POST /v2/Services/{ServiceSid}/RateLimits` — create a rate limit. */
  async createRateLimit(params: CreateRateLimitParams, options: RequestOptions = {}): Promise<JsonObject> {
    const { ServiceSid, ...rest } = params;
    return this.send<JsonObject>("POST", "/v2/Services/{ServiceSid}/RateLimits", {
      path: { ServiceSid },
      form: rest,
      ...options,
    });
  }

  /** `DELETE /v2/Services/{ServiceSid}/RateLimits/{Sid}` — delete a rate limit. */
  async deleteRateLimit(params: DeleteRateLimitParams, options: RequestOptions = {}): Promise<void> {
    const { ServiceSid, Sid } = params;
    return this.send<void>("DELETE", "/v2/Services/{ServiceSid}/RateLimits/{Sid}", {
      path: { ServiceSid, Sid },
      ...options,
    });
  }

  /** `GET /v2/Services/{ServiceSid}/RateLimits/{Sid}` — fetch a rate limit. */
  async fetchRateLimit(params: FetchRateLimitParams, options: RequestOptions = {}): Promise<JsonObject> {
    const { ServiceSid, Sid, ...rest } = params;
    return this.send<JsonObject>("GET", "/v2/Services/{ServiceSid}/RateLimits/{Sid}", {
      path: { ServiceSid, Sid },
      query: rest,
      ...options,
    });
  }

  /** `POST /v2/Services/{ServiceSid}/RateLimits/{Sid}` — update a rate limit. */
  async updateRateLimit(params: UpdateRateLimitParams, options: RequestOptions = {}): Promise<JsonObject> {
    const { ServiceSid, Sid, ...rest } = params;
    return this.send<JsonObject>("POST", "/v2/Services/{ServiceSid}/RateLimits/{Sid}", {
      path: { ServiceSid, Sid },
      form: rest,
      ...options,
    });
  }

  // Buckets

  /** `GET /v2/Services/{ServiceSid}/RateLimits/{RateLimitSid}/Buckets` — list buckets. */
  async listBucket(params: ListBucketParams, options: RequestOptions = {}): Promise<JsonObject> {
    const { ServiceSid, RateLimitSid, ...rest } = params;
    return this.send<JsonObject>("GET", "/v2/Services/{ServiceSid}/RateLimits/{RateLimitSid}/Buckets", {
      path: { ServiceSid, RateLimitSid },
      query: rest,
      ...options,
    });
  }

  /** `POST /v2/Services/{ServiceSid}/RateLimits/{RateLimitSid}/Buckets` — create a bucket. */
  async createBucket(params: CreateBucketParams, options: RequestOptions = {}): Promise<JsonObject> {
    const { ServiceSid, RateLimitSid, ...rest } = params;
    return this.send<JsonObject>("POST", "/v2/Services/{ServiceSid}/RateLimits/{RateLimitSid}/Buckets", {
      path: { ServiceSid, RateLimitSid },
      form: rest,
      ...options,
    });
  }

  /** `DELETE /v2/Services/{ServiceSid}/RateLimits/{RateLimitSid}/Buckets/{Sid}` — delete a bucket. */
  async deleteBucket(params: DeleteBucketParams, options: RequestOptions = {}): Promise<void> {
    const { ServiceSid, RateLimitSid, Sid } = params;
    return this.send<void>("DELETE", "/v2/Services/{ServiceSid}/RateLimits/{RateLimitSid}/Buckets/{Sid}", {
      path: { ServiceSid, RateLimitSid, Sid },
      ...options,
    });
  }

  /** `GET /v2/Services/{ServiceSid}/RateLimits/{RateLimitSid}/Buckets/{Sid}` — fetch a bucket. */
  async fetchBucket(params: FetchBucketParams, options: RequestOptions = {}): Promise<JsonObject> {
    const { ServiceSid, RateLimitSid, Sid, ...rest } = params;
    return this.send<JsonObject>("GET", "/v2/Services/{ServiceSid}/RateLimits/{RateLimitSid}/Buckets/{Sid}", {
      path: { ServiceSid, RateLimitSid, Sid },
      query: rest,
      ...options,
    });
  }

  /** `POST /v2/Services/{ServiceSid}/RateLimits/{RateLimitSid}/Buckets/{Sid}` — update a bucket. */
  async updateBucket(params: UpdateBucketParams, options: RequestOptions = {}): Promise<JsonObject> {
    const { ServiceSid, RateLimitSid, Sid, ...rest } = params;
    return this.send<JsonObject>("POST", "/v2/Services/{ServiceSid}/RateLimits/{RateLimitSid}/Buckets/{Sid}", {
      path: { ServiceSid, RateLimitSid, Sid },
      form: rest,
      ...options,
    });
  }

  // Verifications

  /** `POST /v2/Services/{ServiceSid}/VerificationCheck` — check a verification code. */
  async createVerificationCheck(
    params: CreateVerificationCheckParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    const { ServiceSid, ...rest } = params;
    return this.send<JsonObject>("POST", "/v2/Services/{ServiceSid}/VerificationCheck", {
      path: { ServiceSid },
      form: rest,
      ...options,
    });
  }

  /** `POST /v2/Services/{ServiceSid}/Verifications` — start a verification. */
  async createVerification(
    params: CreateVerificationParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    const { ServiceSid, ...rest } = params;
    return this.send<JsonObject>("POST", "/v2/Services/{ServiceSid}/Verifications", {
      path: { ServiceSid },
      form: rest,
      ...options,
    });
  }

  /** `GET /v2/Services/{ServiceSid}/Verifications/{Sid}` — fetch a verification. */
  async fetchVerification(
    params: FetchVerificationParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    const { ServiceSid, Sid, ...rest } = params;
    return this.send<JsonObject>("GET", "/v2/Services/{ServiceSid}/Verifications/{Sid}", {
      path: { ServiceSid, Sid },
      query: rest,
      ...options,
    });
  }

  /** `POST /v2/Services/{ServiceSid}/Verifications/{Sid}` — update a verification status. */
  async updateVerification(
    params: UpdateVerificationParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    const { ServiceSid, Sid, ...rest } = params;
    return this.send<JsonObject>("POST", "/v2/Services/{ServiceSid}/Verifications/{Sid}", {
      path: { ServiceSid, Sid },
      form: rest,
      ...options,
    });
  }

  // Webhooks

  /** `GET /v2/Services/{ServiceSid}/Webhooks` — list webhooks. */
  async listWebhook(params: ListWebhookParams, options: RequestOptions = {}): Promise<JsonObject> {
    const { ServiceSid, ...rest } = params;
    return this.send<JsonObject>("GET", "/v2/Services/{ServiceSid}/Webhooks", {
      path: { ServiceSid },
      query: rest,
      ...options,
    });
  }

  /** `POST /v2/Services/{ServiceSid}/Webhooks` — create a webhook. */
  async createWebhook(params: CreateWebhookParams, options: RequestOptions = {}): Promise<JsonObject> {
    const { ServiceSid, ...rest } = params;
    return this.send<JsonObject>("POST", "/v2/Services/{ServiceSid}/Webhooks", {
      path: { ServiceSid },
      form: rest,
      ...options,
    });
  }

  /** `DELETE /v2/Services/{ServiceSid}/Webhooks/{Sid}` — delete a webhook. */
  async deleteWebhook(params: DeleteWebhookParams, options: RequestOptions = {}): Promise<void> {
    const { ServiceSid, Sid } = params;
    return this.send<void>("DELETE", "/v2/Services/{ServiceSid}/Webhooks/{Sid}", {
      path: { ServiceSid, Sid },
      ...options,
    });
  }

  /** `GET /v2/Services/{ServiceSid}/Webhooks/{Sid}` — fetch a webhook. */
  async fetchWebhook(params: FetchWebhookParams, options: RequestOptions = {}): Promise<JsonObject> {
    const { ServiceSid, Sid, ...rest } = params;
    return this.send<JsonObject>("GET", "/v2/Services/{ServiceSid}/Webhooks/{Sid}", {
      path: { ServiceSid, Sid },
      query: rest,
      ...options,
    });
  }

  /** `POST /v2/Services/{ServiceSid}/Webhooks/{Sid}` — update a webhook. */
  async updateWebhook(params: UpdateWebhookParams, options: RequestOptions = {}): Promise<JsonObject> {
    const { ServiceSid, Sid, ...rest } = params;
    return this.send<JsonObject>("POST", "/v2/Services/{ServiceSid}/Webhooks/{Sid}", {
      path: { ServiceSid, Sid },
      form: rest,
      ...options,
    });
  }

  // Templates

  /** `GET /v2/Templates` — list verification templates. */
  async listVerificationTemplate(
    params: ListVerificationTemplateParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.send<JsonObject>("GET", "/v2/Templates", { query: params, ...options });
  }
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
