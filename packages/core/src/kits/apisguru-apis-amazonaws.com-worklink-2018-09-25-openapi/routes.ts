/**
 * Endpoint table of Amazon WorkLink (2018-09-25).
 *
 * Every operation of the OpenAPI document is one row. The path of an operation
 * defaults to its operation id with a lower-cased first letter and its method
 * to POST; the exceptions carry their method and path inline.
 */

/** Shape of one entry of the SDK endpoint manifest. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const OPERATIONS =
  "AssociateDomain AssociateWebsiteAuthorizationProvider AssociateWebsiteCertificateAuthority CreateFleet DeleteFleet DescribeAuditStreamConfiguration DescribeCompanyNetworkConfiguration DescribeDevice DescribeDevicePolicyConfiguration DescribeDomain DescribeFleetMetadata DescribeIdentityProviderConfiguration DescribeWebsiteCertificateAuthority DisassociateDomain DisassociateWebsiteAuthorizationProvider DisassociateWebsiteCertificateAuthority ListDevices ListDomains ListFleets ListTagsForResource TagResource ListWebsiteAuthorizationProviders ListWebsiteCertificateAuthorities RestoreDomainAccess RevokeDomainAccess SignOutUser UntagResource UpdateAuditStreamConfiguration UpdateCompanyNetworkConfiguration UpdateDevicePolicyConfiguration UpdateDomainMetadata UpdateFleetMetadata UpdateIdentityProviderConfiguration".split(
    " "
  );

/** Operations whose path is not `/<camelCasedOperationId>` or whose method is not POST. */
const OVERRIDES: Readonly<Record<string, readonly [string, string]>> = {
  ListTagsForResource: ["GET", "/tags/{ResourceArn}"],
  TagResource: ["POST", "/tags/{ResourceArn}"],
  UntagResource: ["DELETE", "/tags/{ResourceArn}#tagKeys"],
  UpdateFleetMetadata: ["POST", "/UpdateFleetMetadata"],
};

/** Every operation as `[operationId, method, path]`, in specification order. */
export const ROUTES: ReadonlyArray<readonly [string, string, string]> = OPERATIONS.map(
  (operationId): readonly [string, string, string] => {
    const override = OVERRIDES[operationId];
    if (override !== undefined) {
      return [operationId, override[0], override[1]];
    }
    return [
      operationId,
      "POST",
      `/${operationId.charAt(0).toLowerCase()}${operationId.slice(1)}`,
    ];
  }
);

/** Every operation identifier, in specification order. */
export const OPERATION_IDS: string[] = ROUTES.map((row) => row[0]);

/** Every (method, path) pair exposed by the SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = ROUTES.map(([operationId, method, path]) => ({
  method,
  path,
  operationId,
}));

/** Operations that the upstream specification marks as deprecated. */
export const DEPRECATED_OPERATION_IDS: string[] = ROUTES.map((row) => row[0]);

const BY_OPERATION_ID = new Map(ROUTES.map((row) => [row[0], row]));

/** Looks up one operation row, refusing unknown operation ids. */
export function route(operationId: string): readonly [string, string, string] {
  const row = BY_OPERATION_ID.get(operationId);
  if (row === undefined) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return row;
}

/** `createFleet` style method name of an operation id. */
export function methodName(operationId: string): string {
  return operationId.charAt(0).toLowerCase() + operationId.slice(1);
}

/**
 * How the leading arguments of an operation map onto the request:
 * `"options"` (resource ARN, options), `"body"` (resource ARN, body, options)
 * or `"tagKeys"` (resource ARN, tag keys, options). Anything else takes
 * `(body, options)`.
 */
export const RESOURCE_OPERATIONS: Readonly<Record<string, "options" | "body" | "tagKeys">> = {
  ListTagsForResource: "options",
  TagResource: "body",
  UntagResource: "tagKeys",
};

/** Operations that echo pagination parameters into the query string. */
export const PAGED_OPERATIONS: ReadonlySet<string> = new Set([
  "ListDevices",
  "ListDomains",
  "ListFleets",
  "ListWebsiteAuthorizationProviders",
  "ListWebsiteCertificateAuthorities",
]);
