import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ContainerHostMapping,
  type Controller,
  type ControllerConnectionDetailsList,
  type ControllerList,
  type ControllerUpdateParameters,
  type DevSpacesErrorResponse,
  type ListConnectionDetailsParameters,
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

/** Semantic MCP server exposing every operation of the Dev Spaces API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-devspaces-2019-04-01-swagger";
const SERVER_VERSION = "2019-04-01";

const subscriptionIdSchema = z.string().min(1).describe("Azure subscription ID (GUID)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .describe("Resource group to which the resource belongs");

const controllerNameSchema = z
  .string()
  .min(1)
  .max(63)
  .regex(/^[a-zA-Z0-9]([_-]*[a-zA-Z0-9])*$/, "must match ^[a-zA-Z0-9]([_-]*[a-zA-Z0-9])*$")
  .describe("Name of the Azure Dev Spaces Controller resource");

const locationSchema = z.string().min(1).describe("Location of the container host, e.g. eastus");

const tagsSchema = z
  .record(z.string())
  .optional()
  .describe("Tags for the Azure Dev Spaces Controller");

const skuSchema = z
  .object({
    name: z.enum(["S1"]).describe("The name of the SKU for Azure Dev Spaces Controller"),
    tier: z
      .enum(["Standard"])
      .optional()
      .describe("The tier of the SKU for Azure Dev Spaces Controller"),
  })
  .strict();

const controllerPropertiesSchema = z
  .object({
    provisioningState: z
      .enum(["Succeeded", "Failed", "Canceled", "Updating", "Creating", "Deleting", "Deleted"])
      .optional()
      .describe("Provisioning state of the Azure Dev Spaces Controller"),
    hostSuffix: z.string().optional().describe("DNS suffix for public endpoints"),
    dataPlaneFqdn: z.string().optional().describe("DNS name for accessing DataPlane services"),
    targetContainerHostResourceId: z
      .string()
      .min(1)
      .describe("Resource ID of the target container host"),
    targetContainerHostCredentialsBase64: z
      .string()
      .min(1)
      .describe("Credentials of the target container host (base64)"),
  })
  .strict();

const controllerSchema = z
  .object({
    id: z.string().optional().describe("Fully qualified resource Id for the resource"),
    name: z.string().optional().describe("The name of the resource"),
    type: z.string().optional().describe("The type of the resource"),
    location: z.string().min(1).describe("Region where the Azure resource is located"),
    tags: tagsSchema,
    sku: skuSchema,
    properties: controllerPropertiesSchema,
  })
  .strict();

const controllerUpdateSchema = z
  .object({
    tags: tagsSchema,
    properties: z
      .object({
        targetContainerHostCredentialsBase64: z
          .string()
          .min(1)
          .optional()
          .describe("Credentials of the target container host (base64)"),
      })
      .strict()
      .optional(),
  })
  .strict();

const controllerRefShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  name: controllerNameSchema,
};

const operationsInputSchema = z.object({}).strict();

const listControllersInputSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const listByResourceGroupInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
  })
  .strict();

const controllerRefInputSchema = z.object(controllerRefShape).strict();

const createControllerInputSchema = z.object({ ...controllerRefShape, body: controllerSchema }).strict();

const updateControllerInputSchema = z
  .object({ ...controllerRefShape, body: controllerUpdateSchema })
  .strict();

const listConnectionDetailsInputSchema = z
  .object({
    ...controllerRefShape,
    body: z
      .object({
        targetContainerHostResourceId: z
          .string()
          .min(1)
          .describe("Resource ID of the target container host mapped to the Controller"),
      })
      .strict(),
  })
  .strict();

const containerHostMappingInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    location: locationSchema,
    body: z
      .object({
        containerHostResourceId: z
          .string()
          .min(1)
          .optional()
          .describe("ARM ID of the Container Host resource"),
        mappedControllerResourceId: z
          .string()
          .min(1)
          .optional()
          .describe("ARM ID of the mapped Controller resource"),
      })
      .strict(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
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
        "List every operation supported by the Microsoft.DevSpaces resource provider along with its description (GET /providers/Microsoft.DevSpaces/operations).",
      method: "GET",
      path: "/providers/Microsoft.DevSpaces/operations",
      operationId: "Operations_List",
      inputSchema: operationsInputSchema,
      handler: (input) =>
        run(operationsInputSchema, input, async (): Promise<ResourceProviderOperationList> =>
          client.listOperations()
        ),
    },
    {
      name: "controllers_list",
      description:
        "List all Azure Dev Spaces Controllers with their properties in a subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.DevSpaces/controllers).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DevSpaces/controllers",
      operationId: "Controllers_List",
      inputSchema: listControllersInputSchema,
      handler: (input) =>
        run(listControllersInputSchema, input, async (parsed): Promise<ControllerList> =>
          client.listControllers({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "controllers_list_by_resource_group",
      description:
        "List all Azure Dev Spaces Controllers in a resource group and subscription (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers",
      operationId: "Controllers_ListByResourceGroup",
      inputSchema: listByResourceGroupInputSchema,
      handler: (input) =>
        run(listByResourceGroupInputSchema, input, async (parsed): Promise<ControllerList> =>
          client.listControllersByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
          })
        ),
    },
    {
      name: "controllers_get",
      description:
        "Get the properties of a single Azure Dev Spaces Controller (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers/{name}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers/{name}",
      operationId: "Controllers_Get",
      inputSchema: controllerRefInputSchema,
      handler: (input) =>
        run(controllerRefInputSchema, input, async (parsed): Promise<Controller> =>
          client.getController(parsed)
        ),
    },
    {
      name: "controllers_create",
      description:
        "Create an Azure Dev Spaces Controller with the specified create parameters (PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers/{name}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers/{name}",
      operationId: "Controllers_Create",
      inputSchema: createControllerInputSchema,
      handler: (input) =>
        run(createControllerInputSchema, input, async (parsed): Promise<Controller> =>
          client.createController(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
            },
            parsed.body as Controller
          )
        ),
    },
    {
      name: "controllers_update",
      description:
        "Update the properties of an existing Azure Dev Spaces Controller (PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers/{name}).",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers/{name}",
      operationId: "Controllers_Update",
      inputSchema: updateControllerInputSchema,
      handler: (input) =>
        run(updateControllerInputSchema, input, async (parsed): Promise<Controller> =>
          client.updateController(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
            },
            parsed.body as ControllerUpdateParameters
          )
        ),
    },
    {
      name: "controllers_delete",
      description:
        "Delete an existing Azure Dev Spaces Controller (DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers/{name}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers/{name}",
      operationId: "Controllers_Delete",
      inputSchema: controllerRefInputSchema,
      handler: (input) =>
        run(controllerRefInputSchema, input, async (parsed): Promise<null> => {
          await client.deleteController(parsed);
          return null;
        }),
    },
    {
      name: "controllers_list_connection_details",
      description:
        "List connection details for the underlying container resources of an Azure Dev Spaces Controller (POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers/{name}/listConnectionDetails).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers/{name}/listConnectionDetails",
      operationId: "Controllers_ListConnectionDetails",
      inputSchema: listConnectionDetailsInputSchema,
      handler: (input) =>
        run(
          listConnectionDetailsInputSchema,
          input,
          async (parsed): Promise<ControllerConnectionDetailsList> =>
            client.listConnectionDetails(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                name: parsed.name,
              },
              parsed.body as ListConnectionDetailsParameters
            )
        ),
    },
    {
      name: "container_host_mappings_get_container_host_mapping",
      description:
        "Return the container host mapping object for a container host resource ID when an associated Controller exists (POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/locations/{location}/checkContainerHostMapping).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/locations/{location}/checkContainerHostMapping",
      operationId: "ContainerHostMappings_GetContainerHostMapping",
      inputSchema: containerHostMappingInputSchema,
      handler: (input) =>
        run(
          containerHostMappingInputSchema,
          input,
          async (parsed): Promise<ContainerHostMapping | undefined> =>
            client.getContainerHostMapping(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                location: parsed.location,
              },
              parsed.body as ContainerHostMapping
            )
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

export type { Controller, ControllerList, DevSpacesErrorResponse };
