import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type App,
  type AppAvailabilityInfo,
  type AppListResult,
  type AppPatch,
  type AppTemplatesResult,
  type ClientOptions,
  type OperationInputs,
  type OperationListResult,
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

/** Semantic MCP server exposing every operation of the IoT Central API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-iotcentral-2018-09-01-swagger";
const SERVER_VERSION = "2018-09-01";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription identifier (ARM subscription GUID)");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the IoT Central application");
const resourceNameSchema = z
  .string()
  .min(1)
  .describe("The ARM resource name of the IoT Central application");

const operationsSchema = z.object({}).strict();

const bySubscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const byResourceGroupSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const appParamsShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  resourceName: resourceNameSchema,
};

const appParamsSchema = z.object(appParamsShape).strict();

const appSchema = z
  .object({
    location: z.string().min(1).describe("The ARM resource location, e.g. westus"),
    sku: z
      .object({ name: z.string().min(1).describe("SKU name: F1, S1, ST0, ST1 or ST2") })
      .strict()
      .describe("The billing SKU of the application"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    properties: z
      .object({
        displayName: z.string().optional().describe("The display name of the application"),
        subdomain: z
          .string()
          .optional()
          .describe("The subdomain of the application, pattern ^[a-z0-9-]{1,63}$"),
        template: z.string().optional().describe("The ID of the application template blueprint"),
      })
      .strict()
      .optional()
      .describe("The properties of the application"),
  })
  .strict();

const appPatchSchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Instance tags"),
    properties: z
      .object({
        displayName: z.string().optional(),
        subdomain: z.string().optional(),
        template: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const operationInputsSchema = z
  .object({
    name: z.string().min(1).describe("The name or subdomain of the IoT Central application to check"),
    type: z.string().optional().describe("The type of the IoT Central resource to query (default IoTApps)"),
  })
  .strict();

const availabilitySchema = z
  .object({ subscriptionId: subscriptionIdSchema, body: operationInputsSchema })
  .strict();

const updateSchema = z.object({ ...appParamsShape, body: appPatchSchema }).strict();

const createSchema = z.object({ ...appParamsShape, body: appSchema }).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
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
  return [
    {
      name: "operations_list",
      description:
        "Lists all of the available IoT Central application REST API operations (GET /providers/Microsoft.IoTCentral/operations).",
      method: "GET",
      path: "/providers/Microsoft.IoTCentral/operations",
      operationId: "Operations_List",
      inputSchema: operationsSchema,
      handler: (input) =>
        run(operationsSchema, input, async (): Promise<OperationListResult> => client.listOperations()),
    },
    {
      name: "apps_list_by_subscription",
      description:
        "Get all IoT Central Applications in a subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.IoTCentral/IoTApps).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.IoTCentral/IoTApps",
      operationId: "Apps_ListBySubscription",
      inputSchema: bySubscriptionSchema,
      handler: (input) =>
        run(bySubscriptionSchema, input, async (parsed): Promise<AppListResult> =>
          client.listAppsBySubscription({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "apps_list_templates",
      description:
        "Get all available application templates (POST /subscriptions/{subscriptionId}/providers/Microsoft.IoTCentral/appTemplates).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.IoTCentral/appTemplates",
      operationId: "Apps_ListTemplates",
      inputSchema: bySubscriptionSchema,
      handler: (input) =>
        run(bySubscriptionSchema, input, async (parsed): Promise<AppTemplatesResult> =>
          client.listTemplates({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "apps_check_name_availability",
      description:
        "Check if an IoT Central application name is available (POST /subscriptions/{subscriptionId}/providers/Microsoft.IoTCentral/checkNameAvailability).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.IoTCentral/checkNameAvailability",
      operationId: "Apps_CheckNameAvailability",
      inputSchema: availabilitySchema,
      handler: (input) =>
        run(availabilitySchema, input, async (parsed): Promise<AppAvailabilityInfo> =>
          client.checkNameAvailability({
            subscriptionId: parsed.subscriptionId,
            body: parsed.body as OperationInputs,
          })
        ),
    },
    {
      name: "apps_check_subdomain_availability",
      description:
        "Check if an IoT Central application subdomain is available (POST /subscriptions/{subscriptionId}/providers/Microsoft.IoTCentral/checkSubdomainAvailability).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.IoTCentral/checkSubdomainAvailability",
      operationId: "Apps_CheckSubdomainAvailability",
      inputSchema: availabilitySchema,
      handler: (input) =>
        run(availabilitySchema, input, async (parsed): Promise<AppAvailabilityInfo> =>
          client.checkSubdomainAvailability({
            subscriptionId: parsed.subscriptionId,
            body: parsed.body as OperationInputs,
          })
        ),
    },
    {
      name: "apps_list_by_resource_group",
      description:
        "Get all the IoT Central Applications in a resource group (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTCentral/IoTApps).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTCentral/IoTApps",
      operationId: "Apps_ListByResourceGroup",
      inputSchema: byResourceGroupSchema,
      handler: (input) =>
        run(byResourceGroupSchema, input, async (parsed): Promise<AppListResult> =>
          client.listAppsByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
          })
        ),
    },
    {
      name: "apps_delete",
      description:
        "Delete an IoT Central application (DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTCentral/IoTApps/{resourceName}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTCentral/IoTApps/{resourceName}",
      operationId: "Apps_Delete",
      inputSchema: appParamsSchema,
      handler: (input) =>
        run(appParamsSchema, input, async (parsed): Promise<void> =>
          client.deleteApp({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
          })
        ),
    },
    {
      name: "apps_get",
      description:
        "Get the metadata of an IoT Central application (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTCentral/IoTApps/{resourceName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTCentral/IoTApps/{resourceName}",
      operationId: "Apps_Get",
      inputSchema: appParamsSchema,
      handler: (input) =>
        run(appParamsSchema, input, async (parsed): Promise<App> =>
          client.getApp({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
          })
        ),
    },
    {
      name: "apps_update",
      description:
        "Update the metadata of an IoT Central application (PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTCentral/IoTApps/{resourceName}).",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTCentral/IoTApps/{resourceName}",
      operationId: "Apps_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<App> =>
          client.updateApp({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            body: parsed.body as AppPatch,
          })
        ),
    },
    {
      name: "apps_create_or_update",
      description:
        "Create or update the metadata of an IoT Central application (PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTCentral/IoTApps/{resourceName}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTCentral/IoTApps/{resourceName}",
      operationId: "Apps_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<App> =>
          client.createOrUpdateApp({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            body: parsed.body as App,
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
