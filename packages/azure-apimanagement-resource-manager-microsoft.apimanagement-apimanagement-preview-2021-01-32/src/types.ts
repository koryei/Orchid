/**
 * Request and response models for the Azure API Management quota counter API
 * (`2021-01-01-preview`).
 *
 * The upstream OpenAPI document references external definition files, so the
 * shapes below are transcribed from the published `QuotaCounterCollection`,
 * `QuotaCounterContract`, `QuotaCounterValueContractProperties` and
 * `QuotaCounterValueUpdateContract` definitions.
 */

/** A single quota counter period value. */
export interface QuotaCounterValueContractProperties {
  /** Number of calls made in the period. */
  callsCount?: number;
  /** Kilo-bytes bandwidth consumed in the period. */
  kbTransferred?: number;
}

/** One quota counter period keyed by its period identifier. */
export interface QuotaCounterContract {
  /** Identifier of the quota counter key. */
  counterKey?: string;
  /** Start of the quota period (ISO-8601). */
  periodKey?: string;
  /** Start timestamp of the quota period (ISO-8601). */
  periodStartTime?: string;
  /** End timestamp of the quota period (ISO-8601). */
  periodEndTime?: string;
  /** Aggregated counter values for the period. */
  value?: QuotaCounterValueContractProperties;
}

/** Paged collection of quota counter contracts. */
export interface QuotaCounterCollection {
  /** The quota counter contracts of the current page. */
  value?: QuotaCounterContract[];
  /** Total number of quota counter contracts across all pages. */
  count?: number;
  /** Continuation token for the next page, when present. */
  nextLink?: string;
}

/** Body of a quota counter update request. */
export interface QuotaCounterValueUpdateContract {
  /** Properties to apply to the counter. */
  properties?: QuotaCounterValueContractProperties;
}

/** Azure resource-management error envelope. */
export interface ErrorResponse {
  /** Machine-readable error code. */
  code?: string;
  /** Human-readable error message. */
  message?: string;
}
