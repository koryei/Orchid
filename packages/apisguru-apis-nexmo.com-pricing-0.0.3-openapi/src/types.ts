/**
 * Response shapes for the Nexmo Pricing API 0.0.3, transcribed from
 * `specs/valid/apisguru-apis-nexmo.com-pricing-0.0.3-openapi.json`.
 */

/** Service family accepted by the pricing endpoints. */
export type PricingServiceType = "sms" | "sms-transit" | "voice";

/** A single carrier network with its per-message credentials and price. */
export interface NetworkObject {
  /** Currency used for this network's price, e.g. `EUR`. */
  currency?: string;
  /** Mobile Country Code of the operator. */
  mcc?: string;
  /** Mobile Network Code of the operator. */
  mnc?: string;
  /** MCC and MNC combined into a unique operator reference. */
  networkCode?: string;
  /** Company or organisational name of the operator. */
  networkName?: string;
  /** Cost of sending a message or placing a call to this network. */
  price?: string;
  /** Network kind, `mobile` or `landline`. */
  type?: string;
}

/** Pricing for one country, including every network it contains. */
export interface CountryObject {
  /** Readable country name. */
  countryDisplayName?: string;
  /** Readable country name. */
  countryName?: string;
  /** Currency the account is billed in. */
  currency?: string;
  /** Default price applied when no network matches. */
  defaultPrice?: string;
  /** International dialing prefix. */
  dialingPrefix?: string;
  /** Networks available in this country. */
  networks?: NetworkObject[];
}

/** Response of the all-countries pricing endpoint. */
export interface PricingCountriesResponse {
  /** Number of countries retrieved, as a string in the upstream API. */
  count?: string;
  /** The retrieved countries. */
  countries?: CountryObject[];
}

/** Response of the single-country pricing endpoint. */
export interface PricingCountryResponse {
  /** Two letter ISO 3166-1 alpha-2 country code. */
  countryCode?: string;
  /** Readable country name. */
  countryDisplayName?: string;
  /** Readable country name. */
  countryName?: string;
  /** Currency the account is billed in. */
  currency?: string;
  /** Default price applied when no network matches. */
  defaultPrice?: string;
  /** International dialing prefix. */
  dialingPrefix?: string;
  /** Networks available in this country. */
  networks?: NetworkObject[];
}

/** Body returned with a 400 response. */
export interface BadRequestErrorBody {
  type?: string;
  error_title?: string;
  invalid_parameters?: {
    message?: string;
    parameter?: string;
  };
}

/** Body returned with a 401 response. */
export interface UnauthorizedErrorBody {
  code?: string;
  currency?: string;
  "error-code-label"?: string;
}
