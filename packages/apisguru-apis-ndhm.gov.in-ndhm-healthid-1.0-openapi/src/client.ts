/**
 * Zero-dependency TypeScript SDK for the Health ID Service
 * (`apisguru-apis-ndhm.gov.in-ndhm-healthid-1.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document, in spec order. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/v1/account/aadhaar/generateOTP", operationId: "generatereKycAadharOTPUsingPOST" },
  { method: "POST", path: "/v1/account/aadhaar/verifyOTP", operationId: "verifyAadharOTPOnlyUsingPOST_1" },
  { method: "GET", path: "/v1/account/benefits", operationId: "getBenefitsUsingGET" },
  { method: "POST", path: "/v1/account/change/passwd/byAadhaar", operationId: "changePasswordViaAadharUsingPOST" },
  { method: "POST", path: "/v1/account/change/passwd/byMobile", operationId: "changePasswordViaMobileUsingPOST" },
  { method: "GET", path: "/v1/account/change/passwd/generateAadhaarOTP", operationId: "generateAadharOTPUsingGET" },
  { method: "GET", path: "/v1/account/change/passwd/generateMobileOTP", operationId: "generateMobileOTPUsingGET" },
  { method: "POST", path: "/v1/account/change/password", operationId: "changePasswordViaUsingPOST" },
  { method: "GET", path: "/v1/account/getCard", operationId: "generateCardUsingGET" },
  { method: "GET", path: "/v1/account/getPngCard", operationId: "generatePngCardUsingGET" },
  { method: "GET", path: "/v1/account/getSvgCard", operationId: "generateSvgCardUsingGET" },
  { method: "DELETE", path: "/v1/account/profile", operationId: "deleteAccountUsingDELETE" },
  { method: "GET", path: "/v1/account/profile", operationId: "getAccountInformationUsingGET" },
  { method: "POST", path: "/v1/account/profile", operationId: "updateAccountInformationUsingPOST" },
  { method: "GET", path: "/v1/account/qrCode", operationId: "getQrCodeUsingGET" },
  { method: "POST", path: "/v1/account/token", operationId: "validateTokenUsingPOST" },
  { method: "POST", path: "/v1/auth/authPassword", operationId: "authenticateWithPasswordUsingPOST" },
  { method: "POST", path: "/v1/auth/authWithMobile", operationId: "authenticateUserUsingPOST" },
  { method: "POST", path: "/v1/auth/authWithMobileToken", operationId: "authWithMobileTokenUsingPOST" },
  { method: "GET", path: "/v1/auth/cert", operationId: "certUsingGET" },
  { method: "POST", path: "/v1/auth/confirmWithAadhaarBio", operationId: "confirmWithAadhaarBioUsingPOST" },
  { method: "POST", path: "/v1/auth/confirmWithAadhaarOtp", operationId: "confirmWithAadhaarOtpUsingPOST" },
  { method: "POST", path: "/v1/auth/confirmWithDemographics", operationId: "confirmWithDemographicsUsingPOST" },
  { method: "POST", path: "/v1/auth/confirmWithMobileOTP", operationId: "confirmWithMobileUsingPOST" },
  { method: "POST", path: "/v1/auth/confirmWithPassword", operationId: "authAccountPasswordRequestUsingPOST" },
  { method: "POST", path: "/v1/auth/init", operationId: "initiateAuthUsingPOST" },
  { method: "POST", path: "/v1/auth/resendAuthOTP", operationId: "resendAuthMobileOTPUsingPOST" },
  { method: "POST", path: "/v1/forgot/healthId/aadhaar", operationId: "retrievalHealthIdByAadharUsingPOST" },
  { method: "POST", path: "/v1/forgot/healthId/aadhaar/generateOtp", operationId: "generateAadharOTPUsingPOST_1" },
  { method: "POST", path: "/v1/forgot/healthId/mobile", operationId: "retrievalHealthIdByMobileUsingPOST" },
  { method: "POST", path: "/v1/forgot/healthId/mobile/generateOtp", operationId: "generateMobileOTPUsingPOST" },
  { method: "GET", path: "/v1/ha/lgd/districts", operationId: "getDistrictsInStateUsingGET" },
  { method: "GET", path: "/v1/ha/lgd/states", operationId: "getStatesUsingGET" },
  { method: "DELETE", path: "/v1/ha/tags", operationId: "deleteTagUsingDELETE" },
  { method: "GET", path: "/v1/ha/tags", operationId: "getTagsUsingGET" },
  { method: "POST", path: "/v1/ha/tags", operationId: "addTagUsingPOST" },
  { method: "POST", path: "/v1/health/facility/authenticate", operationId: "authenticateHealthFacilityUsingPOST" },
  { method: "POST", path: "/v1/health/facility/change/password", operationId: "changePasswordUsingPOST" },
  {
    method: "POST",
    path: "/v1/health/facility/createHealthIdWithPreVerified",
    operationId: "createAadhaarAccountUsingPOST_1",
  },
  { method: "POST", path: "/v1/health/facility/generate/password", operationId: "generatePasswordUsingPOST" },
  { method: "POST", path: "/v1/health/facility/generateOtp", operationId: "generateFacilityOTPUsingPOST" },
  { method: "GET", path: "/v1/health/facility/getSvgCard", operationId: "generateSvgCardUsingGET_1" },
  { method: "POST", path: "/v1/health/facility/reset/password", operationId: "resetPasswordUsingPOST" },
  { method: "POST", path: "/v1/hid/benefit/aadhaar/generateOtp", operationId: "generateAadharOTPUsingPOST_2" },
  { method: "POST", path: "/v1/hid/benefit/aadhaar/verifyAadharOtp", operationId: "verifyAadharOtpUsingPOST" },
  { method: "POST", path: "/v1/hid/benefit/aadhaar/verifyBio", operationId: "verifyBioUsingPOST" },
  { method: "POST", path: "/v1/hid/benefit/createHealthId/demo/auth", operationId: "createHealthIdByDemoAuthUsingPOST" },
  { method: "POST", path: "/v1/hid/benefit/delink", operationId: "delinkHidBenefitUsingPOST" },
  { method: "POST", path: "/v1/hid/benefit/link", operationId: "linkHidBenefitUsingPOST" },
  { method: "POST", path: "/v1/hid/benefit/mobile/createHealthId", operationId: "createHealthIdByMobileUsingPOST" },
  { method: "POST", path: "/v1/hid/benefit/mobile/generateOtp", operationId: "generateMobileOtpUsingPOST" },
  { method: "POST", path: "/v1/hid/benefit/notify/benefit", operationId: "notifyBenefitUsingPOST" },
  { method: "POST", path: "/v1/hid/benefit/search/aadhaar", operationId: "findByAadharUsingPOST" },
  { method: "POST", path: "/v1/hid/benefit/search/healthIdNumber", operationId: "findByHealthIdUsingPOST" },
  { method: "POST", path: "/v1/hid/benefit/update/mobile", operationId: "updateMobileInformationUsingPOST" },
  { method: "POST", path: "/v1/hid/benefit/update/profile", operationId: "updateAccountInformationUsingPOST_1" },
  { method: "POST", path: "/v1/hid/benefit/update/status", operationId: "updateStatusUsingPOST" },
  {
    method: "POST",
    path: "/v1/registration/aadhaar/createHealthIdWithAadhaarOtp",
    operationId: "verifyAadharOTPUsingPOST",
  },
  {
    method: "POST",
    path: "/v1/registration/aadhaar/createHealthIdWithPreVerified",
    operationId: "createAadhaarAccountUsingPOST",
  },
  {
    method: "POST",
    path: "/v1/registration/aadhaar/generateMobileOTP",
    operationId: "generateMobileOTPForTxnUsingPOST",
  },
  { method: "POST", path: "/v1/registration/aadhaar/generateOtp", operationId: "generateAadharOTPUsingPOST" },
  { method: "POST", path: "/v1/registration/aadhaar/resendAadhaarOtp", operationId: "resendAadharOTPUsingPOST" },
  { method: "POST", path: "/v1/registration/aadhaar/search/aadhar", operationId: "getHealthIdNumbersByAadharUsingPOST" },
  { method: "POST", path: "/v1/registration/aadhaar/verifyBio", operationId: "verifyAadharBioUsingPOST" },
  { method: "POST", path: "/v1/registration/aadhaar/verifyMobileOTP", operationId: "verifyMobileOTPForTxnUsingPOST" },
  { method: "POST", path: "/v1/registration/aadhaar/verifyOTP", operationId: "verifyAadharOTPOnlyUsingPOST" },
  { method: "POST", path: "/v1/registration/mobile/createHealthId", operationId: "verifyUserViaMobileUsingPOST" },
  { method: "POST", path: "/v1/registration/mobile/generateOtp", operationId: "generateMobileOTPUsingPOST_1" },
  { method: "POST", path: "/v1/registration/mobile/resendOtp", operationId: "resentOtpUsingPOST" },
  { method: "POST", path: "/v1/registration/mobile/verifyOtp", operationId: "verifyMobileOTPUsingPOST" },
  { method: "POST", path: "/v1/search/existsByHealthId", operationId: "searchUserByUseridUsingPOST" },
  { method: "POST", path: "/v1/search/searchByHealthId", operationId: "searchUserByAccountUsingPOST" },
  { method: "POST", path: "/v1/search/searchByMobile", operationId: "searchUserByMobileUsingPOST" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Opaque JSON object used for payloads without a dedicated interface. */
