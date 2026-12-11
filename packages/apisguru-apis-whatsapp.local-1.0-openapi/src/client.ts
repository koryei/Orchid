/**
 * Zero-dependency TypeScript SDK for the WhatsApp Business API 1.0.
 *
 * Web Standards only: `fetch`, `URL`, `Headers`, `AbortController`, `FormData`,
 * `Blob`. No runtime npm dependencies.
 *
 * The transport is hostile-input hardened: path parameters cannot escape the
 * configured origin, base URLs cannot smuggle credentials or a different host,
 * header names and values are validated, JSON bodies are stripped of
 * prototype-polluting keys, and errors never carry a bearer token.
 */
import type {
  ApplicationSettings,
  BackupSettingsRequest,
  BackupSettingsResponse,
  BusinessProfile,
  CheckContactRequest,
  CheckContactResponse,
  CheckHealthResponse,
  CreateGroupRequest,
  CreateUserRequest,
  DetailedUserResponse,
  EnableTwoStepRequest,
  GetBusinessProfileResponse,
  GetMediaProvidersResponse,
  GetProfileAboutResponse,
  GroupAdminRequest,
  GroupInviteResponse,
  GroupResponse,
  GroupsResponse,
  JsonObject,
  LoginAdminRequest,
  MarkMessageAsReadRequest,
  MediaProvider,
  MessageResponse,
  ProfileAbout,
  RegisterAccountRequest,
  RemoveGroupParticipantRequest,
  RequestCodeRequest,
  RequestCodeResponse,
  ResponseEnvelope,
  RestoreSettingsRequest,
  SendMessageRequest,
  SetShardsRequest,
  UpdateGroupInfoRequest,
  UpdateUserRequest,
  UploadMediaResponse,
  UserLoginResponse,
  UserResponse,
} from "./types";
import { guardHeaderName, isUnsafeKey, redactSecrets, redactValue, sanitizeJsonBody, sanitizeUrlForLog } from "./sanitize";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link WhatsAppClient}. */
export interface WhatsAppClientOptions {
  /** API root, defaults to `http://whatsapp.local`. */
  baseUrl?: string;
  /** Static bearer token. Prefer {@link WhatsAppClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async bearer token supplier, single-flighted so concurrent calls share one refresh. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** HTTP basic auth user, used when no bearer token is available. */
  username?: string;
  /** HTTP basic auth password. */
  password?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Upper bound for any single backoff sleep, defaults to 5000. */
  maxRetryDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
  /** How the response payload is decoded, defaults to `auto`. */
  responseType?: "auto" | "text" | "binary";
}

/** Error thrown for any non-2xx response or transport failure. */
export class WhatsAppApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "WhatsAppApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "http://whatsapp.local";
const RETRYABLE_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);
const TEXTUAL_CONTENT = /^(?:text\/|application\/(?:json|xml|javascript|x-www-form-urlencoded)|[\w.-]+\/[\w.-]+\+(?:json|xml))/i;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const RETRY_AFTER_SECONDS = /^\d+(?:\.\d+)?$/;

function guardHeader(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Refusing to send a header value containing control characters");
  }
  return value;
}

/**
 * Parses a `Retry-After` header into milliseconds.
 * Accepts both the delta-seconds and the HTTP-date form; anything else is
 * ignored, and a date in the past yields a zero delay.
 */
export function parseRetryAfter(raw: string | null, now = Date.now()): number | undefined {
  if (raw === null) {
    return undefined;
  }
  const value = raw.trim();
  if (value.length === 0) {
    return undefined;
  }
  if (RETRY_AFTER_SECONDS.test(value)) {
    return Math.round(Number(value) * 1000);
  }
  const when = Date.parse(value);
  if (Number.isNaN(when)) {
    return undefined;
  }
  return Math.max(0, when - now);
}

/**
 * Rejects any path parameter that could traverse, re-encode or inject into the
 * resolved URL. `%` is refused so `%2e%2e` / `%2f` double encodings cannot slip
 * through, and `..`, `/` and `\` are refused outright.
 */
