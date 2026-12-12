/**
 * Zero-dependency TypeScript SDK for AWS Elastic Disaster Recovery (DRS).
 *
 * Transport, hardening and retry semantics are shared through `@factory/core`;
 * this package keeps the endpoint table (`./endpoints`) and one thin typed
 * method per operation, generated from that table. Every operation of
 * `specs/valid/apisguru-apis-amazonaws.com-drs-2020-02-26-openapi.json` is
 * exposed and listed in {@link SDK_ENDPOINTS}.
 */
import type {
  DrsClientConfig,
  EndpointSpec,
  JsonObject,
  LaunchConfiguration,
  QueryOptions,
  ReplicationConfiguration,
  ReplicationConfigurationTemplate,
  RequestOptions,
  SourceServer,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-drs-2020-02-26-openapi/types";
import type {
  AssociateSourceNetworkStackRequest,
  CreateExtendedSourceServerRequest,
  CreateLaunchConfigurationTemplateRequest,
  CreateReplicationConfigurationTemplateRequest,
  CreateSourceNetworkRequest,
  DeleteJobRequest,
  DeleteLaunchConfigurationTemplateRequest,
  DeleteReplicationConfigurationTemplateRequest,
  DeleteSourceNetworkRequest,
  DescribeJobLogItemsRequest,
  DescribeJobsRequest,
  DescribeLaunchConfigurationTemplatesRequest,
  DescribeRecoveryInstancesRequest,
  DescribeRecoverySnapshotsRequest,
  DescribeReplicationConfigurationTemplatesRequest,
  DescribeSourceNetworksRequest,
  DescribeSourceServersRequest,
  ExportSourceNetworkCfnTemplateRequest,
  ListExtensibleSourceServersRequest,
  StartFailbackLaunchRequest,
  StartRecoveryRequest,
  StartSourceNetworkRecoveryRequest,
  StartSourceNetworkReplicationRequest,
  StopSourceNetworkReplicationRequest,
  TagResourceRequest,
  TerminateRecoveryInstancesRequest,
  UpdateFailbackReplicationConfigurationRequest,
  UpdateLaunchConfigurationRequest,
  UpdateLaunchConfigurationTemplateRequest,
  UpdateReplicationConfigurationRequest,
  UpdateReplicationConfigurationTemplateRequest,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-drs-2020-02-26-openapi/requests";
import { DrsHttpClient } from "@factory/core/kits/apisguru-apis-amazonaws.com-drs-2020-02-26-openapi/client-core";
import { OPERATIONS } from "./endpoints";

export {
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  DEFAULT_TIMEOUT_MS,
  DrsApiError,
  DrsTimeoutError,
  buildRequestUrl,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-drs-2020-02-26-openapi/client-core";

export type * from "@factory/core/kits/apisguru-apis-amazonaws.com-drs-2020-02-26-openapi/types";
export type * from "@factory/core/kits/apisguru-apis-amazonaws.com-drs-2020-02-26-openapi/requests";

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS;

/** Typed surface of the DRS client, one method per OpenAPI operation. */
export interface DrsClient {
  associateSourceNetworkStack(body: AssociateSourceNetworkStackRequest, options?: RequestOptions): Promise<JsonObject>;
  createExtendedSourceServer(body: CreateExtendedSourceServerRequest, options?: RequestOptions): Promise<JsonObject>;
  createLaunchConfigurationTemplate(body: CreateLaunchConfigurationTemplateRequest, options?: RequestOptions): Promise<JsonObject>;
  createReplicationConfigurationTemplate(body: CreateReplicationConfigurationTemplateRequest, options?: RequestOptions): Promise<ReplicationConfigurationTemplate>;
  createSourceNetwork(body: CreateSourceNetworkRequest, options?: RequestOptions): Promise<JsonObject>;
  deleteJob(body: DeleteJobRequest, options?: RequestOptions): Promise<JsonObject>;
  deleteLaunchConfigurationTemplate(body: DeleteLaunchConfigurationTemplateRequest, options?: RequestOptions): Promise<JsonObject>;
  deleteRecoveryInstance(body: JsonObject, options?: RequestOptions): Promise<void>;
  deleteReplicationConfigurationTemplate(body: DeleteReplicationConfigurationTemplateRequest, options?: RequestOptions): Promise<JsonObject>;
  deleteSourceNetwork(body: DeleteSourceNetworkRequest, options?: RequestOptions): Promise<JsonObject>;
  deleteSourceServer(body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  describeJobLogItems(body: DescribeJobLogItemsRequest, query?: QueryOptions, options?: RequestOptions): Promise<JsonObject>;
  describeJobs(body?: DescribeJobsRequest, query?: QueryOptions, options?: RequestOptions): Promise<JsonObject>;
  describeLaunchConfigurationTemplates(body?: DescribeLaunchConfigurationTemplatesRequest, query?: QueryOptions, options?: RequestOptions): Promise<JsonObject>;
  describeRecoveryInstances(body?: DescribeRecoveryInstancesRequest, query?: QueryOptions, options?: RequestOptions): Promise<JsonObject>;
  describeRecoverySnapshots(body: DescribeRecoverySnapshotsRequest, query?: QueryOptions, options?: RequestOptions): Promise<JsonObject>;
  describeReplicationConfigurationTemplates(body?: DescribeReplicationConfigurationTemplatesRequest, query?: QueryOptions, options?: RequestOptions): Promise<JsonObject>;
  describeSourceNetworks(body?: DescribeSourceNetworksRequest, query?: QueryOptions, options?: RequestOptions): Promise<JsonObject>;
  describeSourceServers(body?: DescribeSourceServersRequest, query?: QueryOptions, options?: RequestOptions): Promise<JsonObject>;
  disconnectRecoveryInstance(body: JsonObject, options?: RequestOptions): Promise<void>;
  disconnectSourceServer(body: JsonObject, options?: RequestOptions): Promise<SourceServer>;
  exportSourceNetworkCfnTemplate(body: ExportSourceNetworkCfnTemplateRequest, options?: RequestOptions): Promise<JsonObject>;
  getFailbackReplicationConfiguration(body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  getLaunchConfiguration(body: JsonObject, options?: RequestOptions): Promise<LaunchConfiguration>;
  getReplicationConfiguration(body: JsonObject, options?: RequestOptions): Promise<ReplicationConfiguration>;
  initializeService(options?: RequestOptions): Promise<JsonObject>;
  listExtensibleSourceServers(body: ListExtensibleSourceServersRequest, query?: QueryOptions, options?: RequestOptions): Promise<JsonObject>;
  listStagingAccounts(query?: QueryOptions, options?: RequestOptions): Promise<JsonObject>;
  listTagsForResource(resourceArn: string, options?: RequestOptions): Promise<JsonObject>;
  tagResource(resourceArn: string, body: TagResourceRequest, options?: RequestOptions): Promise<void>;
  retryDataReplication(body: JsonObject, options?: RequestOptions): Promise<SourceServer>;
  reverseReplication(body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  startFailbackLaunch(body: StartFailbackLaunchRequest, options?: RequestOptions): Promise<JsonObject>;
  startRecovery(body: StartRecoveryRequest, options?: RequestOptions): Promise<JsonObject>;
  startReplication(body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  startSourceNetworkRecovery(body: StartSourceNetworkRecoveryRequest, options?: RequestOptions): Promise<JsonObject>;
  startSourceNetworkReplication(body: StartSourceNetworkReplicationRequest, options?: RequestOptions): Promise<JsonObject>;
  stopFailback(body: JsonObject, options?: RequestOptions): Promise<void>;
  stopReplication(body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  stopSourceNetworkReplication(body: StopSourceNetworkReplicationRequest, options?: RequestOptions): Promise<JsonObject>;
  terminateRecoveryInstances(body: TerminateRecoveryInstancesRequest, options?: RequestOptions): Promise<JsonObject>;
  untagResource(resourceArn: string, tagKeys: string[], options?: RequestOptions): Promise<void>;
  updateFailbackReplicationConfiguration(body: UpdateFailbackReplicationConfigurationRequest, options?: RequestOptions): Promise<void>;
  updateLaunchConfiguration(body: UpdateLaunchConfigurationRequest, options?: RequestOptions): Promise<LaunchConfiguration>;
  updateLaunchConfigurationTemplate(body: UpdateLaunchConfigurationTemplateRequest, options?: RequestOptions): Promise<JsonObject>;
  updateReplicationConfiguration(body: UpdateReplicationConfigurationRequest, options?: RequestOptions): Promise<ReplicationConfiguration>;
  updateReplicationConfigurationTemplate(body: UpdateReplicationConfigurationTemplateRequest, options?: RequestOptions): Promise<ReplicationConfigurationTemplate>;
}

/** Shape of the arguments one generated method accepts. */
type CallKind = "none" | "body" | "bodyQuery" | "query" | "path" | "pathBody" | "pathTags";

const QUERY_BODY_OPS: ReadonlySet<string> = new Set([
  "DescribeJobLogItems",
  "DescribeJobs",
  "DescribeLaunchConfigurationTemplates",
  "DescribeRecoveryInstances",
  "DescribeRecoverySnapshots",
  "DescribeReplicationConfigurationTemplates",
  "DescribeSourceNetworks",
  "DescribeSourceServers",
  "ListExtensibleSourceServers",
]);

const EXPLICIT_KINDS: Readonly<Record<string, CallKind>> = {
  InitializeService: "none",
  ListStagingAccounts: "query",
  ListTagsForResource: "path",
  TagResource: "pathBody",
  UntagResource: "pathTags",
};

const QUERY_FIELDS: readonly string[] = ["maxResults", "nextToken", "tagKeys"];

function callKind(operationId: string): CallKind {
  return EXPLICIT_KINDS[operationId] ?? (QUERY_BODY_OPS.has(operationId) ? "bodyQuery" : "body");
}

/** Extracts pagination and tag values from a named input record. */
export function queryOf(input: JsonObject): QueryOptions {
  const query: QueryOptions = {};
  if (typeof input.maxResults === "number" || typeof input.maxResults === "string") {
    query.maxResults = input.maxResults;
  }
  if (typeof input.nextToken === "string") {
    query.nextToken = input.nextToken;
  }
  if (Array.isArray(input.tagKeys)) {
    query.tagKeys = input.tagKeys.map((key) => String(key));
  }
  return query;
}

/** Path parameter names of an operation path, in order. */
export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const key = match[1];
    if (key !== undefined) {
      names.push(key);
    }
  }
  return names;
}

/** Request body of an operation: the input without path and query fields. */
export function bodyOf(op: EndpointSpec, input: JsonObject): JsonObject {
  const drop = new Set([...pathParamNames(op.path), ...QUERY_FIELDS]);
  const body: JsonObject = {};
  for (const [key, value] of Object.entries(input)) {
    if (!drop.has(key) && value !== undefined) {
      body[key] = value;
    }
  }
  return body;
}

/** Maps the single `{param}` of an operation path to its runtime value. */
function pathParamsOf(path: string, value: unknown): Record<string, string> {
  const params: Record<string, string> = {};
  for (const key of pathParamNames(path)) {
    params[key] = String(value);
  }
  return params;
}

/** Positional arguments for one generated method, derived from a named input. */
export function operationArgs(op: EndpointSpec, input: JsonObject): unknown[] {
  const pathValue = input[pathParamNames(op.path)[0] ?? ""];
  switch (callKind(op.operationId)) {
    case "none":
      return [];
    case "query":
      return [queryOf(input)];
    case "path":
      return [String(pathValue)];
    case "pathBody":
      return [String(pathValue), bodyOf(op, input)];
    case "pathTags":
      return [String(pathValue), Array.isArray(input.tagKeys) ? input.tagKeys : []];
    case "bodyQuery":
      return [bodyOf(op, input), queryOf(input)];
    default:
      return [bodyOf(op, input)];
  }
}

/** Runs one operation with already positional arguments. */
export function dispatchOperation(
  client: DrsHttpClient,
  op: EndpointSpec,
  args: readonly unknown[]
): Promise<unknown> {
  const [first, second, third] = args;
  switch (callKind(op.operationId)) {
    case "none":
      return client.invoke(op.operationId, op.method, op.path, undefined, first as RequestOptions | undefined);
    case "query":
      return client.invoke(
        op.operationId,
        op.method,
        op.path,
        { query: first as QueryOptions | undefined },
        second as RequestOptions | undefined
      );
    case "path":
      return client.invoke(
        op.operationId,
        op.method,
        op.path,
        { pathParams: pathParamsOf(op.path, first) },
        second as RequestOptions | undefined
      );
    case "pathBody":
      return client.invoke(
        op.operationId,
        op.method,
        op.path,
        { pathParams: pathParamsOf(op.path, first), body: second as JsonObject },
        third as RequestOptions | undefined
      );
    case "pathTags":
      return client.invoke(
        op.operationId,
        op.method,
        op.path,
        { pathParams: pathParamsOf(op.path, first), query: { tagKeys: second as string[] } },
        third as RequestOptions | undefined
      );
    case "bodyQuery":
      return client.invoke(
        op.operationId,
        op.method,
        op.path,
        { body: first as JsonObject | undefined, query: second as QueryOptions | undefined },
        third as RequestOptions | undefined
      );
    default:
      return client.invoke(
        op.operationId,
        op.method,
        op.path,
        { body: first as JsonObject | undefined },
        second as RequestOptions | undefined
      );
  }
}

/** Runs one operation from a named input record (used by the MCP server). */
export function runOperation(
  client: DrsHttpClient,
  op: EndpointSpec,
  input: JsonObject
): Promise<unknown> {
  return dispatchOperation(client, op, operationArgs(op, input));
}

/**
 * Client for AWS Elastic Disaster Recovery.
 *
 * Every method is generated from {@link OPERATIONS}; the transport lives in
 * `@factory/core` so the behavior is identical across packages.
 */
export class DrsClient extends DrsHttpClient {}

for (const op of OPERATIONS) {
  const name = op.operationId.charAt(0).toLowerCase() + op.operationId.slice(1);
  Object.defineProperty(DrsClient.prototype, name, {
    value: function (this: DrsHttpClient, ...args: unknown[]): Promise<unknown> {
      return dispatchOperation(this, op, args);
    },
    writable: true,
    configurable: true,
  });
}

/** Creates a client with the given configuration. */
export function createClient(config: DrsClientConfig = {}): DrsClient {
  return new DrsClient(config);
}
