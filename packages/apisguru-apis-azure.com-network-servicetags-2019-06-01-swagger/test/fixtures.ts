/** Shared path constants for the Azure Service Tags test suite. */

/** Path template exactly as declared in the OpenAPI document. */
export const SERVICE_TAGS_TEMPLATE =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/serviceTags";

/** Concrete path produced by resolving the template with sub1/westcentralus. */
export const SERVICE_TAGS_PATH =
  "/subscriptions/sub1/providers/Microsoft.Network/locations/westcentralus/serviceTags";