export type JsonObject = Record<string, unknown>;

/** Response envelope carrying a transaction identifier. */
export interface TxnResponse {
  txnId?: string;
}

/** Health ID / password credentials. */
export interface JwtRequest {
  healthId?: string;
  password?: string;
}

/** Authentication token envelope. */
export interface JwtResponse {
  token?: string;
}

/** Mobile verification token envelope. */
export interface MobileVerificationToken {
  token?: string;
}

/** Aadhaar OTP generation payload. */
export interface AadharOtpGenerateRequestPayLoad {
  aadhaar?: string;
}

/** Aadhaar number payload. */
export interface AadharNumberRequestPayload {
  aadhaar?: string;
}

/** Aadhaar OTP verification payload. */
export interface VerifyAadhaarOtp {
  otp?: string;
  restrictions?: string;
  txnId?: string;
}

/** Mobile OTP verification payload. */
export interface VerifyMobileRequest {
  otp?: string;
  txnId?: string;
}

/** Mobile OTP generation payload. */
export interface GenerateMobileOTPRequest {
  mobile?: string;
}

/** Mobile OTP generation payload bound to a transaction. */
export interface GenerateMobileOTPForTxnRequest {
  mobile?: string;
  txnId?: string;
}

/** OTP resend payload. */
export interface ResendOTPRequest {
  txnId: string;
}

