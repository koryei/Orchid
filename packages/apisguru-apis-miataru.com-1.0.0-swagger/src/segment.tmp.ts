/**
 * Alias module for the path helpers of the Miataru SDK.
 *
 * The canonical implementation lives in `./paths`; this module only re-exports
 * it so both `./paths` and `./segment` import specifiers resolve.
 */
export { sanitizePathSegment } from "./paths";
