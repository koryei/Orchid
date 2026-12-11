import { z } from "zod";
import {
  ApiError,
  EcsClient,
  OPERATION_IDS,
  type ClientOptions,
  type OperationId,
  type QueryValue,
} from "./client";
import { redactError, withinPayloadLimits } from "./security";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** A tool listing entry returned by {@link McpServer.listTools}. */
export interface McpToolListing {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Amazon ECS API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolListing[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-ecs-2014-11-13-openapi";
const SERVER_VERSION = "2014-11-13";
const TARGET_PREFIX = "AmazonEC2ContainerServiceV20141113";

function targetPath(operationId: string): string {
  return `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`;
}

// ---------------------------------------------------------------------------
// Reusable schema fragments
// ---------------------------------------------------------------------------

/**
 * Free-form nested object. Bounded so hostile deep-nesting or oversized
 * payloads are rejected before they reach a handler (denial-of-service guard).
 */
const nested = z
  .record(z.unknown())
  .refine(withinPayloadLimits, "Nested payload exceeds depth, size or key limits");

const name = z.string().min(1).max(255).describe("Resource name");
const arn = z.string().min(1).max(2048).describe("Amazon Resource Name");
const id = z.string().min(1).max(2048).describe("Resource identifier or ARN");
const stringList = z.array(z.string().min(1).max(2048)).describe("List of strings");
const tags = z
  .array(z.object({ key: z.string().max(128).optional(), value: z.string().max(256).optional() }).strict())
  .max(50)
  .describe("Metadata tags applied to the resource");
const tagKeys = z.array(z.string().min(1).max(128)).min(1).describe("Tag keys to remove");
const pagination = {
  maxResults: z.number().int().min(1).max(100).optional().describe("Pagination limit"),
  nextToken: z.string().min(1).max(1024).optional().describe("Pagination token"),
};
const clusterField = {
  cluster: z
    .string()
    .min(1)
    .max(2048)
    .optional()
    .describe("Short name or full ARN of the cluster (default cluster if omitted)"),
};
const launchType = z
  .enum(["EC2", "FARGATE", "EXTERNAL", "MANAGED_INSTANCES"])
  .optional()
  .describe("Infrastructure the tasks run on");
const includeList = z
  .array(z.string().min(1).max(64))
  .max(32)
  .optional()
  .describe("Fields to include in the response");
const boolean = z.boolean();

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "{}" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

/** Error envelope whose text never carries credential material. */
function errorResult(error: unknown): McpToolResult {
  const safe = redactError(error);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe.message}` : safe.message }],
    isError: true,
  };
}

/** maxResults/nextToken travel both in the JSON body and the query string. */
function paginationQuery(input: unknown): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  if (typeof input !== "object" || input === null) {
    return query;
  }
  const record = input as Readonly<Record<string, unknown>>;
  for (const key of ["maxResults", "nextToken"]) {
    const value = record[key];
    if (typeof value === "string" || typeof value === "number") {
      query[key] = value;
    }
  }
  return query;
}

// ---------------------------------------------------------------------------
// Tool catalogue
// ---------------------------------------------------------------------------

/**
 * Build the semantic MCP tool catalogue bound to a specific SDK client.
 *
 * Exactly one tool is produced per OpenAPI operation, so the catalogue covers
 * 100% of the endpoints declared in {@link OPERATION_IDS}.
 */
export function createMcpTools(client: EcsClient): readonly McpTool[] {
  function build<Schema extends z.ZodTypeAny>(
    operationId: OperationId,
    toolName: string,
    description: string,
    schema: Schema
  ): McpTool {
    return {
      name: toolName,
      description,
      method: "POST",
      path: targetPath(operationId),
      operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(
            new Error(
              parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")
            )
          );
        }
        try {
          const data: unknown = parsed.data;
          return textResult(await client.request(operationId, data, {}, paginationQuery(data)));
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  }

  return [
    build(
      "CreateCapacityProvider",
      "create_capacity_provider",
      "Create a capacity provider backed by an Auto Scaling group.",
      z
        .object({
          name,
          autoScalingGroupProvider: nested.describe("Auto Scaling group settings"),
          tags: tags.optional(),
        })
        .strict()
    ),
    build(
      "CreateCluster",
      "create_cluster",
      "Create a new Amazon ECS cluster.",
      z
        .object({
          clusterName: name.optional(),
          tags: tags.optional(),
          settings: nested.optional().describe("Cluster settings such as container insights"),
          configuration: nested.optional().describe("Execute-command configuration"),
          capacityProviders: stringList.optional(),
          defaultCapacityProviderStrategy: nested.optional(),
          serviceConnectDefaults: nested.optional(),
        })
        .strict()
    ),
    build(
      "CreateService",
      "create_service",
      "Run and maintain a desired number of tasks from a task definition.",
      z
        .object({
          ...clusterField,
          serviceName: name,
          taskDefinition: id.optional(),
          loadBalancers: nested.optional(),
          serviceRegistries: nested.optional(),
          desiredCount: z.number().int().min(0).optional(),
          clientToken: z.string().min(1).max(32).optional(),
          launchType,
          capacityProviderStrategy: nested.optional(),
          platformVersion: z.string().min(1).max(64).optional(),
          role: arn.optional(),
          deploymentConfiguration: nested.optional(),
          placementConstraints: nested.optional(),
          placementStrategy: nested.optional(),
          networkConfiguration: nested.optional(),
          healthCheckGracePeriodSeconds: z.number().int().min(0).optional(),
          schedulingStrategy: z.enum(["REPLICA", "DAEMON"]).optional(),
          deploymentController: nested.optional(),
          tags: tags.optional(),
          enableECSManagedTags: boolean.optional(),
          propagateTags: z.enum(["TASK_DEFINITION", "SERVICE", "NONE"]).optional(),
          enableExecuteCommand: boolean.optional(),
          serviceConnectConfiguration: nested.optional(),
        })
        .strict()
    ),
    build(
      "CreateTaskSet",
      "create_task_set",
      "Create a task set in a service that uses an external deployment controller.",
      z
        .object({
          service: id,
          cluster: id,
          externalId: z.string().min(1).max(64).optional(),
          taskDefinition: id,
          networkConfiguration: nested.optional(),
          loadBalancers: nested.optional(),
          serviceRegistries: nested.optional(),
          launchType,
          capacityProviderStrategy: nested.optional(),
          platformVersion: z.string().min(1).max(64).optional(),
          scale: nested.optional(),
          clientToken: z.string().min(1).max(32).optional(),
          tags: tags.optional(),
        })
        .strict()
    ),
    build(
      "DeleteAccountSetting",
      "delete_account_setting",
      "Disable an account setting for a principal.",
      z.object({ name: z.string().min(1).max(64), principalArn: arn.optional() }).strict()
    ),
    build(
      "DeleteAttributes",
      "delete_attributes",
      "Delete custom attributes from an ECS resource.",
      z
        .object({
          ...clusterField,
          attributes: z.array(nested).min(1).max(10).describe("Attributes to delete"),
        })
        .strict()
    ),
    build(
      "DeleteCapacityProvider",
      "delete_capacity_provider",
      "Delete a capacity provider.",
      z.object({ capacityProvider: id }).strict()
    ),
    build(
      "DeleteCluster",
      "delete_cluster",
      "Delete a cluster and mark it INACTIVE.",
      z.object({ cluster: id }).strict()
    ),
    build(
      "DeleteService",
      "delete_service",
      "Delete a service from a cluster.",
      z.object({ ...clusterField, service: id, force: boolean.optional() }).strict()
    ),
    build(
      "DeleteTaskDefinitions",
      "delete_task_definitions",
      "Delete one or more deregistered task definitions.",
      z.object({ taskDefinitions: stringList.min(1) }).strict()
    ),
    build(
      "DeleteTaskSet",
      "delete_task_set",
      "Delete a task set from a service.",
      z.object({ cluster: id, service: id, taskSet: id, force: boolean.optional() }).strict()
    ),
    build(
      "DeregisterContainerInstance",
      "deregister_container_instance",
      "Deregister a container instance from a cluster.",
      z
        .object({ ...clusterField, containerInstance: id, force: boolean.optional() })
        .strict()
    ),
    build(
      "DeregisterTaskDefinition",
      "deregister_task_definition",
      "Deregister a task definition revision.",
      z.object({ taskDefinition: id }).strict()
    ),
    build(
      "DescribeCapacityProviders",
      "describe_capacity_providers",
      "Describe one or more capacity providers.",
      z
        .object({
          capacityProviders: stringList.optional(),
          include: stringList.optional(),
          maxResults: pagination.maxResults,
          nextToken: pagination.nextToken,
        })
        .strict()
    ),
    build(
      "DescribeClusters",
      "describe_clusters",
      "Describe one or more clusters.",
      z.object({ clusters: stringList.optional(), include: includeList }).strict()
    ),
    build(
      "DescribeContainerInstances",
      "describe_container_instances",
      "Describe one or more container instances.",
      z
        .object({
          ...clusterField,
          containerInstances: stringList.min(1),
          include: includeList,
        })
        .strict()
    ),
    build(
      "DescribeServices",
      "describe_services",
      "Describe services running in a cluster.",
      z.object({ ...clusterField, services: stringList.min(1), include: includeList }).strict()
    ),
    build(
      "DescribeTaskDefinition",
      "describe_task_definition",
      "Describe a task definition by family and revision or ARN.",
      z.object({ taskDefinition: id, include: includeList }).strict()
    ),
    build(
      "DescribeTaskSets",
      "describe_task_sets",
      "Describe the task sets of a service.",
      z
        .object({
          cluster: id,
          service: id,
          taskSets: stringList.optional(),
          include: includeList,
        })
        .strict()
    ),
    build(
      "DescribeTasks",
      "describe_tasks",
      "Describe one or more tasks.",
      z.object({ ...clusterField, tasks: stringList.min(1), include: includeList }).strict()
    ),
    build(
      "DiscoverPollEndpoint",
      "discover_poll_endpoint",
      "Return the endpoint the ECS agent polls for updates.",
      z.object({ ...clusterField, containerInstance: id.optional() }).strict()
    ),
    build(
      "ExecuteCommand",
      "execute_command",
      "Run a command remotely on a container within a task.",
      z
        .object({
          ...clusterField,
          container: name.optional(),
          command: z.string().min(1).max(8192),
          interactive: boolean,
          task: id,
        })
        .strict()
    ),
    build(
      "GetTaskProtection",
      "get_task_protection",
      "Retrieve the scale-in protection status of tasks.",
      z.object({ cluster: id, tasks: stringList.optional() }).strict()
    ),
    build(
      "ListAccountSettings",
      "list_account_settings",
      "List the account settings for a principal.",
      z
        .object({
          name: z.string().min(1).max(64).optional(),
          value: z.string().min(1).max(512).optional(),
          principalArn: arn.optional(),
          effectiveSettings: boolean.optional(),
          nextToken: pagination.nextToken,
          maxResults: pagination.maxResults,
        })
        .strict()
    ),
    build(
      "ListAttributes",
      "list_attributes",
      "List the attributes of ECS resources of a given target type.",
      z
        .object({
          ...clusterField,
          targetType: z.enum(["container-instance"]),
          attributeName: z.string().min(1).max(128).optional(),
          attributeValue: z.string().min(1).max(256).optional(),
          nextToken: pagination.nextToken,
          maxResults: pagination.maxResults,
        })
        .strict()
    ),
    build(
      "ListClusters",
      "list_clusters",
      "List the clusters registered to the account.",
      z.object({ nextToken: pagination.nextToken, maxResults: pagination.maxResults }).strict()
    ),
    build(
      "ListContainerInstances",
      "list_container_instances",
      "List the container instances of a cluster.",
      z
        .object({
          ...clusterField,
          filter: z.string().min(1).max(256).optional(),
          nextToken: pagination.nextToken,
          maxResults: pagination.maxResults,
          status: z.enum(["ACTIVE", "DRAINING", "REGISTERING", "DEREGISTERING", "REGISTRATION_FAILED"]).optional(),
        })
        .strict()
    ),
    build(
      "ListServices",
      "list_services",
      "List the services of a cluster.",
      z
        .object({
          ...clusterField,
          nextToken: pagination.nextToken,
          maxResults: pagination.maxResults,
          launchType,
          schedulingStrategy: z.enum(["REPLICA", "DAEMON"]).optional(),
        })
        .strict()
    ),
    build(
      "ListServicesByNamespace",
      "list_services_by_namespace",
      "List the services associated with a Cloud Map namespace.",
      z
        .object({
          namespace: id,
          nextToken: pagination.nextToken,
          maxResults: pagination.maxResults,
        })
        .strict()
    ),
    build(
      "ListTagsForResource",
      "list_tags_for_resource",
      "List the tags of an ECS resource.",
      z.object({ resourceArn: arn }).strict()
    ),
    build(
      "ListTaskDefinitionFamilies",
      "list_task_definition_families",
      "List the task definition families registered to the account.",
      z
        .object({
          familyPrefix: z.string().min(1).max(255).optional(),
          status: z.enum(["ACTIVE", "INACTIVE", "ALL"]).optional(),
          nextToken: pagination.nextToken,
          maxResults: pagination.maxResults,
        })
        .strict()
    ),
    build(
      "ListTaskDefinitions",
      "list_task_definitions",
      "List the task definitions registered to the account.",
      z
        .object({
          familyPrefix: z.string().min(1).max(255).optional(),
          status: z.enum(["ACTIVE", "INACTIVE", "DELETE_IN_PROGRESS"]).optional(),
          sort: z.enum(["ASC", "DESC"]).optional(),
          nextToken: pagination.nextToken,
          maxResults: pagination.maxResults,
        })
        .strict()
    ),
    build(
      "ListTasks",
      "list_tasks",
      "List the tasks running on a cluster, optionally filtered.",
      z
        .object({
          ...clusterField,
          containerInstance: id.optional(),
          family: z.string().min(1).max(255).optional(),
          nextToken: pagination.nextToken,
          maxResults: pagination.maxResults,
          startedBy: z.string().min(1).max(128).optional(),
          serviceName: z.string().min(1).max(255).optional(),
          desiredStatus: z.enum(["RUNNING", "PENDING", "STOPPED"]).optional(),
          launchType,
        })
        .strict()
    ),
    build(
      "PutAccountSetting",
      "put_account_setting",
      "Modify an account setting for a principal.",
      z
        .object({ name: z.string().min(1).max(64), value: z.string().min(1).max(512), principalArn: arn.optional() })
        .strict()
    ),
    build(
      "PutAccountSettingDefault",
      "put_account_setting_default",
      "Modify the default account setting for all principals.",
      z.object({ name: z.string().min(1).max(64), value: z.string().min(1).max(512) }).strict()
    ),
    build(
      "PutAttributes",
      "put_attributes",
      "Create or update attributes on an ECS resource.",
      z
        .object({
          ...clusterField,
          attributes: z.array(nested).min(1).max(10).describe("Attributes to apply"),
        })
        .strict()
    ),
    build(
      "PutClusterCapacityProviders",
      "put_cluster_capacity_providers",
      "Set the capacity providers and default strategy of a cluster.",
      z
        .object({
          cluster: id,
          capacityProviders: stringList,
          defaultCapacityProviderStrategy: nested,
        })
        .strict()
    ),
    build(
      "RegisterContainerInstance",
      "register_container_instance",
      "Register an EC2 instance as a container instance in a cluster.",
      z
        .object({
          ...clusterField,
          instanceIdentityDocument: z.string().min(1).max(16384).optional(),
          instanceIdentityDocumentSignature: z.string().min(1).max(2048).optional(),
          totalResources: nested.optional(),
          versionInfo: nested.optional(),
          containerInstanceArn: id.optional(),
          attributes: z.array(nested).optional(),
          platformDevices: z.array(nested).optional(),
          tags: tags.optional(),
        })
        .strict()
    ),
    build(
      "RegisterTaskDefinition",
      "register_task_definition",
      "Register a new task definition revision.",
      z
        .object({
          family: z.string().min(1).max(255),
          taskRoleArn: arn.optional(),
          executionRoleArn: arn.optional(),
          networkMode: z.enum(["bridge", "host", "awsvpc", "none"]).optional(),
          containerDefinitions: z.array(nested).min(1),
          volumes: z.array(nested).optional(),
          placementConstraints: nested.optional(),
          requiresCompatibilities: stringList.optional(),
          cpu: z.string().min(1).max(32).optional(),
          memory: z.string().min(1).max(32).optional(),
          tags: tags.optional(),
          pidMode: z.enum(["host", "task"]).optional(),
          ipcMode: z.enum(["host", "task", "none"]).optional(),
          proxyConfiguration: nested.optional(),
          inferenceAccelerators: z.array(nested).optional(),
          ephemeralStorage: nested.optional(),
          runtimePlatform: nested.optional(),
        })
        .strict()
    ),
    build(
      "RunTask",
      "run_task",
      "Start a new task using the specified task definition.",
      z
        .object({
          ...clusterField,
          taskDefinition: id,
          overrides: nested.optional(),
          count: z.number().int().min(1).optional(),
          startedBy: z.string().min(1).max(128).optional(),
          group: z.string().min(1).max(255).optional(),
          launchType,
          capacityProviderStrategy: nested.optional(),
          platformVersion: z.string().min(1).max(64).optional(),
          enableECSManagedTags: boolean.optional(),
          enableExecuteCommand: boolean.optional(),
          networkConfiguration: nested.optional(),
          placementConstraints: nested.optional(),
          placementStrategy: nested.optional(),
          propagateTags: z.enum(["TASK_DEFINITION", "SERVICE", "NONE"]).optional(),
          referenceId: z.string().min(1).max(64).optional(),
          tags: tags.optional(),
        })
        .strict()
    ),
    build(
      "StartTask",
      "start_task",
      "Start a task on specific container instances.",
      z
        .object({
          ...clusterField,
          taskDefinition: id,
          containerInstances: stringList.min(1),
          overrides: nested.optional(),
          startedBy: z.string().min(1).max(128).optional(),
          group: z.string().min(1).max(255).optional(),
          networkConfiguration: nested.optional(),
          enableECSManagedTags: boolean.optional(),
          propagateTags: z.enum(["TASK_DEFINITION", "SERVICE", "NONE"]).optional(),
          referenceId: z.string().min(1).max(64).optional(),
          tags: tags.optional(),
          enableExecuteCommand: boolean.optional(),
        })
        .strict()
    ),
    build(
      "StopTask",
      "stop_task",
      "Stop a running task.",
      z.object({ ...clusterField, task: id, reason: z.string().min(1).max(1024).optional() }).strict()
    ),
    build(
      "SubmitAttachmentStateChanges",
      "submit_attachment_state_changes",
      "Acknowledge that an attachment changed states (agent only).",
      z.object({ ...clusterField, attachments: z.array(nested).min(1) }).strict()
    ),
    build(
      "SubmitContainerStateChange",
      "submit_container_state_change",
      "Acknowledge that a container changed states (agent only).",
      z
        .object({
          ...clusterField,
          task: id.optional(),
          containerName: z.string().min(1).max(255).optional(),
          runtimeId: z.string().min(1).max(255).optional(),
          status: z.string().min(1).max(64).optional(),
          exitCode: z.number().int().optional(),
          reason: z.string().min(1).max(1024).optional(),
          networkBindings: z.array(nested).optional(),
        })
        .strict()
    ),
    build(
      "SubmitTaskStateChange",
      "submit_task_state_change",
      "Acknowledge that a task changed states (agent only).",
      z
        .object({
          ...clusterField,
          task: id.optional(),
          status: z.string().min(1).max(64).optional(),
          reason: z.string().min(1).max(1024).optional(),
          containers: z.array(nested).optional(),
          attachments: z.array(nested).optional(),
          managedAgents: z.array(nested).optional(),
          pullStartedAt: z.string().min(1).max(64).optional(),
          pullStoppedAt: z.string().min(1).max(64).optional(),
          executionStoppedAt: z.string().min(1).max(64).optional(),
        })
        .strict()
    ),
    build(
      "TagResource",
      "tag_resource",
      "Associate tags with an ECS resource.",
      z.object({ resourceArn: arn, tags: tags.min(1) }).strict()
    ),
    build(
      "UntagResource",
      "untag_resource",
      "Delete tags from an ECS resource.",
      z.object({ resourceArn: arn, tagKeys }).strict()
    ),
    build(
      "UpdateCapacityProvider",
      "update_capacity_provider",
      "Modify the parameters of a capacity provider.",
      z.object({ name, autoScalingGroupProvider: nested.optional() }).strict()
    ),
    build(
      "UpdateCluster",
      "update_cluster",
      "Update the settings and configuration of a cluster.",
      z
        .object({
          cluster: id,
          settings: nested.optional(),
          configuration: nested.optional(),
        })
        .strict()
    ),
    build(
      "UpdateClusterSettings",
      "update_cluster_settings",
      "Modify the settings of a cluster.",
      z.object({ cluster: id, settings: z.array(nested).min(1) }).strict()
    ),
    build(
      "UpdateContainerAgent",
      "update_container_agent",
      "Update the ECS container agent on a container instance.",
      z.object({ ...clusterField, containerInstance: id }).strict()
    ),
    build(
      "UpdateContainerInstancesState",
      "update_container_instances_state",
      "Change the status of container instances (ACTIVE or DRAINING).",
      z
        .object({
          ...clusterField,
          containerInstances: stringList.min(1),
          status: z.enum(["ACTIVE", "DRAINING"]),
        })
        .strict()
    ),
    build(
      "UpdateService",
      "update_service",
      "Modify the parameters of a service.",
      z
        .object({
          ...clusterField,
          service: id,
          desiredCount: z.number().int().min(0).optional(),
          taskDefinition: id.optional(),
          capacityProviderStrategy: nested.optional(),
          deploymentConfiguration: nested.optional(),
          availabilityZoneRebalancing: z.enum(["ENABLED", "DISABLED"]).optional(),
          networkConfiguration: nested.optional(),
          placementConstraints: nested.optional(),
          placementStrategy: nested.optional(),
          platformVersion: z.string().min(1).max(64).optional(),
          forceNewDeployment: boolean.optional(),
          healthCheckGracePeriodSeconds: z.number().int().min(0).optional(),
          enableExecuteCommand: boolean.optional(),
          enableECSManagedTags: boolean.optional(),
          loadBalancers: nested.optional(),
          propagateTags: z.enum(["TASK_DEFINITION", "SERVICE", "NONE"]).optional(),
          serviceRegistries: nested.optional(),
          serviceConnectConfiguration: nested.optional(),
        })
        .strict()
    ),
    build(
      "UpdateServicePrimaryTaskSet",
      "update_service_primary_task_set",
      "Set the primary task set of a service.",
      z.object({ cluster: id, service: id, primaryTaskSet: id }).strict()
    ),
    build(
      "UpdateTaskProtection",
      "update_task_protection",
      "Update the scale-in protection status of tasks.",
      z
        .object({
          cluster: id,
          tasks: stringList.min(1),
          protectionEnabled: boolean,
          expiresInMinutes: z.number().int().min(0).max(2880).optional(),
        })
        .strict()
    ),
    build(
      "UpdateTaskSet",
      "update_task_set",
      "Modify a task set of a service.",
      z.object({ cluster: id, service: id, taskSet: id, scale: nested }).strict()
    ),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: EcsClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (toolName, input) => {
      const tool = tools.find((entry) => entry.name === toolName);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${toolName}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new EcsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new EcsClient());

/** The OpenAPI operation identifiers covered by {@link MCP_TOOLS}. */
export const MCP_OPERATION_IDS: readonly OperationId[] = OPERATION_IDS;

export type { ClientOptions };
