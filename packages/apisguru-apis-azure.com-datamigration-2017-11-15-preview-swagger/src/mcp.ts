import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AvailableServiceSkuListResult,
  type ClientOptions,
  type NameAvailabilityResult,
  type OperationListResult,
  type Project,
  type ProjectListResult,
  type QuotaListResult,
  type ResourceSkuListResult,
  type ServiceListResult,
  type ServiceResource,
  type ServiceStatusResponse,
  type Task,
  type TaskListResult,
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

const SERVER_NAME = "apisguru-apis-azure.com-datamigration-2017-11-15-preview-swagger";
const SERVER_VERSION = "2017-11-15-preview";

const SUB = "/subscriptions/{subscriptionId}/providers/Microsoft.DataMigration";
const SVC =
  "/subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services/{serviceName}";
const PROJ = `${SVC}/projects/{projectName}`;
const TASK = `${PROJ}/tasks/{taskName}`;

const subscriptionSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Identifier of the subscription"),
  })
  .strict();

const locationSchema = subscriptionSchema
  .extend({
    location: z.string().min(1).describe("The Azure region of the operation"),
  })
  .strict();

const groupSchema = subscriptionSchema
  .extend({
    groupName: z.string().min(1).describe("Name of the resource group"),
  })
  .strict();

const serviceSchema = groupSchema
  .extend({
    serviceName: z.string().min(1).describe("Name of the service"),
  })
  .strict();

const projectSchema = serviceSchema
  .extend({
    projectName: z.string().min(1).describe("Name of the project"),
  })
  .strict();

const taskSchema = projectSchema
  .extend({
    taskName: z.string().min(1).describe("Name of the Task"),
  })
  .strict();

const jsonBody = z
  .record(z.unknown())
  .describe("JSON request body forwarded unexamined to the resource provider");

