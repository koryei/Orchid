import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApiCollection,
  type ApiContract,
  type AssociationContract,
  type ClientOptions,
  type EntityTagResult,
  type GatewayCollection,
  type GatewayContract,
  type GatewayHostnameConfigurationCollection,
  type GatewayHostnameConfigurationContract,
  type GatewayKeysContract,
  type GatewayTokenContract,
  type JsonObject,
  type StatusResult,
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

/** Semantic MCP server exposing every operation of the gateway API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12-21";
const SERVER_VERSION = "2019-12-01-preview";

const SERVICE_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const GATEWAYS = `${SERVICE_ROOT}/gateways`;
const GATEWAY = `${GATEWAYS}/{gatewayId}`;
const HOSTNAMES = `${GATEWAY}/hostnameConfigurations`;
const HOSTNAME = `${HOSTNAMES}/{hcId}`;
const GATEWAY_APIS = `${GATEWAY}/apis`;
const GATEWAY_API = `${GATEWAY_APIS}/{apiId}`;

const subscriptionIdField = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; defaults to the client configuration");
const resourceGroupField = z
  .string()
  .min(1)
  .optional()
  .describe("Resource group name; defaults to the client configuration");
const serviceField = z
  .string()
  .min(1)
  .optional()
  .describe("API Management service name; defaults to the client configuration");
const gatewayIdField = z.string().min(1).describe("Gateway identifier");
const topField = z.number().int().nonnegative().optional().describe("Maximum number of records to return");
const skipField = z.number().int().nonnegative().optional().describe("Number of records to skip");

const serviceScope = {
  subscriptionId: subscriptionIdField,
  resourceGroupName: resourceGroupField,
  serviceName: serviceField,
};

const gatewayScope = {
  ...serviceScope,
  gatewayId: gatewayIdField,
};

const paging = { top: topField, skip: skipField };

const jsonBody = z.record(z.unknown()).describe("Azure Resource Manager request payload");

const listGatewaysSchema = z.object({ ...serviceScope, ...paging }).strict();
const gatewayEntityTagSchema = z.object({ ...gatewayScope }).strict();
const getGatewaySchema = z.object({ ...gatewayScope }).strict();
const createGatewaySchema = z
  .object({ ...gatewayScope, body: jsonBody, ifMatch: z.string().min(1).optional() })
  .strict();
const updateGatewaySchema = z
  .object({ ...gatewayScope, body: jsonBody, ifMatch: z.string().min(1) })
  .strict();
const deleteGatewaySchema = z.object({ ...gatewayScope, ifMatch: z.string().min(1) }).strict();
const gatewayKeysSchema = z.object({ ...gatewayScope }).strict();
const regenerateKeySchema = z.object({ ...gatewayScope, body: jsonBody }).strict();
const generateTokenSchema = z.object({ ...gatewayScope, body: jsonBody }).strict();
const listHostnamesSchema = z.object({ ...gatewayScope, ...paging }).strict();
const hostnameEntityTagSchema = z
  .object({ ...gatewayScope, hcId: z.string().min(1).describe("Hostname configuration identifier") })
  .strict();
const getHostnameSchema = hostnameEntityTagSchema;
const createHostnameSchema = z
  .object({
    ...gatewayScope,
    hcId: z.string().min(1).describe("Hostname configuration identifier"),
    body: jsonBody,
  })
  .strict();
const deleteHostnameSchema = hostnameEntityTagSchema;
const listGatewayApisSchema = z.object({ ...gatewayScope, ...paging }).strict();
const apiEntityTagSchema = z
  .object({ ...gatewayScope, apiId: z.string().min(1).describe("API identifier") })
  .strict();
const createGatewayApiSchema = z
  .object({ ...gatewayScope, apiId: z.string().min(1).describe("API identifier"), body: jsonBody.optional() })
  .strict();
const deleteGatewayApiSchema = apiEntityTagSchema;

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
      name: "gateway_list_by_service",
      description: `Lists a collection of gateways registered with service instance (${"GET"} ${GATEWAYS}).`,
      method: "GET",
      path: GATEWAYS,
      operationId: "Gateway_ListByService",
      inputSchema: listGatewaysSchema,
      handler: (input) =>
        run(listGatewaysSchema, input, async (parsed): Promise<GatewayCollection> =>
          client.listGateways(parsed)
        ),
    },
    {
      name: "gateway_get_entity_tag",
      description: `Gets the entity state (Etag) version of the Gateway specified by its identifier (HEAD ${GATEWAY}).`,
      method: "HEAD",
      path: GATEWAY,
      operationId: "Gateway_GetEntityTag",
      inputSchema: gatewayEntityTagSchema,
      handler: (input) =>
        run(gatewayEntityTagSchema, input, async (parsed): Promise<EntityTagResult> =>
          client.getGatewayEntityTag(parsed)
        ),
    },
    {
      name: "gateway_get",
      description: `Gets the details of the Gateway specified by its identifier (GET ${GATEWAY}).`,
      method: "GET",
      path: GATEWAY,
      operationId: "Gateway_Get",
      inputSchema: getGatewaySchema,
      handler: (input) =>
        run(getGatewaySchema, input, async (parsed): Promise<GatewayContract> => client.getGateway(parsed)),
    },
    {
      name: "gateway_create_or_update",
      description: `Creates or updates a Gateway to be used in Api Management instance (PUT ${GATEWAY}).`,
      method: "PUT",
      path: GATEWAY,
      operationId: "Gateway_CreateOrUpdate",
      inputSchema: createGatewaySchema,
      handler: (input) =>
        run(createGatewaySchema, input, async (parsed): Promise<GatewayContract> =>
          client.createOrUpdateGateway({
            ...parsed,
            body: parsed.body as JsonObject,
          })
        ),
    },
    {
      name: "gateway_update",
      description: `Updates the details of the gateway specified by its identifier (PATCH ${GATEWAY}).`,
      method: "PATCH",
      path: GATEWAY,
      operationId: "Gateway_Update",
      inputSchema: updateGatewaySchema,
      handler: (input) =>
        run(updateGatewaySchema, input, async (parsed): Promise<StatusResult> =>
          client.updateGateway({ ...parsed, body: parsed.body as JsonObject })
        ),
    },
    {
      name: "gateway_delete",
      description: `Deletes specific Gateway (DELETE ${GATEWAY}).`,
      method: "DELETE",
      path: GATEWAY,
      operationId: "Gateway_Delete",
      inputSchema: deleteGatewaySchema,
      handler: (input) =>
        run(deleteGatewaySchema, input, async (parsed): Promise<StatusResult> => client.deleteGateway(parsed)),
    },
    {
      name: "gateway_list_keys",
      description: `Retrieves gateway keys (POST ${GATEWAY}/listKeys).`,
      method: "POST",
      path: `${GATEWAY}/listKeys`,
      operationId: "Gateway_ListKeys",
      inputSchema: gatewayKeysSchema,
      handler: (input) =>
        run(gatewayKeysSchema, input, async (parsed): Promise<GatewayKeysContract> =>
          client.listGatewayKeys(parsed)
        ),
    },
    {
      name: "gateway_regenerate_key",
      description: `Regenerates specified gateway key invalidating any tokens created with it (POST ${GATEWAY}/regenerateKey).`,
      method: "POST",
      path: `${GATEWAY}/regenerateKey`,
      operationId: "Gateway_RegenerateKey",
      inputSchema: regenerateKeySchema,
      handler: (input) =>
        run(regenerateKeySchema, input, async (parsed): Promise<StatusResult> =>
          client.regenerateGatewayKey({ ...parsed, body: parsed.body as JsonObject })
        ),
    },
    {
      name: "gateway_generate_token",
      description: `Gets the Shared Access Authorization Token for the gateway (POST ${GATEWAY}/generateToken).`,
      method: "POST",
      path: `${GATEWAY}/generateToken`,
      operationId: "Gateway_GenerateToken",
      inputSchema: generateTokenSchema,
      handler: (input) =>
        run(generateTokenSchema, input, async (parsed): Promise<GatewayTokenContract> =>
          client.generateGatewayToken({ ...parsed, body: parsed.body as JsonObject })
        ),
    },
    {
      name: "gateway_hostname_configuration_list_by_service",
      description: `Lists the collection of hostname configurations for the specified gateway (GET ${HOSTNAMES}).`,
      method: "GET",
      path: HOSTNAMES,
      operationId: "GatewayHostnameConfiguration_ListByService",
      inputSchema: listHostnamesSchema,
      handler: (input) =>
        run(listHostnamesSchema, input, async (parsed): Promise<GatewayHostnameConfigurationCollection> =>
          client.listGatewayHostnameConfigurations(parsed)
        ),
    },
    {
      name: "gateway_hostname_configuration_get_entity_tag",
      description: `Checks that hostname configuration entity specified by identifier exists for specified Gateway entity (HEAD ${HOSTNAME}).`,
      method: "HEAD",
      path: HOSTNAME,
      operationId: "GatewayHostnameConfiguration_GetEntityTag",
      inputSchema: hostnameEntityTagSchema,
      handler: (input) =>
        run(hostnameEntityTagSchema, input, async (parsed): Promise<EntityTagResult> =>
          client.getGatewayHostnameConfigurationEntityTag(parsed)
        ),
    },
    {
      name: "gateway_hostname_configuration_get",
      description: `Gets the details of the Gateway hostname configuration specified by its identifier (GET ${HOSTNAME}).`,
      method: "GET",
      path: HOSTNAME,
      operationId: "GatewayHostnameConfiguration_Get",
      inputSchema: getHostnameSchema,
      handler: (input) =>
        run(getHostnameSchema, input, async (parsed): Promise<GatewayHostnameConfigurationContract> =>
          client.getGatewayHostnameConfiguration(parsed)
        ),
    },
    {
      name: "gateway_hostname_configuration_create_or_update",
      description: `Creates or updates hostname configuration for a Gateway (PUT ${HOSTNAME}).`,
      method: "PUT",
      path: HOSTNAME,
      operationId: "GatewayHostnameConfiguration_CreateOrUpdate",
      inputSchema: createHostnameSchema,
      handler: (input) =>
        run(createHostnameSchema, input, async (parsed): Promise<GatewayHostnameConfigurationContract> =>
          client.createOrUpdateGatewayHostnameConfiguration({ ...parsed, body: parsed.body as JsonObject })
        ),
    },
    {
      name: "gateway_hostname_configuration_delete",
      description: `Deletes the specified hostname configuration from the specified Gateway (DELETE ${HOSTNAME}).`,
      method: "DELETE",
      path: HOSTNAME,
      operationId: "GatewayHostnameConfiguration_Delete",
      inputSchema: deleteHostnameSchema,
      handler: (input) =>
        run(deleteHostnameSchema, input, async (parsed): Promise<StatusResult> =>
          client.deleteGatewayHostnameConfiguration(parsed)
        ),
    },
    {
      name: "gateway_api_list_by_service",
      description: `Lists a collection of the APIs associated with a gateway (GET ${GATEWAY_APIS}).`,
      method: "GET",
      path: GATEWAY_APIS,
      operationId: "GatewayApi_ListByService",
      inputSchema: listGatewayApisSchema,
      handler: (input) =>
        run(listGatewayApisSchema, input, async (parsed): Promise<ApiCollection> =>
          client.listGatewayApis(parsed)
        ),
    },
    {
      name: "gateway_api_get_entity_tag",
      description: `Checks that API entity specified by identifier is associated with the Gateway entity (HEAD ${GATEWAY_API}).`,
      method: "HEAD",
      path: GATEWAY_API,
      operationId: "GatewayApi_GetEntityTag",
      inputSchema: apiEntityTagSchema,
      handler: (input) =>
        run(apiEntityTagSchema, input, async (parsed): Promise<EntityTagResult> =>
          client.getGatewayApiEntityTag(parsed)
        ),
    },
    {
      name: "gateway_api_create_or_update",
      description: `Adds an API to the specified Gateway (PUT ${GATEWAY_API}).`,
      method: "PUT",
      path: GATEWAY_API,
      operationId: "GatewayApi_CreateOrUpdate",
      inputSchema: createGatewayApiSchema,
      handler: (input) =>
        run(createGatewayApiSchema, input, async (parsed): Promise<ApiContract> =>
          client.createOrUpdateGatewayApi({
            ...parsed,
            body: parsed.body as AssociationContract | undefined,
          })
        ),
    },
    {
      name: "gateway_api_delete",
      description: `Deletes the specified API from the specified Gateway (DELETE ${GATEWAY_API}).`,
      method: "DELETE",
      path: GATEWAY_API,
      operationId: "GatewayApi_Delete",
      inputSchema: deleteGatewayApiSchema,
      handler: (input) =>
        run(deleteGatewayApiSchema, input, async (parsed): Promise<StatusResult> =>
          client.deleteGatewayApi(parsed)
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
