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

/** How an endpoint method maps its arguments: options only, JSON body, or query value. */
type ArgKind = 0 | 1 | 2;

const OPTIONS_ONLY: ArgKind = 0;
const JSON_BODY: ArgKind = 1;
const QUERY_VALUE: ArgKind = 2;

/** Route table: SDK method name, verb, path, operation id, argument kind. */
const ROUTES: readonly (readonly [string, string, string, string, ArgKind])[] = [
  ["accountAadhaarGenerateOtp", "POST", "/v1/account/aadhaar/generateOTP", "generatereKycAadharOTPUsingPOST", JSON_BODY],
  ["accountAadhaarVerifyOtp", "POST", "/v1/account/aadhaar/verifyOTP", "verifyAadharOTPOnlyUsingPOST_1", JSON_BODY],
  ["getBenefits", "GET", "/v1/account/benefits", "getBenefitsUsingGET", OPTIONS_ONLY],
  ["changePasswordByAadhaar", "POST", "/v1/account/change/passwd/byAadhaar", "changePasswordViaAadharUsingPOST", JSON_BODY],
  ["changePasswordByMobile", "POST", "/v1/account/change/passwd/byMobile", "changePasswordViaMobileUsingPOST", JSON_BODY],
  ["changePasswordGenerateAadhaarOtp", "GET", "/v1/account/change/passwd/generateAadhaarOTP", "generateAadharOTPUsingGET", OPTIONS_ONLY],
  ["changePasswordGenerateMobileOtp", "GET", "/v1/account/change/passwd/generateMobileOTP", "generateMobileOTPUsingGET", OPTIONS_ONLY],
  ["changePassword", "POST", "/v1/account/change/password", "changePasswordViaUsingPOST", JSON_BODY],
  ["getCard", "GET", "/v1/account/getCard", "generateCardUsingGET", OPTIONS_ONLY],
  ["getPngCard", "GET", "/v1/account/getPngCard", "generatePngCardUsingGET", OPTIONS_ONLY],
  ["getSvgCard", "GET", "/v1/account/getSvgCard", "generateSvgCardUsingGET", OPTIONS_ONLY],
  ["deleteAccount", "DELETE", "/v1/account/profile", "deleteAccountUsingDELETE", OPTIONS_ONLY],
  ["getAccount", "GET", "/v1/account/profile", "getAccountInformationUsingGET", OPTIONS_ONLY],
  ["updateAccount", "POST", "/v1/account/profile", "updateAccountInformationUsingPOST", JSON_BODY],
  ["getQrCode", "GET", "/v1/account/qrCode", "getQrCodeUsingGET", OPTIONS_ONLY],
  ["validateToken", "POST", "/v1/account/token", "validateTokenUsingPOST", JSON_BODY],
  ["authPassword", "POST", "/v1/auth/authPassword", "authenticateWithPasswordUsingPOST", JSON_BODY],
  ["authWithMobile", "POST", "/v1/auth/authWithMobile", "authenticateUserUsingPOST", JSON_BODY],
  ["authWithMobileToken", "POST", "/v1/auth/authWithMobileToken", "authWithMobileTokenUsingPOST", JSON_BODY],
  ["getCert", "GET", "/v1/auth/cert", "certUsingGET", OPTIONS_ONLY],
  ["confirmWithAadhaarBio", "POST", "/v1/auth/confirmWithAadhaarBio", "confirmWithAadhaarBioUsingPOST", JSON_BODY],
  ["confirmWithAadhaarOtp", "POST", "/v1/auth/confirmWithAadhaarOtp", "confirmWithAadhaarOtpUsingPOST", JSON_BODY],
  ["confirmWithDemographics", "POST", "/v1/auth/confirmWithDemographics", "confirmWithDemographicsUsingPOST", JSON_BODY],
  ["confirmWithMobileOtp", "POST", "/v1/auth/confirmWithMobileOTP", "confirmWithMobileUsingPOST", JSON_BODY],
  ["confirmWithPassword", "POST", "/v1/auth/confirmWithPassword", "authAccountPasswordRequestUsingPOST", JSON_BODY],
  ["initiateAuth", "POST", "/v1/auth/init", "initiateAuthUsingPOST", JSON_BODY],
  ["resendAuthOtp", "POST", "/v1/auth/resendAuthOTP", "resendAuthMobileOTPUsingPOST", JSON_BODY],
  ["forgotHealthIdByAadhaar", "POST", "/v1/forgot/healthId/aadhaar", "retrievalHealthIdByAadharUsingPOST", JSON_BODY],
  ["forgotHealthIdAadhaarGenerateOtp", "POST", "/v1/forgot/healthId/aadhaar/generateOtp", "generateAadharOTPUsingPOST_1", JSON_BODY],
  ["forgotHealthIdByMobile", "POST", "/v1/forgot/healthId/mobile", "retrievalHealthIdByMobileUsingPOST", JSON_BODY],
  ["forgotHealthIdMobileGenerateOtp", "POST", "/v1/forgot/healthId/mobile/generateOtp", "generateMobileOTPUsingPOST", JSON_BODY],
  ["getDistricts", "GET", "/v1/ha/lgd/districts", "getDistrictsInStateUsingGET", QUERY_VALUE],
  ["getStates", "GET", "/v1/ha/lgd/states", "getStatesUsingGET", OPTIONS_ONLY],
  ["deleteTag", "DELETE", "/v1/ha/tags", "deleteTagUsingDELETE", JSON_BODY],
  ["getTags", "GET", "/v1/ha/tags", "getTagsUsingGET", OPTIONS_ONLY],
  ["addTag", "POST", "/v1/ha/tags", "addTagUsingPOST", JSON_BODY],
  ["authenticateHealthFacility", "POST", "/v1/health/facility/authenticate", "authenticateHealthFacilityUsingPOST", JSON_BODY],
  ["changeHealthFacilityPassword", "POST", "/v1/health/facility/change/password", "changePasswordUsingPOST", JSON_BODY],
  ["createHealthIdWithPreVerified", "POST", "/v1/health/facility/createHealthIdWithPreVerified", "createAadhaarAccountUsingPOST_1", JSON_BODY],
  ["generateHealthFacilityPassword", "POST", "/v1/health/facility/generate/password", "generatePasswordUsingPOST", JSON_BODY],
  ["generateHealthFacilityOtp", "POST", "/v1/health/facility/generateOtp", "generateFacilityOTPUsingPOST", JSON_BODY],
  ["getHealthFacilitySvgCard", "GET", "/v1/health/facility/getSvgCard", "generateSvgCardUsingGET_1", OPTIONS_ONLY],
  ["resetHealthFacilityPassword", "POST", "/v1/health/facility/reset/password", "resetPasswordUsingPOST", JSON_BODY],
  ["benefitAadhaarGenerateOtp", "POST", "/v1/hid/benefit/aadhaar/generateOtp", "generateAadharOTPUsingPOST_2", JSON_BODY],
  ["benefitAadhaarVerifyOtp", "POST", "/v1/hid/benefit/aadhaar/verifyAadharOtp", "verifyAadharOtpUsingPOST", JSON_BODY],
  ["benefitAadhaarVerifyBio", "POST", "/v1/hid/benefit/aadhaar/verifyBio", "verifyBioUsingPOST", JSON_BODY],
  ["benefitCreateHealthIdDemoAuth", "POST", "/v1/hid/benefit/createHealthId/demo/auth", "createHealthIdByDemoAuthUsingPOST", JSON_BODY],
  ["benefitDelink", "POST", "/v1/hid/benefit/delink", "delinkHidBenefitUsingPOST", JSON_BODY],
  ["benefitLink", "POST", "/v1/hid/benefit/link", "linkHidBenefitUsingPOST", JSON_BODY],
  ["benefitMobileCreateHealthId", "POST", "/v1/hid/benefit/mobile/createHealthId", "createHealthIdByMobileUsingPOST", JSON_BODY],
  ["benefitMobileGenerateOtp", "POST", "/v1/hid/benefit/mobile/generateOtp", "generateMobileOtpUsingPOST", JSON_BODY],
  ["benefitNotify", "POST", "/v1/hid/benefit/notify/benefit", "notifyBenefitUsingPOST", JSON_BODY],
  ["benefitSearchAadhaar", "POST", "/v1/hid/benefit/search/aadhaar", "findByAadharUsingPOST", JSON_BODY],
  ["benefitSearchHealthIdNumber", "POST", "/v1/hid/benefit/search/healthIdNumber", "findByHealthIdUsingPOST", JSON_BODY],
  ["benefitUpdateMobile", "POST", "/v1/hid/benefit/update/mobile", "updateMobileInformationUsingPOST", JSON_BODY],
  ["benefitUpdateProfile", "POST", "/v1/hid/benefit/update/profile", "updateAccountInformationUsingPOST_1", JSON_BODY],
  ["benefitUpdateStatus", "POST", "/v1/hid/benefit/update/status", "updateStatusUsingPOST", JSON_BODY],
  ["registrationCreateHealthIdWithAadhaarOtp", "POST", "/v1/registration/aadhaar/createHealthIdWithAadhaarOtp", "verifyAadharOTPUsingPOST", JSON_BODY],
  ["registrationCreateHealthIdWithPreVerified", "POST", "/v1/registration/aadhaar/createHealthIdWithPreVerified", "createAadhaarAccountUsingPOST", JSON_BODY],
  ["registrationGenerateMobileOtp", "POST", "/v1/registration/aadhaar/generateMobileOTP", "generateMobileOTPForTxnUsingPOST", JSON_BODY],
  ["registrationGenerateOtp", "POST", "/v1/registration/aadhaar/generateOtp", "generateAadharOTPUsingPOST", JSON_BODY],
  ["registrationResendAadhaarOtp", "POST", "/v1/registration/aadhaar/resendAadhaarOtp", "resendAadharOTPUsingPOST", JSON_BODY],
  ["registrationSearchAadhaar", "POST", "/v1/registration/aadhaar/search/aadhar", "getHealthIdNumbersByAadharUsingPOST", JSON_BODY],
  ["registrationVerifyBio", "POST", "/v1/registration/aadhaar/verifyBio", "verifyAadharBioUsingPOST", JSON_BODY],
  ["registrationVerifyMobileOtp", "POST", "/v1/registration/aadhaar/verifyMobileOTP", "verifyMobileOTPForTxnUsingPOST", JSON_BODY],
  ["registrationVerifyOtp", "POST", "/v1/registration/aadhaar/verifyOTP", "verifyAadharOTPOnlyUsingPOST", JSON_BODY],
  ["mobileCreateHealthId", "POST", "/v1/registration/mobile/createHealthId", "verifyUserViaMobileUsingPOST", JSON_BODY],
  ["mobileGenerateOtp", "POST", "/v1/registration/mobile/generateOtp", "generateMobileOTPUsingPOST_1", JSON_BODY],
  ["mobileResendOtp", "POST", "/v1/registration/mobile/resendOtp", "resentOtpUsingPOST", JSON_BODY],
  ["mobileVerifyOtp", "POST", "/v1/registration/mobile/verifyOtp", "verifyMobileOTPUsingPOST", JSON_BODY],
  ["existsByHealthId", "POST", "/v1/search/existsByHealthId", "searchUserByUseridUsingPOST", JSON_BODY],
  ["searchByHealthId", "POST", "/v1/search/searchByHealthId", "searchUserByAccountUsingPOST", JSON_BODY],
  ["searchByMobile", "POST", "/v1/search/searchByMobile", "searchUserByMobileUsingPOST", JSON_BODY],
];

