/**
 * Typed models for the Google Play Integrity API v1.
 *
 * Mirrors the `components.schemas` of
 * `specs/valid/apisguru-apis-googleapis.com-playintegrity-v1-openapi.json`.
 */

/** Account activity levels reported by the Play Integrity API. */
export type ActivityLevel =
  | "ACTIVITY_LEVEL_UNSPECIFIED"
  | "UNEVALUATED"
  | "UNUSUAL"
  | "UNKNOWN"
  | "TYPICAL_BASIC"
  | "TYPICAL_STRONG";

/** Recent device activity levels, a signal for token farming. */
export type DeviceActivityLevel =
  | "DEVICE_ACTIVITY_LEVEL_UNSPECIFIED"
  | "UNEVALUATED"
  | "LEVEL_1"
  | "LEVEL_2"
  | "LEVEL_3"
  | "LEVEL_4";

/** Verdict describing whether the device verdicts are trustworthy. */
export type DeviceRecognitionVerdict =
  | "UNKNOWN"
  | "MEETS_BASIC_INTEGRITY"
  | "MEETS_DEVICE_INTEGRITY"
  | "MEETS_STRONG_INTEGRITY"
  | "MEETS_VIRTUAL_INTEGRITY";

/** App recognition verdicts. */
export type AppRecognitionVerdict = "UNKNOWN" | "PLAY_RECOGNIZED" | "UNRECOGNIZED_VERSION" | "UNEVALUATED";

/** App licensing verdicts. */
export type AppLicensingVerdict = "UNKNOWN" | "LICENSED" | "UNLICENSED" | "UNEVALUATED";

/** Play Protect verdicts. */
export type PlayProtectVerdict =
  | "PLAY_PROTECT_VERDICT_UNSPECIFIED"
  | "UNEVALUATED"
  | "NO_ISSUES"
  | "NO_DATA"
  | "MEDIUM_RISK"
  | "HIGH_RISK"
  | "POSSIBLE_RISK";

/** App access risk verdicts. */
export type AppAccessRiskVerdictValue = "UNKNOWN" | "UNEVALUATED" | "NOT_INSTALLED" | "INSTALLED" | "CAPTURING" | "CONTROLLING";

/** (Restricted Access) Signals about the account behind the request. */
export interface AccountActivity {
  activityLevel?: ActivityLevel;
}

/** Account licensing information for the user in scope. */
export interface AccountDetails {
  accountActivity?: AccountActivity;
  appLicensingVerdict?: AppLicensingVerdict;
}

/** Signals about other apps on the device that could access the requesting app. */
export interface AppAccessRiskVerdict {
  otherApps?: AppAccessRiskVerdictValue;
  playOrSystemApps?: AppAccessRiskVerdictValue;
}

/** Application integrity information. */
export interface AppIntegrity {
  appRecognitionVerdict?: AppRecognitionVerdict;
  certificateSha256Digest?: string[];
  packageName?: string;
  versionCode?: string;
}

/** Recent device activity, used to detect hyperactive attestation. */
export interface RecentDeviceActivity {
  deviceActivityLevel?: DeviceActivityLevel;
}

/** Device attestation information. */
export interface DeviceIntegrity {
  deviceRecognitionVerdict?: DeviceRecognitionVerdict[];
  recentDeviceActivity?: RecentDeviceActivity;
}

/** Environment details such as the Play Protect verdict. */
export interface EnvironmentDetails {
  appAccessRiskVerdict?: AppAccessRiskVerdict;
  playProtectVerdict?: PlayProtectVerdict;
}

/** Integrity request information echoed back in the payload. */
export interface RequestDetails {
  nonce?: string;
  requestHash?: string;
  requestPackageName?: string;
  timestampMillis?: string;
}

/** Additional information generated for testing responses. */
export interface TestingDetails {
  isTestingResponse?: boolean;
}

/** The decoded token payload with every integrity signal. */
export interface TokenPayloadExternal {
  accountDetails?: AccountDetails;
  appIntegrity?: AppIntegrity;
  deviceIntegrity?: DeviceIntegrity;
  environmentDetails?: EnvironmentDetails;
  requestDetails?: RequestDetails;
  testingDetails?: TestingDetails;
}

/** Request body for `POST /v1/{packageName}:decodeIntegrityToken`. */
export interface DecodeIntegrityTokenRequest {
  integrityToken?: string;
}

/** Response of `POST /v1/{packageName}:decodeIntegrityToken`. */
export interface DecodeIntegrityTokenResponse {
  tokenPayloadExternal?: TokenPayloadExternal;
}

/** Google API error envelope returned for non-2xx responses. */
export interface GoogleApiErrorBody {
  error?: {
    code?: number;
    message?: string;
    status?: string;
    details?: unknown[];
  };
}

/** Optional Google API query parameters accepted by every method. */
export interface GoogleApiQueryParams {
  /** V1 error format (`1` or `2`). */
  "$.xgafv"?: "1" | "2";
  /** OAuth access token. */
  access_token?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback name. */
  callback?: string;
  /** Partial response field selector. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauth_token?: string;
  /** Returns the response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket for the request. */
  quotaUser?: string;
  /** Legacy upload protocol. */
  uploadType?: string;
  /** Upload protocol. */
  upload_protocol?: string;
}
