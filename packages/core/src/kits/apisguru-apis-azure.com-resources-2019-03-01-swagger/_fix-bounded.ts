/**
 * Compatibility alias: the Zod field builders now live in ./schema.
 *
 * Kept as a re-export so an existing import path keeps resolving.
 */
export { boundedString, jsonObjectSchema, pathParamSchema } from "./schema";
