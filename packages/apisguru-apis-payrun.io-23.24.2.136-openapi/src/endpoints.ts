/**
 * Public endpoint manifest for the PayRun.IO SDK.
 *
 * The operation table itself lives in `operations.ts` and is derived from
 * `specs/valid/apisguru-apis-payrun.io-23.24.2.136-openapi.json`.
 */
export { OPERATIONS, type OperationRow } from "./operations";

/** One OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}