/** 100% of the operations defined in the OpenAPI document, in spec order. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([, method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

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
 * Every OpenAPI operation is exposed as a typed method; the methods are
 * installed from {@link ROUTES} so the transport plumbing exists only once.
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

  /** Shared HTTP dispatcher: headers, timeout, retry/backoff and error mapping. */
  async request<T>(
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
}

/** Typed surface of the generated endpoint methods (declarations are erased). */
export interface HealthIdClient {
  accountAadhaarGenerateOtp(b: AadharOtpGenerateRequestPayLoad, o?: CallOptions): Promise<TxnResponse>;
  accountAadhaarVerifyOtp(b: VerifyAadhaarOtp, o?: CallOptions): Promise<boolean>;
  getBenefits(o?: CallOptions): Promise<UserDTO>;
  changePasswordByAadhaar(b: HidOtpRequestPaylaod, o?: CallOptions): Promise<string>;
  changePasswordByMobile(b: HidOtpRequestPaylaod, o?: CallOptions): Promise<string>;
  changePasswordGenerateAadhaarOtp(o?: CallOptions): Promise<string>;
  changePasswordGenerateMobileOtp(o?: CallOptions): Promise<string>;
  changePassword(b: HidChangePasswordRequestPayload, o?: CallOptions): Promise<string>;
  getCard(o?: CallOptions): Promise<UserDTO>;
  getPngCard(o?: CallOptions): Promise<UserDTO>;
  getSvgCard(o?: CallOptions): Promise<UserDTO>;
  deleteAccount(o?: CallOptions): Promise<boolean>;
  getAccount(o?: CallOptions): Promise<UserDTO>;
  updateAccount(b: UpdateAccountRequest, o?: CallOptions): Promise<UserDTO>;
  getQrCode(o?: CallOptions): Promise<string>;
  validateToken(b: ValidateTokenRequest, o?: CallOptions): Promise<boolean>;
  authPassword(b: JwtRequest, o?: CallOptions): Promise<JwtResponse>;
  authWithMobile(b: AuthMobileOTPRequest, o?: CallOptions): Promise<TxnResponse>;
  authWithMobileToken(b: AuthWithMobileTxnAndUserData, o?: CallOptions): Promise<JwtResponse>;
  getCert(o?: CallOptions): Promise<string>;
  confirmWithAadhaarBio(b: AuthAccountAadhaarBioRequest, o?: CallOptions): Promise<JwtResponse>;
  confirmWithAadhaarOtp(b: AuthAccountAadhaarOTPRequest, o?: CallOptions): Promise<JwtResponse>;
  confirmWithDemographics(b: AuthAccountWithDemographicsRequest, o?: CallOptions): Promise<string>;
  confirmWithMobileOtp(b: AuthAccountMobileOTPRequest, o?: CallOptions): Promise<JwtResponse>;
  confirmWithPassword(b: AuthWithPasswordRequest, o?: CallOptions): Promise<JwtResponse>;
  initiateAuth(b: AuthInitRequest, o?: CallOptions): Promise<TxnResponse>;
  resendAuthOtp(b: ResendOTPRequest, o?: CallOptions): Promise<boolean>;
  forgotHealthIdByAadhaar(b: AuthAccountAadhaarOTPRequest, o?: CallOptions): Promise<RetrieveHealthIdPayloadResponse>;
  forgotHealthIdAadhaarGenerateOtp(b: AadharOtpGenerateRequestPayLoad, o?: CallOptions): Promise<TxnResponse>;
  forgotHealthIdByMobile(b: RetriveHealthIdMobilePayLoad, o?: CallOptions): Promise<RetrieveHealthIdPayloadResponse>;
  forgotHealthIdMobileGenerateOtp(b: GenerateMobileOTPRequest, o?: CallOptions): Promise<TxnResponse>;
  getDistricts(stateCode: string, o?: CallOptions): Promise<DistrictDTO[]>;
  getStates(o?: CallOptions): Promise<StatesDTO[]>;
  deleteTag(b: TagRequest, o?: CallOptions): Promise<TagRequest[]>;
  getTags(o?: CallOptions): Promise<JsonObject>;
  addTag(b: TagRequest, o?: CallOptions): Promise<TagRequest[]>;
  authenticateHealthFacility(b: HealthFacilityAuthenticationRequest, o?: CallOptions): Promise<string>;
  changeHealthFacilityPassword(b: HealthFacilityChangedPasswordRequest, o?: CallOptions): Promise<string>;
  createHealthIdWithPreVerified(b: CreateAccountWithPreVerifiedAadhaar, o?: CallOptions): Promise<CreateAccountJwtResponse>;
  generateHealthFacilityPassword(b: HealthFacilityPasswordRequest, o?: CallOptions): Promise<string>;
  generateHealthFacilityOtp(b: AadharOtpGenerateRequestPayLoad, o?: CallOptions): Promise<TxnResponse>;
  getHealthFacilitySvgCard(o?: CallOptions): Promise<string>;
  resetHealthFacilityPassword(b: HealthFacilityPasswordRequest, o?: CallOptions): Promise<string>;
  benefitAadhaarGenerateOtp(b: AadharOtpGenerateRequestPayLoad, o?: CallOptions): Promise<TxnResponse>;
  benefitAadhaarVerifyOtp(b: JsonObject, o?: CallOptions): Promise<JsonObject>;
  benefitAadhaarVerifyBio(b: JsonObject, o?: CallOptions): Promise<JsonObject>;
  benefitCreateHealthIdDemoAuth(b: JsonObject, o?: CallOptions): Promise<JsonObject>;
  benefitDelink(b: JsonObject, o?: CallOptions): Promise<HidBenefitLinkedResponsePayload>;
  benefitLink(b: JsonObject, o?: CallOptions): Promise<HidBenefitLinkedResponsePayload>;
  benefitMobileCreateHealthId(b: JsonObject, o?: CallOptions): Promise<TxnResponse>;
  benefitMobileGenerateOtp(b: GenerateMobileOTPRequest, o?: CallOptions): Promise<TxnResponse>;
  benefitNotify(b: JsonObject, o?: CallOptions): Promise<JsonObject>;
  benefitSearchAadhaar(b: AadharNumberRequestPayload, o?: CallOptions): Promise<JsonObject[]>;
  benefitSearchHealthIdNumber(b: JsonObject, o?: CallOptions): Promise<JsonObject[]>;
  benefitUpdateMobile(b: JsonObject, o?: CallOptions): Promise<UserDTO>;
  benefitUpdateProfile(b: JsonObject, o?: CallOptions): Promise<UserDTO>;
  benefitUpdateStatus(b: JsonObject, o?: CallOptions): Promise<boolean>;
  registrationCreateHealthIdWithAadhaarOtp(b: CreateAccountWithAadhaarOtp, o?: CallOptions): Promise<CreateAccountJwtResponse>;
  registrationCreateHealthIdWithPreVerified(b: CreateAccountWithPreVerifiedAadhaar, o?: CallOptions): Promise<CreateAccountJwtResponse>;
  registrationGenerateMobileOtp(b: GenerateMobileOTPForTxnRequest, o?: CallOptions): Promise<TxnResponse>;
  registrationGenerateOtp(b: AadharOtpGenerateRequestPayLoad, o?: CallOptions): Promise<TxnResponse>;
  registrationResendAadhaarOtp(b: ResendOTPRequest, o?: CallOptions): Promise<CreateAccountJwtResponse>;
  registrationSearchAadhaar(b: AadharNumberRequestPayload, o?: CallOptions): Promise<JsonObject[]>;
  registrationVerifyBio(b: JsonObject, o?: CallOptions): Promise<TxnResponse>;
  registrationVerifyMobileOtp(b: VerifyMobileRequest, o?: CallOptions): Promise<TxnResponse>;
  registrationVerifyOtp(b: VerifyAadhaarOtp, o?: CallOptions): Promise<TxnResponse>;
  mobileCreateHealthId(b: CreateAccountByVerifiedMobileRequest, o?: CallOptions): Promise<CreateAccountJwtResponse>;
  mobileGenerateOtp(b: GenerateMobileOTPRequest, o?: CallOptions): Promise<TxnResponse>;
  mobileResendOtp(b: ResendOTPRequest, o?: CallOptions): Promise<boolean>;
  mobileVerifyOtp(b: VerifyMobileRequest, o?: CallOptions): Promise<MobileVerificationToken>;
  existsByHealthId(b: SearchByHealthIdRequest, o?: CallOptions): Promise<JsonObject>;
  searchByHealthId(b: SearchByHealthIdRequest, o?: CallOptions): Promise<SearchResponseSingle>;
  searchByMobile(b: SearchByMobileRequest, o?: CallOptions): Promise<SearchResponseSingle>;
}

const PROTOTYPE = HealthIdClient.prototype as unknown as Record<string, unknown>;

for (const [name, method, path, , kind] of ROUTES) {
  PROTOTYPE[name] = function (this: HealthIdClient, a?: unknown, o?: CallOptions): Promise<unknown> {
    if (kind === JSON_BODY) {
      return this.request(method, path, o ?? {}, undefined, a);
    }
    if (kind === QUERY_VALUE) {
      return this.request(method, path, o ?? {}, { stateCode: a as string });
    }
    return this.request(method, path, (a as CallOptions | undefined) ?? {});
  };
}

/** Convenience factory mirroring `new HealthIdClient(options)`. */
export function createClient(options: ClientOptions = {}): HealthIdClient {
  return new HealthIdClient(options);
}
