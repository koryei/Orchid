import { z } from "zod";
import {
  ApiError,
  IotCentralClient,
  type App,
  type AppListResult,
  type AppNameAvailabilityInfo,
  type AppPatch,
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

/** Semantic MCP server exposing every operation of the Azure IoT Central API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-iotcentral-2017-07-01-privatepreview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The subscription identifier.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the IoT Central application.");
const resourceNameSchema = z.string().min(1).describe("The ARM resource name of the IoT Central application.");

const tagsSchema = z.record(z.string()).describe("Resource tags.");

const appPropertiesSchema = z.object({
  applicationId: z.string().optional().describe("The ID of the application."),
  displayName: z
    .string()
    .regex(/^.{1,200}$/s)
    .optional()
    .describe("The display name of the application."),
  subdomain: z
    .string()
    .regex(/^[a-z0-9-]{1,63}$/)
    .optional()
    .describe("The subdomain of the application."),
  template: z
    .string()
    .optional()
    .describe("The ID of the application template used as a blueprint for the application."),
});

const appSkuInfoSchema = z.object({
  name: z.enum(["F1", "S1"]).describe("The name of the SKU."),
});

const appSchema = z
  .object({
    id: z.string().optional().describe("The ARM resource identifier."),
    location: z.string().min(1).describe("The resource location."),
    name: z.string().optional().describe("The ARM resource name."),
    tags: tagsSchema.optional(),
    type: z.string().optional().describe("The resource type."),
    properties: appPropertiesSchema.optional(),
    sku: appSkuInfoSchema,
  })
  .strict();

const appPatchSchema = z
  .object({
    properties: appPropertiesSchema.optional(),
    tags: tagsSchema.optional(),
  })
  .strict();

const listOperationsSchema = z.object({}).strict();

const subscriptionOnlySchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const checkNameAvailabilitySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    name: z.string().min(1).describe("The name of the IoT Central application instance to check."),
  })
  .strict();

const resourceGroupOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
  })
  .strict();

const appKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
  })
  .strict();

const createOrUpdateAppSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    body: appSchema.describe("The IoT Central application metadata and security metadata."),
  })
  .strict();

const updateAppSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    body: appPatchSchema.describe("The IoT Central application metadata and security metadata."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: IotCentralClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available IoT Central application REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.IoTCentral/operations",
      operationId: "Operations_List",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(
          listOperationsSchema,
          input,
          async (): Promise<OperationListResult> => client.listOperations()
        ),
    },
    {
      name: "apps_list_by_subscription",
      description: "Get all IoT Central Applications in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.IoTCentral/IoTApps",
      operationId: "Apps_ListBySubscription",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(
          subscriptionOnlySchema,
          input,
          async (parsed): Promise<AppListResult> => client.listAppsBySubscription(parsed.subscriptionId)
        ),
    },
    {
      name: "apps_check_name_availability",
      description: "Check if an IoT Central application name is available.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.IoTCentral/checkNameAvailability",
      operationId: "Apps_CheckNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(
          checkNameAvailabilitySchema,
          input,
          async (parsed): Promise<AppNameAvailabilityInfo> =>
            client.checkNameAvailability(parsed.subscriptionId, { name: parsed.name })
        ),
    },
    {
      name: "apps_list_by_resource_group",
      description: "Get all the IoT Central Applications in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTCentral/IoTApps",
      operationId: "Apps_ListByResourceGroup",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(
          resourceGroupOnlySchema,
          input,
          async (parsed): Promise<AppListResult> =>
            client.listAppsByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "apps_delete",
      description: "Delete an IoT Central application.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTCentral/IoTApps/{resourceName}",
      operationId: "Apps_Delete",
      inputSchema: appKeySchema,
      handler: (input) =>
        run(appKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteApp(parsed);
          return null;
        }),
    },
    {
      name: "apps_get",
      description: "Get the metadata of an IoT Central application.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTCentral/IoTApps/{resourceName}",
      operationId: "Apps_Get",
      inputSchema: appKeySchema,
      handler: (input) =>
        run(
          appKeySchema,
          input,
          async (parsed): Promise<App> => client.getApp(parsed)
        ),
    },
    {
      name: "apps_update",
      description: "Update the metadata of an IoT Central application.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTCentral/IoTApps/{resourceName}",
      operationId: "Apps_Update",
      inputSchema: updateAppSchema,
      handler: (input) =>
        run(
          updateAppSchema,
          input,
          async (parsed): Promise<App> =>
            client.updateApp(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                resourceName: parsed.resourceName,
              },
              parsed.body
            )
        ),
    },
    {
      name: "apps_create_or_update",
      description:
        "Create or update the metadata of an IoT Central application, combining modified values with a retrieved body.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTCentral/IoTApps/{resourceName}",
      operationId: "Apps_CreateOrUpdate",
      inputSchema: createOrUpdateAppSchema,
      handler: (input) =>
        run(
          createOrUpdateAppSchema,
          input,
          async (parsed): Promise<App> =>
            client.createOrUpdateApp(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                resourceName: parsed.resourceName,
              },
              parsed.body
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: IotCentralClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new IotCentralClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new IotCentralClient());
