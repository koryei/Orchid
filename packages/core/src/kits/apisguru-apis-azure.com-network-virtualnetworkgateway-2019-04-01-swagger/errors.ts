/**
 * Patch helpers: the generic request engine of the Azure Network Management
 * SDK lives in `operations.ts`; this module only re-exports its error type.
 */
export { ApiError } from "./guards";
