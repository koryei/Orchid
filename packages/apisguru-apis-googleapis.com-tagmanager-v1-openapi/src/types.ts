/**
 * Public types of the Google Tag Manager API v1 SDK.
 *
 * Entities are free-form JSON documents, so one structural object type covers
 * every request and response payload; it is erased at build time and costs
 * zero bytes in the shipped bundle.
 */

/** Structural JSON object used for entities that carry free-form fields. */
export type JsonObject = Record<string, unknown>;

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}
