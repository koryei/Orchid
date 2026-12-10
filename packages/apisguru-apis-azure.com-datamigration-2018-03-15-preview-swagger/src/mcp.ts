import { z } from "zod";
import {
  ApiError,
  DataMigrationClient,
  type AvailableServiceSku,
  type DataMigrationService,
  type JsonObject,
  type NameAvailabilityResponse,
  type ODataPage,
  type OperationResult,
  type Project,
  type Quota,
  type ResourceSku,
  type ServiceOperation,
  type ServiceStatusResponse,
  type Task,
} from "./client";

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

/** Semantic MCP server exposing every operation of the Data Migration API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-datamigration-2018-03-15-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("Identifier of the subscription.");
const groupNameSchema = z.string().min(1).describe("Name of the resource group.");
const serviceNameSchema = z.string().min(1).describe("Name of the Data Migration service.");
const projectNameSchema = z.string().min(1).describe("Name of the project.");
const taskNameSchema = z.string().min(1).describe("Name of the task.");
const locationSchema = z.string().min(1).describe("The Azure region of the operation.");
const deleteRunningTasksSchema = z
  .boolean()
  .optional()
  .describe("Delete the resource even if it contains running tasks.");

const nameAvailabilitySchema = z
  .object({
    name: z.string().optional().describe("The proposed resource name."),
    type: z
      .string()
      .optional()
      .describe("The resource type chain (e.g. virtualMachines/extensions)."),
  })
  .strict();

const serviceBodySchema = z
  .object({
    location: z.string().describe("Resource location."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    etag: z.string().optional().describe("HTTP strong entity tag value."),
    kind: z.string().optional().describe("The resource kind, only 'vm' is supported."),
    properties: z
      .object({
        provisioningState: z.string().optional().describe("The resource's provisioning state."),
        publicKey: z.string().optional().describe("The public key of the service."),
        virtualSubnetId: z
          .string()
          .describe("The subnet resource ID to which the service should be joined."),
      })
      .strict()
      .describe("Properties of the Data Migration service instance."),
    sku: z
      .object({
        capacity: z.number().int().optional(),
        family: z.string().optional(),
        name: z.string().optional(),
        size: z.string().optional(),
        tier: z.string().optional(),
      })
      .strict()
      .optional()
      .describe("An Azure SKU instance."),
  })
  .strict();

const projectBodySchema = z
  .object({
    location: z.string().describe("Resource location."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    properties: z.record(z.unknown()).optional().describe("Project-specific properties."),
  })
  .strict();

const taskBodySchema = z
  .object({
    location: z.string().optional().describe("Resource location."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    etag: z.string().optional().describe("HTTP strong entity tag value."),
    properties: z.record(z.unknown()).optional().describe("Task-specific properties."),
  })
  .strict();

const serviceKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    groupName: groupNameSchema,
    serviceName: serviceNameSchema,
  })
  .strict();

const projectKeySchema = serviceKeySchema
  .extend({ projectName: projectNameSchema })
  .strict();

const taskKeySchema = projectKeySchema
  .extend({ taskName: taskNameSchema })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

const emptySchema = z.object({}).strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: DataMigrationClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all available actions exposed by the Data Migration Service resource provider.",
      method: "GET",
      path: "/providers/Microsoft.DataMigration/operations",
      operationId: "Operations_List",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<ODataPage<ServiceOperation>> => client.listOperations()),
    },
    {
      name: "services_check_name_availability",
      description: "Checks whether a proposed top-level resource name is valid and available.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DataMigration/locations/{location}/checkNameAvailability",
      operationId: "Services_CheckNameAvailability",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          location: locationSchema,
          body: nameAvailabilitySchema.describe("Requested name to validate."),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              location: locationSchema,
              body: nameAvailabilitySchema,
            })
            .strict(),
          input,
          async (parsed): Promise<NameAvailabilityResponse> =>
            client.checkNameAvailability(parsed.subscriptionId, parsed.location, parsed.body)
        ),
    },
    {
      name: "usages_list",
      description: "Returns region-specific quotas and resource usage information.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DataMigration/locations/{location}/usages",
      operationId: "Usages_List",
      inputSchema: z.object({ subscriptionId: subscriptionIdSchema, location: locationSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId: subscriptionIdSchema, location: locationSchema }).strict(),
          input,
          async (parsed): Promise<ODataPage<Quota>> =>
            client.listUsages(parsed.subscriptionId, parsed.location)
        ),
    },
    {
      name: "services_list",
      description: "Returns a list of Data Migration service resources in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DataMigration/services",
      operationId: "Services_List",
      inputSchema: z.object({ subscriptionId: subscriptionIdSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId: subscriptionIdSchema }).strict(),
          input,
          async (parsed): Promise<ODataPage<DataMigrationService>> =>
            client.listServices(parsed.subscriptionId)
        ),
    },
    {
      name: "resource_skus_list_skus",
      description: "Returns the list of SKUs that the Data Migration Service supports.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DataMigration/skus",
      operationId: "ResourceSkus_ListSkus",
      inputSchema: z.object({ subscriptionId: subscriptionIdSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId: subscriptionIdSchema }).strict(),
          input,
          async (parsed): Promise<ODataPage<ResourceSku>> => client.listSkus(parsed.subscriptionId)
        ),
    },
    {
      name: "services_list_by_resource_group",
      description: "Returns a list of service resources in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services",
      operationId: "Services_ListByResourceGroup",
      inputSchema: z.object({ subscriptionId: subscriptionIdSchema, groupName: groupNameSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId: subscriptionIdSchema, groupName: groupNameSchema }).strict(),
          input,
          async (parsed): Promise<ODataPage<DataMigrationService>> =>
            client.listServicesByResourceGroup(parsed.subscriptionId, parsed.groupName)
        ),
    },
    {
      name: "services_delete",
      description: "Deletes a Data Migration service instance; running tasks are canceled.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}",
      operationId: "Services_Delete",
      inputSchema: serviceKeySchema.extend({ deleteRunningTasks: deleteRunningTasksSchema }).strict(),
      handler: (input) =>
        run(
          serviceKeySchema.extend({ deleteRunningTasks: deleteRunningTasksSchema }).strict(),
          input,
          async (parsed): Promise<OperationResult> =>
            client.deleteService(parsed.subscriptionId, parsed.groupName, parsed.serviceName, {
              deleteRunningTasks: parsed.deleteRunningTasks,
            })
        ),
    },
    {
      name: "services_get",
      description: "Retrieves information about a Data Migration service instance.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}",
      operationId: "Services_Get",
      inputSchema: serviceKeySchema,
      handler: (input) =>
        run(
          serviceKeySchema,
          input,
          async (parsed): Promise<DataMigrationService> =>
            client.getService(parsed.subscriptionId, parsed.groupName, parsed.serviceName)
        ),
    },
    {
      name: "services_update",
      description: "Updates an existing service; fails with 400 ServiceIsBusy if tasks are running.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}",
      operationId: "Services_Update",
      inputSchema: serviceKeySchema.extend({ body: serviceBodySchema }).strict(),
      handler: (input) =>
        run(
          serviceKeySchema.extend({ body: serviceBodySchema }).strict(),
          input,
          async (parsed): Promise<DataMigrationService> =>
            client.updateService(
              parsed.subscriptionId,
              parsed.groupName,
              parsed.serviceName,
              parsed.body as DataMigrationService
            )
        ),
    },
    {
      name: "services_create_or_update",
      description: "Creates a new service or updates an existing one.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}",
      operationId: "Services_CreateOrUpdate",
      inputSchema: serviceKeySchema.extend({ body: serviceBodySchema }).strict(),
      handler: (input) =>
        run(
          serviceKeySchema.extend({ body: serviceBodySchema }).strict(),
          input,
          async (parsed): Promise<DataMigrationService> =>
            client.createOrUpdateService(
              parsed.subscriptionId,
              parsed.groupName,
              parsed.serviceName,
              parsed.body as DataMigrationService
            )
        ),
    },
    {
      name: "services_check_children_name_availability",
      description: "Checks whether a proposed nested resource name is valid and available.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}/checkNameAvailability",
      operationId: "Services_CheckChildrenNameAvailability",
      inputSchema: serviceKeySchema.extend({ body: nameAvailabilitySchema }).strict(),
      handler: (input) =>
        run(
          serviceKeySchema.extend({ body: nameAvailabilitySchema }).strict(),
          input,
          async (parsed): Promise<NameAvailabilityResponse> =>
            client.checkChildrenNameAvailability(
              parsed.subscriptionId,
              parsed.groupName,
              parsed.serviceName,
              parsed.body
            )
        ),
    },
    {
      name: "services_check_status",
      description: "Performs a health check and returns the service status and virtual machine size.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}/checkStatus",
      operationId: "Services_CheckStatus",
      inputSchema: serviceKeySchema,
      handler: (input) =>
        run(
          serviceKeySchema,
          input,
          async (parsed): Promise<ServiceStatusResponse> =>
            client.checkStatus(parsed.subscriptionId, parsed.groupName, parsed.serviceName)
        ),
    },
    {
      name: "services_list_skus",
      description: "Returns the list of SKUs that a service resource can be updated to.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}/skus",
      operationId: "Services_ListSkus",
      inputSchema: serviceKeySchema,
      handler: (input) =>
        run(
          serviceKeySchema,
          input,
          async (parsed): Promise<ODataPage<AvailableServiceSku>> =>
            client.listServiceSkus(parsed.subscriptionId, parsed.groupName, parsed.serviceName)
        ),
    },
    {
      name: "services_start",
      description: "Starts the service so it can be used for data migration.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}/start",
      operationId: "Services_Start",
      inputSchema: serviceKeySchema,
      handler: (input) =>
        run(
          serviceKeySchema,
          input,
          async (parsed): Promise<OperationResult> =>
            client.startService(parsed.subscriptionId, parsed.groupName, parsed.serviceName)
        ),
    },
    {
      name: "services_stop",
      description: "Stops the service; the owner is not billed while it is stopped.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}/stop",
      operationId: "Services_Stop",
      inputSchema: serviceKeySchema,
      handler: (input) =>
        run(
          serviceKeySchema,
          input,
          async (parsed): Promise<OperationResult> =>
            client.stopService(parsed.subscriptionId, parsed.groupName, parsed.serviceName)
        ),
    },
    {
      name: "projects_list",
      description: "Returns a list of projects owned by a service resource.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}/projects",
      operationId: "Projects_List",
      inputSchema: serviceKeySchema,
      handler: (input) =>
        run(
          serviceKeySchema,
          input,
          async (parsed): Promise<ODataPage<Project>> =>
            client.listProjects(parsed.subscriptionId, parsed.groupName, parsed.serviceName)
        ),
    },
    {
      name: "projects_delete",
      description: "Deletes a project.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}/projects/{projectName}",
      operationId: "Projects_Delete",
      inputSchema: projectKeySchema.extend({ deleteRunningTasks: deleteRunningTasksSchema }).strict(),
      handler: (input) =>
        run(
          projectKeySchema.extend({ deleteRunningTasks: deleteRunningTasksSchema }).strict(),
          input,
          async (parsed): Promise<OperationResult> =>
            client.deleteProject(
              parsed.subscriptionId,
              parsed.groupName,
              parsed.serviceName,
              parsed.projectName,
              { deleteRunningTasks: parsed.deleteRunningTasks }
            )
        ),
    },
    {
      name: "projects_get",
      description: "Retrieves information about a project.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}/projects/{projectName}",
      operationId: "Projects_Get",
      inputSchema: projectKeySchema,
      handler: (input) =>
        run(
          projectKeySchema,
          input,
          async (parsed): Promise<Project> =>
            client.getProject(
              parsed.subscriptionId,
              parsed.groupName,
              parsed.serviceName,
              parsed.projectName
            )
        ),
    },
    {
      name: "projects_update",
      description: "Updates an existing project.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}/projects/{projectName}",
      operationId: "Projects_Update",
      inputSchema: projectKeySchema.extend({ body: projectBodySchema }).strict(),
      handler: (input) =>
        run(
          projectKeySchema.extend({ body: projectBodySchema }).strict(),
          input,
          async (parsed): Promise<Project> =>
            client.updateProject(
              parsed.subscriptionId,
              parsed.groupName,
              parsed.serviceName,
              parsed.projectName,
              parsed.body as Project
            )
        ),
    },
    {
      name: "projects_create_or_update",
      description: "Creates a new project or updates an existing one.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}/projects/{projectName}",
      operationId: "Projects_CreateOrUpdate",
      inputSchema: projectKeySchema.extend({ body: projectBodySchema }).strict(),
      handler: (input) =>
        run(
          projectKeySchema.extend({ body: projectBodySchema }).strict(),
          input,
          async (parsed): Promise<Project> =>
            client.createOrUpdateProject(
              parsed.subscriptionId,
              parsed.groupName,
              parsed.serviceName,
              parsed.projectName,
              parsed.body as Project
            )
        ),
    },
    {
      name: "tasks_list",
      description: "Returns a list of tasks owned by a project, optionally filtered by task type.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}/projects/{projectName}/tasks",
      operationId: "Tasks_List",
      inputSchema: projectKeySchema.extend({ taskType: z.string().optional().describe("Filter tasks by task type.") }).strict(),
      handler: (input) =>
        run(
          projectKeySchema.extend({ taskType: z.string().optional() }).strict(),
          input,
          async (parsed): Promise<ODataPage<Task>> =>
            client.listTasks(
              parsed.subscriptionId,
              parsed.groupName,
              parsed.serviceName,
              parsed.projectName,
              { taskType: parsed.taskType }
            )
        ),
    },
    {
      name: "tasks_delete",
      description: "Deletes a task, canceling it first if it is running.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}/projects/{projectName}/tasks/{taskName}",
      operationId: "Tasks_Delete",
      inputSchema: taskKeySchema.extend({ deleteRunningTasks: deleteRunningTasksSchema }).strict(),
      handler: (input) =>
        run(
          taskKeySchema.extend({ deleteRunningTasks: deleteRunningTasksSchema }).strict(),
          input,
          async (parsed): Promise<OperationResult> =>
            client.deleteTask(
              parsed.subscriptionId,
              parsed.groupName,
              parsed.serviceName,
              parsed.projectName,
              parsed.taskName,
              { deleteRunningTasks: parsed.deleteRunningTasks }
            )
        ),
    },
    {
      name: "tasks_get",
      description: "Retrieves information about a task.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}/projects/{projectName}/tasks/{taskName}",
      operationId: "Tasks_Get",
      inputSchema: taskKeySchema.extend({ expand: z.string().optional().describe("Expand the response.") }).strict(),
      handler: (input) =>
        run(
          taskKeySchema.extend({ expand: z.string().optional() }).strict(),
          input,
          async (parsed): Promise<Task> =>
            client.getTask(
              parsed.subscriptionId,
              parsed.groupName,
              parsed.serviceName,
              parsed.projectName,
              parsed.taskName,
              { expand: parsed.expand }
            )
        ),
    },
    {
      name: "tasks_update",
      description: "Updates an existing task.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}/projects/{projectName}/tasks/{taskName}",
      operationId: "Tasks_Update",
      inputSchema: taskKeySchema.extend({ body: taskBodySchema }).strict(),
      handler: (input) =>
        run(
          taskKeySchema.extend({ body: taskBodySchema }).strict(),
          input,
          async (parsed): Promise<Task> =>
            client.updateTask(
              parsed.subscriptionId,
              parsed.groupName,
              parsed.serviceName,
              parsed.projectName,
              parsed.taskName,
              parsed.body as Task
            )
        ),
    },
    {
      name: "tasks_create_or_update",
      description: "Creates a new task or updates an existing one.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}/projects/{projectName}/tasks/{taskName}",
      operationId: "Tasks_CreateOrUpdate",
      inputSchema: taskKeySchema.extend({ body: taskBodySchema }).strict(),
      handler: (input) =>
        run(
          taskKeySchema.extend({ body: taskBodySchema }).strict(),
          input,
          async (parsed): Promise<Task> =>
            client.createOrUpdateTask(
              parsed.subscriptionId,
              parsed.groupName,
              parsed.serviceName,
              parsed.projectName,
              parsed.taskName,
              parsed.body as Task
            )
        ),
    },
    {
      name: "tasks_cancel",
      description: "Cancels a task if it is currently queued or running.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}/projects/{projectName}/tasks/{taskName}/cancel",
      operationId: "Tasks_Cancel",
      inputSchema: taskKeySchema,
      handler: (input) =>
        run(
          taskKeySchema,
          input,
          async (parsed): Promise<Task> =>
            client.cancelTask(
              parsed.subscriptionId,
              parsed.groupName,
              parsed.serviceName,
              parsed.projectName,
              parsed.taskName
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: DataMigrationClient): McpServer {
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
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new DataMigrationClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new DataMigrationClient());

/** Unused re-export anchor keeping the JSON object alias available to consumers. */
export type { JsonObject };
