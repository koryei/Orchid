/**
 * Wire types for the HubSpot Events Send Event Completions API (v3).
 *
 * These mirror `components.schemas` of the published OpenAPI document.
 */

/** Map of property internal name to property value. */
export type EventProperties = Record<string, string>;

/** Body of `POST /events/v3/send` (`BehavioralEventHttpCompletionRequest`). */
export interface BehavioralEventHttpCompletionRequest {
  /** Email of the visitor. */
  email?: string;
  /** Internal name of the event-type to trigger. */
  eventName: string;
  /** The object id that this event occurred on (contact id or visitor id). */
  objectId?: string;
  /** ISO-8601 timestamp of the event; the current time is used when omitted. */
  occurredAt?: string;
  /** Map of properties in the format `property internal name` - `property value`. */
  properties?: EventProperties;
  /** User token. */
  utk?: string;
  /** Unique identifier of the event occurrence. */
  uuid?: string;
}

/** A single detail entry of an {@link ErrorResponse}. */
export interface ErrorDetail {
  /** The status code associated with the error detail. */
  code?: string;
  /** Context about the error condition. */
  context?: Record<string, string[]>;
  /** The name of the field or parameter in which the error was found. */
  in?: string;
  /** A human readable message describing the error. */
  message: string;
  /** A specific category that contains more specific detail about the error. */
  subCategory?: string;
}

/** Error envelope returned for every non-2xx response. */
export interface ErrorResponse {
  /** The error category. */
  category: string;
  /** Context about the error condition. */
  context?: Record<string, string[]>;
  /** A unique identifier for the request. */
  correlationId: string;
  /** Further information about the error. */
  errors?: ErrorDetail[];
  /** A map of link names to associated URIs. */
  links?: Record<string, string>;
  /** A human readable message describing the error. */
  message: string;
  /** A specific category that contains more specific detail about the error. */
  subCategory?: string;
}
