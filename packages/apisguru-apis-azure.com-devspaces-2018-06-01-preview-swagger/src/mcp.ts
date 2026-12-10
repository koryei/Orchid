import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ContainerHostMapping,
  type Controller,
  type ControllerConnectionDetailsList,
  type ControllerList,
  type ResourceProviderOperationList,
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

/** Semantic MCP server exposing every operation of the Azure Dev Spaces API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-devspaces-2018-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const HOST_MAPPING_PATH = "/providers/Microsoft.DevSpaces/locations/{location}/checkContainerHostMapping";
const OPERATIONS_PATH = "/providers/Microsoft.DevSpaces/operations";
const CONTROLLERS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.DevSpaces/controllers";
const CONTROLLERS_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers";
const CONTROLLER_PATH = `${CONTROLLERS_GROUP_PATH}/{name}`;
const CONNECTION_DETAILS_PATH = `${CONTROLLER_PATH}/listConnectionDetails`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-06-01-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Azure subscription ID that uniquely identifies the subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .describe("Resource group to which the resource belongs");

const controllerNameSchema = z
  .string()
  .min(3)
  .max(31)
  .regex(/^[a-zA-Z0-9](-?[a-zA-Z0-9])*$/)
  .describe("Name of the Azure Dev Spaces Controller resource");

const locationSchema = z.string().min(1).describe("Location of the container host, e.g. eastus");

const tagsSchema = z
  .record(z.string())
  .describe("Tags for the Azure Dev Spaces Controller");

const skuSchema = z
  .object({
    name: z.enum(["S1"]).describe("The name of the SKU for Azure Dev Spaces Controller"),
    tier: z.enum(["Standard"]).optional().describe("The tier of the SKU for Azure Dev Spaces Controller"),
  })
  .strict()
  .describe("Model representing SKU for Azure Dev Spaces Controller");

const controllerPropertiesSchema = z
  .object({
    dataPlaneFqdn: z.string().optional().describe("DNS name for accessing DataPlane services"),
    hostSuffix: z
      .string()
      .optional()
      .describe("DNS suffix for public endpoints running in the Azure Dev Spaces Controller"),
    provisioningState: z
      .enum(["Succeeded", "Failed", "Canceled", "Updating", "Creating", "Deleting", "Deleted"])
      .optional()
      .describe("Provisioning state of the Azure Dev Spaces Controller"),
    targetContainerHostCredentialsBase64: z
      .string()
      .optional()
      .describe("Credentials of the target container host (base64)"),
    targetContainerHostResourceId: z
      .string()
      .optional()
      .describe("Resource ID of the target container host"),
  })
  .strict()
  .describe("Properties of the Azure Dev Spaces Controller");

const controllerBodySchema = z
  .object({
    id: z.string().optional().describe("Fully qualified resource Id for the resource"),
    name: z.string().optional().describe("The name of the resource"),
    type: z.string().optional().describe("The type of the resource"),
    location: z.string().describe("Region where the Azure resource is located"),
    tags: tagsSchema.optional(),
    properties: controllerPropertiesSchema.optional(),
    sku: skuSchema.optional(),
  })
  .strict()
  .describe("Azure Dev Spaces Controller create parameters");

const containerHostMappingBodySchema = z
  .object({
    containerHostResourceId: z
      .string()
      .optional()
      .describe("ARM ID of the Container Host resource"),
    mappedControllerResourceId: z
      .string()
      .optional()
      .describe("ARM ID of the mapped Controller resource"),
  })
  .strict()
  .describe("Container host mapping body");

const operationsListSchema = z.object({ apiVersion: apiVersionSchema }).strict();

const hostMappingSchema = z
  .object({
    location: locationSchema,
    body: containerHostMappingBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const controllersListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const controllersListByResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const controllerSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: controllerNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const controllerCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: controllerNameSchema,
    body: controllerBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const controllerUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: controllerNameSchema,
    body: z
      .object({ tags: tagsSchema.optional() })
      .strict()
      .describe("Parameters for updating an Azure Dev Spaces Controller"),
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      name: "container_host_mappings_get_container_host_mapping",
      description:
        "Returns the container host mapping object for a container host resource ID if an associated controller " +
        `exists from POST ${HOST_MAPPING_PATH}.`,
      method: "POST",
      path: HOST_MAPPING_PATH,
      operationId: "ContainerHostMappings_GetContainerHostMapping",
      inputSchema: hostMappingSchema,
      handler: (input) =>
        run(hostMappingSchema, input, async (parsed): Promise<ContainerHostMapping> =>
          client.containerHostMappingsGetContainerHostMapping({
            location: parsed.location,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "operations_list",
      description:
        "Lists all the supported operations by the Microsoft.DevSpaces resource provider along with their " +
        `description from GET ${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<ResourceProviderOperationList> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "controllers_list",
      description:
        "Lists all the Azure Dev Spaces Controllers with their properties in the subscription from GET " +
        `${CONTROLLERS_PATH}.`,
      method: "GET",
      path: CONTROLLERS_PATH,
      operationId: "Controllers_List",
      inputSchema: controllersListSchema,
      handler: (input) =>
        run(controllersListSchema, input, async (parsed): Promise<ControllerList> =>
          client.controllersList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "controllers_list_by_resource_group",
      description:
        "Lists all the Azure Dev Spaces Controllers with their properties in the specified resource group and " +
        `subscription from GET ${CONTROLLERS_GROUP_PATH}.`,
      method: "GET",
      path: CONTROLLERS_GROUP_PATH,
      operationId: "Controllers_ListByResourceGroup",
      inputSchema: controllersListByResourceGroupSchema,
      handler: (input) =>
        run(controllersListByResourceGroupSchema, input, async (parsed): Promise<ControllerList> =>
          client.controllersListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "controllers_get",
      description: `Gets the properties for an Azure Dev Spaces Controller from GET ${CONTROLLER_PATH}.`,
      method: "GET",
      path: CONTROLLER_PATH,
      operationId: "Controllers_Get",
      inputSchema: controllerSchema,
      handler: (input) =>
        run(controllerSchema, input, async (parsed): Promise<Controller> =>
          client.controllersGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "controllers_create",
      description: `Creates an Azure Dev Spaces Controller with the specified create parameters from PUT ${CONTROLLER_PATH}.`,
      method: "PUT",
      path: CONTROLLER_PATH,
      operationId: "Controllers_Create",
      inputSchema: controllerCreateSchema,
      handler: (input) =>
        run(controllerCreateSchema, input, async (parsed): Promise<Controller> =>
          client.controllersCreate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "controllers_update",
      description: `Updates the properties of an existing Azure Dev Spaces Controller from PATCH ${CONTROLLER_PATH}.`,
      method: "PATCH",
      path: CONTROLLER_PATH,
      operationId: "Controllers_Update",
      inputSchema: controllerUpdateSchema,
      handler: (input) =>
        run(controllerUpdateSchema, input, async (parsed): Promise<Controller> =>
          client.controllersUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "controllers_delete",
      description: `Deletes an existing Azure Dev Spaces Controller from DELETE ${CONTROLLER_PATH}.`,
      method: "DELETE",
      path: CONTROLLER_PATH,
      operationId: "Controllers_Delete",
      inputSchema: controllerSchema,
      handler: (input) =>
        run(controllerSchema, input, async (parsed): Promise<undefined> =>
          client.controllersDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "controllers_list_connection_details",
      description:
        "Lists connection details for the underlying container resources of an Azure Dev Spaces Controller " +
        `from POST ${CONNECTION_DETAILS_PATH}.`,
      method: "POST",
      path: CONNECTION_DETAILS_PATH,
      operationId: "Controllers_ListConnectionDetails",
      inputSchema: controllerSchema,
      handler: (input) =>
        run(controllerSchema, input, async (parsed): Promise<ControllerConnectionDetailsList> =>
          client.controllersListConnectionDetails({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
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
