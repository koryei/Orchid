import { z } from "zod";
import {
  ApiError,
  ContainerRegistryClient,
  type Registry,
  type RegistryCredentials,
  type RegistryListResult,
  type RegistryNameStatus,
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

/** Semantic MCP server exposing every operation of the Azure Container Registry API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-containerregistry-2016-06-27-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The Microsoft Azure subscription ID.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group to which the container registry belongs.");
const registryNameSchema = z.string().min(1).describe("The name of the container registry.");

const storageAccountSchema = z
  .object({
    accessKey: z.string().describe("The access key to the storage account."),
    name: z.string().describe("The name of the storage account."),
  })
  .strict();

const registryPropertiesSchema = z
  .object({
    adminUserEnabled: z
      .boolean()
      .optional()
      .describe("Whether the admin user is enabled. This value is false by default."),
    creationDate: z
      .string()
      .optional()
      .describe("The creation date of the container registry in ISO8601 format."),
    loginServer: z
      .string()
      .optional()
      .describe("The URL that can be used to log into the container registry."),
    storageAccount: storageAccountSchema.describe("The storage account for the registry."),
  })
  .strict();

const registrySchema = z
  .object({
    id: z.string().optional().describe("The resource ID."),
    location: z
      .string()
      .min(1)
      .describe("The location of the resource. Cannot be changed after creation."),
    name: z.string().optional().describe("The name of the resource."),
    tags: z.record(z.string()).optional().describe("The tags of the resource."),
    type: z.string().optional().describe("The type of the resource."),
    properties: registryPropertiesSchema.optional().describe("The registry properties."),
  })
  .strict();

const registryUpdateParametersSchema = z
  .object({
    properties: z
      .object({
        adminUserEnabled: z.boolean().optional().describe("Whether the admin user is enabled."),
        storageAccount: storageAccountSchema.optional().describe("The storage account for the registry."),
      })
      .strict()
      .optional()
      .describe("The properties to update."),
    tags: z.record(z.string()).optional().describe("The resource tags for the container registry."),
  })
  .strict();

const checkNameAvailabilitySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    body: z
      .object({
        name: z.string().min(1).describe("The name of the container registry."),
        type: z
          .literal("Microsoft.ContainerRegistry/registries")
          .describe('The resource type. Must be "Microsoft.ContainerRegistry/registries".'),
      })
      .strict()
      .describe("The object containing information for the availability request."),
  })
  .strict();

const subscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
  })
  .strict();

const registryKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    registryName: registryNameSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    registryName: registryNameSchema,
    body: registrySchema.describe("The parameters for creating or updating a container registry."),
  })
  .strict();

const updateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    registryName: registryNameSchema,
    body: registryUpdateParametersSchema.describe("The parameters for updating a container registry."),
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
export function createMcpTools(client: ContainerRegistryClient): readonly McpTool[] {
  return [
    {
      name: "registries_check_name_availability",
      description:
        "Checks whether the container registry name is available. The name must contain only alphanumeric characters, be globally unique, and between 5 and 60 characters in length.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerRegistry/checkNameAvailability",
      operationId: "Registries_CheckNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(
          checkNameAvailabilitySchema,
          input,
          async (parsed): Promise<RegistryNameStatus> =>
            client.checkNameAvailability(parsed.subscriptionId, parsed.body)
        ),
    },
    {
      name: "registries_list",
      description: "Lists all the available container registries under the specified subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerRegistry/registries",
      operationId: "Registries_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<RegistryListResult> => client.listRegistries(parsed.subscriptionId)
        ),
    },
    {
      name: "registries_list_by_resource_group",
      description:
        "Lists all the available container registries under the specified resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries",
      operationId: "Registries_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(
          resourceGroupSchema,
          input,
          async (parsed): Promise<RegistryListResult> =>
            client.listRegistriesByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "registries_get_properties",
      description: "Gets the properties of the specified container registry.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}",
      operationId: "Registries_GetProperties",
      inputSchema: registryKeySchema,
      handler: (input) =>
        run(
          registryKeySchema,
          input,
          async (parsed): Promise<Registry> =>
            client.getRegistryProperties(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.registryName
            )
        ),
    },
    {
      name: "registries_create_or_update",
      description: "Creates or updates a container registry with the specified parameters.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}",
      operationId: "Registries_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<Registry> =>
            client.createOrUpdateRegistry(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.registryName,
              parsed.body
            )
        ),
    },
    {
      name: "registries_update",
      description: "Updates a container registry with the specified parameters.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}",
      operationId: "Registries_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(
          updateSchema,
          input,
          async (parsed): Promise<Registry> =>
            client.updateRegistry(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.registryName,
              parsed.body
            )
        ),
    },
    {
      name: "registries_delete",
      description: "Deletes a container registry.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}",
      operationId: "Registries_Delete",
      inputSchema: registryKeySchema,
      handler: (input) =>
        run(registryKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteRegistry(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.registryName
          );
          return null;
        }),
    },
    {
      name: "registries_get_credentials",
      description: "Gets the administrator login credentials for the specified container registry.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/getCredentials",
      operationId: "Registries_GetCredentials",
      inputSchema: registryKeySchema,
      handler: (input) =>
        run(
          registryKeySchema,
          input,
          async (parsed): Promise<RegistryCredentials> =>
            client.getCredentials(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.registryName
            )
        ),
    },
    {
      name: "registries_regenerate_credentials",
      description:
        "Regenerates the administrator login credentials for the specified container registry.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/regenerateCredentials",
      operationId: "Registries_RegenerateCredentials",
      inputSchema: registryKeySchema,
      handler: (input) =>
        run(
          registryKeySchema,
          input,
          async (parsed): Promise<RegistryCredentials> =>
            client.regenerateCredentials(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.registryName
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ContainerRegistryClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ContainerRegistryClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ContainerRegistryClient());
