/**
 * Data model for the Google Real-time Bidding API (v1alpha).
 *
 * Mirrors `components.schemas` of
 * `specs/valid/apisguru-apis-googleapis.com-realtimebidding-v1alpha-openapi.json`.
 */

/** Lifecycle state of a bidding function. */
export type BiddingFunctionState = "STATE_UNSPECIFIED" | "ACTIVE" | "ARCHIVED";

/** Runtime flavour of a bidding function. */
export type BiddingFunctionType =
  | "FUNCTION_TYPE_UNSPECIFIED"
  | "TURTLEDOVE_SIMULATION_BIDDING_FUNCTION"
  | "FLEDGE_BIDDING_FUNCTION";

/**
 * The bidding function executed as part of the TURTLEDOVE simulation
 * experiment bidding flow.
 */
export interface BiddingFunction {
  /** Raw JavaScript source code of the bidding function. */
  biddingFunction?: string;
  /**
   * Resource name, following the pattern
   * `bidders/{bidder_account_id}/biddingFunctions/{bidding_function_name}`.
   */
  name?: string;
  /** Output only. Current state of the bidding function. */
  state?: BiddingFunctionState;
  /** Type of the bidding function. */
  type?: BiddingFunctionType;
}

/**
 * Request payload of `biddingFunctions.activate`.
 * The API defines no fields, so only an empty object is valid.
 */
export type ActivateBiddingFunctionRequest = Record<string, never>;

/**
 * Request payload of `biddingFunctions.archive`.
 * The API defines no fields, so only an empty object is valid.
 */
export type ArchiveBiddingFunctionRequest = Record<string, never>;

/** Response of `biddingFunctions.list`. */
export interface ListBiddingFunctionsResponse {
  /** Bidding functions owned by the requested bidder. */
  biddingFunctions?: BiddingFunction[];
  /** Token to pass to `pageToken` to fetch the next page. */
  nextPageToken?: string;
}
