/**
 * Wire table of every Amazon MSK operation.
 *
 * One compact row per operation (`"<METHOD> <path template>"`) drives the SDK
 * endpoint list, the generated client methods and the MCP tool surface, so the
 * whole API surface stays in sync with the OpenAPI document.
 */
import type { EndpointSpec } from "./types";

/** Wire definition of every OpenAPI operation, keyed by operation id. */
export const OPERATIONS = {
  BatchAssociateScramSecret: "POST /v1/clusters/{clusterArn}/scram-secrets",
  BatchDisassociateScramSecret: "PATCH /v1/clusters/{clusterArn}/scram-secrets",
  ListScramSecrets: "GET /v1/clusters/{clusterArn}/scram-secrets",
  CreateCluster: "POST /v1/clusters",
  ListClusters: "GET /v1/clusters",
  CreateClusterV2: "POST /api/v2/clusters",
  ListClustersV2: "GET /api/v2/clusters",
  CreateConfiguration: "POST /v1/configurations",
  ListConfigurations: "GET /v1/configurations",
  CreateVpcConnection: "POST /v1/vpc-connection",
  DeleteCluster: "DELETE /v1/clusters/{clusterArn}",
  DescribeCluster: "GET /v1/clusters/{clusterArn}",
  DeleteClusterPolicy: "DELETE /v1/clusters/{clusterArn}/policy",
  GetClusterPolicy: "GET /v1/clusters/{clusterArn}/policy",
  PutClusterPolicy: "PUT /v1/clusters/{clusterArn}/policy",
  DeleteConfiguration: "DELETE /v1/configurations/{arn}",
  DescribeConfiguration: "GET /v1/configurations/{arn}",
  UpdateConfiguration: "PUT /v1/configurations/{arn}",
  DeleteVpcConnection: "DELETE /v1/vpc-connection/{arn}",
  DescribeVpcConnection: "GET /v1/vpc-connection/{arn}",
  DescribeClusterV2: "GET /api/v2/clusters/{clusterArn}",
  DescribeClusterOperation: "GET /v1/operations/{clusterOperationArn}",
  DescribeClusterOperationV2: "GET /api/v2/operations/{clusterOperationArn}",
  DescribeConfigurationRevision: "GET /v1/configurations/{arn}/revisions/{revision}",
  GetBootstrapBrokers: "GET /v1/clusters/{clusterArn}/bootstrap-brokers",
  GetCompatibleKafkaVersions: "GET /v1/compatible-kafka-versions",
  ListClusterOperations: "GET /v1/clusters/{clusterArn}/operations",
  ListClusterOperationsV2: "GET /api/v2/clusters/{clusterArn}/operations",
  ListConfigurationRevisions: "GET /v1/configurations/{arn}/revisions",
  ListKafkaVersions: "GET /v1/kafka-versions",
  ListNodes: "GET /v1/clusters/{clusterArn}/nodes",
  ListTagsForResource: "GET /v1/tags/{resourceArn}",
  TagResource: "POST /v1/tags/{resourceArn}",
  ListClientVpcConnections: "GET /v1/clusters/{clusterArn}/client-vpc-connections",
  ListVpcConnections: "GET /v1/vpc-connections",
  RejectClientVpcConnection: "PUT /v1/clusters/{clusterArn}/client-vpc-connection",
  RebootBroker: "PUT /v1/clusters/{clusterArn}/reboot-broker",
  UntagResource: "DELETE /v1/tags/{resourceArn}#tagKeys",
  UpdateBrokerCount: "PUT /v1/clusters/{clusterArn}/nodes/count",
  UpdateBrokerType: "PUT /v1/clusters/{clusterArn}/nodes/type",
  UpdateBrokerStorage: "PUT /v1/clusters/{clusterArn}/nodes/storage",
  UpdateConnectivity: "PUT /v1/clusters/{clusterArn}/connectivity",
  UpdateClusterConfiguration: "PUT /v1/clusters/{clusterArn}/configuration",
  UpdateClusterKafkaVersion: "PUT /v1/clusters/{clusterArn}/version",
  UpdateMonitoring: "PUT /v1/clusters/{clusterArn}/monitoring",
  UpdateSecurity: "PATCH /v1/clusters/{clusterArn}/security",
  UpdateStorage: "PUT /v1/clusters/{clusterArn}/storage",
} as const;

/** Identifier of one OpenAPI operation. */
export type OperationId = keyof typeof OPERATIONS;

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = Object.keys(OPERATIONS) as OperationId[];

/** Splits a compact operation definition into its method and path template. */
export function splitDef(def: string): [string, string] {
  const at = def.indexOf(" ");
  return [def.slice(0, at), def.slice(at + 1)];
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => {
  const [method, path] = splitDef(OPERATIONS[operationId]);
  return { method, path, operationId };
});

/** Path parameter names of a route template, in wire order. */
export function pathKeys(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "").filter(Boolean);
}

/** The `#fragment` query key of a route, or an empty string when absent. */
export function fragmentKey(path: string): string {
  const hashAt = path.indexOf("#");
  return hashAt < 0 ? "" : path.slice(hashAt + 1);
}

/** Route of one operation, looked up by id. */
export function endpointOf(operationId: OperationId): EndpointSpec {
  const [method, path] = splitDef(OPERATIONS[operationId]);
  return { method, path, operationId };
}

/** Camel-case method name generated for an operation id. */
export function methodName(operationId: string): string {
  return operationId.charAt(0).toLowerCase() + operationId.slice(1);
}
