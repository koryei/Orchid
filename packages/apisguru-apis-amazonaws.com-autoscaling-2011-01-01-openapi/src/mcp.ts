/**
 * Semantic MCP server for the Amazon EC2 Auto Scaling API (2011-01-01).
 *
 * Every (METHOD, path) pair in the OpenAPI document is exposed as one MCP tool
 * with a strict Zod input schema and an executable handler wired to the
 * zero-dependency SDK client.
 */
import { z } from "zod";
import {
  AutoscalingClient,
  OPERATIONS,
  type OperationName,
  type QueryParams,
} from "./client";

/** Scalar or list-of-scalars value accepted for one AWS Query parameter. */
const paramValueSchema = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.array(z.union([z.string(), z.number(), z.boolean()])),
]);

/** Strict input shared by every Auto Scaling tool. */
export const toolInputSchema = z
  .object({
    params: z
      .record(z.string(), paramValueSchema)
      .optional()
      .describe(
        "AWS Query parameters for the action (for example AutoScalingGroupName, InstanceIds, MaxRecords, NextToken). Arrays are sent as Name.member.N."
      ),
    headers: z
      .record(z.string(), z.string())
      .optional()
      .describe("Extra HTTP headers, for example a pre-signed Authorization header."),
  })
  .strict();

/** Parsed input for one Auto Scaling tool. */
export type ToolInput = z.infer<typeof toolInputSchema>;

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operation: OperationName;
  readonly inputSchema: typeof toolInputSchema;
  readonly handler: (input: unknown, client?: AutoscalingClient) => Promise<unknown>;
}

