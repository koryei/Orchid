/**
 * Zero-dependency TypeScript SDK for the Google Identity Toolkit v3 relying party API.
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */
import type {
  ClientOptions,
  CreateAuthUriRequest,
  CreateAuthUriResponse,
  DeleteAccountRequest,
  DeleteAccountResponse,
  DownloadAccountRequest,
  DownloadAccountResponse,
  EmailLinkSigninRequest,
  EmailLinkSigninResponse,
  GetAccountInfoRequest,
  GetAccountInfoResponse,
  GetProjectConfigParams,
  GetProjectConfigResponse,
  GetPublicKeysResponse,
  GetRecaptchaParamResponse,
  HttpMethod,
  OobConfirmationCodeRequest,
  GetOobConfirmationCodeResponse,
  QueryOptions,
  ResetPasswordRequest,
  ResetPasswordResponse,
  SdkEndpoint,
  SendVerificationCodeRequest,
  SendVerificationCodeResponse,
  SetAccountInfoRequest,
  SetAccountInfoResponse,
  SetProjectConfigRequest,
  SetProjectConfigResponse,
  SignOutUserRequest,
  SignOutUserResponse,
  SignupNewUserRequest,
  SignupNewUserResponse,
  UploadAccountRequest,
  UploadAccountResponse,
  VerifyAssertionRequest,
  VerifyAssertionResponse,
  VerifyCustomTokenRequest,
  VerifyCustomTokenResponse,
  VerifyPasswordRequest,
  VerifyPasswordResponse,
  VerifyPhoneNumberRequest,
  VerifyPhoneNumberResponse,
} from "./types.js";

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/createAuthUri", operationId: "identitytoolkit.relyingparty.createAuthUri" },
  { method: "POST", path: "/deleteAccount", operationId: "identitytoolkit.relyingparty.deleteAccount" },
  { method: "POST", path: "/downloadAccount", operationId: "identitytoolkit.relyingparty.downloadAccount" },
  { method: "POST", path: "/emailLinkSignin", operationId: "identitytoolkit.relyingparty.emailLinkSignin" },
  { method: "POST", path: "/getAccountInfo", operationId: "identitytoolkit.relyingparty.getAccountInfo" },
  {
    method: "POST",
    path: "/getOobConfirmationCode",
    operationId: "identitytoolkit.relyingparty.getOobConfirmationCode",
  },
  { method: "GET", path: "/getProjectConfig", operationId: "identitytoolkit.relyingparty.getProjectConfig" },
  { method: "GET", path: "/getRecaptchaParam", operationId: "identitytoolkit.relyingparty.getRecaptchaParam" },
  { method: "GET", path: "/publicKeys", operationId: "identitytoolkit.relyingparty.getPublicKeys" },
  { method: "POST", path: "/resetPassword", operationId: "identitytoolkit.relyingparty.resetPassword" },
  {
    method: "POST",
    path: "/sendVerificationCode",
    operationId: "identitytoolkit.relyingparty.sendVerificationCode",
  },
  { method: "POST", path: "/setAccountInfo", operationId: "identitytoolkit.relyingparty.setAccountInfo" },
  { method: "POST", path: "/setProjectConfig", operationId: "identitytoolkit.relyingparty.setProjectConfig" },
  { method: "POST", path: "/signOutUser", operationId: "identitytoolkit.relyingparty.signOutUser" },
  { method: "POST", path: "/signupNewUser", operationId: "identitytoolkit.relyingparty.signupNewUser" },
  { method: "POST", path: "/uploadAccount", operationId: "identitytoolkit.relyingparty.uploadAccount" },
  { method: "POST", path: "/verifyAssertion", operationId: "identitytoolkit.relyingparty.verifyAssertion" },
  { method: "POST", path: "/verifyCustomToken", operationId: "identitytoolkit.relyingparty.verifyCustomToken" },
  { method: "POST", path: "/verifyPassword", operationId: "identitytoolkit.relyingparty.verifyPassword" },
  { method: "POST", path: "/verifyPhoneNumber", operationId: "identitytoolkit.relyingparty.verifyPhoneNumber" },
];

