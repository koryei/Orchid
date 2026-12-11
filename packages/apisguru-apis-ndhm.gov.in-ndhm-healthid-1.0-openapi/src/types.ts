/**
 * Public types of the Health ID SDK: OpenAPI payloads, client options and
 * per-call options. Everything here is type-only, so it costs no bundle bytes.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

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
