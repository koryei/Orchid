/**
 * The operation table of the Route 53 Domains API.
 *
 * Every endpoint of the OpenAPI document is one row here; the SDK client and
 * the MCP server build their surface from this single source of truth instead
 * of repeating one method per operation by hand.
 */

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "AcceptDomainTransferFromAnotherAwsAccount",
  "AssociateDelegationSignerToDomain",
  "CancelDomainTransferToAnotherAwsAccount",
  "CheckDomainAvailability",
  "CheckDomainTransferability",
  "DeleteDomain",
  "DeleteTagsForDomain",
  "DisableDomainAutoRenew",
  "DisableDomainTransferLock",
  "DisassociateDelegationSignerFromDomain",
  "EnableDomainAutoRenew",
  "EnableDomainTransferLock",
  "GetContactReachabilityStatus",
  "GetDomainDetail",
  "GetDomainSuggestions",
  "GetOperationDetail",
  "ListDomains",
  "ListOperations",
  "ListPrices",
  "ListTagsForDomain",
  "PushDomain",
  "RegisterDomain",
  "RejectDomainTransferFromAnotherAwsAccount",
  "RenewDomain",
  "ResendContactReachabilityEmail",
  "ResendOperationAuthorization",
  "RetrieveDomainAuthCode",
  "TransferDomain",
  "TransferDomainToAnotherAwsAccount",
  "UpdateDomainContact",
  "UpdateDomainContactPrivacy",
  "UpdateDomainNameservers",
  "UpdateTagsForDomain",
  "ViewBilling",
] as const;

/** Identifier of one operation. */
export type OperationName = (typeof OPERATION_IDS)[number];

/**
 * Operations whose OpenAPI document declares the `MaxItems` and `Marker`
 * query parameters, so they travel on the URL as well as in the JSON body.
 */
export const PAGINATED: ReadonlySet<string> = new Set([
  "ListDomains",
  "ListOperations",
  "ListPrices",
  "ViewBilling",
]);

/** Lower-camel method name of an operation, for example `ListDomains` -> `listDomains`. */
export function methodName(operationId: string): string {
  return operationId.charAt(0).toLowerCase() + operationId.slice(1);
}