export const DEFAULT_BASE_URL = "https://www.googleapis.com/identitytoolkit/v3/relyingparty";

const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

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

function resolveBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
  const base = resolveBaseUrl(baseUrl);
  const prefix = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${prefix}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function queryFrom(options: QueryOptions): Record<string, string | undefined> {
  return {
    alt: options.alt,
    fields: options.fields,
    key: options.key,
    oauth_token: options.oauthToken,
    prettyPrint: options.prettyPrint === undefined ? undefined : String(options.prettyPrint),
    quotaUser: options.quotaUser,
    userIp: options.userIp,
  };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class IdentityToolkitClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(
    method: HttpMethod,
    path: string,
    query: Record<string, string | undefined>,
    body?: unknown,
    extra?: { signal?: AbortSignal; headers?: Record<string, string> }
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries({ ...this.headers, ...(extra?.headers ?? {}) })) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      let payload: string | undefined;
      if (body !== undefined) {
        payload = JSON.stringify(body);
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (extra?.signal) {
        if (extra.signal.aborted) controller.abort();
        else extra.signal.addEventListener("abort", onAbort, { once: true });
      }
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && !RETRYABLE_STATUS.has(error.status)) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        if (extra?.signal) extra.signal.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Creates the URI used by the IdP to authenticate the user. */
  createAuthUri(body: CreateAuthUriRequest = {}, options: QueryOptions = {}): Promise<CreateAuthUriResponse> {
    return this.request<CreateAuthUriResponse>("POST", "/createAuthUri", queryFrom(options), body, options);
  }

  /** Deletes a user account. */
  deleteAccount(body: DeleteAccountRequest = {}, options: QueryOptions = {}): Promise<DeleteAccountResponse> {
    return this.request<DeleteAccountResponse>("POST", "/deleteAccount", queryFrom(options), body, options);
  }

  /** Batch downloads user accounts. */
  downloadAccount(body: DownloadAccountRequest = {}, options: QueryOptions = {}): Promise<DownloadAccountResponse> {
    return this.request<DownloadAccountResponse>("POST", "/downloadAccount", queryFrom(options), body, options);
  }

  /** Signs a user in with an email action link. */
  emailLinkSignin(body: EmailLinkSigninRequest = {}, options: QueryOptions = {}): Promise<EmailLinkSigninResponse> {
    return this.request<EmailLinkSigninResponse>("POST", "/emailLinkSignin", queryFrom(options), body, options);
  }

  /** Returns the account info for the supplied identifiers. */
  getAccountInfo(body: GetAccountInfoRequest = {}, options: QueryOptions = {}): Promise<GetAccountInfoResponse> {
    return this.request<GetAccountInfoResponse>("POST", "/getAccountInfo", queryFrom(options), body, options);
  }

  /** Gets a code for a user action confirmation (reset password, change email). */
  getOobConfirmationCode(
    body: OobConfirmationCodeRequest = {},
    options: QueryOptions = {}
  ): Promise<GetOobConfirmationCodeResponse> {
    return this.request<GetOobConfirmationCodeResponse>(
      "POST",
      "/getOobConfirmationCode",
      queryFrom(options),
      body,
      options
    );
  }

  /** Gets the project configuration. */
  getProjectConfig(params: GetProjectConfigParams = {}): Promise<GetProjectConfigResponse> {
    return this.request<GetProjectConfigResponse>("GET", "/getProjectConfig", {
      ...queryFrom(params),
      delegatedProjectNumber: params.delegatedProjectNumber,
      projectNumber: params.projectNumber,
    }, undefined, params);
  }

  /** Gets the recaptcha secure param. */
  getRecaptchaParam(options: QueryOptions = {}): Promise<GetRecaptchaParamResponse> {
    return this.request<GetRecaptchaParamResponse>("GET", "/getRecaptchaParam", queryFrom(options), undefined, options);
  }

  /** Gets the token signing public keys. */
  getPublicKeys(options: QueryOptions = {}): Promise<GetPublicKeysResponse> {
    return this.request<GetPublicKeysResponse>("GET", "/publicKeys", queryFrom(options), undefined, options);
  }

  /** Resets the password for a user. */
  resetPassword(body: ResetPasswordRequest = {}, options: QueryOptions = {}): Promise<ResetPasswordResponse> {
    return this.request<ResetPasswordResponse>("POST", "/resetPassword", queryFrom(options), body, options);
  }

  /** Sends an SMS verification code. */
  sendVerificationCode(
    body: SendVerificationCodeRequest = {},
    options: QueryOptions = {}
  ): Promise<SendVerificationCodeResponse> {
    return this.request<SendVerificationCodeResponse>(
      "POST",
      "/sendVerificationCode",
      queryFrom(options),
      body,
      options
    );
  }

  /** Sets the account info for a user. */
  setAccountInfo(body: SetAccountInfoRequest = {}, options: QueryOptions = {}): Promise<SetAccountInfoResponse> {
    return this.request<SetAccountInfoResponse>("POST", "/setAccountInfo", queryFrom(options), body, options);
  }

  /** Sets the project configuration. */
  setProjectConfig(
    body: SetProjectConfigRequest = {},
    options: QueryOptions = {}
  ): Promise<SetProjectConfigResponse> {
    return this.request<SetProjectConfigResponse>("POST", "/setProjectConfig", queryFrom(options), body, options);
  }

  /** Signs a user out. */
  signOutUser(body: SignOutUserRequest = {}, options: QueryOptions = {}): Promise<SignOutUserResponse> {
    return this.request<SignOutUserResponse>("POST", "/signOutUser", queryFrom(options), body, options);
  }

  /** Signs up a new user, creates an anonymous user or reauthenticates one. */
  signupNewUser(body: SignupNewUserRequest = {}, options: QueryOptions = {}): Promise<SignupNewUserResponse> {
    return this.request<SignupNewUserResponse>("POST", "/signupNewUser", queryFrom(options), body, options);
  }

  /** Batch uploads existing user accounts. */
  uploadAccount(body: UploadAccountRequest = {}, options: QueryOptions = {}): Promise<UploadAccountResponse> {
    return this.request<UploadAccountResponse>("POST", "/uploadAccount", queryFrom(options), body, options);
  }

  /** Verifies the assertion returned by the IdP. */
  verifyAssertion(body: VerifyAssertionRequest = {}, options: QueryOptions = {}): Promise<VerifyAssertionResponse> {
    return this.request<VerifyAssertionResponse>("POST", "/verifyAssertion", queryFrom(options), body, options);
  }

  /** Verifies a developer asserted custom token. */
  verifyCustomToken(
    body: VerifyCustomTokenRequest = {},
    options: QueryOptions = {}
  ): Promise<VerifyCustomTokenResponse> {
    return this.request<VerifyCustomTokenResponse>("POST", "/verifyCustomToken", queryFrom(options), body, options);
  }

  /** Verifies the password entered by the user. */
  verifyPassword(body: VerifyPasswordRequest = {}, options: QueryOptions = {}): Promise<VerifyPasswordResponse> {
    return this.request<VerifyPasswordResponse>("POST", "/verifyPassword", queryFrom(options), body, options);
  }

  /** Verifies ownership of a phone number and creates or updates the user account. */
  verifyPhoneNumber(
    body: VerifyPhoneNumberRequest = {},
    options: QueryOptions = {}
  ): Promise<VerifyPhoneNumberResponse> {
    return this.request<VerifyPhoneNumberResponse>(
      "POST",
      "/verifyPhoneNumber",
      queryFrom(options),
      body,
      options
    );
  }
}

export function createClient(options: ClientOptions = {}): IdentityToolkitClient {
  return new IdentityToolkitClient(options);
}