const deleteRunningTasks = z
  .boolean()
  .optional()
  .describe("Delete the resource even if it contains running tasks");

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
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const operationsSchema = z.object({}).strict();
  const checkNameSchema = locationSchema
    .extend({ body: jsonBody })
    .strict();
  const childNameSchema = serviceSchema.extend({ body: jsonBody }).strict();
  const serviceBodySchema = serviceSchema.extend({ body: jsonBody }).strict();
  const projectBodySchema = projectSchema.extend({ body: jsonBody }).strict();
  const taskBodySchema = taskSchema.extend({ body: jsonBody }).strict();
  const tasksListSchema = projectSchema
    .extend({ taskType: z.string().optional().describe("Filter tasks by task type") })
    .strict();
  const tasksGetSchema = taskSchema
    .extend({ expand: z.string().optional().describe("Expand the response") })
    .strict();
  const deleteSchema = serviceSchema.extend({ deleteRunningTasks }).strict();
  const projectDeleteSchema = projectSchema.extend({ deleteRunningTasks }).strict();
  const taskDeleteSchema = taskSchema.extend({ deleteRunningTasks }).strict();

  return [
    {
      name: "operations_list",
      description: "Lists all available actions exposed by the Data Migration Service resource provider.",
      method: "GET",
      path: "/providers/Microsoft.DataMigration/operations",
      operationId: "Operations_List",
      inputSchema: operationsSchema,
      handler: (input) =>
        run(operationsSchema, input, async (): Promise<OperationListResult> => client.operationsList()),
    },
    {
      name: "services_check_name_availability",
      description: "Checks whether a proposed top-level resource name is valid and available.",
      method: "POST",
      path: `${SUB}/locations/{location}/checkNameAvailability`,
      operationId: "Services_CheckNameAvailability",
      inputSchema: checkNameSchema,
      handler: (input) =>
        run(
          checkNameSchema,
          input,
          async (parsed): Promise<NameAvailabilityResult> =>
            client.servicesCheckNameAvailability({
              subscriptionId: parsed.subscriptionId,
              location: parsed.location,
              body: parsed.body,
            })
        ),
    },
    {
      name: "usages_list",
      description: "Returns region-specific quotas and resource usage information for the Data Migration Service.",
      method: "GET",
      path: `${SUB}/locations/{location}/usages`,
      operationId: "Usages_List",
      inputSchema: locationSchema,
      handler: (input) =>
        run(
          locationSchema,
          input,
          async (parsed): Promise<QuotaListResult> =>
            client.usagesList({ subscriptionId: parsed.subscriptionId, location: parsed.location })
        ),
    },
    {
      name: "services_list",
      description: "Returns a list of Data Migration Service resources in a subscription.",
      method: "GET",
      path: `${SUB}/services`,
      operationId: "Services_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<ServiceListResult> => client.servicesList({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "resource_skus_list_skus",
      description: "Returns the list of SKUs that the Data Migration Service supports for a subscription.",
      method: "GET",
      path: `${SUB}/skus`,
      operationId: "ResourceSkus_ListSkus",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<ResourceSkuListResult> =>
            client.resourceSkusListSkus({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "services_list_by_resource_group",
      description: "Returns a list of Data Migration Service resources in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{groupName}/providers/Microsoft.DataMigration/services",
      operationId: "Services_ListByResourceGroup",
      inputSchema: groupSchema,
      handler: (input) =>
        run(
          groupSchema,
          input,
          async (parsed): Promise<ServiceListResult> =>
            client.servicesListByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              groupName: parsed.groupName,
            })
        ),
    },
    {
      name: "services_delete",
      description: "Deletes a Data Migration Service instance; any running tasks are canceled.",
      method: "DELETE",
      path: SVC,
      operationId: "Services_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(
          deleteSchema,
          input,
          async (parsed): Promise<void> =>
            client.servicesDelete({
              subscriptionId: parsed.subscriptionId,
              groupName: parsed.groupName,
              serviceName: parsed.serviceName,
              deleteRunningTasks: parsed.deleteRunningTasks,
            })
        ),
    },
    {
      name: "services_get",
      description: "Retrieves information about a Data Migration Service instance.",
      method: "GET",
      path: SVC,
      operationId: "Services_Get",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(
          serviceSchema,
          input,
          async (parsed): Promise<ServiceResource> =>
            client.servicesGet({
              subscriptionId: parsed.subscriptionId,
              groupName: parsed.groupName,
              serviceName: parsed.serviceName,
            })
        ),
    },
    {
      name: "services_update",
      description: "Updates an existing service: kind, SKU and network can change while idle.",
      method: "PATCH",
      path: SVC,
      operationId: "Services_Update",
      inputSchema: serviceBodySchema,
      handler: (input) =>
        run(
          serviceBodySchema,
          input,
          async (parsed): Promise<ServiceResource> =>
            client.servicesUpdate({
              subscriptionId: parsed.subscriptionId,
              groupName: parsed.groupName,
              serviceName: parsed.serviceName,
              body: parsed.body,
            })
        ),
    },
    {
      name: "services_create_or_update",
      description: "Creates a new service or updates an existing one; child tasks are unaffected.",
      method: "PUT",
      path: SVC,
      operationId: "Services_CreateOrUpdate",
      inputSchema: serviceBodySchema,
      handler: (input) =>
        run(
          serviceBodySchema,
          input,
          async (parsed): Promise<ServiceResource> =>
            client.servicesCreateOrUpdate({
              subscriptionId: parsed.subscriptionId,
              groupName: parsed.groupName,
              serviceName: parsed.serviceName,
              body: parsed.body,
            })
        ),
    },
    {
      name: "services_check_children_name_availability",
      description: "Checks whether a proposed nested resource name is valid and available.",
      method: "POST",
      path: `${SVC}/checkNameAvailability`,
      operationId: "Services_CheckChildrenNameAvailability",
      inputSchema: childNameSchema,
      handler: (input) =>
        run(
          childNameSchema,
          input,
          async (parsed): Promise<NameAvailabilityResult> =>
            client.servicesCheckChildrenNameAvailability({
              subscriptionId: parsed.subscriptionId,
              groupName: parsed.groupName,
              serviceName: parsed.serviceName,
              body: parsed.body,
            })
        ),
    },
    {
      name: "services_check_status",
      description: "Performs a health check and returns the status of the service and virtual machine size.",
      method: "POST",
      path: `${SVC}/checkStatus`,
      operationId: "Services_CheckStatus",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(
          serviceSchema,
          input,
          async (parsed): Promise<ServiceStatusResponse> =>
            client.servicesCheckStatus({
              subscriptionId: parsed.subscriptionId,
              groupName: parsed.groupName,
              serviceName: parsed.serviceName,
            })
        ),
    },
    {
      name: "projects_list",
      description: "Returns a list of migration projects owned by a service resource.",
      method: "GET",
      path: `${SVC}/projects`,
      operationId: "Projects_List",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(
          serviceSchema,
          input,
          async (parsed): Promise<ProjectListResult> =>
            client.projectsList({
              subscriptionId: parsed.subscriptionId,
              groupName: parsed.groupName,
              serviceName: parsed.serviceName,
            })
        ),
    },
    {
      name: "projects_delete",
      description: "Deletes a stored migration project.",
      method: "DELETE",
      path: PROJ,
      operationId: "Projects_Delete",
      inputSchema: projectDeleteSchema,
      handler: (input) =>
        run(
          projectDeleteSchema,
          input,
          async (parsed): Promise<void> =>
            client.projectsDelete({
              subscriptionId: parsed.subscriptionId,
              groupName: parsed.groupName,
              serviceName: parsed.serviceName,
              projectName: parsed.projectName,
              deleteRunningTasks: parsed.deleteRunningTasks,
            })
        ),
    },
    {
      name: "projects_get",
      description: "Retrieves information about a migration project.",
      method: "GET",
      path: PROJ,
      operationId: "Projects_Get",
      inputSchema: projectSchema,
      handler: (input) =>
        run(
          projectSchema,
          input,
          async (parsed): Promise<Project> =>
            client.projectsGet({
              subscriptionId: parsed.subscriptionId,
              groupName: parsed.groupName,
              serviceName: parsed.serviceName,
              projectName: parsed.projectName,
            })
        ),
    },
    {
      name: "projects_update",
      description: "Updates an existing migration project.",
      method: "PATCH",
      path: PROJ,
      operationId: "Projects_Update",
      inputSchema: projectBodySchema,
      handler: (input) =>
        run(
          projectBodySchema,
          input,
          async (parsed): Promise<Project> =>
            client.projectsUpdate({
              subscriptionId: parsed.subscriptionId,
              groupName: parsed.groupName,
              serviceName: parsed.serviceName,
              projectName: parsed.projectName,
              body: parsed.body,
            })
        ),
    },
    {
      name: "projects_create_or_update",
      description: "Creates a new migration project or updates an existing one.",
      method: "PUT",
      path: PROJ,
      operationId: "Projects_CreateOrUpdate",
      inputSchema: projectBodySchema,
      handler: (input) =>
        run(
          projectBodySchema,
          input,
          async (parsed): Promise<Project> =>
            client.projectsCreateOrUpdate({
              subscriptionId: parsed.subscriptionId,
              groupName: parsed.groupName,
              serviceName: parsed.serviceName,
              projectName: parsed.projectName,
              body: parsed.body,
            })
        ),
    },
    {
      name: "tasks_list",
      description: "Returns a list of tasks owned by a project, optionally filtered by task type.",
      method: "GET",
      path: `${PROJ}/tasks`,
      operationId: "Tasks_List",
      inputSchema: tasksListSchema,
      handler: (input) =>
        run(
          tasksListSchema,
          input,
          async (parsed): Promise<TaskListResult> =>
            client.tasksList({
              subscriptionId: parsed.subscriptionId,
              groupName: parsed.groupName,
              serviceName: parsed.serviceName,
              projectName: parsed.projectName,
              taskType: parsed.taskType,
            })
        ),
    },
    {
      name: "tasks_delete",
      description: "Deletes a task, canceling it first if it is running.",
      method: "DELETE",
      path: TASK,
      operationId: "Tasks_Delete",
      inputSchema: taskDeleteSchema,
      handler: (input) =>
        run(
          taskDeleteSchema,
          input,
          async (parsed): Promise<void> =>
            client.tasksDelete({
              subscriptionId: parsed.subscriptionId,
              groupName: parsed.groupName,
              serviceName: parsed.serviceName,
              projectName: parsed.projectName,
              taskName: parsed.taskName,
              deleteRunningTasks: parsed.deleteRunningTasks,
            })
        ),
    },
    {
      name: "tasks_get",
      description: "Retrieves information about a task.",
      method: "GET",
      path: TASK,
      operationId: "Tasks_Get",
      inputSchema: tasksGetSchema,
      handler: (input) =>
        run(
          tasksGetSchema,
          input,
          async (parsed): Promise<Task> =>
            client.tasksGet({
              subscriptionId: parsed.subscriptionId,
              groupName: parsed.groupName,
              serviceName: parsed.serviceName,
              projectName: parsed.projectName,
              taskName: parsed.taskName,
              expand: parsed.expand,
            })
        ),
    },
    {
      name: "tasks_update",
      description: "Updates an existing task; tasks have no mutable custom properties.",
      method: "PATCH",
      path: TASK,
      operationId: "Tasks_Update",
      inputSchema: taskBodySchema,
      handler: (input) =>
        run(
          taskBodySchema,
          input,
          async (parsed): Promise<Task> =>
            client.tasksUpdate({
              subscriptionId: parsed.subscriptionId,
              groupName: parsed.groupName,
              serviceName: parsed.serviceName,
              projectName: parsed.projectName,
              taskName: parsed.taskName,
              body: parsed.body,
            })
        ),
    },
    {
      name: "tasks_create_or_update",
      description: "Creates a new task or updates an existing one.",
      method: "PUT",
      path: TASK,
      operationId: "Tasks_CreateOrUpdate",
      inputSchema: taskBodySchema,
      handler: (input) =>
        run(
          taskBodySchema,
          input,
          async (parsed): Promise<Task> =>
            client.tasksCreateOrUpdate({
              subscriptionId: parsed.subscriptionId,
              groupName: parsed.groupName,
              serviceName: parsed.serviceName,
              projectName: parsed.projectName,
              taskName: parsed.taskName,
              body: parsed.body,
            })
        ),
    },
    {
      name: "tasks_cancel",
      description: "Cancels a task if it is currently queued or running.",
      method: "POST",
      path: `${TASK}/cancel`,
      operationId: "Tasks_Cancel",
      inputSchema: taskSchema,
      handler: (input) =>
        run(
          taskSchema,
          input,
          async (parsed): Promise<Task> =>
            client.tasksCancel({
              subscriptionId: parsed.subscriptionId,
              groupName: parsed.groupName,
              serviceName: parsed.serviceName,
              projectName: parsed.projectName,
              taskName: parsed.taskName,
            })
        ),
    },
    {
      name: "services_list_skus",
      description: "Returns the list of SKUs that a service resource can be updated to.",
      method: "GET",
      path: `${SVC}/skus`,
      operationId: "Services_ListSkus",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(
          serviceSchema,
          input,
          async (parsed): Promise<AvailableServiceSkuListResult> =>
            client.servicesListSkus({
              subscriptionId: parsed.subscriptionId,
              groupName: parsed.groupName,
              serviceName: parsed.serviceName,
            })
        ),
    },
    {
      name: "services_start",
      description: "Starts the service so it can be used for data migration.",
      method: "POST",
      path: `${SVC}/start`,
      operationId: "Services_Start",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(
          serviceSchema,
          input,
          async (parsed): Promise<void> =>
            client.servicesStart({
              subscriptionId: parsed.subscriptionId,
              groupName: parsed.groupName,
              serviceName: parsed.serviceName,
            })
        ),
    },
    {
      name: "services_stop",
      description: "Stops the service; the owner is not billed while it is stopped.",
      method: "POST",
      path: `${SVC}/stop`,
      operationId: "Services_Stop",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(
          serviceSchema,
          input,
          async (parsed): Promise<void> =>
            client.servicesStop({
              subscriptionId: parsed.subscriptionId,
              groupName: parsed.groupName,
              serviceName: parsed.serviceName,
            })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