function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (CONTROL_CHARS.test(raw)) {
    throw new Error("Path parameter must not contain control characters");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw new Error("Unsafe path parameter: traversal and re-encoding sequences are not allowed");
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal / host override).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  if (/[\s\\]/.test(baseUrl)) {
    throw new Error("Base URL must not contain whitespace or backslashes");
  }
  const base = new URL(baseUrl);
  if (base.protocol !== "http:" && base.protocol !== "https:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username !== "" || base.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  if (base.hostname === "") {
    throw new Error("Base URL must have a host");
  }
  const template = pathTemplate.startsWith("/") ? pathTemplate : `/${pathTemplate}`;
  if (template.startsWith("//")) {
    throw new Error("Path template must not be protocol-relative");
  }
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${basePath}${resolved}`);
  if (url.origin !== base.origin || url.username !== "" || url.password !== "") {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        if (isUnsafeKey(key)) {
          throw new Error(`Refusing unsafe query parameter name: ${key}`);
        }
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseText(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof WhatsAppApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the WhatsApp Business API. */
export class WhatsAppClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly username?: string;
  private readonly password?: string;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxRetryDelayMs: number;
  private readonly timeoutMs: number;
  private pendingToken?: Promise<string | undefined>;

  constructor(options: WhatsAppClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.username = options.username;
    this.password = options.password;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxRetryDelayMs = options.maxRetryDelayMs ?? 5000;
    this.timeoutMs = options.timeoutMs ?? 15000;
  }

  /** Every secret that must never reach a log or an error message. */
  private secrets(extra?: string): string[] {
    return [this.token, this.password, extra].filter((s): s is string => typeof s === "string" && s.length > 0);
  }

  /**
   * Resolves the bearer token, collapsing concurrent refreshes into one call.
   * Rejected refreshes are never cached and tokens are header-safe validated.
   */
  private async bearerToken(): Promise<string | undefined> {
    if (this.token !== undefined) {
      return guardHeader(this.token);
    }
    const supplier = this.getToken;
    if (!supplier) {
      return undefined;
    }
    const pending = this.pendingToken;
    if (pending) {
      return pending;
    }
    const refresh = Promise.resolve()
      .then(() => supplier())
      .then((value) => (value === undefined ? undefined : guardHeader(value)));
    this.pendingToken = refresh;
    refresh
      .catch(() => undefined)
      .finally(() => {
        if (this.pendingToken === refresh) {
          this.pendingToken = undefined;
        }
      });
    return refresh;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof WhatsAppApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * 2 ** attempt;
        await sleep(Math.min(Math.max(hinted, 0), this.maxRetryDelayMs));
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(guardHeaderName(key), guardHeader(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(guardHeaderName(key), guardHeader(value));
      }
    }
    const hasBasic = this.username !== undefined && this.password !== undefined;
    const bearer = hasBasic ? undefined : await this.bearerToken();
    if (bearer) {
      headers.set("Authorization", guardHeader(`Bearer ${bearer}`));
    } else if (hasBasic) {
      headers.set("Authorization", guardHeader(`Basic ${btoa(`${this.username}:${this.password}`)}`));
    }
    let payload: BodyInit | undefined;
    const raw = opts.body;
    if (raw !== undefined) {
      if (typeof raw === "string") {
        payload = raw;
      } else if (
        raw instanceof FormData ||
        raw instanceof Blob ||
        raw instanceof ArrayBuffer ||
        raw instanceof URLSearchParams
      ) {
        payload = raw;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(sanitizeJsonBody(raw));
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      if (!response.ok) {
        const text = await response.text();
        const secrets = this.secrets(bearer);
        const safeUrl = sanitizeUrlForLog(url);
        const message = redactSecrets(`HTTP ${response.status} for ${method} ${safeUrl}`, secrets);
        const error = new WhatsAppApiError(message, response.status, redactValue(parseText(text), secrets));
        const retryAfterMs = parseRetryAfter(response.headers.get("Retry-After"));
        if (retryAfterMs !== undefined) {
          error.retryAfterMs = retryAfterMs;
        }
        throw error;
      }
      const contentType = response.headers.get("Content-Type") ?? "";
      const wanted = opts.responseType ?? "auto";
      const binary = wanted === "binary" || (wanted === "auto" && contentType !== "" && !TEXTUAL_CONTENT.test(contentType));
      if (binary) {
        return (await response.arrayBuffer()) as T;
      }
      const text = await response.text();
      return (wanted === "text" ? text : parseText(text)) as T;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- registration & account --------------------------------------------

  /** `POST /account` - Request a registration code. */
  requestCode(body: RequestCodeRequest): Promise<RequestCodeResponse> {
    return this.request<RequestCodeResponse>("POST", "/account", { body });
  }

  /** `POST /account/shards` - Configure the number of application shards. */
  setShards(body: SetShardsRequest): Promise<void> {
    return this.request<void>("POST", "/account/shards", { body });
  }

  /** `POST /account/verify` - Register the account with the received code. */
  registerAccount(body: RegisterAccountRequest): Promise<void> {
    return this.request<void>("POST", "/account/verify", { body });
  }

  // ---- certificates ------------------------------------------------------

  /** `POST /certificates/external` - Upload an external certificate. */
  uploadCertificate(certificate: string): Promise<void> {
    return this.request<void>("POST", "/certificates/external", {
      body: certificate,
      headers: { "Content-Type": "text/plain" },
    });
  }

  /** `GET /certificates/external/ca` - Download the CA certificate as PEM text. */
  downloadCaCertificate(): Promise<string> {
    return this.request<string>("GET", "/certificates/external/ca", { responseType: "text" });
  }

  /** `DELETE /certificates/webhooks/ca` - Delete the webhook CA certificate. */
  deleteWebhookCaCertificate(): Promise<void> {
    return this.request<void>("DELETE", "/certificates/webhooks/ca");
  }

  /** `GET /certificates/webhooks/ca` - Download the webhook CA certificate as PEM text. */
  downloadWebhookCaCertificate(): Promise<string> {
    return this.request<string>("GET", "/certificates/webhooks/ca", { responseType: "text" });
  }

  /** `POST /certificates/webhooks/ca` - Upload the webhook CA certificate. */
  uploadWebhookCaCertificate(certificate?: string): Promise<void> {
    return this.request<void>("POST", "/certificates/webhooks/ca", {
      body: certificate,
      headers: { "Content-Type": "text/plain" },
    });
  }

  // ---- contacts ----------------------------------------------------------

  /** `POST /contacts` - Check whether phone numbers are WhatsApp users. */
  checkContact(body: CheckContactRequest): Promise<CheckContactResponse> {
    return this.request<CheckContactResponse>("POST", "/contacts", { body });
  }

  // ---- groups ------------------------------------------------------------

  /** `GET /groups` - List every group. */
  getAllGroups(): Promise<GroupsResponse> {
    return this.request<GroupsResponse>("GET", "/groups");
  }

  /** `POST /groups` - Create a group. */
  createGroup(body: CreateGroupRequest): Promise<GroupsResponse> {
    return this.request<GroupsResponse>("POST", "/groups", { body });
  }

  /** `GET /groups/{GroupId}` - Fetch group information. */
  getGroupInfo(groupId: string): Promise<GroupResponse> {
    return this.request<GroupResponse>("GET", "/groups/{GroupId}", { pathParams: { GroupId: groupId } });
  }

  /** `PUT /groups/{GroupId}` - Update the group subject. */
  updateGroupInfo(groupId: string, body: UpdateGroupInfoRequest): Promise<void> {
    return this.request<void>("PUT", "/groups/{GroupId}", { pathParams: { GroupId: groupId }, body });
  }

  /** `DELETE /groups/{GroupId}/admins` - Demote group administrators. */
  demoteGroupAdmin(groupId: string, body: GroupAdminRequest): Promise<void> {
    return this.request<void>("DELETE", "/groups/{GroupId}/admins", { pathParams: { GroupId: groupId }, body });
  }

  /** `PATCH /groups/{GroupId}/admins` - Promote group members to administrators. */
  promoteToGroupAdmin(groupId: string, body: GroupAdminRequest): Promise<void> {
    return this.request<void>("PATCH", "/groups/{GroupId}/admins", { pathParams: { GroupId: groupId }, body });
  }

  /** `DELETE /groups/{GroupId}/icon` - Delete the group icon. */
  deleteGroupIcon(groupId: string, file?: Blob): Promise<void> {
    return this.request<void>("DELETE", "/groups/{GroupId}/icon", {
      pathParams: { GroupId: groupId },
      body: file === undefined ? undefined : fileForm(file),
    });
  }

  /** `GET /groups/{GroupId}/icon` - Download the group icon binary. */
  getGroupIconBinary(groupId: string): Promise<ArrayBuffer> {
    return this.request<ArrayBuffer>("GET", "/groups/{GroupId}/icon", {
      pathParams: { GroupId: groupId },
      responseType: "binary",
    });
  }

  /** `POST /groups/{GroupId}/icon` - Set the group icon. */
  setGroupIcon(groupId: string, file?: Blob): Promise<void> {
    return this.request<void>("POST", "/groups/{GroupId}/icon", {
      pathParams: { GroupId: groupId },
      body: file === undefined ? undefined : fileForm(file),
    });
  }

  /** `DELETE /groups/{GroupId}/invite` - Revoke the group invite link. */
  deleteGroupInvite(groupId: string): Promise<void> {
    return this.request<void>("DELETE", "/groups/{GroupId}/invite", { pathParams: { GroupId: groupId } });
  }

  /** `GET /groups/{GroupId}/invite` - Fetch the group invite link. */
  getGroupInvite(groupId: string): Promise<GroupInviteResponse> {
    return this.request<GroupInviteResponse>("GET", "/groups/{GroupId}/invite", { pathParams: { GroupId: groupId } });
  }

  /** `POST /groups/{GroupId}/leave` - Leave a group. */
  leaveGroup(groupId: string): Promise<void> {
    return this.request<void>("POST", "/groups/{GroupId}/leave", { pathParams: { GroupId: groupId } });
  }

  /** `DELETE /groups/{GroupId}/participants` - Remove participants from a group. */
  removeGroupParticipant(groupId: string, body: RemoveGroupParticipantRequest): Promise<void> {
    return this.request<void>("DELETE", "/groups/{GroupId}/participants", {
      pathParams: { GroupId: groupId },
      body,
    });
  }

  // ---- health ------------------------------------------------------------

  /** `GET /health` - Check application health. */
  checkHealth(query?: Record<string, string>): Promise<CheckHealthResponse> {
    return this.request<CheckHealthResponse>("GET", "/health", { query });
  }

  /** `GET /metrics` - Prometheus or JSON metrics. */
  getMetrics(format?: string): Promise<JsonObject | string> {
    return this.request<JsonObject | string>("GET", "/metrics", { query: { format } });
  }

  /** `GET /stats/app` - Application statistics. */
  getAppStats(format?: string): Promise<JsonObject | string> {
    return this.request<JsonObject | string>("GET", "/stats/app", { query: { format } });
  }

  /** `GET /stats/db` - Database statistics. */
  getDbStats(format?: string): Promise<JsonObject | string> {
    return this.request<JsonObject | string>("GET", "/stats/db", { query: { format } });
  }

  /** `GET /support` - Support information. */
  getSupportInfo(query?: Record<string, string>): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/support", { query });
  }

  // ---- media & messages --------------------------------------------------

  /** `POST /media` - Upload media and receive its identifier. */
  uploadMedia(file: Blob | string, contentType = "image/jpeg"): Promise<UploadMediaResponse> {
    return this.request<UploadMediaResponse>("POST", "/media", { body: file, headers: { "Content-Type": contentType } });
  }

  /** `DELETE /media/{MediaId}` - Delete stored media. */
  deleteMedia(mediaId: string): Promise<void> {
    return this.request<void>("DELETE", "/media/{MediaId}", { pathParams: { MediaId: mediaId } });
  }

  /** `GET /media/{MediaId}` - Download stored media. */
  downloadMedia(mediaId: string): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/media/{MediaId}", { pathParams: { MediaId: mediaId } });
  }

  /** `POST /messages` - Send a message. */
  sendMessage(body: SendMessageRequest): Promise<MessageResponse> {
    return this.request<MessageResponse>("POST", "/messages", { body });
  }

  /** `PUT /messages/{MessageID}` - Mark a message as read. */
  markMessageAsRead(messageId: string, body: MarkMessageAsReadRequest): Promise<void> {
    return this.request<void>("PUT", "/messages/{MessageID}", { pathParams: { MessageID: messageId }, body });
  }

  // ---- settings ----------------------------------------------------------

  /** `DELETE /settings/account/two-step` - Disable two-step verification. */
  disableTwoStep(): Promise<void> {
    return this.request<void>("DELETE", "/settings/account/two-step");
  }

  /** `POST /settings/account/two-step` - Enable two-step verification. */
  enableTwoStep(body: EnableTwoStepRequest): Promise<void> {
    return this.request<void>("POST", "/settings/account/two-step", { body });
  }

  /** `DELETE /settings/application` - Reset application settings. */
  resetApplicationSettings(): Promise<void> {
    return this.request<void>("DELETE", "/settings/application");
  }

  /** `GET /settings/application` - Read application settings. */
  getApplicationSettings(): Promise<ApplicationSettings> {
    return this.request<ApplicationSettings>("GET", "/settings/application");
  }

  /** `PATCH /settings/application` - Update application settings. */
  updateApplicationSettings(body: ApplicationSettings): Promise<ResponseEnvelope> {
    return this.request<ResponseEnvelope>("PATCH", "/settings/application", { body });
  }

  /** `GET /settings/application/media/providers` - List media providers. */
  getMediaProviders(): Promise<GetMediaProvidersResponse> {
    return this.request<GetMediaProvidersResponse>("GET", "/settings/application/media/providers");
  }

  /** `POST /settings/application/media/providers` - Replace media providers. */
  updateMediaProviders(providers: MediaProvider[]): Promise<void> {
    return this.request<void>("POST", "/settings/application/media/providers", { body: providers });
  }

  /** `DELETE /settings/application/media/providers/{ProviderName}` - Delete a media provider. */
  deleteMediaProviders(providerName: string): Promise<void> {
    return this.request<void>("DELETE", "/settings/application/media/providers/{ProviderName}", {
      pathParams: { ProviderName: providerName },
    });
  }

  /** `POST /settings/backup` - Back up settings encrypted with a password. */
  backupSettings(body: BackupSettingsRequest): Promise<BackupSettingsResponse> {
    return this.request<BackupSettingsResponse>("POST", "/settings/backup", { body });
  }

  /** `GET /settings/business/profile` - Read the business profile. */
  getBusinessProfile(): Promise<GetBusinessProfileResponse> {
    return this.request<GetBusinessProfileResponse>("GET", "/settings/business/profile");
  }

  /** `POST /settings/business/profile` - Update the business profile. */
  updateBusinessProfile(body: BusinessProfile): Promise<void> {
    return this.request<void>("POST", "/settings/business/profile", { body });
  }

  /** `GET /settings/profile/about` - Read the profile About text. */
  getProfileAbout(): Promise<GetProfileAboutResponse> {
    return this.request<GetProfileAboutResponse>("GET", "/settings/profile/about");
  }

  /** `PATCH /settings/profile/about` - Update the profile About text. */
  updateProfileAbout(body: ProfileAbout): Promise<void> {
    return this.request<void>("PATCH", "/settings/profile/about", { body });
  }

  /** `DELETE /settings/profile/photo` - Delete the profile photo. */
  deleteProfilePhoto(): Promise<void> {
    return this.request<void>("DELETE", "/settings/profile/photo");
  }

  /** `GET /settings/profile/photo` - Download the profile photo (JSON link or JPEG binary). */
  getProfilePhoto(format?: string): Promise<ArrayBuffer | JsonObject> {
    return this.request<ArrayBuffer | JsonObject>("GET", "/settings/profile/photo", { query: { format } });
  }

  /** `POST /settings/profile/photo` - Update the profile photo. */
  updateProfilePhoto(file?: Blob): Promise<void> {
    return this.request<void>("POST", "/settings/profile/photo", {
      body: file === undefined ? undefined : fileForm(file),
    });
  }

  /** `POST /settings/restore` - Restore settings from a backup. */
  restoreSettings(body: RestoreSettingsRequest): Promise<void> {
    return this.request<void>("POST", "/settings/restore", { body });
  }

  // ---- users -------------------------------------------------------------

  /** `POST /users` - Create a user. */
  createUser(body: CreateUserRequest): Promise<UserResponse> {
    return this.request<UserResponse>("POST", "/users", { body });
  }

  /** `POST /users/login` - Log in and receive a bearer token. */
  loginUser(body?: LoginAdminRequest): Promise<UserLoginResponse> {
    return this.request<UserLoginResponse>("POST", "/users/login", { body });
  }

  /** `POST /users/logout` - Invalidate the current token. */
  logoutUser(): Promise<void> {
    return this.request<void>("POST", "/users/logout");
  }

  /** `DELETE /users/{UserUsername}` - Delete a user. */
  deleteUser(userUsername: string): Promise<UserResponse> {
    return this.request<UserResponse>("DELETE", "/users/{UserUsername}", { pathParams: { UserUsername: userUsername } });
  }

  /** `GET /users/{UserUsername}` - Fetch a user with roles. */
  getUser(userUsername: string): Promise<DetailedUserResponse> {
    return this.request<DetailedUserResponse>("GET", "/users/{UserUsername}", {
      pathParams: { UserUsername: userUsername },
    });
  }

  /** `PUT /users/{UserUsername}` - Update a user password. */
  updateUser(userUsername: string, body: UpdateUserRequest): Promise<UserResponse> {
    return this.request<UserResponse>("PUT", "/users/{UserUsername}", {
      pathParams: { UserUsername: userUsername },
      body,
    });
  }
}

function fileForm(file: Blob): FormData {
  const form = new FormData();
  form.set("File", file);
  return form;
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/account", operationId: "RequestCode" },
  { method: "POST", path: "/account/shards", operationId: "SetShards" },
  { method: "POST", path: "/account/verify", operationId: "RegisterAccount" },
  { method: "POST", path: "/certificates/external", operationId: "UploadCertificate" },
  { method: "GET", path: "/certificates/external/ca", operationId: "DownloadCaCertificate" },
  { method: "DELETE", path: "/certificates/webhooks/ca", operationId: "DeleteWebhookCaCertificate" },
  { method: "GET", path: "/certificates/webhooks/ca", operationId: "DownloadWebhookCaCertificate" },
  { method: "POST", path: "/certificates/webhooks/ca", operationId: "UploadWebhookCaCertificate" },
  { method: "POST", path: "/contacts", operationId: "CheckContact" },
  { method: "GET", path: "/groups", operationId: "GetAllGroups" },
  { method: "POST", path: "/groups", operationId: "CreateGroup" },
  { method: "GET", path: "/groups/{GroupId}", operationId: "GetGroupInfo" },
  { method: "PUT", path: "/groups/{GroupId}", operationId: "UpdateGroupInfo" },
  { method: "DELETE", path: "/groups/{GroupId}/admins", operationId: "DemoteGroupAdmin" },
  { method: "PATCH", path: "/groups/{GroupId}/admins", operationId: "PromoteToGroupAdmin" },
  { method: "DELETE", path: "/groups/{GroupId}/icon", operationId: "DeleteGroupIcon" },
  { method: "GET", path: "/groups/{GroupId}/icon", operationId: "GetGroupIconBinary" },
  { method: "POST", path: "/groups/{GroupId}/icon", operationId: "SetGroupIcon" },
  { method: "DELETE", path: "/groups/{GroupId}/invite", operationId: "DeleteGroupInvite" },
  { method: "GET", path: "/groups/{GroupId}/invite", operationId: "GetGroupInvite" },
  { method: "POST", path: "/groups/{GroupId}/leave", operationId: "LeaveGroup" },
  { method: "DELETE", path: "/groups/{GroupId}/participants", operationId: "RemoveGroupParticipant" },
  { method: "GET", path: "/health", operationId: "CheckHealth" },
  { method: "POST", path: "/media", operationId: "UploadMedia" },
  { method: "DELETE", path: "/media/{MediaId}", operationId: "DeleteMedia" },
  { method: "GET", path: "/media/{MediaId}", operationId: "DownloadMedia" },
  { method: "POST", path: "/messages", operationId: "SendMessage" },
  { method: "PUT", path: "/messages/{MessageID}", operationId: "MarkMessageAsRead" },
  { method: "GET", path: "/metrics", operationId: "GetMetrics" },
  { method: "DELETE", path: "/settings/account/two-step", operationId: "DisableTwoStep" },
  { method: "POST", path: "/settings/account/two-step", operationId: "EnableTwoStep" },
  { method: "DELETE", path: "/settings/application", operationId: "ResetApplicationSettings" },
  { method: "GET", path: "/settings/application", operationId: "GetApplicationSettings" },
  { method: "PATCH", path: "/settings/application", operationId: "UpdateApplicationSettings" },
  { method: "GET", path: "/settings/application/media/providers", operationId: "GetMediaProviders" },
  { method: "POST", path: "/settings/application/media/providers", operationId: "UpdateMediaProviders" },
  {
    method: "DELETE",
    path: "/settings/application/media/providers/{ProviderName}",
    operationId: "DeleteMediaProviders",
  },
  { method: "POST", path: "/settings/backup", operationId: "BackupSettings" },
  { method: "GET", path: "/settings/business/profile", operationId: "GetBusinessProfile" },
  { method: "POST", path: "/settings/business/profile", operationId: "updateBusinessProfile" },
  { method: "GET", path: "/settings/profile/about", operationId: "GetProfileAbout" },
  { method: "PATCH", path: "/settings/profile/about", operationId: "UpdateProfileAbout" },
  { method: "DELETE", path: "/settings/profile/photo", operationId: "DeleteProfilePhoto" },
  { method: "GET", path: "/settings/profile/photo", operationId: "GetProfilePhoto" },
  { method: "POST", path: "/settings/profile/photo", operationId: "UpdateProfilePhoto" },
  { method: "POST", path: "/settings/restore", operationId: "RestoreSettings" },
  { method: "GET", path: "/stats/app", operationId: "GetAppStats" },
  { method: "GET", path: "/stats/db", operationId: "GetDbStats" },
  { method: "GET", path: "/support", operationId: "GetSupportInfo" },
  { method: "POST", path: "/users", operationId: "CreateUser" },
  { method: "POST", path: "/users/login", operationId: "LoginUser" },
  { method: "POST", path: "/users/logout", operationId: "LogoutUser" },
  { method: "DELETE", path: "/users/{UserUsername}", operationId: "DeleteUser" },
  { method: "GET", path: "/users/{UserUsername}", operationId: "GetUser" },
  { method: "PUT", path: "/users/{UserUsername}", operationId: "UpdateUser" },
];
