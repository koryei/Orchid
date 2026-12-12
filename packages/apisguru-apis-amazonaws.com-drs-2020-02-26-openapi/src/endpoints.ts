/**
 * Endpoint manifest of the AWS Elastic Disaster Recovery (DRS) SDK.
 *
 * Pure data: one row per OpenAPI operation. The SDK manifest and the MCP tool
 * list are both derived from this table, so endpoint parity is structural.
 */
import type { EndpointSpec } from "@factory/core/kits/apisguru-apis-amazonaws.com-drs-2020-02-26-openapi/types";

/** Every (method, path) pair exposed by this SDK, in spec order. */
export const OPERATIONS: readonly EndpointSpec[] = [
  { method: "POST", path: "/AssociateSourceNetworkStack", operationId: "AssociateSourceNetworkStack" },
  { method: "POST", path: "/CreateExtendedSourceServer", operationId: "CreateExtendedSourceServer" },
  { method: "POST", path: "/CreateLaunchConfigurationTemplate", operationId: "CreateLaunchConfigurationTemplate" },
  { method: "POST", path: "/CreateReplicationConfigurationTemplate", operationId: "CreateReplicationConfigurationTemplate" },
  { method: "POST", path: "/CreateSourceNetwork", operationId: "CreateSourceNetwork" },
  { method: "POST", path: "/DeleteJob", operationId: "DeleteJob" },
  { method: "POST", path: "/DeleteLaunchConfigurationTemplate", operationId: "DeleteLaunchConfigurationTemplate" },
  { method: "POST", path: "/DeleteRecoveryInstance", operationId: "DeleteRecoveryInstance" },
  { method: "POST", path: "/DeleteReplicationConfigurationTemplate", operationId: "DeleteReplicationConfigurationTemplate" },
  { method: "POST", path: "/DeleteSourceNetwork", operationId: "DeleteSourceNetwork" },
  { method: "POST", path: "/DeleteSourceServer", operationId: "DeleteSourceServer" },
  { method: "POST", path: "/DescribeJobLogItems", operationId: "DescribeJobLogItems" },
  { method: "POST", path: "/DescribeJobs", operationId: "DescribeJobs" },
  { method: "POST", path: "/DescribeLaunchConfigurationTemplates", operationId: "DescribeLaunchConfigurationTemplates" },
  { method: "POST", path: "/DescribeRecoveryInstances", operationId: "DescribeRecoveryInstances" },
  { method: "POST", path: "/DescribeRecoverySnapshots", operationId: "DescribeRecoverySnapshots" },
  { method: "POST", path: "/DescribeReplicationConfigurationTemplates", operationId: "DescribeReplicationConfigurationTemplates" },
  { method: "POST", path: "/DescribeSourceNetworks", operationId: "DescribeSourceNetworks" },
  { method: "POST", path: "/DescribeSourceServers", operationId: "DescribeSourceServers" },
  { method: "POST", path: "/DisconnectRecoveryInstance", operationId: "DisconnectRecoveryInstance" },
  { method: "POST", path: "/DisconnectSourceServer", operationId: "DisconnectSourceServer" },
  { method: "POST", path: "/ExportSourceNetworkCfnTemplate", operationId: "ExportSourceNetworkCfnTemplate" },
  { method: "POST", path: "/GetFailbackReplicationConfiguration", operationId: "GetFailbackReplicationConfiguration" },
  { method: "POST", path: "/GetLaunchConfiguration", operationId: "GetLaunchConfiguration" },
  { method: "POST", path: "/GetReplicationConfiguration", operationId: "GetReplicationConfiguration" },
  { method: "POST", path: "/InitializeService", operationId: "InitializeService" },
  { method: "POST", path: "/ListExtensibleSourceServers", operationId: "ListExtensibleSourceServers" },
  { method: "GET", path: "/ListStagingAccounts", operationId: "ListStagingAccounts" },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "POST", path: "/RetryDataReplication", operationId: "RetryDataReplication" },
  { method: "POST", path: "/ReverseReplication", operationId: "ReverseReplication" },
  { method: "POST", path: "/StartFailbackLaunch", operationId: "StartFailbackLaunch" },
  { method: "POST", path: "/StartRecovery", operationId: "StartRecovery" },
  { method: "POST", path: "/StartReplication", operationId: "StartReplication" },
  { method: "POST", path: "/StartSourceNetworkRecovery", operationId: "StartSourceNetworkRecovery" },
  { method: "POST", path: "/StartSourceNetworkReplication", operationId: "StartSourceNetworkReplication" },
  { method: "POST", path: "/StopFailback", operationId: "StopFailback" },
  { method: "POST", path: "/StopReplication", operationId: "StopReplication" },
  { method: "POST", path: "/StopSourceNetworkReplication", operationId: "StopSourceNetworkReplication" },
  { method: "POST", path: "/TerminateRecoveryInstances", operationId: "TerminateRecoveryInstances" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
  { method: "POST", path: "/UpdateFailbackReplicationConfiguration", operationId: "UpdateFailbackReplicationConfiguration" },
  { method: "POST", path: "/UpdateLaunchConfiguration", operationId: "UpdateLaunchConfiguration" },
  { method: "POST", path: "/UpdateLaunchConfigurationTemplate", operationId: "UpdateLaunchConfigurationTemplate" },
  { method: "POST", path: "/UpdateReplicationConfiguration", operationId: "UpdateReplicationConfiguration" },
  { method: "POST", path: "/UpdateReplicationConfigurationTemplate", operationId: "UpdateReplicationConfigurationTemplate" },
];
