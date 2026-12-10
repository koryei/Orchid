import { z } from "zod";
import {
  ApiError,
  IoTSpacesClient,
  type IoTSpacesDescription,
  type IoTSpacesDescriptionListResult,
  type IoTSpacesNameAvailabilityInfo,
  type IoTSpacesPatchDescription,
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

/** Semantic MCP server exposing every operation of the Azure IoTSpaces API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-iotspaces-2017-10-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The subscription identifier (UUID).");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("The name of the resource group that contains the IoTSpaces instance.");
const resourceNameSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("The name of the IoTSpaces instance.");

const storageContainerSchema = z
  .object({
    connectionString: z.string().optional().describe("The connection string of the storage account."),
    containerName: z.string().optional().describe("The name of the storage container."),
    resourceGroup: z.string().optional().describe("The resource group of the storage account."),
    subscriptionId: z.string().optional().describe("The subscription identifier of the storage account."),
  })
  .strict();

const propertiesSchema = z
  .object({
    managementApiUrl: z.string().optional().describe("The management API endpoint."),
    provisioningState: z.string().optional().describe("The provisioning state of the instance."),
    storageContainer: storageContainerSchema
      .optional()
      .describe("The Azure Storage Container for file archive."),
    webPortalUrl: z.string().optional().describe("The management UI endpoint."),
  })
  .strict();

const skuSchema = z
  .object({
    name: z.string().min(1).describe("The name of the SKU (F1, S1, S2 or S3)."),
  })
  .strict();

const descriptionSchema = z
  .object({
    id: z.string().optional().describe("The resource identifier."),
    location: z.string().min(1).describe("The resource location."),
    name: z.string().optional().describe("The resource name."),
    tags: z.record(z.string()).optional().describe("The resource tags."),
    type: z.string().optional().describe("The resource type."),
    properties: propertiesSchema.optional().describe("The IoTSpaces instance properties."),
    sku: skuSchema.describe("Information about the SKU of the IoTSpaces instance."),
  })
  .strict();

const patchDescriptionSchema = z
  .object({
    properties: propertiesSchema.optional().describe("The IoTSpaces instance properties."),
    tags: z.record(z.string()).optional().describe("Instance tags."),
  })
  .strict();

const operationInputsSchema = z
  .object({
    name: z.string().min(1).describe("The name of the IoTSpaces service instance to check."),
  })
  .strict();

const emptySchema = z.object({}).strict();

const subscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const resourceGroupSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const resourceKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
  })
  .strict();

const updateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    body: patchDescriptionSchema.describe("The IoTSpaces instance metadata and security metadata."),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    body: descriptionSchema.describe("The IoTSpaces instance metadata and security metadata."),
  })
  .strict();

const checkNameSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    body: operationInputsSchema.describe(
      "Set the name parameter to the IoTSpaces instance name to check."
    ),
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
export function createMcpTools(client: IoTSpacesClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available IoTSpaces service REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.IoTSpaces/operations",
      operationId: "Operations_List",
      inputSchema: emptySchema,
      handler: (input) =>
        run(
          emptySchema,
          input,
          async (): Promise<OperationListResult> => client.listOperations()
        ),
    },
    {
      name: "iotspaces_list",
      description: "Get all the IoTSpaces instances in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.IoTSpaces/Graph",
      operationId: "IoTSpaces_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<IoTSpacesDescriptionListResult> => client.list(parsed.subscriptionId)
        ),
    },
    {
      name: "iotspaces_check_name_availability",
      description: "Check if an IoTSpaces instance name is available.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.IoTSpaces/checkNameAvailability",
      operationId: "IoTSpaces_CheckNameAvailability",
      inputSchema: checkNameSchema,
      handler: (input) =>
        run(
          checkNameSchema,
          input,
          async (parsed): Promise<IoTSpacesNameAvailabilityInfo> => {
            const body: OperationInputs = { name: parsed.body.name };
            return client.checkNameAvailability(parsed.subscriptionId, body);
          }
        ),
    },
    {
      name: "iotspaces_list_by_resource_group",
      description: "Get all the IoTSpaces instances in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTSpaces/Graph",
      operationId: "IoTSpaces_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(
          resourceGroupSchema,
          input,
          async (parsed): Promise<IoTSpacesDescriptionListResult> =>
            client.listByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "iotspaces_delete",
      description: "Delete an IoTSpaces instance.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTSpaces/Graph/{resourceName}",
      operationId: "IoTSpaces_Delete",
      inputSchema: resourceKeySchema,
      handler: (input) =>
        run(
          resourceKeySchema,
          input,
          async (parsed): Promise<IoTSpacesDescription | undefined> =>
            client.delete(parsed.subscriptionId, parsed.resourceGroupName, parsed.resourceName)
        ),
    },
    {
      name: "iotspaces_get",
      description: "Get the metadata of a IoTSpaces instance.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTSpaces/Graph/{resourceName}",
      operationId: "IoTSpaces_Get",
      inputSchema: resourceKeySchema,
      handler: (input) =>
        run(
          resourceKeySchema,
          input,
          async (parsed): Promise<IoTSpacesDescription> =>
            client.get(parsed.subscriptionId, parsed.resourceGroupName, parsed.resourceName)
        ),
    },
    {
      name: "iotspaces_update",
      description: "Update the metadata of a IoTSpaces instance.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTSpaces/Graph/{resourceName}",
      operationId: "IoTSpaces_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(
          updateSchema,
          input,
          async (parsed): Promise<IoTSpacesDescription> =>
            client.update(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.resourceName,
              parsed.body as IoTSpacesPatchDescription
            )
        ),
    },
    {
      name: "iotspaces_create_or_update",
      description: "Create or update the metadata of an IoTSpaces instance.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTSpaces/Graph/{resourceName}",
      operationId: "IoTSpaces_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<IoTSpacesDescription> =>
            client.createOrUpdate(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.resourceName,
              parsed.body as IoTSpacesDescription
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: IoTSpacesClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new IoTSpacesClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new IoTSpacesClient());