const SUMMARIES: Record<OperationName, string> = {
  AttachInstances: "Attach EC2 instances to an Auto Scaling group.",
  AttachLoadBalancerTargetGroups: "Attach Elastic Load Balancing target groups to a group.",
  AttachLoadBalancers: "Attach Classic Load Balancers to a group.",
  AttachTrafficSources: "Attach traffic sources to a group.",
  BatchDeleteScheduledAction: "Delete one or more scheduled actions of a group.",
  BatchPutScheduledUpdateGroupAction: "Create or update one or more scheduled actions.",
  CancelInstanceRefresh: "Cancel an instance refresh or rollback that is in progress.",
  CompleteLifecycleAction: "Complete a lifecycle hook action with CONTINUE or ABANDON.",
  CreateAutoScalingGroup: "Create an Auto Scaling group with the given attributes.",
  CreateLaunchConfiguration: "Create a launch configuration.",
  CreateOrUpdateTags: "Create or update tags for an Auto Scaling group.",
  DeleteAutoScalingGroup: "Delete an Auto Scaling group.",
  DeleteLaunchConfiguration: "Delete a launch configuration.",
  DeleteLifecycleHook: "Delete a lifecycle hook.",
  DeleteNotificationConfiguration: "Delete an Amazon SNS notification configuration.",
  DeletePolicy: "Delete a scaling policy.",
  DeleteScheduledAction: "Delete a scheduled action.",
  DeleteTags: "Delete the specified tags.",
  DeleteWarmPool: "Delete the warm pool of an Auto Scaling group.",
  DescribeAccountLimits: "Describe the Auto Scaling resource quotas for the account.",
  DescribeAdjustmentTypes: "Describe the available scaling adjustment types.",
  DescribeAutoScalingGroups: "Describe the Auto Scaling groups in the account and Region.",
  DescribeAutoScalingInstances: "Describe the Auto Scaling managed instances.",
  DescribeAutoScalingNotificationTypes: "Describe the supported notification types.",
  DescribeInstanceRefreshes: "Describe the instance refreshes of a group.",
  DescribeLaunchConfigurations: "Describe the launch configurations.",
  DescribeLifecycleHookTypes: "Describe the available lifecycle hook types.",
  DescribeLifecycleHooks: "Describe the lifecycle hooks of a group.",
  DescribeLoadBalancerTargetGroups: "Describe target groups attached to a group.",
  DescribeLoadBalancers: "Describe Classic Load Balancers attached to a group.",
  DescribeMetricCollectionTypes: "Describe the available CloudWatch group metrics.",
  DescribeNotificationConfigurations: "Describe the SNS notification configurations.",
  DescribePolicies: "Describe the scaling policies in the account and Region.",
  DescribeScalingActivities: "Describe the scaling activities.",
  DescribeScalingProcessTypes: "Describe the scaling process types.",
  DescribeScheduledActions: "Describe the scheduled actions.",
  DescribeTags: "Describe tags, optionally filtered.",
  DescribeTerminationPolicyTypes: "Describe the supported termination policies.",
  DescribeTrafficSources: "Describe the traffic sources of a group.",
  DescribeWarmPool: "Describe the warm pool of a group and its instances.",
  DetachInstances: "Detach instances from an Auto Scaling group.",
  DetachLoadBalancerTargetGroups: "Detach target groups from a group.",
  DetachLoadBalancers: "Detach Classic Load Balancers from a group.",
  DetachTrafficSources: "Detach traffic sources from a group.",
  DisableMetricsCollection: "Disable group metrics collection.",
  EnableMetricsCollection: "Enable group metrics collection.",
  EnterStandby: "Move the specified instances into standby mode.",
  ExecutePolicy: "Execute a scaling policy.",
  ExitStandby: "Move the specified instances out of standby mode.",
  GetPredictiveScalingForecast: "Get forecast data for a predictive scaling policy.",
  PutLifecycleHook: "Create or update a lifecycle hook.",
  PutNotificationConfiguration: "Configure SNS notifications for a group.",
  PutScalingPolicy: "Create or update a scaling policy.",
  PutScheduledUpdateGroupAction: "Create or update a scheduled scaling action.",
  PutWarmPool: "Create or update a warm pool.",
  RecordLifecycleActionHeartbeat: "Record a heartbeat for a lifecycle action.",
  ResumeProcesses: "Resume suspended scaling processes.",
  RollbackInstanceRefresh: "Roll back an instance refresh that is in progress.",
  SetDesiredCapacity: "Set the desired capacity of a group.",
  SetInstanceHealth: "Set the health status of an instance.",
  SetInstanceProtection: "Set scale-in protection for instances.",
  StartInstanceRefresh: "Start a rolling instance refresh.",
  SuspendProcesses: "Suspend scaling processes.",
  TerminateInstanceInAutoScalingGroup:
    "Terminate an instance and optionally decrement the desired capacity.",
  UpdateAutoScalingGroup: "Update the configuration of an Auto Scaling group.",
};

let sharedClient: AutoscalingClient | null = null;

/** Lazily created default client used when a handler is given no explicit one. */
export function getSharedClient(): AutoscalingClient {
  if (sharedClient === null) {
    sharedClient = new AutoscalingClient();
  }
  return sharedClient;
}

function defineTool(operation: OperationName, method: "GET" | "POST"): McpTool {
  return {
    name: method === "POST" ? operation : `${operation}ViaGet`,
    description: `${SUMMARIES[operation]} Sends ${method} to /#Action=${operation} with Version 2011-01-01.`,
    method,
    path: `/#Action=${operation}`,
    operation,
    inputSchema: toolInputSchema,
    handler: (input: unknown, client?: AutoscalingClient): Promise<unknown> => {
      const parsed = toolInputSchema.parse(input);
      const active = client ?? getSharedClient();
      const params: QueryParams = { ...(parsed.params ?? {}) };
      return active.call(operation, params, {
        method,
        headers: parsed.headers,
      });
    },
  };
}

/** Every MCP tool exposed by this server, one per (METHOD, path) pair. */
export const MCP_TOOLS: McpTool[] = OPERATIONS.flatMap((operation) => [
  defineTool(operation, "GET"),
  defineTool(operation, "POST"),
]);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: unknown,
  client?: AutoscalingClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{
  name: string;
  description: string;
  inputSchema: typeof toolInputSchema;
}> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