/** Authentication method selector. */
export type AuthMethod = "AADHAAR_OTP" | "MOBILE_OTP" | "PASSWORD" | "DEMOGRAPHICS" | "AADHAAR_BIO";

/** Authentication initiation payload. */
export interface AuthInitRequest {
  authMethod: AuthMethod;
  healthid?: string;
}

/** Mobile OTP authentication payload. */
export interface AuthMobileOTPRequest {
  healthid?: string;
}

/** Mobile token exchange payload. */
export interface AuthWithMobileTxnAndUserData {
  gender?: string;
  healthId?: string;
  name?: string;
  token?: string;
  txnId: string;
  yearOfBirth?: string;
}

/** Aadhaar biometric authentication payload. */
export interface AuthAccountAadhaarBioRequest {
  authType?: "FINGERSCAN" | "IRIS" | "OTP";
  bioType?: string;
  pid?: string;
  txnId?: string;
}

/** Aadhaar OTP authentication payload. */
export interface AuthAccountAadhaarOTPRequest {
  otp: string;
  txnId: string;
}

/** Mobile OTP authentication payload. */
export interface AuthAccountMobileOTPRequest {
  otp?: string;
  txnId?: string;
}

/** Demographic authentication payload. */
export interface AuthAccountWithDemographicsRequest {
  gender?: string;
  name?: string;
  txnId: string;
  yearOfBirth?: string;
}

/** Password authentication payload. */
export interface AuthWithPasswordRequest {
  password: string;
  txnId: string;
}

/** Token validation payload. */
export interface ValidateTokenRequest {
  authToken?: string;
}

/** Health ID lookup response. */
export interface RetrieveHealthIdPayloadResponse {
  healthId?: string;
  healthIdNumber?: string;
}

/** Health ID lookup by mobile payload. */
export interface RetriveHealthIdMobilePayLoad {
  dayOfBirth?: string;
  firstName?: string;
  gender?: string;
  lastName?: string;
  middleName?: string;
  monthOfBirth?: string;
  name?: string;
  otp?: string;
  txnId: string;
  yearOfBirth?: string;
}

/** LGD district entry. */
export interface DistrictDTO {
  code?: string;
  name?: string;
}

/** LGD state entry. */
export interface StatesDTO {
  code?: string;
  districts?: DistrictDTO[];
  name?: string;
}

/** Tag mutation payload. */
export interface TagRequest {
  healthId?: string;
  tags?: Record<string, string>;
}

/** Health facility credentials. */
export interface HealthFacilityAuthenticationRequest {
  hfrUid?: string;
  password?: string;
}

/** Health facility password change payload. */
export interface HealthFacilityChangedPasswordRequest {
  hfrUid?: string;
  newPassword?: string;
  oldPassword?: string;
}

/** Health facility identifier payload. */
export interface HealthFacilityPasswordRequest {
  hfrUid?: string;
}

/** Pre-verified Aadhaar account creation payload. */
export interface CreateAccountWithPreVerifiedAadhaar {
  email?: string;
  firstName?: string;
  healthId?: string;
  lastName?: string;
  middleName?: string;
  password?: string;
  profilePhoto?: string;
  txnId?: string;
}

/** Aadhaar OTP account creation payload. */
export interface CreateAccountWithAadhaarOtp {
  email?: string;
  firstName?: string;
  lastName?: string;
  middleName?: string;
  mobile?: string;
  otp?: string;
  password?: string;
  profilePhoto?: string;
  restrictions?: string;
  txnId?: string;
  username?: string;
}

/** Verified-mobile account creation payload. */
export interface CreateAccountByVerifiedMobileRequest {
  address?: string;
  dayOfBirth?: string;
  districtCode?: string;
  email?: string;
  firstName?: string;
  gender?: string;
  healthId?: string;
  lastName?: string;
  middleName?: string;
  monthOfBirth?: string;
  name?: string;
  password?: string;
  pincode?: number;
  profilePhoto?: string;
  restrictions?: string;
  stateCode?: string;
  subdistrictCode?: string;
  token?: string;
  townCode?: string;
  txnId: string;
  villageCode?: string;
  wardCode?: string;
  yearOfBirth?: string;
}

