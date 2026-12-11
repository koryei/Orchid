/**
 * Public re-export of the same-origin URL builder.
 *
 * Kept as a separate module so callers that only need URL construction can
 * import it without pulling in the SDK client.
 */
export { buildSameOriginUrl } from "./security";
export type { UrlQueryValue } from "./security";
