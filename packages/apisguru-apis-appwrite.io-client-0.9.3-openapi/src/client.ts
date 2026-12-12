/**
 * Zero-dependency TypeScript SDK for the Appwrite API (0.9.3, client platform).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController` and `FormData`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-appwrite.io-client-0.9.3-openapi.json`.
 */
import type {
  AccountCreateBody,
  AccountCreateRecoveryBody,
  AccountCreateSessionBody,
  AccountCreateVerificationBody,
  AccountUpdateEmailBody,
  AccountUpdateNameBody,
  AccountUpdatePasswordBody,
  AccountUpdatePrefsBody,
  AccountUpdateRecoveryBody,
  AccountUpdateVerificationBody,
  ContinentList,
  CountryList,
  CurrencyList,
  DatabaseCreateDocumentBody,
  DatabaseUpdateDocumentBody,
  Document,
  DocumentList,
  Execution,
  ExecutionList,
  File,
  FileList,
  FunctionsCreateExecutionBody,
  JsonObject,
  Jwt,
  LanguageList,
  Locale,
  LogList,
  Membership,
  MembershipList,
  PhoneList,
  Preferences,
  Session,
  SessionList,
  StorageCreateFileBody,
  StorageUpdateFileBody,
  Team,
  TeamList,
  TeamsCreateBody,
  TeamsCreateMembershipBody,
  TeamsUpdateBody,
  TeamsUpdateMembershipRolesBody,
  TeamsUpdateMembershipStatusBody,
  Token,
  User,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link AppwriteClient}. */
export interface AppwriteClientOptions {
  /** API root, defaults to `https://appwrite.io/v1`. */
  baseUrl?: string;
  /** Project identifier sent as `X-Appwrite-Project`. */
  projectId?: string;
  /** Static JWT sent as `X-Appwrite-JWT`. */
  jwt?: string;
  /** Async JWT supplier, invoked before every request. */
  getJwt?: () => Promise<string | undefined> | string | undefined;
  /** Locale sent as `X-Appwrite-Locale` when provided. */
  locale?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | readonly (string | number | boolean)[] | undefined>;
  body?: BodyInit | unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class AppwriteApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "AppwriteApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://appwrite.io/v1";
const MAX_RETRY_AFTER_MS = 5_000;

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | readonly (string | number | boolean)[] | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined) {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
        continue;
      }
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Parses a `Retry-After` header. Both forms of RFC 9110 are accepted: a
 * non-negative number of seconds (fractions tolerated) and an HTTP-date.
 * The result is clamped to `[0, MAX_RETRY_AFTER_MS]`.
 */
export function parseRetryAfter(header: string | null, now: number = Date.now()): number | undefined {
  if (header === null) {
    return undefined;
  }
  const value = header.trim();
  if (value.length === 0) {
    return undefined;
  }
  if (/^\d+(?:\.\d+)?$/.test(value)) {
    const seconds = Number(value);
    if (!Number.isFinite(seconds)) {
      return undefined;
    }
    return Math.min(Math.max(seconds, 0) * 1000, MAX_RETRY_AFTER_MS);
  }
  const timestamp = Date.parse(value);
  if (Number.isNaN(timestamp)) {
    return undefined;
  }
  return Math.min(Math.max(timestamp - now, 0), MAX_RETRY_AFTER_MS);
}

