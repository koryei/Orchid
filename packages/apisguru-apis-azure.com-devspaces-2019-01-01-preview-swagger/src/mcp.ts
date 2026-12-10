import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Azure Dev Spaces RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-devspaces-2019-01-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.DevSpaces/operations";
const CONTROLLERS_SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.DevSpaces/controllers";
const CONTROLLERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers";
const CONTROLLER_PATH = `${CONTROLLERS_PATH}/{name}`;
const CONNECTION_DETAILS_PATH = `${CONTROLLER_PATH}/listConnectionDetails`;
const CONTAINER_HOST_MAPPING_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/locations/{location}/checkContainerHostMapping";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-01-01-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Azure subscription ID");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .describe("Resource group to which the resource belongs");

const controllerNameSchema = z
  .string()
  .min(3)
  .max(31)
  .regex(/^[a-zA-Z0-9](-?[a-zA-Z0-9])*$/, "must match ^[a-zA-Z0-9](-?[a-zA-Z0-9])*$")
  .describe("Name of the Azure Dev Spaces Controller resource");

const skuSchema = z
  .object({
    name: z.enum(["S1"]).describe("The name of the SKU"),
    tier: z.enum(["Standard"]).optional().describe("The tier of the SKU"),
  })
  .strict();

const controllerPropertiesSchema = z
  .object({
    dataPlaneFqdn: z.string().optional().describe("DNS name for accessing DataPlane services"),
    hostSuffix: z.string().optional().describe("DNS suffix for public endpoints"),
    provisioningState: z
      .enum(["Succeeded", "Failed", "Canceled", "Updating", "Creating", "Deleting", "Deleted"])
      .optional()
      .describe("Provisioning state of the controller"),
    targetContainerHostCredentialsBase64: z
      .string()
      .optional()
      .describe("Credentials of the target container host (base64)"),
    targetContainerHostResourceId: z.string().optional().describe("Resource ID of the target container host"),
  })
  .strict();

const controllerSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().min(1).describe("Region where the Azure resource is located"),
    tags: z.record(z.string()).optional().describe("Tags for the Azure resource"),
    properties: controllerPropertiesSchema,
    sku: skuSchema,
  })
  .strict();

const controllerUpdateParametersSchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Tags for the Azure Dev Spaces Controller"),
  })
  .strict();

const containerHostMappingSchema = z
  .object({
    containerHostResourceId: z.string().optional().describe("ARM ID of the Container Host resource"),
    mappedControllerResourceId: z.string().optional().describe("ARM ID of the mapped Controller resource"),
  })
  .strict();

const operationsListSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const controllerSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: controllerNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const controllerUpdateInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: controllerNameSchema,
    body: controllerUpdateParametersSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const controllerCreateInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: controllerNameSchema,
    body: controllerSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const containerHostMappingInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    location: z.string().min(1).describe("Location of the container host"),
    body: containerHostMappingSchema,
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
        `${CONTROLLERS_SUBSCRIPTION_PATH}.`,
      method: "GET",
      path: CONTROLLERS_SUBSCRIPTION_PATH,
      operationId: "Controllers_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<ControllerList> =>
          client.controllersList({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "controllers_list_by_resource_group",
      description:
        "Lists all the Azure Dev Spaces Controllers with their properties in the specified resource group and " +
        `subscription from GET ${CONTROLLERS_PATH}.`,
      method: "GET",
      path: CONTROLLERS_PATH,
      operationId: "Controllers_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<ControllerList> =>
          client.controllersListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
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
      inputSchema: controllerSchemaInput,
      handler: (input) =>
        run(controllerSchemaInput, input, async (parsed): Promise<void> => {
          await client.controllersDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
          });
          return undefined;
        }),
    },
    {
      name: "controllers_get",
      description: `Gets the properties for an Azure Dev Spaces Controller from GET ${CONTROLLER_PATH}.`,
      method: "GET",
      path: CONTROLLER_PATH,
      operationId: "Controllers_Get",
      inputSchema: controllerSchemaInput,
      handler: (input) =>
        run(controllerSchemaInput, input, async (parsed): Promise<Controller> =>
          client.controllersGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "controllers_update",
      description:
        "Updates the properties of an existing Azure Dev Spaces Controller with the specified update " +
        `parameters from PATCH ${CONTROLLER_PATH}.`,
      method: "PATCH",
      path: CONTROLLER_PATH,
      operationId: "Controllers_Update",
      inputSchema: controllerUpdateInputSchema,
      handler: (input) =>
        run(controllerUpdateInputSchema, input, async (parsed): Promise<Controller> =>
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
      name: "controllers_create",
      description:
        "Creates an Azure Dev Spaces Controller with the specified create parameters from PUT " +
        `${CONTROLLER_PATH}.`,
      method: "PUT",
      path: CONTROLLER_PATH,
      operationId: "Controllers_Create",
      inputSchema: controllerCreateInputSchema,
      handler: (input) =>
        run(controllerCreateInputSchema, input, async (parsed): Promise<Controller> =>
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
      name: "controllers_list_connection_details",
      description:
        "Lists connection details for the underlying container resources of an Azure Dev Spaces Controller " +
        `from POST ${CONNECTION_DETAILS_PATH}.`,
      method: "POST",
      path: CONNECTION_DETAILS_PATH,
      operationId: "Controllers_ListConnectionDetails",
      inputSchema: controllerSchemaInput,
      handler: (input) =>
        run(controllerSchemaInput, input, async (parsed): Promise<ControllerConnectionDetailsList> =>
          client.controllersListConnectionDetails({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "container_host_mappings_get_container_host_mapping",
      description:
        "Returns a container host mapping object for a container host resource ID if an associated controller " +
        `exists from POST ${CONTAINER_HOST_MAPPING_PATH}.`,
      method: "POST",
      path: CONTAINER_HOST_MAPPING_PATH,
      operationId: "ContainerHostMappings_GetContainerHostMapping",
      inputSchema: containerHostMappingInputSchema,
      handler: (input) =>
        run(containerHostMappingInputSchema, input, async (parsed): Promise<ContainerHostMapping> =>
          client.containerHostMappingsGetContainerHostMapping({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            location: parsed.location,
            body: parsed.body,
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

export type { ClientOptions };
