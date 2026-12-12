/**
 * Error types of the Azure Virtual Network Gateway SDK.
 *
 * They are declared once in `./security` (next to the guards that raise them)
 * and re-exported here so consumers can import errors on their own.
 */
export { ApiError, UnsafeInputError } from "./security";
