/**
 * The whole API surface as one compact table.
 *
 * Each row is an operation name; a trailing `~` marks an operation that also
 * forwards its `MaxResults` / `NextToken` body members as query parameters.
 * Everything else (paths, SDK methods, MCP tools) is derived from these rows.
 */
const ROWS = [
  "CreateHttpNamespace",
  "CreatePrivateDnsNamespace",
  "CreatePublicDnsNamespace",
  "CreateService",
  "DeleteNamespace",
  "DeleteService",
  "DeregisterInstance",
  "DiscoverInstances",
  "GetInstance",
  "GetInstancesHealthStatus~",
  "GetNamespace",
  "GetOperation",
  "GetService",
  "ListInstances~",
  "ListNamespaces~",
  "ListOperations~",
  "ListServices~",
  "ListTagsForResource",
  "RegisterInstance",
  "TagResource",
  "UntagResource",
  "UpdateHttpNamespace",
  "UpdateInstanceCustomHealthStatus",
  "UpdatePrivateDnsNamespace",
  "UpdatePublicDnsNamespace",
  "UpdateService",
] as const;

/** One parsed row of the operation table. */
export interface EndpointRow {
  readonly operationId: string;
  readonly method: string;
  readonly path: string;
  readonly paginated: boolean;
}

/** Selector prefix of every Cloud Map operation. */
export const SERVICE_TARGET_PREFIX = "Route53AutoNaming_v20170314";

/** Path of one operation, including its `X-Amz-Target` selector. */
export function operationPath(operationId: string): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
}

/** Every operation of the OpenAPI document, in specification order. */
export const ENDPOINT_ROWS: EndpointRow[] = ROWS.map((row) => {
  const paginated = row.endsWith("~");
  const operationId = paginated ? row.slice(0, -1) : row;
  return { operationId, method: "POST", path: operationPath(operationId), paginated };
});

/** Operation identifiers in specification order. */
export const OPERATION_IDS: string[] = ENDPOINT_ROWS.map((row) => row.operationId);