function isRetryable(err: unknown): boolean {
  if (err instanceof AppwriteApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Appwrite API (0.9.3, client platform). */
export class AppwriteClient {
  readonly baseUrl: string;
  private readonly projectId?: string;
  private readonly jwt?: string;
  private readonly getJwt?: () => Promise<string | undefined> | string | undefined;
  private readonly locale?: string;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private jwtRefresh?: Promise<string | undefined>;

  constructor(options: AppwriteClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.projectId = options.projectId;
    this.jwt = options.jwt;
    this.getJwt = options.getJwt;
    this.locale = options.locale;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /**
   * Resolves the JWT for the next request. Concurrent requests share a single
   * in-flight `getJwt` call (single-flight), so a token refresh race can never
   * invalidate a rotating refresh token or stampede the auth endpoint.
   */
  private resolveToken(): Promise<string | undefined> {
    if (this.jwt !== undefined) {
      return Promise.resolve(this.jwt);
    }
    const supplier = this.getJwt;
    if (!supplier) {
      return Promise.resolve(undefined);
    }
    const existing = this.jwtRefresh;
    if (existing) {
      return existing;
    }
    const refresh: Promise<string | undefined> = Promise.resolve()
      .then(() => supplier())
      .finally(() => {
        if (this.jwtRefresh === refresh) {
          this.jwtRefresh = undefined;
        }
      });
    this.jwtRefresh = refresh;
    return refresh;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    const token = await this.resolveToken();
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts, token);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof AppwriteApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions, token?: string): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (this.projectId) {
      headers.set("X-Appwrite-Project", rejectHeaderInjection(this.projectId));
    }
    if (this.locale) {
      headers.set("X-Appwrite-Locale", rejectHeaderInjection(this.locale));
    }
    if (token) {
      headers.set("X-Appwrite-JWT", rejectHeaderInjection(token));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (opts.body instanceof FormData || typeof opts.body === "string") {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new AppwriteApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfterMs = parseRetryAfter(response.headers.get("Retry-After"));
      if (RETRYABLE_STATUS.has(response.status) && retryAfterMs !== undefined) {
        error.retryAfterMs = retryAfterMs;
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- account ------------------------------------------------------------

  /** `DELETE /account` - Delete Account. */
  async accountDelete(): Promise<void> {
    await this.request<void>("DELETE", "/account");
  }

  /** `GET /account` - Get Account. */
  accountGet(): Promise<User> {
    return this.request<User>("GET", "/account");
  }

  /** `POST /account` - Create Account. */
  accountCreate(body: AccountCreateBody): Promise<User> {
    return this.request<User>("POST", "/account", { body });
  }

  /** `PATCH /account/email` - Update Account Email. */
  accountUpdateEmail(body: AccountUpdateEmailBody): Promise<User> {
    return this.request<User>("PATCH", "/account/email", { body });
  }

  /** `POST /account/jwt` - Create Account JWT. */
  accountCreateJWT(): Promise<Jwt> {
    return this.request<Jwt>("POST", "/account/jwt");
  }

  /** `GET /account/logs` - Get Account Logs. */
  accountGetLogs(): Promise<LogList> {
    return this.request<LogList>("GET", "/account/logs");
  }

  /** `PATCH /account/name` - Update Account Name. */
  accountUpdateName(body: AccountUpdateNameBody): Promise<User> {
    return this.request<User>("PATCH", "/account/name", { body });
  }

  /** `PATCH /account/password` - Update Account Password. */
  accountUpdatePassword(body: AccountUpdatePasswordBody): Promise<User> {
    return this.request<User>("PATCH", "/account/password", { body });
  }

  /** `GET /account/prefs` - Get Account Preferences. */
  accountGetPrefs(): Promise<Preferences> {
    return this.request<Preferences>("GET", "/account/prefs");
  }

  /** `PATCH /account/prefs` - Update Account Preferences. */
  accountUpdatePrefs(body: AccountUpdatePrefsBody): Promise<User> {
    return this.request<User>("PATCH", "/account/prefs", { body });
  }

  /** `POST /account/recovery` - Create Password Recovery. */
  accountCreateRecovery(body: AccountCreateRecoveryBody): Promise<Token> {
    return this.request<Token>("POST", "/account/recovery", { body });
  }

  /** `PUT /account/recovery` - Complete Password Recovery. */
  accountUpdateRecovery(body: AccountUpdateRecoveryBody): Promise<Token> {
    return this.request<Token>("PUT", "/account/recovery", { body });
  }

  /** `DELETE /account/sessions` - Delete All Account Sessions. */
  async accountDeleteSessions(): Promise<void> {
    await this.request<void>("DELETE", "/account/sessions");
  }

  /** `GET /account/sessions` - Get Account Sessions. */
  accountGetSessions(): Promise<SessionList> {
    return this.request<SessionList>("GET", "/account/sessions");
  }

  /** `POST /account/sessions` - Create Account Session. */
  accountCreateSession(body: AccountCreateSessionBody): Promise<Session> {
    return this.request<Session>("POST", "/account/sessions", { body });
  }

  /** `POST /account/sessions/anonymous` - Create Anonymous Session. */
  accountCreateAnonymousSession(): Promise<Session> {
    return this.request<Session>("POST", "/account/sessions/anonymous");
  }

  /** `GET /account/sessions/oauth2/{provider}` - Create Account Session with OAuth2. */
  accountCreateOAuth2Session(
    provider: string,
    query: { success?: string; failure?: string; scopes?: readonly string[] } = {}
  ): Promise<unknown> {
    return this.request<unknown>("GET", "/account/sessions/oauth2/{provider}", {
      pathParams: { provider },
      query,
    });
  }

  /** `DELETE /account/sessions/{sessionId}` - Delete Account Session. */
  async accountDeleteSession(sessionId: string): Promise<void> {
    await this.request<void>("DELETE", "/account/sessions/{sessionId}", { pathParams: { sessionId } });
  }

  /** `GET /account/sessions/{sessionId}` - Get Session By ID. */
  accountGetSession(sessionId: string): Promise<Session> {
    return this.request<Session>("GET", "/account/sessions/{sessionId}", { pathParams: { sessionId } });
  }

  /** `POST /account/verification` - Create Email Verification. */
  accountCreateVerification(body: AccountCreateVerificationBody): Promise<Token> {
    return this.request<Token>("POST", "/account/verification", { body });
  }

  /** `PUT /account/verification` - Complete Email Verification. */
  accountUpdateVerification(body: AccountUpdateVerificationBody): Promise<Token> {
    return this.request<Token>("PUT", "/account/verification", { body });
  }

  // ---- avatars ------------------------------------------------------------

  /** `GET /avatars/browsers/{code}` - Get Browser Icon. */
  avatarsGetBrowser(code: string, query: { width?: number; height?: number; quality?: number } = {}): Promise<Blob> {
    return this.request<Blob>("GET", "/avatars/browsers/{code}", { pathParams: { code }, query });
  }

  /** `GET /avatars/credit-cards/{code}` - Get Credit Card Icon. */
  avatarsGetCreditCard(
    code: string,
    query: { width?: number; height?: number; quality?: number } = {}
  ): Promise<Blob> {
    return this.request<Blob>("GET", "/avatars/credit-cards/{code}", { pathParams: { code }, query });
  }

  /** `GET /avatars/favicon` - Get Favicon. */
  avatarsGetFavicon(url: string): Promise<Blob> {
    return this.request<Blob>("GET", "/avatars/favicon", { query: { url } });
  }

  /** `GET /avatars/flags/{code}` - Get Country Flag. */
  avatarsGetFlag(code: string, query: { width?: number; height?: number; quality?: number } = {}): Promise<Blob> {
    return this.request<Blob>("GET", "/avatars/flags/{code}", { pathParams: { code }, query });
  }

  /** `GET /avatars/image` - Get Image from URL. */
  avatarsGetImage(query: { url: string; width?: number; height?: number }): Promise<Blob> {
    return this.request<Blob>("GET", "/avatars/image", { query });
  }

  /** `GET /avatars/initials` - Get User Initials. */
  avatarsGetInitials(
    query: { name?: string; width?: number; height?: number; color?: string; background?: string } = {}
  ): Promise<Blob> {
    return this.request<Blob>("GET", "/avatars/initials", { query });
  }

  /** `GET /avatars/qr` - Get QR Code. */
  avatarsGetQR(query: {
    text: string;
    size?: number;
    margin?: number;
    download?: boolean;
  }): Promise<Blob> {
    return this.request<Blob>("GET", "/avatars/qr", { query });
  }

  // ---- database -----------------------------------------------------------

  /** `GET /database/collections/{collectionId}/documents` - List Documents. */
  databaseListDocuments(
    collectionId: string,
    query: {
      filters?: readonly string[];
      limit?: number;
      offset?: number;
      orderField?: string;
      orderType?: string;
      orderCast?: string;
      search?: string;
    } = {}
  ): Promise<DocumentList> {
    return this.request<DocumentList>("GET", "/database/collections/{collectionId}/documents", {
      pathParams: { collectionId },
      query,
    });
  }

  /** `POST /database/collections/{collectionId}/documents` - Create Document. */
  databaseCreateDocument(collectionId: string, body: DatabaseCreateDocumentBody): Promise<Document> {
    return this.request<Document>("POST", "/database/collections/{collectionId}/documents", {
      pathParams: { collectionId },
      body,
    });
  }

  /** `DELETE /database/collections/{collectionId}/documents/{documentId}` - Delete Document. */
  async databaseDeleteDocument(collectionId: string, documentId: string): Promise<void> {
    await this.request<void>("DELETE", "/database/collections/{collectionId}/documents/{documentId}", {
      pathParams: { collectionId, documentId },
    });
  }

  /** `GET /database/collections/{collectionId}/documents/{documentId}` - Get Document. */
  databaseGetDocument(collectionId: string, documentId: string): Promise<Document> {
    return this.request<Document>("GET", "/database/collections/{collectionId}/documents/{documentId}", {
      pathParams: { collectionId, documentId },
    });
  }

  /** `PATCH /database/collections/{collectionId}/documents/{documentId}` - Update Document. */
  databaseUpdateDocument(
    collectionId: string,
    documentId: string,
    body: DatabaseUpdateDocumentBody
  ): Promise<Document> {
    return this.request<Document>("PATCH", "/database/collections/{collectionId}/documents/{documentId}", {
      pathParams: { collectionId, documentId },
      body,
    });
  }

  // ---- functions ----------------------------------------------------------

  /** `GET /functions/{functionId}/executions` - List Executions. */
  functionsListExecutions(
    functionId: string,
    query: { search?: string; limit?: number; offset?: number; orderType?: string } = {}
  ): Promise<ExecutionList> {
    return this.request<ExecutionList>("GET", "/functions/{functionId}/executions", {
      pathParams: { functionId },
      query,
    });
  }

  /** `POST /functions/{functionId}/executions` - Create Execution. */
  functionsCreateExecution(functionId: string, body: FunctionsCreateExecutionBody = {}): Promise<Execution> {
    return this.request<Execution>("POST", "/functions/{functionId}/executions", {
      pathParams: { functionId },
      body,
    });
  }

  /** `GET /functions/{functionId}/executions/{executionId}` - Get Execution. */
  functionsGetExecution(functionId: string, executionId: string): Promise<Execution> {
    return this.request<Execution>("GET", "/functions/{functionId}/executions/{executionId}", {
      pathParams: { functionId, executionId },
    });
  }

  // ---- locale -------------------------------------------------------------

  /** `GET /locale` - Get User Locale. */
  localeGet(): Promise<Locale> {
    return this.request<Locale>("GET", "/locale");
  }

  /** `GET /locale/continents` - List Continents. */
  localeGetContinents(): Promise<ContinentList> {
    return this.request<ContinentList>("GET", "/locale/continents");
  }

  /** `GET /locale/countries` - List Countries. */
  localeGetCountries(): Promise<CountryList> {
    return this.request<CountryList>("GET", "/locale/countries");
  }

  /** `GET /locale/countries/eu` - List EU Countries. */
  localeGetCountriesEU(): Promise<CountryList> {
    return this.request<CountryList>("GET", "/locale/countries/eu");
  }

  /** `GET /locale/countries/phones` - List Countries Phone Codes. */
  localeGetCountriesPhones(): Promise<PhoneList> {
    return this.request<PhoneList>("GET", "/locale/countries/phones");
  }

  /** `GET /locale/currencies` - List Currencies. */
  localeGetCurrencies(): Promise<CurrencyList> {
    return this.request<CurrencyList>("GET", "/locale/currencies");
  }

  /** `GET /locale/languages` - List Languages. */
  localeGetLanguages(): Promise<LanguageList> {
    return this.request<LanguageList>("GET", "/locale/languages");
  }

  // ---- storage ------------------------------------------------------------

  /** `GET /storage/files` - List Files. */
  storageListFiles(
    query: { search?: string; limit?: number; offset?: number; orderType?: string } = {}
  ): Promise<FileList> {
    return this.request<FileList>("GET", "/storage/files", { query });
  }

  /** `POST /storage/files` - Create File. */
  storageCreateFile(body: StorageCreateFileBody): Promise<File> {
    const form = new FormData();
    form.set("file", body.file);
    if (body.read) {
      for (const permission of body.read) {
        form.append("read[]", permission);
      }
    }
    if (body.write) {
      for (const permission of body.write) {
        form.append("write[]", permission);
      }
    }
    return this.request<File>("POST", "/storage/files", { body: form });
  }

  /** `DELETE /storage/files/{fileId}` - Delete File. */
  async storageDeleteFile(fileId: string): Promise<void> {
    await this.request<void>("DELETE", "/storage/files/{fileId}", { pathParams: { fileId } });
  }

  /** `GET /storage/files/{fileId}` - Get File. */
  storageGetFile(fileId: string): Promise<File> {
    return this.request<File>("GET", "/storage/files/{fileId}", { pathParams: { fileId } });
  }

  /** `PUT /storage/files/{fileId}` - Update File. */
  storageUpdateFile(fileId: string, body: StorageUpdateFileBody): Promise<File> {
    return this.request<File>("PUT", "/storage/files/{fileId}", { pathParams: { fileId }, body });
  }

  /** `GET /storage/files/{fileId}/download` - Get File for Download. */
  storageGetFileDownload(fileId: string): Promise<Blob> {
    return this.request<Blob>("GET", "/storage/files/{fileId}/download", { pathParams: { fileId } });
  }

  /** `GET /storage/files/{fileId}/preview` - Get File Preview. */
  storageGetFilePreview(
    fileId: string,
    query: {
      width?: number;
      height?: number;
      gravity?: string;
      quality?: number;
      borderWidth?: number;
      borderColor?: string;
      borderRadius?: number;
      opacity?: number;
      rotation?: number;
      background?: string;
      output?: string;
    } = {}
  ): Promise<Blob> {
    return this.request<Blob>("GET", "/storage/files/{fileId}/preview", {
      pathParams: { fileId },
      query,
    });
  }

  /** `GET /storage/files/{fileId}/view` - Get File for View. */
  storageGetFileView(fileId: string): Promise<Blob> {
    return this.request<Blob>("GET", "/storage/files/{fileId}/view", { pathParams: { fileId } });
  }

  // ---- teams --------------------------------------------------------------

  /** `GET /teams` - List Teams. */
  teamsList(
    query: { search?: string; limit?: number; offset?: number; orderType?: string } = {}
  ): Promise<TeamList> {
    return this.request<TeamList>("GET", "/teams", { query });
  }

  /** `POST /teams` - Create Team. */
  teamsCreate(body: TeamsCreateBody): Promise<Team> {
    return this.request<Team>("POST", "/teams", { body });
  }

  /** `DELETE /teams/{teamId}` - Delete Team. */
  async teamsDelete(teamId: string): Promise<void> {
    await this.request<void>("DELETE", "/teams/{teamId}", { pathParams: { teamId } });
  }

  /** `GET /teams/{teamId}` - Get Team. */
  teamsGet(teamId: string): Promise<Team> {
    return this.request<Team>("GET", "/teams/{teamId}", { pathParams: { teamId } });
  }

  /** `PUT /teams/{teamId}` - Update Team. */
  teamsUpdate(teamId: string, body: TeamsUpdateBody): Promise<Team> {
    return this.request<Team>("PUT", "/teams/{teamId}", { pathParams: { teamId }, body });
  }

  /** `GET /teams/{teamId}/memberships` - Get Team Memberships. */
  teamsGetMemberships(
    teamId: string,
    query: { search?: string; limit?: number; offset?: number; orderType?: string } = {}
  ): Promise<MembershipList> {
    return this.request<MembershipList>("GET", "/teams/{teamId}/memberships", {
      pathParams: { teamId },
      query,
    });
  }

  /** `POST /teams/{teamId}/memberships` - Create Team Membership. */
  teamsCreateMembership(teamId: string, body: TeamsCreateMembershipBody): Promise<Membership> {
    return this.request<Membership>("POST", "/teams/{teamId}/memberships", {
      pathParams: { teamId },
      body,
    });
  }

  /** `DELETE /teams/{teamId}/memberships/{membershipId}` - Delete Team Membership. */
  async teamsDeleteMembership(teamId: string, membershipId: string): Promise<void> {
    await this.request<void>("DELETE", "/teams/{teamId}/memberships/{membershipId}", {
      pathParams: { teamId, membershipId },
    });
  }

  /** `PATCH /teams/{teamId}/memberships/{membershipId}` - Update Membership Roles. */
  teamsUpdateMembershipRoles(
    teamId: string,
    membershipId: string,
    body: TeamsUpdateMembershipRolesBody
  ): Promise<Membership> {
    return this.request<Membership>("PATCH", "/teams/{teamId}/memberships/{membershipId}", {
      pathParams: { teamId, membershipId },
      body,
    });
  }

  /** `PATCH /teams/{teamId}/memberships/{membershipId}/status` - Update Team Membership Status. */
  teamsUpdateMembershipStatus(
    teamId: string,
    membershipId: string,
    body: TeamsUpdateMembershipStatusBody
  ): Promise<Membership> {
    return this.request<Membership>("PATCH", "/teams/{teamId}/memberships/{membershipId}/status", {
      pathParams: { teamId, membershipId },
      body,
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "DELETE", path: "/account", operationId: "accountDelete" },
  { method: "GET", path: "/account", operationId: "accountGet" },
  { method: "POST", path: "/account", operationId: "accountCreate" },
  { method: "PATCH", path: "/account/email", operationId: "accountUpdateEmail" },
  { method: "POST", path: "/account/jwt", operationId: "accountCreateJWT" },
  { method: "GET", path: "/account/logs", operationId: "accountGetLogs" },
  { method: "PATCH", path: "/account/name", operationId: "accountUpdateName" },
  { method: "PATCH", path: "/account/password", operationId: "accountUpdatePassword" },
  { method: "GET", path: "/account/prefs", operationId: "accountGetPrefs" },
  { method: "PATCH", path: "/account/prefs", operationId: "accountUpdatePrefs" },
  { method: "POST", path: "/account/recovery", operationId: "accountCreateRecovery" },
  { method: "PUT", path: "/account/recovery", operationId: "accountUpdateRecovery" },
  { method: "DELETE", path: "/account/sessions", operationId: "accountDeleteSessions" },
  { method: "GET", path: "/account/sessions", operationId: "accountGetSessions" },
  { method: "POST", path: "/account/sessions", operationId: "accountCreateSession" },
  { method: "POST", path: "/account/sessions/anonymous", operationId: "accountCreateAnonymousSession" },
  { method: "GET", path: "/account/sessions/oauth2/{provider}", operationId: "accountCreateOAuth2Session" },
  { method: "DELETE", path: "/account/sessions/{sessionId}", operationId: "accountDeleteSession" },
  { method: "GET", path: "/account/sessions/{sessionId}", operationId: "accountGetSession" },
  { method: "POST", path: "/account/verification", operationId: "accountCreateVerification" },
  { method: "PUT", path: "/account/verification", operationId: "accountUpdateVerification" },
  { method: "GET", path: "/avatars/browsers/{code}", operationId: "avatarsGetBrowser" },
  { method: "GET", path: "/avatars/credit-cards/{code}", operationId: "avatarsGetCreditCard" },
  { method: "GET", path: "/avatars/favicon", operationId: "avatarsGetFavicon" },
  { method: "GET", path: "/avatars/flags/{code}", operationId: "avatarsGetFlag" },
  { method: "GET", path: "/avatars/image", operationId: "avatarsGetImage" },
  { method: "GET", path: "/avatars/initials", operationId: "avatarsGetInitials" },
  { method: "GET", path: "/avatars/qr", operationId: "avatarsGetQR" },
  { method: "GET", path: "/database/collections/{collectionId}/documents", operationId: "databaseListDocuments" },
  { method: "POST", path: "/database/collections/{collectionId}/documents", operationId: "databaseCreateDocument" },
  {
    method: "DELETE",
    path: "/database/collections/{collectionId}/documents/{documentId}",
    operationId: "databaseDeleteDocument",
  },
  {
    method: "GET",
    path: "/database/collections/{collectionId}/documents/{documentId}",
    operationId: "databaseGetDocument",
  },
  {
    method: "PATCH",
    path: "/database/collections/{collectionId}/documents/{documentId}",
    operationId: "databaseUpdateDocument",
  },
  { method: "GET", path: "/functions/{functionId}/executions", operationId: "functionsListExecutions" },
  { method: "POST", path: "/functions/{functionId}/executions", operationId: "functionsCreateExecution" },
  { method: "GET", path: "/functions/{functionId}/executions/{executionId}", operationId: "functionsGetExecution" },
  { method: "GET", path: "/locale", operationId: "localeGet" },
  { method: "GET", path: "/locale/continents", operationId: "localeGetContinents" },
  { method: "GET", path: "/locale/countries", operationId: "localeGetCountries" },
  { method: "GET", path: "/locale/countries/eu", operationId: "localeGetCountriesEU" },
  { method: "GET", path: "/locale/countries/phones", operationId: "localeGetCountriesPhones" },
  { method: "GET", path: "/locale/currencies", operationId: "localeGetCurrencies" },
  { method: "GET", path: "/locale/languages", operationId: "localeGetLanguages" },
  { method: "GET", path: "/storage/files", operationId: "storageListFiles" },
  { method: "POST", path: "/storage/files", operationId: "storageCreateFile" },
  { method: "DELETE", path: "/storage/files/{fileId}", operationId: "storageDeleteFile" },
  { method: "GET", path: "/storage/files/{fileId}", operationId: "storageGetFile" },
  { method: "PUT", path: "/storage/files/{fileId}", operationId: "storageUpdateFile" },
  { method: "GET", path: "/storage/files/{fileId}/download", operationId: "storageGetFileDownload" },
  { method: "GET", path: "/storage/files/{fileId}/preview", operationId: "storageGetFilePreview" },
  { method: "GET", path: "/storage/files/{fileId}/view", operationId: "storageGetFileView" },
  { method: "GET", path: "/teams", operationId: "teamsList" },
  { method: "POST", path: "/teams", operationId: "teamsCreate" },
  { method: "DELETE", path: "/teams/{teamId}", operationId: "teamsDelete" },
  { method: "GET", path: "/teams/{teamId}", operationId: "teamsGet" },
  { method: "PUT", path: "/teams/{teamId}", operationId: "teamsUpdate" },
  { method: "GET", path: "/teams/{teamId}/memberships", operationId: "teamsGetMemberships" },
  { method: "POST", path: "/teams/{teamId}/memberships", operationId: "teamsCreateMembership" },
  { method: "DELETE", path: "/teams/{teamId}/memberships/{membershipId}", operationId: "teamsDeleteMembership" },
  { method: "PATCH", path: "/teams/{teamId}/memberships/{membershipId}", operationId: "teamsUpdateMembershipRoles" },
  {
    method: "PATCH",
    path: "/teams/{teamId}/memberships/{membershipId}/status",
    operationId: "teamsUpdateMembershipStatus",
  },
];
