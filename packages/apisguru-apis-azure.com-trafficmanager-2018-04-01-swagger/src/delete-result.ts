/**
 * Wire shape shared by the Azure Resource Manager delete operations exposed by
 * this SDK. The service serialises the flag under the property name `boolean`
 * (`x-ms-client-name: operationResult`), so both spellings are accepted.
 */
export interface DeleteOperationResult {
  /** The result of the operation or request, as returned on the wire. */
  readonly boolean?: boolean;
  /** The result of the operation or request, as named by the ARM client. */
  readonly operationResult?: boolean;
}
