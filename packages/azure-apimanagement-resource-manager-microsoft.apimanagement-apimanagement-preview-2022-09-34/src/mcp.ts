import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type EntityTag,
  type GatewayCertificateAuthorityContract,
  type GatewayContract,
  type GatewayHostnameConfigurationContract,
  type GatewayKeysContract,
  type GatewayTokenContract,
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

/** Semantic MCP server exposing every operation of the API Management Gateway API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-34";
const SERVER_VERSION = "0.0.1";

const SERVICE_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const GATEWAY_COLLECTION = `${SERVICE_ROOT}/gateways`;
const GATEWAY_ROOT = `${GATEWAY_COLLECTION}/{gatewayId}`;

const scopeShape = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
  resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service"),
  serviceName: z.string().min(1).describe("API Management service instance name"),
};

const gatewayShape = {
  ...scopeShape,
  gatewayId: z.string().min(1).describe("Gateway entity identifier"),
};

const listShape = {
  filter: z.string().min(1).optional().describe("OData $filter expression"),
  top: z.number().int().nonnegative().optional().describe("OData $top page size"),
  skip: z.number().int().nonnegative().optional().describe("OData $skip offset"),
};

const locationShape = {
  name: z.string().optional(),
  city: z.string().optional(),
  district: z.string().optional(),
  country: z.string().optional(),
  region: z.string().optional(),
};

const gatewayBodyShape = {
  id: z.string().optional(),
  name: z.string().optional(),
  type: z.string().optional(),
  properties: z
    .object({
      description: z.string().optional(),
      provisioningState: z.string().optional(),
      resourceId: z.string().optional(),
      locationData: z.object(locationShape).strict().optional(),
    })
    .strict()
    .optional(),
};

const hostnameBodyShape = {
  id: z.string().optional(),
  name: z.string().optional(),
  type: z.string().optional(),
  properties: z
    .object({
      hostname: z.string().optional(),
      certificateId: z.string().optional(),
      negotiateClientCertificate: z.boolean().optional(),
      tls10Enabled: z.boolean().optional(),
      tls11Enabled: z.boolean().optional(),
      http2Enabled: z.boolean().optional(),
    })
    .strict()
    .optional(),
};

const associationBodyShape = {
  id: z.string().optional(),
  name: z.string().optional(),
  type: z.string().optional(),
  properties: z.object({ provisioningState: z.string().optional() }).strict().optional(),
};

const certificateAuthorityBodyShape = {
  id: z.string().optional(),
  name: z.string().optional(),
  type: z.string().optional(),
  properties: z.object({ isTrusted: z.boolean().optional() }).strict().optional(),
};

const ifMatchShape = {
  ifMatch: z.string().min(1).describe("ETag of the entity, sent as the If-Match header"),
};

const listSchema = z.object({ ...gatewayShape, ...listShape }).strict();
const scopeListSchema = z.object({ ...scopeShape, ...listShape }).strict();
const gatewayGetSchema = z.object(gatewayShape).strict();
const gatewayBodySchema = z.object({ ...gatewayShape, body: z.object(gatewayBodyShape).strict() }).strict();
const gatewayUpdateSchema = z
  .object({ ...gatewayShape, ...ifMatchShape, body: z.object(gatewayBodyShape).strict() })
  .strict();
const gatewayDeleteSchema = z.object({ ...gatewayShape, ...ifMatchShape }).strict();
const hostnameParamsShape = {
  ...gatewayShape,
  hcId: z.string().min(1).describe("Gateway hostname configuration identifier"),
};
const hostnameGetSchema = z.object(hostnameParamsShape).strict();
const hostnameBodySchema = z
  .object({ ...hostnameParamsShape, body: z.object(hostnameBodyShape).strict() })
  .strict();
const hostnameDeleteSchema = z.object({ ...hostnameParamsShape, ...ifMatchShape }).strict();
const gatewayApiParamsShape = {
  ...gatewayShape,
  apiId: z.string().min(1).describe("API identifier associated with the gateway"),
};
const gatewayApiGetSchema = z.object(gatewayApiParamsShape).strict();
const gatewayApiBodySchema = z
  .object({ ...gatewayApiParamsShape, body: z.object(associationBodyShape).strict() })
  .strict();
const gatewayApiDeleteSchema = z.object(gatewayApiParamsShape).strict();
const certificateParamsShape = {
  ...gatewayShape,
  certificateId: z.string().min(1).describe("Certificate authority identifier"),
};
const certificateGetSchema = z.object(certificateParamsShape).strict();
const certificateBodySchema = z
  .object({ ...certificateParamsShape, body: z.object(certificateAuthorityBodyShape).strict() })
  .strict();
const certificateDeleteSchema = z.object({ ...certificateParamsShape, ...ifMatchShape }).strict();
const regenerateKeySchema = z
  .object({
    ...gatewayShape,
    body: z.object({ keyType: z.string().optional() }).strict(),
  })
  .strict();
const generateTokenSchema = z
  .object({
    ...gatewayShape,
    body: z.object({ keyType: z.string().optional(), expiry: z.string().optional() }).strict(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "null" }] };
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
      name: "gateway_list_by_service",
      description: "Lists a collection of gateways registered with the API Management service instance.",
      method: "GET",
      path: GATEWAY_COLLECTION,
      operationId: "Gateway_ListByService",
      inputSchema: scopeListSchema,
      handler: (input) =>
        run(scopeListSchema, input, async (parsed) =>
          client.listGateways({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
          })
        ),
    },
    {
      name: "gateway_get_entity_tag",
      description: "Gets the entity state (ETag) version of the specified gateway.",
      method: "HEAD",
      path: GATEWAY_ROOT,
      operationId: "Gateway_GetEntityTag",
      inputSchema: gatewayGetSchema,
      handler: (input) =>
        run(gatewayGetSchema, input, async (parsed): Promise<EntityTag> => client.getGatewayEntityTag(parsed)),
    },
    {
      name: "gateway_get",
      description: "Gets the details of the gateway specified by its identifier.",
      method: "GET",
      path: GATEWAY_ROOT,
      operationId: "Gateway_Get",
      inputSchema: gatewayGetSchema,
      handler: (input) =>
        run(gatewayGetSchema, input, async (parsed): Promise<GatewayContract> => client.getGateway(parsed)),
    },
    {
      name: "gateway_create_or_update",
      description: "Creates or updates a gateway to be used in the API Management instance.",
      method: "PUT",
      path: GATEWAY_ROOT,
      operationId: "Gateway_CreateOrUpdate",
      inputSchema: gatewayBodySchema,
      handler: (input) =>
        run(gatewayBodySchema, input, async (parsed): Promise<GatewayContract> =>
          client.createOrUpdateGateway(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
            },
            parsed.body
          )
        ),
    },
    {
      name: "gateway_update",
      description: "Updates the details of the gateway specified by its identifier.",
      method: "PATCH",
      path: GATEWAY_ROOT,
      operationId: "Gateway_Update",
      inputSchema: gatewayUpdateSchema,
      handler: (input) =>
        run(gatewayUpdateSchema, input, async (parsed): Promise<GatewayContract> =>
          client.updateGateway(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
            },
            parsed.body,
            { ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "gateway_delete",
      description: "Deletes the specified gateway.",
      method: "DELETE",
      path: GATEWAY_ROOT,
      operationId: "Gateway_Delete",
      inputSchema: gatewayDeleteSchema,
      handler: (input) =>
        run(gatewayDeleteSchema, input, async (parsed): Promise<string> => {
          await client.deleteGateway(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
            },
            { ifMatch: parsed.ifMatch }
          );
          return "deleted";
        }),
    },
    {
      name: "gateway_list_keys",
      description: "Retrieves the primary and secondary keys of the specified gateway.",
      method: "POST",
      path: `${GATEWAY_ROOT}/listKeys`,
      operationId: "Gateway_ListKeys",
      inputSchema: gatewayGetSchema,
      handler: (input) =>
        run(gatewayGetSchema, input, async (parsed): Promise<GatewayKeysContract> => client.listGatewayKeys(parsed)),
    },
    {
      name: "gateway_regenerate_key",
      description: "Regenerates the specified gateway key, invalidating any tokens created with it.",
      method: "POST",
      path: `${GATEWAY_ROOT}/regenerateKey`,
      operationId: "Gateway_RegenerateKey",
      inputSchema: regenerateKeySchema,
      handler: (input) =>
        run(regenerateKeySchema, input, async (parsed): Promise<string> => {
          await client.regenerateGatewayKey(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
            },
            parsed.body
          );
          return "regenerated";
        }),
    },
    {
      name: "gateway_generate_token",
      description: "Gets the shared access authorization token for the gateway.",
      method: "POST",
      path: `${GATEWAY_ROOT}/generateToken`,
      operationId: "Gateway_GenerateToken",
      inputSchema: generateTokenSchema,
      handler: (input) =>
        run(generateTokenSchema, input, async (parsed): Promise<GatewayTokenContract> =>
          client.generateGatewayToken(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
            },
            parsed.body
          )
        ),
    },
    {
      name: "gateway_hostname_configuration_list_by_service",
      description: "Lists the collection of hostname configurations for the specified gateway.",
      method: "GET",
      path: `${GATEWAY_ROOT}/hostnameConfigurations`,
      operationId: "GatewayHostnameConfiguration_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          client.listGatewayHostnameConfigurations({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            gatewayId: parsed.gatewayId,
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
          })
        ),
    },
    {
      name: "gateway_hostname_configuration_get_entity_tag",
      description: "Checks that the hostname configuration entity exists for the specified gateway.",
      method: "HEAD",
      path: `${GATEWAY_ROOT}/hostnameConfigurations/{hcId}`,
      operationId: "GatewayHostnameConfiguration_GetEntityTag",
      inputSchema: hostnameGetSchema,
      handler: (input) =>
        run(hostnameGetSchema, input, async (parsed): Promise<EntityTag> =>
          client.getGatewayHostnameConfigurationEntityTag(parsed)
        ),
    },
    {
      name: "gateway_hostname_configuration_get",
      description: "Get details of a gateway hostname configuration.",
      method: "GET",
      path: `${GATEWAY_ROOT}/hostnameConfigurations/{hcId}`,
      operationId: "GatewayHostnameConfiguration_Get",
      inputSchema: hostnameGetSchema,
      handler: (input) =>
        run(hostnameGetSchema, input, async (parsed): Promise<GatewayHostnameConfigurationContract> =>
          client.getGatewayHostnameConfiguration(parsed)
        ),
    },
    {
      name: "gateway_hostname_configuration_create_or_update",
      description: "Creates or updates a hostname configuration for a gateway.",
      method: "PUT",
      path: `${GATEWAY_ROOT}/hostnameConfigurations/{hcId}`,
      operationId: "GatewayHostnameConfiguration_CreateOrUpdate",
      inputSchema: hostnameBodySchema,
      handler: (input) =>
        run(hostnameBodySchema, input, async (parsed): Promise<GatewayHostnameConfigurationContract> =>
          client.createOrUpdateGatewayHostnameConfiguration(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
              hcId: parsed.hcId,
            },
            parsed.body
          )
        ),
    },
    {
      name: "gateway_hostname_configuration_delete",
      description: "Deletes the specified hostname configuration from the specified gateway.",
      method: "DELETE",
      path: `${GATEWAY_ROOT}/hostnameConfigurations/{hcId}`,
      operationId: "GatewayHostnameConfiguration_Delete",
      inputSchema: hostnameDeleteSchema,
      handler: (input) =>
        run(hostnameDeleteSchema, input, async (parsed): Promise<string> => {
          await client.deleteGatewayHostnameConfiguration(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
              hcId: parsed.hcId,
            },
            { ifMatch: parsed.ifMatch }
          );
          return "deleted";
        }),
    },
    {
      name: "gateway_api_list_by_service",
      description: "Lists a collection of the APIs associated with a gateway.",
      method: "GET",
      path: `${GATEWAY_ROOT}/apis`,
      operationId: "GatewayApi_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          client.listGatewayApis({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            gatewayId: parsed.gatewayId,
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
          })
        ),
    },
    {
      name: "gateway_api_get_entity_tag",
      description: "Checks that the API entity specified by identifier is associated with the gateway.",
      method: "HEAD",
      path: `${GATEWAY_ROOT}/apis/{apiId}`,
      operationId: "GatewayApi_GetEntityTag",
      inputSchema: gatewayApiGetSchema,
      handler: (input) =>
        run(gatewayApiGetSchema, input, async (parsed): Promise<EntityTag> => client.getGatewayApiEntityTag(parsed)),
    },
    {
      name: "gateway_api_create_or_update",
      description: "Adds an API to the specified gateway.",
      method: "PUT",
      path: `${GATEWAY_ROOT}/apis/{apiId}`,
      operationId: "GatewayApi_CreateOrUpdate",
      inputSchema: gatewayApiBodySchema,
      handler: (input) =>
        run(gatewayApiBodySchema, input, async (parsed) =>
          client.createOrUpdateGatewayApi(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
              apiId: parsed.apiId,
            },
            parsed.body
          )
        ),
    },
    {
      name: "gateway_api_delete",
      description: "Deletes the specified API from the specified gateway.",
      method: "DELETE",
      path: `${GATEWAY_ROOT}/apis/{apiId}`,
      operationId: "GatewayApi_Delete",
      inputSchema: gatewayApiDeleteSchema,
      handler: (input) =>
        run(gatewayApiDeleteSchema, input, async (parsed): Promise<string> => {
          await client.deleteGatewayApi({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            gatewayId: parsed.gatewayId,
            apiId: parsed.apiId,
          });
          return "deleted";
        }),
    },
    {
      name: "gateway_certificate_authority_list_by_service",
      description: "Lists the collection of certificate authorities for the specified gateway entity.",
      method: "GET",
      path: `${GATEWAY_ROOT}/certificateAuthorities`,
      operationId: "GatewayCertificateAuthority_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          client.listGatewayCertificateAuthorities({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            gatewayId: parsed.gatewayId,
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
          })
        ),
    },
    {
      name: "gateway_certificate_authority_get_entity_tag",
      description: "Checks if the certificate entity is assigned to the gateway entity as certificate authority.",
      method: "HEAD",
      path: `${GATEWAY_ROOT}/certificateAuthorities/{certificateId}`,
      operationId: "GatewayCertificateAuthority_GetEntityTag",
      inputSchema: certificateGetSchema,
      handler: (input) =>
        run(certificateGetSchema, input, async (parsed): Promise<EntityTag> =>
          client.getGatewayCertificateAuthorityEntityTag(parsed)
        ),
    },
    {
      name: "gateway_certificate_authority_get",
      description: "Get assigned gateway certificate authority details.",
      method: "GET",
      path: `${GATEWAY_ROOT}/certificateAuthorities/{certificateId}`,
      operationId: "GatewayCertificateAuthority_Get",
      inputSchema: certificateGetSchema,
      handler: (input) =>
        run(certificateGetSchema, input, async (parsed): Promise<GatewayCertificateAuthorityContract> =>
          client.getGatewayCertificateAuthority(parsed)
        ),
    },
    {
      name: "gateway_certificate_authority_create_or_update",
      description: "Assign a certificate entity to the gateway entity as certificate authority.",
      method: "PUT",
      path: `${GATEWAY_ROOT}/certificateAuthorities/{certificateId}`,
      operationId: "GatewayCertificateAuthority_CreateOrUpdate",
      inputSchema: certificateBodySchema,
      handler: (input) =>
        run(certificateBodySchema, input, async (parsed): Promise<GatewayCertificateAuthorityContract> =>
          client.createOrUpdateGatewayCertificateAuthority(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
              certificateId: parsed.certificateId,
            },
            parsed.body
          )
        ),
    },
    {
      name: "gateway_certificate_authority_delete",
      description: "Remove the relationship between the certificate authority and the gateway entity.",
      method: "DELETE",
      path: `${GATEWAY_ROOT}/certificateAuthorities/{certificateId}`,
      operationId: "GatewayCertificateAuthority_Delete",
      inputSchema: certificateDeleteSchema,
      handler: (input) =>
        run(certificateDeleteSchema, input, async (parsed): Promise<string> => {
          await client.deleteGatewayCertificateAuthority(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
              certificateId: parsed.certificateId,
            },
            { ifMatch: parsed.ifMatch }
          );
          return "deleted";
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