/** Health ID account profile. */
export interface UserDTO {
  address?: string;
  authMethods?: AuthMethod[];
  dayOfBirth?: string;
  districtCode?: string;
  districtName?: string;
  email?: string;
  firstName?: string;
  gender?: string;
  healthId?: string;
  healthIdNumber?: string;
  kycPhoto?: string;
  kycVerified?: boolean;
  lastName?: string;
  middleName?: string;
  mobile?: string;
  monthOfBirth?: string;
  name?: string;
  new?: boolean;
  pincode?: string;
  profilePhoto?: string;
  stateCode?: string;
  stateName?: string;
  subDistrictCode?: string;
  subdistrictName?: string;
  tags?: Record<string, string>;
  townCode?: string;
  townName?: string;
  villageCode?: string;
  villageName?: string;
  wardCode?: string;
  wardName?: string;
  yearOfBirth?: string;
}

/** Account creation response carrying an auth token. */
export interface CreateAccountJwtResponse {
  authMethods?: AuthMethod[];
  dayOfBirth?: string;
  districtCode?: string;
  districtName?: string;
  email?: string;
  firstName?: string;
  gender?: string;
  healthId?: string;
  healthIdNumber?: string;
  kycPhoto?: string;
  lastName?: string;
  middleName?: string;
  mobile?: string;
  monthOfBirth?: string;
  name?: string;
  new?: boolean;
  stateCode?: string;
  stateName?: string;
  tags?: Record<string, string>;
  token?: string;
  yearOfBirth?: string;
}

/** Account update payload. */
export interface UpdateAccountRequest {
  address?: string;
  dayOfBirth?: string;
  districtCode?: string;
  email?: string;
  firstName?: string;
  healthId?: string;
  lastName?: string;
  middleName?: string;
  monthOfBirth?: string;
  password?: string;
  pincode?: number;
  profilePhoto?: string;
  stateCode?: string;
  subdistrictCode?: string;
  townCode?: string;
  villageCode?: string;
  wardCode?: string;
  yearOfBirth?: string;
}

/** Password change payload. */
export interface HidChangePasswordRequestPayload {
  newPassword?: string;
  oldPassword?: string;
}

/** OTP based password change payload. */
export interface HidOtpRequestPaylaod {
  newPassword?: string;
  otp?: string;
  txnId?: string;
}

/** Health ID search by identifier. */
export interface SearchByHealthIdRequest {
  healthId?: string;
}

/** Health ID search by mobile. */
export interface SearchByMobileRequest {
  gender?: string;
  mobile?: string;
  name?: string;
  yearOfBirth?: string;
}

/** Single search hit. */
export interface SearchResponseSingle {
  authMethods?: AuthMethod[];
  healthId?: string;
  healthIdNumber?: string;
  name?: string;
  tags?: Record<string, string>;
}

/** Benefit linkage response. */
export interface HidBenefitLinkedResponsePayload {
  benefitName?: string;
  healthId?: string;
  status?: string;
}

/** Per-call options shared by every SDK method. */
export interface CallOptions {
  /** Value of the `X-Token` header. */
  token?: string;
  /** Value of the `Accept-Language` header (defaults to `en-US`). */
  acceptLanguage?: string;
  /** Value of the `Health-ID` header. */
  healthId?: string;
  /** Abort signal forwarded to the underlying fetch. */
  signal?: AbortSignal;
}

/** Constructor options for {@link HealthIdClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

/** Error thrown for non-2xx responses. */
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

const DEFAULT_BASE_URL = "https://healthidsbx.ndhm.gov.in/api";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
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
 * Typed client for the Health ID Service.
 *
 * @example
 * const client = new HealthIdClient();
 * const states = await client.getStates();
 */
