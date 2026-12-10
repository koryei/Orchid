/**
 * Data types for the Vonage (Nexmo) Account API 1.0.4.
 */

/** Links related to a secret-management resource. */
export interface SecretMgmtLinks {
  self?: {
    href?: string;
  };
}

/** Metadata describing a single API secret. */
export interface SecretInfo {
  /** Secret ID. */
  id?: string;
  /** Creation date/time for this secret. */
  created_at?: string;
  _links?: SecretMgmtLinks;
}

/** Paginated envelope returned when listing API secrets. */
export interface SecretList {
  /** The single `secrets` key returns an array of API secrets. */
  _embedded?: {
    secrets?: SecretInfo[];
  };
  _links?: SecretMgmtLinks;
}

/** Payload accepted when creating a new API secret. */
export interface CreateSecretRequest {
  /**
   * The new secret: 8 to 25 characters with at least one lower case
   * character, one upper case character and one digit.
   */
  secret: string;
}

/** Current balance of the account. */
export interface AccountBalance {
  /** The balance of the account, in EUR. */
  value?: number;
  /** Whether the account has auto-reloading enabled. */
  autoReload?: boolean;
}

/** Current account configuration. */
export interface AccountSettings {
  /** The current or updated inbound message webhook URI. */
  "mo-callback-url"?: string;
  /** The current or updated delivery receipt webhook URI. */
  "dr-callback-url"?: string;
  /** The maximum number of outbound messages per second. */
  "max-outbound-request"?: number;
  /** The maximum number of inbound messages per second. */
  "max-inbound-request"?: number;
  /** The maximum number of API calls per second. */
  "max-calls-per-second"?: number;
}

/** Writable subset of {@link AccountSettings}. */
export interface AccountSettingsRequest {
  /** Default webhook URL for inbound SMS. An empty string unsets the value. */
  moCallBackUrl?: string;
  /** Webhook URL called when a delivery receipt is available. An empty string unsets the value. */
  drCallBackUrl?: string;
}

/** Payload accepted when registering an email sender. */
export interface RegisterEmailRequest {
  /** Delivery method by which the value is assigned. Always `email`. */
  provider: "email";
  /** The email address to attach to the application(s). */
  value: string;
  /** Optional name attached to this binding. */
  name?: string;
  /** Optional additional Application IDs the value is assigned to. */
  application_ids?: string[];
}

/** Result of registering an email sender. */
export interface RegisterEmailResponse {
  /** Provider identifier. */
  provider?: "email";
  /** Value given to the provider. */
  value?: string;
  /** Optional name attached to this binding. */
  name?: string;
  /** Application IDs attached to the value provided. */
  application_ids?: string[];
}

/** Payload accepted when topping up an account. */
export interface TopupRequest {
  /** Transaction reference of the transaction when the balance was added. */
  trx: string;
}

/** Generic success envelope. */
export interface SuccessResponse {
  "error-code"?: string;
  "error-code-label"?: string;
}

/** Legacy error envelope used by the balance and configuration endpoints. */
export interface ErrorCodeResponse {
  "error-code"?: string;
  "error-code-label"?: string;
}

/** RFC 7807 style error envelope used by the secret management endpoints. */
export interface ErrorResponse {
  /** URL for further information. */
  type?: string;
  /** Description of the error. */
  title?: string;
  /** More detail regarding this error. */
  detail?: string;
  /** Internal trace ID. */
  instance?: string;
  /** Parameters considered invalid, with an explanation of why. */
  invalid_parameters?: Array<{ name?: string; reason?: string }>;
}
