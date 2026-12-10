import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type OperationListResult,
  type RegenerateCredentialParameters,
  type Registry,
  type RegistryCreateParameters,
  type RegistryListCredentialsResult,
  type RegistryListResult,
  type RegistryNameCheckRequest,
  type RegistryNameStatus,
  type RegistryUpdateParameters,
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

/** Semantic MCP server exposing every operation of the Azure Container Registry Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-containerregistry-2017-03-01-swagger";
const SERVER_VERSION = "0.0.1";

const PROVIDER_BASE = "/providers/Microsoft.ContainerRegistry";
const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerRegistry";
const REGISTRY_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The Microsoft Azure subscription ID");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2017-03-01)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group to which the container registry belongs");

const registryNameSchema = z
  .string()
  .min(5)
  .max(50)
  .regex(/^[a-zA-Z0-9]+$/)
  .describe("The name of the container registry");

const passwordNameSchema = z
  .enum(["password", "password2"])
  .describe("Specifies name of the password which should be regenerated -- password or password2");

const skuSchema = z
  .object({
    name: z.string().min(1).describe("The SKU name of the container registry. Required for registry creation."),
    tier: z.enum(["Basic"]).optional().describe("The SKU tier based on the SKU name."),
  })
  .strict();

const storageAccountParametersSchema = z
  .object({
    name: z.string().min(1).describe("The name of the storage account."),
    accessKey: z.string().min(1).describe("The access key to the storage account."),
  })
  .strict();

const storageAccountPropertiesSchema = z
  .object({
    name: z.string().min(1).optional().describe("The name of the storage account."),
  })
  .strict();

const registryPropertiesSchema = z
  .object({
    adminUserEnabled: z.boolean().optional().describe("Whether the admin user is enabled."),
    creationDate: z.string().min(1).optional().describe("The creation date of the registry in ISO8601 format."),
    loginServer: z.string().min(1).optional().describe("The URL that can be used to log into the registry."),
    provisioningState: z.enum(["Creating", "Succeeded"]).optional(),
    storageAccount: storageAccountPropertiesSchema.optional(),
  })
  .strict();

const registryPropertiesCreateSchema = z
  .object({
    adminUserEnabled: z.boolean().optional(),
    storageAccount: storageAccountParametersSchema,
  })
  .strict();

const registryPropertiesUpdateSchema = z
  .object({
    adminUserEnabled: z.boolean().optional(),
    storageAccount: storageAccountParametersSchema.optional(),
  })
  .strict();

const registryCreateSchema = z
  .object({
    location: z.string().min(1).describe("The location of the container registry."),
    properties: registryPropertiesCreateSchema.optional(),
    sku: skuSchema,
    tags: z.record(z.string()).optional().describe("The tags for the container registry."),
  })
  .strict();

const registryUpdateSchema = z
  .object({
    properties: registryPropertiesUpdateSchema.optional(),
    tags: z.record(z.string()).optional().describe("The tags for the container registry."),
  })
  .strict();

const operationsSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const registryParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    registryName: registryNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const checkNameSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    name: z
      .string()
      .min(5)
      .max(50)
      .regex(/^[a-zA-Z0-9]+$/)
      .describe("The name of the container registry."),
    type: z
      .enum(["Microsoft.ContainerRegistry/registries"])
      .optional()
      .describe("The resource type of the container registry."),
    apiVersion: apiVersionSchema,
  })
  .strict();

const createRegistryInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    registryName: registryNameSchema,
    registry: registryCreateSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateRegistryInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    registryName: registryNameSchema,
    parameters: registryUpdateSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const regenerateCredentialInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    registryName: registryNameSchema,
    name: passwordNameSchema,
    apiVersion: apiVersionSchema,
  })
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
      description: "Lists all of the available Azure Container Registry REST API operations.",
      method: "GET",
      path: `${PROVIDER_BASE}/operations`,
      operationId: "Operations_List",
      inputSchema: operationsSchema,
      handler: (input) =>
        run(operationsSchema, input, async (parsed): Promise<OperationListResult> =>
          client.listOperations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "registries_check_name_availability",
      description:
        "Checks whether the container registry name is available for use. The name must contain only alphanumeric characters, be globally unique, and between 5 and 50 characters in length.",
      method: "POST",
      path: `${SUBSCRIPTION_BASE}/checkNameAvailability`,
      operationId: "Registries_CheckNameAvailability",
      inputSchema: checkNameSchema,
      handler: (input) =>
        run(checkNameSchema, input, async (parsed): Promise<RegistryNameStatus> => {
          const body: RegistryNameCheckRequest = {
            name: parsed.name,
            type: parsed.type ?? "Microsoft.ContainerRegistry/registries",
          };
          return client.checkNameAvailability(body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "registries_list",
      description: "Lists all the container registries under the specified subscription.",
      method: "GET",
      path: `${SUBSCRIPTION_BASE}/registries`,
      operationId: "Registries_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<RegistryListResult> =>
          client.listRegistries({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "registries_list_by_resource_group",
      description: "Lists all the container registries under the specified resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries",
      operationId: "Registries_ListByResourceGroup",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<RegistryListResult> =>
          client.listByResourceGroup(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "registries_get",
      description: "Gets the properties of the specified container registry.",
      method: "GET",
      path: REGISTRY_BASE,
      operationId: "Registries_Get",
      inputSchema: registryParamsSchema,
      handler: (input) =>
        run(registryParamsSchema, input, async (parsed): Promise<Registry> =>
          client.getRegistry(
            { resourceGroupName: parsed.resourceGroupName, registryName: parsed.registryName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "registries_create",
      description: "Creates a container registry with the specified parameters (long running operation).",
      method: "PUT",
      path: REGISTRY_BASE,
      operationId: "Registries_Create",
      inputSchema: createRegistryInputSchema,
      handler: (input) =>
        run(createRegistryInputSchema, input, async (parsed): Promise<Registry> => {
          const body: RegistryCreateParameters = parsed.registry;
          return client.createRegistry(
            { resourceGroupName: parsed.resourceGroupName, registryName: parsed.registryName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "registries_update",
      description: "Updates a container registry with the specified parameters.",
      method: "PATCH",
      path: REGISTRY_BASE,
      operationId: "Registries_Update",
      inputSchema: updateRegistryInputSchema,
      handler: (input) =>
        run(updateRegistryInputSchema, input, async (parsed): Promise<Registry> => {
          const body: RegistryUpdateParameters = parsed.parameters;
          return client.updateRegistry(
            { resourceGroupName: parsed.resourceGroupName, registryName: parsed.registryName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "registries_delete",
      description: "Deletes a container registry.",
      method: "DELETE",
      path: REGISTRY_BASE,
      operationId: "Registries_Delete",
      inputSchema: registryParamsSchema,
      handler: (input) =>
        run(registryParamsSchema, input, async (parsed): Promise<null> => {
          await client.deleteRegistry(
            { resourceGroupName: parsed.resourceGroupName, registryName: parsed.registryName },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "registries_list_credentials",
      description: "Lists the login credentials for the specified container registry.",
      method: "POST",
      path: `${REGISTRY_BASE}/listCredentials`,
      operationId: "Registries_ListCredentials",
      inputSchema: registryParamsSchema,
      handler: (input) =>
        run(registryParamsSchema, input, async (parsed): Promise<RegistryListCredentialsResult> =>
          client.listCredentials(
            { resourceGroupName: parsed.resourceGroupName, registryName: parsed.registryName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "registries_regenerate_credential",
      description: "Regenerates one of the login credentials for the specified container registry.",
      method: "POST",
      path: `${REGISTRY_BASE}/regenerateCredential`,
      operationId: "Registries_RegenerateCredential",
      inputSchema: regenerateCredentialInputSchema,
      handler: (input) =>
        run(regenerateCredentialInputSchema, input, async (parsed): Promise<RegistryListCredentialsResult> => {
          const body: RegenerateCredentialParameters = { name: parsed.name };
          return client.regenerateCredential(
            { resourceGroupName: parsed.resourceGroupName, registryName: parsed.registryName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