export class HealthIdClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private async request<T>(
    method: string,
    path: string,
    options: CallOptions = {},
    query?: Record<string, QueryValue>,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        headers.set("Accept", "*/*");
        headers.set("Accept-Language", sanitizeHeaderValue(options.acceptLanguage ?? "en-US"));
        if (options.token !== undefined) {
          headers.set("X-Token", sanitizeHeaderValue(options.token));
        }
        if (options.healthId !== undefined) {
          headers.set("Health-ID", sanitizeHeaderValue(options.healthId));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          payload = JSON.stringify(body);
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  // --- Profile ---

  /** `POST /v1/account/aadhaar/generateOTP` */
  accountAadhaarGenerateOtp(b: AadharOtpGenerateRequestPayLoad, o: CallOptions = {}): Promise<TxnResponse> {
    return this.request<TxnResponse>("POST", "/v1/account/aadhaar/generateOTP", o, undefined, b);
  }

  /** `POST /v1/account/aadhaar/verifyOTP` */
  accountAadhaarVerifyOtp(b: VerifyAadhaarOtp, o: CallOptions = {}): Promise<boolean> {
    return this.request<boolean>("POST", "/v1/account/aadhaar/verifyOTP", o, undefined, b);
  }

  /** `GET /v1/account/benefits` */
  getBenefits(o: CallOptions = {}): Promise<UserDTO> {
    return this.request<UserDTO>("GET", "/v1/account/benefits", o);
  }

  /** `POST /v1/account/change/passwd/byAadhaar` */
  changePasswordByAadhaar(b: HidOtpRequestPaylaod, o: CallOptions = {}): Promise<string> {
    return this.request<string>("POST", "/v1/account/change/passwd/byAadhaar", o, undefined, b);
  }

  /** `POST /v1/account/change/passwd/byMobile` */
  changePasswordByMobile(b: HidOtpRequestPaylaod, o: CallOptions = {}): Promise<string> {
    return this.request<string>("POST", "/v1/account/change/passwd/byMobile", o, undefined, b);
  }

  /** `GET /v1/account/change/passwd/generateAadhaarOTP` */
  changePasswordGenerateAadhaarOtp(o: CallOptions = {}): Promise<string> {
    return this.request<string>("GET", "/v1/account/change/passwd/generateAadhaarOTP", o);
  }

  /** `GET /v1/account/change/passwd/generateMobileOTP` */
  changePasswordGenerateMobileOtp(o: CallOptions = {}): Promise<string> {
    return this.request<string>("GET", "/v1/account/change/passwd/generateMobileOTP", o);
  }

  /** `POST /v1/account/change/password` */
  changePassword(b: HidChangePasswordRequestPayload, o: CallOptions = {}): Promise<string> {
    return this.request<string>("POST", "/v1/account/change/password", o, undefined, b);
  }

  /** `GET /v1/account/getCard` */
  getCard(o: CallOptions = {}): Promise<UserDTO> {
    return this.request<UserDTO>("GET", "/v1/account/getCard", o);
  }

  /** `GET /v1/account/getPngCard` */
  getPngCard(o: CallOptions = {}): Promise<UserDTO> {
    return this.request<UserDTO>("GET", "/v1/account/getPngCard", o);
  }

  /** `GET /v1/account/getSvgCard` */
  getSvgCard(o: CallOptions = {}): Promise<UserDTO> {
    return this.request<UserDTO>("GET", "/v1/account/getSvgCard", o);
  }

  /** `DELETE /v1/account/profile` */
  deleteAccount(o: CallOptions = {}): Promise<boolean> {
    return this.request<boolean>("DELETE", "/v1/account/profile", o);
  }

  /** `GET /v1/account/profile` */
  getAccount(o: CallOptions = {}): Promise<UserDTO> {
    return this.request<UserDTO>("GET", "/v1/account/profile", o);
  }

  /** `POST /v1/account/profile` */
  updateAccount(b: UpdateAccountRequest, o: CallOptions = {}): Promise<UserDTO> {
    return this.request<UserDTO>("POST", "/v1/account/profile", o, undefined, b);
  }

  /** `GET /v1/account/qrCode` */
  getQrCode(o: CallOptions = {}): Promise<string> {
    return this.request<string>("GET", "/v1/account/qrCode", o);
  }

  /** `POST /v1/account/token` */
  validateToken(b: ValidateTokenRequest, o: CallOptions = {}): Promise<boolean> {
    return this.request<boolean>("POST", "/v1/account/token", o, undefined, b);
  }

  // --- Authentication ---

  /** `POST /v1/auth/authPassword` */
  authPassword(b: JwtRequest, o: CallOptions = {}): Promise<JwtResponse> {
    return this.request<JwtResponse>("POST", "/v1/auth/authPassword", o, undefined, b);
  }

  /** `POST /v1/auth/authWithMobile` */
  authWithMobile(b: AuthMobileOTPRequest, o: CallOptions = {}): Promise<TxnResponse> {
    return this.request<TxnResponse>("POST", "/v1/auth/authWithMobile", o, undefined, b);
  }

  /** `POST /v1/auth/authWithMobileToken` */
  authWithMobileToken(b: AuthWithMobileTxnAndUserData, o: CallOptions = {}): Promise<JwtResponse> {
    return this.request<JwtResponse>("POST", "/v1/auth/authWithMobileToken", o, undefined, b);
  }

  /** `GET /v1/auth/cert` */
  getCert(o: CallOptions = {}): Promise<string> {
    return this.request<string>("GET", "/v1/auth/cert", o);
  }

  /** `POST /v1/auth/confirmWithAadhaarBio` */
  confirmWithAadhaarBio(b: AuthAccountAadhaarBioRequest, o: CallOptions = {}): Promise<JwtResponse> {
    return this.request<JwtResponse>("POST", "/v1/auth/confirmWithAadhaarBio", o, undefined, b);
  }

  /** `POST /v1/auth/confirmWithAadhaarOtp` */
  confirmWithAadhaarOtp(b: AuthAccountAadhaarOTPRequest, o: CallOptions = {}): Promise<JwtResponse> {
    return this.request<JwtResponse>("POST", "/v1/auth/confirmWithAadhaarOtp", o, undefined, b);
  }

  /** `POST /v1/auth/confirmWithDemographics` */
  confirmWithDemographics(b: AuthAccountWithDemographicsRequest, o: CallOptions = {}): Promise<string> {
    return this.request<string>("POST", "/v1/auth/confirmWithDemographics", o, undefined, b);
  }

  /** `POST /v1/auth/confirmWithMobileOTP` */
  confirmWithMobileOtp(b: AuthAccountMobileOTPRequest, o: CallOptions = {}): Promise<JwtResponse> {
    return this.request<JwtResponse>("POST", "/v1/auth/confirmWithMobileOTP", o, undefined, b);
  }

  /** `POST /v1/auth/confirmWithPassword` */
  confirmWithPassword(b: AuthWithPasswordRequest, o: CallOptions = {}): Promise<JwtResponse> {
    return this.request<JwtResponse>("POST", "/v1/auth/confirmWithPassword", o, undefined, b);
  }

  /** `POST /v1/auth/init` */
  initiateAuth(b: AuthInitRequest, o: CallOptions = {}): Promise<TxnResponse> {
    return this.request<TxnResponse>("POST", "/v1/auth/init", o, undefined, b);
  }

  /** `POST /v1/auth/resendAuthOTP` */
  resendAuthOtp(b: ResendOTPRequest, o: CallOptions = {}): Promise<boolean> {
    return this.request<boolean>("POST", "/v1/auth/resendAuthOTP", o, undefined, b);
  }

  // --- Forgot health id/number ---

  /** `POST /v1/forgot/healthId/aadhaar` */
  forgotHealthIdByAadhaar(b: AuthAccountAadhaarOTPRequest, o: CallOptions = {}): Promise<RetrieveHealthIdPayloadResponse> {
    return this.request<RetrieveHealthIdPayloadResponse>("POST", "/v1/forgot/healthId/aadhaar", o, undefined, b);
  }

  /** `POST /v1/forgot/healthId/aadhaar/generateOtp` */
  forgotHealthIdAadhaarGenerateOtp(b: AadharOtpGenerateRequestPayLoad, o: CallOptions = {}): Promise<TxnResponse> {
    return this.request<TxnResponse>("POST", "/v1/forgot/healthId/aadhaar/generateOtp", o, undefined, b);
  }

  /** `POST /v1/forgot/healthId/mobile` */
  forgotHealthIdByMobile(b: RetriveHealthIdMobilePayLoad, o: CallOptions = {}): Promise<RetrieveHealthIdPayloadResponse> {
    return this.request<RetrieveHealthIdPayloadResponse>("POST", "/v1/forgot/healthId/mobile", o, undefined, b);
  }

  /** `POST /v1/forgot/healthId/mobile/generateOtp` */
  forgotHealthIdMobileGenerateOtp(b: GenerateMobileOTPRequest, o: CallOptions = {}): Promise<TxnResponse> {
    return this.request<TxnResponse>("POST", "/v1/forgot/healthId/mobile/generateOtp", o, undefined, b);
  }

  // --- Utility ---

  /** `GET /v1/ha/lgd/districts` */
  getDistricts(stateCode: string, o: CallOptions = {}): Promise<DistrictDTO[]> {
    return this.request<DistrictDTO[]>("GET", "/v1/ha/lgd/districts", o, { stateCode });
  }

  /** `GET /v1/ha/lgd/states` */
  getStates(o: CallOptions = {}): Promise<StatesDTO[]> {
    return this.request<StatesDTO[]>("GET", "/v1/ha/lgd/states", o);
  }

  // --- Tags ---

  /** `DELETE /v1/ha/tags` */
  deleteTag(b: TagRequest, o: CallOptions = {}): Promise<TagRequest[]> {
    return this.request<TagRequest[]>("DELETE", "/v1/ha/tags", o, undefined, b);
  }

  /** `GET /v1/ha/tags` */
  getTags(o: CallOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/ha/tags", o);
  }

  /** `POST /v1/ha/tags` */
  addTag(b: TagRequest, o: CallOptions = {}): Promise<TagRequest[]> {
    return this.request<TagRequest[]>("POST", "/v1/ha/tags", o, undefined, b);
  }

  // --- Health Facility ---

  /** `POST /v1/health/facility/authenticate` */
  authenticateHealthFacility(b: HealthFacilityAuthenticationRequest, o: CallOptions = {}): Promise<string> {
    return this.request<string>("POST", "/v1/health/facility/authenticate", o, undefined, b);
  }

  /** `POST /v1/health/facility/change/password` */
  changeHealthFacilityPassword(b: HealthFacilityChangedPasswordRequest, o: CallOptions = {}): Promise<string> {
    return this.request<string>("POST", "/v1/health/facility/change/password", o, undefined, b);
  }

  /** `POST /v1/health/facility/createHealthIdWithPreVerified` */
  createHealthIdWithPreVerified(b: CreateAccountWithPreVerifiedAadhaar, o: CallOptions = {}): Promise<CreateAccountJwtResponse> {
    return this.request<CreateAccountJwtResponse>(
      "POST",
      "/v1/health/facility/createHealthIdWithPreVerified",
      o,
      undefined,
      b
    );
  }

  /** `POST /v1/health/facility/generate/password` */
  generateHealthFacilityPassword(b: HealthFacilityPasswordRequest, o: CallOptions = {}): Promise<string> {
    return this.request<string>("POST", "/v1/health/facility/generate/password", o, undefined, b);
  }

  /** `POST /v1/health/facility/generateOtp` */
  generateHealthFacilityOtp(b: AadharOtpGenerateRequestPayLoad, o: CallOptions = {}): Promise<TxnResponse> {
    return this.request<TxnResponse>("POST", "/v1/health/facility/generateOtp", o, undefined, b);
  }

  /** `GET /v1/health/facility/getSvgCard` */
  getHealthFacilitySvgCard(o: CallOptions = {}): Promise<string> {
    return this.request<string>("GET", "/v1/health/facility/getSvgCard", o);
  }

  /** `POST /v1/health/facility/reset/password` */
  resetHealthFacilityPassword(b: HealthFacilityPasswordRequest, o: CallOptions = {}): Promise<string> {
    return this.request<string>("POST", "/v1/health/facility/reset/password", o, undefined, b);
  }

  // --- Integrated Programs ---

  /** `POST /v1/hid/benefit/aadhaar/generateOtp` */
  benefitAadhaarGenerateOtp(b: AadharOtpGenerateRequestPayLoad, o: CallOptions = {}): Promise<TxnResponse> {
    return this.request<TxnResponse>("POST", "/v1/hid/benefit/aadhaar/generateOtp", o, undefined, b);
  }

  /** `POST /v1/hid/benefit/aadhaar/verifyAadharOtp` */
  benefitAadhaarVerifyOtp(b: JsonObject, o: CallOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/hid/benefit/aadhaar/verifyAadharOtp", o, undefined, b);
  }

  /** `POST /v1/hid/benefit/aadhaar/verifyBio` */
  benefitAadhaarVerifyBio(b: JsonObject, o: CallOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/hid/benefit/aadhaar/verifyBio", o, undefined, b);
  }

  /** `POST /v1/hid/benefit/createHealthId/demo/auth` */
  benefitCreateHealthIdDemoAuth(b: JsonObject, o: CallOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/hid/benefit/createHealthId/demo/auth", o, undefined, b);
  }

  /** `POST /v1/hid/benefit/delink` */
  benefitDelink(b: JsonObject, o: CallOptions = {}): Promise<HidBenefitLinkedResponsePayload> {
    return this.request<HidBenefitLinkedResponsePayload>("POST", "/v1/hid/benefit/delink", o, undefined, b);
  }

  /** `POST /v1/hid/benefit/link` */
  benefitLink(b: JsonObject, o: CallOptions = {}): Promise<HidBenefitLinkedResponsePayload> {
    return this.request<HidBenefitLinkedResponsePayload>("POST", "/v1/hid/benefit/link", o, undefined, b);
  }

  /** `POST /v1/hid/benefit/mobile/createHealthId` */
  benefitMobileCreateHealthId(b: JsonObject, o: CallOptions = {}): Promise<TxnResponse> {
    return this.request<TxnResponse>("POST", "/v1/hid/benefit/mobile/createHealthId", o, undefined, b);
  }

  /** `POST /v1/hid/benefit/mobile/generateOtp` */
  benefitMobileGenerateOtp(b: GenerateMobileOTPRequest, o: CallOptions = {}): Promise<TxnResponse> {
    return this.request<TxnResponse>("POST", "/v1/hid/benefit/mobile/generateOtp", o, undefined, b);
  }

  /** `POST /v1/hid/benefit/notify/benefit` */
  benefitNotify(b: JsonObject, o: CallOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/hid/benefit/notify/benefit", o, undefined, b);
  }

  /** `POST /v1/hid/benefit/search/aadhaar` */
  benefitSearchAadhaar(b: AadharNumberRequestPayload, o: CallOptions = {}): Promise<JsonObject[]> {
    return this.request<JsonObject[]>("POST", "/v1/hid/benefit/search/aadhaar", o, undefined, b);
  }

  /** `POST /v1/hid/benefit/search/healthIdNumber` */
  benefitSearchHealthIdNumber(b: JsonObject, o: CallOptions = {}): Promise<JsonObject[]> {
    return this.request<JsonObject[]>("POST", "/v1/hid/benefit/search/healthIdNumber", o, undefined, b);
  }

  /** `POST /v1/hid/benefit/update/mobile` */
  benefitUpdateMobile(b: JsonObject, o: CallOptions = {}): Promise<UserDTO> {
    return this.request<UserDTO>("POST", "/v1/hid/benefit/update/mobile", o, undefined, b);
  }

  /** `POST /v1/hid/benefit/update/profile` */
  benefitUpdateProfile(b: JsonObject, o: CallOptions = {}): Promise<UserDTO> {
    return this.request<UserDTO>("POST", "/v1/hid/benefit/update/profile", o, undefined, b);
  }

  /** `POST /v1/hid/benefit/update/status` */
  benefitUpdateStatus(b: JsonObject, o: CallOptions = {}): Promise<boolean> {
    return this.request<boolean>("POST", "/v1/hid/benefit/update/status", o, undefined, b);
  }

  // --- Registration with Aadhaar ---

  /** `POST /v1/registration/aadhaar/createHealthIdWithAadhaarOtp` */
  registrationCreateHealthIdWithAadhaarOtp(b: CreateAccountWithAadhaarOtp, o: CallOptions = {}): Promise<CreateAccountJwtResponse> {
    return this.request<CreateAccountJwtResponse>(
      "POST",
      "/v1/registration/aadhaar/createHealthIdWithAadhaarOtp",
      o,
      undefined,
      b
    );
  }

  /** `POST /v1/registration/aadhaar/createHealthIdWithPreVerified` */
  registrationCreateHealthIdWithPreVerified(b: CreateAccountWithPreVerifiedAadhaar, o: CallOptions = {}): Promise<CreateAccountJwtResponse> {
    return this.request<CreateAccountJwtResponse>(
      "POST",
      "/v1/registration/aadhaar/createHealthIdWithPreVerified",
      o,
      undefined,
      b
    );
  }

  /** `POST /v1/registration/aadhaar/generateMobileOTP` */
  registrationGenerateMobileOtp(b: GenerateMobileOTPForTxnRequest, o: CallOptions = {}): Promise<TxnResponse> {
    return this.request<TxnResponse>("POST", "/v1/registration/aadhaar/generateMobileOTP", o, undefined, b);
  }

  /** `POST /v1/registration/aadhaar/generateOtp` */
  registrationGenerateOtp(b: AadharOtpGenerateRequestPayLoad, o: CallOptions = {}): Promise<TxnResponse> {
    return this.request<TxnResponse>("POST", "/v1/registration/aadhaar/generateOtp", o, undefined, b);
  }

  /** `POST /v1/registration/aadhaar/resendAadhaarOtp` */
  registrationResendAadhaarOtp(b: ResendOTPRequest, o: CallOptions = {}): Promise<CreateAccountJwtResponse> {
    return this.request<CreateAccountJwtResponse>("POST", "/v1/registration/aadhaar/resendAadhaarOtp", o, undefined, b);
  }

  /** `POST /v1/registration/aadhaar/search/aadhar` */
  registrationSearchAadhaar(b: AadharNumberRequestPayload, o: CallOptions = {}): Promise<JsonObject[]> {
    return this.request<JsonObject[]>("POST", "/v1/registration/aadhaar/search/aadhar", o, undefined, b);
  }

  /** `POST /v1/registration/aadhaar/verifyBio` */
  registrationVerifyBio(b: JsonObject, o: CallOptions = {}): Promise<TxnResponse> {
    return this.request<TxnResponse>("POST", "/v1/registration/aadhaar/verifyBio", o, undefined, b);
  }

  /** `POST /v1/registration/aadhaar/verifyMobileOTP` */
  registrationVerifyMobileOtp(b: VerifyMobileRequest, o: CallOptions = {}): Promise<TxnResponse> {
    return this.request<TxnResponse>("POST", "/v1/registration/aadhaar/verifyMobileOTP", o, undefined, b);
  }

  /** `POST /v1/registration/aadhaar/verifyOTP` */
  registrationVerifyOtp(b: VerifyAadhaarOtp, o: CallOptions = {}): Promise<TxnResponse> {
    return this.request<TxnResponse>("POST", "/v1/registration/aadhaar/verifyOTP", o, undefined, b);
  }

  // --- Registration with mobile number ---

  /** `POST /v1/registration/mobile/createHealthId` */
  mobileCreateHealthId(b: CreateAccountByVerifiedMobileRequest, o: CallOptions = {}): Promise<CreateAccountJwtResponse> {
    return this.request<CreateAccountJwtResponse>("POST", "/v1/registration/mobile/createHealthId", o, undefined, b);
  }

  /** `POST /v1/registration/mobile/generateOtp` */
  mobileGenerateOtp(b: GenerateMobileOTPRequest, o: CallOptions = {}): Promise<TxnResponse> {
    return this.request<TxnResponse>("POST", "/v1/registration/mobile/generateOtp", o, undefined, b);
  }

  /** `POST /v1/registration/mobile/resendOtp` */
  mobileResendOtp(b: ResendOTPRequest, o: CallOptions = {}): Promise<boolean> {
    return this.request<boolean>("POST", "/v1/registration/mobile/resendOtp", o, undefined, b);
  }

  /** `POST /v1/registration/mobile/verifyOtp` */
  mobileVerifyOtp(b: VerifyMobileRequest, o: CallOptions = {}): Promise<MobileVerificationToken> {
    return this.request<MobileVerificationToken>("POST", "/v1/registration/mobile/verifyOtp", o, undefined, b);
  }

  // --- Search ---

  /** `POST /v1/search/existsByHealthId` */
  existsByHealthId(b: SearchByHealthIdRequest, o: CallOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/search/existsByHealthId", o, undefined, b);
  }

  /** `POST /v1/search/searchByHealthId` */
  searchByHealthId(b: SearchByHealthIdRequest, o: CallOptions = {}): Promise<SearchResponseSingle> {
    return this.request<SearchResponseSingle>("POST", "/v1/search/searchByHealthId", o, undefined, b);
  }

  /** `POST /v1/search/searchByMobile` */
  searchByMobile(b: SearchByMobileRequest, o: CallOptions = {}): Promise<SearchResponseSingle> {
    return this.request<SearchResponseSingle>("POST", "/v1/search/searchByMobile", o, undefined, b);
  }
}

/** Convenience factory mirroring `new HealthIdClient(options)`. */
export function createClient(options: ClientOptions = {}): HealthIdClient {
  return new HealthIdClient(options);
}
