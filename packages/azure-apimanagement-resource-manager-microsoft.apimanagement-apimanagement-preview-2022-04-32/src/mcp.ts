import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApiCollection,
  type ApiContract,
  type ClientOptions,
  type EntityTagResult,
  type GatewayCertificateAuthorityCollection,
  type GatewayCertificateAuthorityContract,
  type GatewayCollection,
  type GatewayContract,
  type GatewayHostnameConfigurationCollection,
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

/** Semantic MCP server exposing every gateway operation. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-32";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const GATEWAYS = `${SERVICE_BASE}/gateways`;
const GATEWAY = `${GATEWAYS}/{gatewayId}`;
const HOSTNAMES = `${GATEWAY}/hostnameConfigurations`;
const HOSTNAME = `${HOSTNAMES}/{hcId}`;
const GATEWAY_APIS = `${GATEWAY}/apis`;
const GATEWAY_API = `${GATEWAY_APIS}/{apiId}`;
const AUTHORITIES = `${GATEWAY}/certificateAuthorities`;
const AUTHORITY = `${AUTHORITIES}/{certificateId}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify a Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the resource group");

const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service");

const gatewayIdSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Gateway entity identifier");

const hostnameConfigurationIdSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Gateway hostname configuration identifier");

const apiIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("API revision identifier");

const certificateIdSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Identifier of the certificate entity");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2022-04-01-preview)");

const ifMatchSchema = z
  .string()
  .min(1)
  .regex(/^[^\r\n]*$/)
  .optional()
  .describe("ETag of the entity for optimistic concurrency control");

const filterSchema = z.string().min(1).optional().describe("OData filter expression");
const topSchema = z.number().int().min(1).optional().describe("Number of records to return");
const skipSchema = z.number().int().min(0).optional().describe("Number of records to skip");

const serviceShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const gatewayShape = {
  ...serviceShape,
  gatewayId: gatewayIdSchema,
};

const gatewayListSchema = z
  .object({ ...serviceShape, filter: filterSchema, top: topSchema, skip: skipSchema })
  .strict();

const gatewaySchema = z.object({ ...gatewayShape, ifMatch: ifMatchSchema }).strict();

const gatewayUpsertSchema = z
  .object({
    ...gatewayShape,
    ifMatch: ifMatchSchema,
    body: z
      .object({
        properties: z
          .object({
            description: z.string().optional().describe("Gateway description"),
            locationData: z
              .object({
                name: z.string().describe("Location name"),
                city: z.string().optional().describe("City name"),
                countryOrRegion: z.string().optional().describe("Country or region name"),
              })
              .strict()
              .optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .describe("Gateway entity contract"),
  })
  .strict();

const keyTypeSchema = z.enum(["primary", "secondary"]).describe("The key to regenerate or use for token generation");

const regenerateKeySchema = z.object({ ...gatewayShape, body: z.object({ keyType: keyTypeSchema }).strict() }).strict();

const generateTokenSchema = z
  .object({
    ...gatewayShape,
    body: z
      .object({
        expiry: z.string().min(1).describe("Expiry time of the token in ISO 8601 format"),
        keyType: keyTypeSchema,
      })
      .strict(),
  })
  .strict();

const hostnameListSchema = z
  .object({ ...gatewayShape, filter: filterSchema, top: topSchema, skip: skipSchema })
  .strict();

const hostnameSchema = z
  .object({ ...gatewayShape, hcId: hostnameConfigurationIdSchema, ifMatch: ifMatchSchema })
  .strict();

const hostnameUpsertSchema = z
  .object({
    ...gatewayShape,
    hcId: hostnameConfigurationIdSchema,
    ifMatch: ifMatchSchema,
    body: z
      .object({
        properties: z
          .object({
            certificateId: z.string().optional().describe("Resource identifier of the certificate"),
            hostname: z.string().min(1).describe("Hostname value"),
            http2Enabled: z.boolean().optional().describe("Whether HTTP/2 is enabled"),
            negotiateClientCertificate: z.boolean().optional().describe("Whether client certificate is negotiated"),
            tls10Enabled: z.boolean().optional().describe("Whether TLS 1.0 is enabled"),
            tls11Enabled: z.boolean().optional().describe("Whether TLS 1.1 is enabled"),
          })
          .strict()
          .optional(),
      })
      .strict()
      .describe("Gateway hostname configuration contract"),
  })
  .strict();

const gatewayApiListSchema = z
  .object({ ...gatewayShape, filter: filterSchema, top: topSchema, skip: skipSchema })
  .strict();

const gatewayApiSchema = z
  .object({ ...gatewayShape, apiId: apiIdSchema, ifMatch: ifMatchSchema })
  .strict();

const authorityListSchema = z
  .object({ ...gatewayShape, filter: filterSchema, top: topSchema, skip: skipSchema })
  .strict();

const authoritySchema = z
  .object({ ...gatewayShape, certificateId: certificateIdSchema, ifMatch: ifMatchSchema })
  .strict();

const authorityUpsertSchema = z
  .object({
    ...gatewayShape,
    certificateId: certificateIdSchema,
    ifMatch: ifMatchSchema,
    body: z
      .object({
        properties: z
          .object({ isTrusted: z.boolean().optional().describe("Whether the certificate is trusted") })
          .strict()
          .optional(),
      })
      .strict()
      .describe("Gateway certificate authority contract"),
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
      path: GATEWAYS,
      operationId: "Gateway_ListByService",
      inputSchema: gatewayListSchema,
      handler: (input) =>
        run(gatewayListSchema, input, async (parsed): Promise<GatewayCollection> =>
          client.gatewayListByService(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "gateway_get_entity_tag",
      description: "Gets the entity state (ETag) version of the gateway specified by its identifier.",
      method: "HEAD",
      path: GATEWAY,
      operationId: "Gateway_GetEntityTag",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<EntityTagResult> =>
          client.gatewayGetEntityTag(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "gateway_get",
      description: "Gets the details of the gateway specified by its identifier.",
      method: "GET",
      path: GATEWAY,
      operationId: "Gateway_Get",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<GatewayContract> =>
          client.gatewayGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "gateway_create_or_update",
      description: "Creates or updates a gateway to be used in the API Management instance.",
      method: "PUT",
      path: GATEWAY,
      operationId: "Gateway_CreateOrUpdate",
      inputSchema: gatewayUpsertSchema,
      handler: (input) =>
        run(gatewayUpsertSchema, input, async (parsed): Promise<GatewayContract> =>
          client.gatewayCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
              body: parsed.body,
            },
            { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "gateway_update",
      description: "Updates the details of the gateway specified by its identifier.",
      method: "PATCH",
      path: GATEWAY,
      operationId: "Gateway_Update",
      inputSchema: gatewayUpsertSchema,
      handler: (input) =>
        run(gatewayUpsertSchema, input, async (parsed): Promise<GatewayContract> =>
          client.gatewayUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
              body: parsed.body,
            },
            { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "gateway_delete",
      description: "Deletes the specific gateway.",
      method: "DELETE",
      path: GATEWAY,
      operationId: "Gateway_Delete",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<{ deleted: true }> => {
          await client.gatewayDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
            },
            { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch }
          );
          return { deleted: true };
        }),
    },
    {
      name: "gateway_list_keys",
      description: "Retrieves the gateway keys.",
      method: "POST",
      path: `${GATEWAY}/listKeys`,
      operationId: "Gateway_ListKeys",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<GatewayKeysContract> =>
          client.gatewayListKeys(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "gateway_regenerate_key",
      description: "Regenerates the specified gateway key, invalidating any tokens created with it.",
      method: "POST",
      path: `${GATEWAY}/regenerateKey`,
      operationId: "Gateway_RegenerateKey",
      inputSchema: regenerateKeySchema,
      handler: (input) =>
        run(regenerateKeySchema, input, async (parsed): Promise<{ regenerated: true }> => {
          await client.gatewayRegenerateKey(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
              body: parsed.body,
            },
            { apiVersion: parsed.apiVersion }
          );
          return { regenerated: true };
        }),
    },
    {
      name: "gateway_generate_token",
      description: "Gets the shared access authorization token for the gateway.",
      method: "POST",
      path: `${GATEWAY}/generateToken`,
      operationId: "Gateway_GenerateToken",
      inputSchema: generateTokenSchema,
      handler: (input) =>
        run(generateTokenSchema, input, async (parsed): Promise<GatewayTokenContract> =>
          client.gatewayGenerateToken(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
              body: parsed.body,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "gateway_hostname_configuration_list_by_service",
      description: "Lists the collection of hostname configurations for the specified gateway.",
      method: "GET",
      path: HOSTNAMES,
      operationId: "GatewayHostnameConfiguration_ListByService",
      inputSchema: hostnameListSchema,
      handler: (input) =>
        run(hostnameListSchema, input, async (parsed): Promise<GatewayHostnameConfigurationCollection> =>
          client.gatewayHostnameConfigurationListByService(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "gateway_hostname_configuration_get_entity_tag",
      description: "Checks that the hostname configuration entity specified by identifier exists for the gateway.",
      method: "HEAD",
      path: HOSTNAME,
      operationId: "GatewayHostnameConfiguration_GetEntityTag",
      inputSchema: hostnameSchema,
      handler: (input) =>
        run(hostnameSchema, input, async (parsed): Promise<EntityTagResult> =>
          client.gatewayHostnameConfigurationGetEntityTag(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
              hcId: parsed.hcId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "gateway_hostname_configuration_get",
      description: "Gets the details of a gateway hostname configuration.",
      method: "GET",
      path: HOSTNAME,
      operationId: "GatewayHostnameConfiguration_Get",
      inputSchema: hostnameSchema,
      handler: (input) =>
        run(hostnameSchema, input, async (parsed): Promise<GatewayHostnameConfigurationContract> =>
          client.gatewayHostnameConfigurationGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
              hcId: parsed.hcId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "gateway_hostname_configuration_create_or_update",
      description: "Creates or updates a hostname configuration for a gateway.",
      method: "PUT",
      path: HOSTNAME,
      operationId: "GatewayHostnameConfiguration_CreateOrUpdate",
      inputSchema: hostnameUpsertSchema,
      handler: (input) =>
        run(hostnameUpsertSchema, input, async (parsed): Promise<GatewayHostnameConfigurationContract> =>
          client.gatewayHostnameConfigurationCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
              hcId: parsed.hcId,
              body: parsed.body,
            },
            { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "gateway_hostname_configuration_delete",
      description: "Deletes the specified hostname configuration from the specified gateway.",
      method: "DELETE",
      path: HOSTNAME,
      operationId: "GatewayHostnameConfiguration_Delete",
      inputSchema: hostnameSchema,
      handler: (input) =>
        run(hostnameSchema, input, async (parsed): Promise<{ deleted: true }> => {
          await client.gatewayHostnameConfigurationDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
              hcId: parsed.hcId,
            },
            { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch }
          );
          return { deleted: true };
        }),
    },
    {
      name: "gateway_api_list_by_service",
      description: "Lists a collection of the APIs associated with a gateway.",
      method: "GET",
      path: GATEWAY_APIS,
      operationId: "GatewayApi_ListByService",
      inputSchema: gatewayApiListSchema,
      handler: (input) =>
        run(gatewayApiListSchema, input, async (parsed): Promise<ApiCollection> =>
          client.gatewayApiListByService(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "gateway_api_get_entity_tag",
      description: "Checks that the API entity specified by identifier is associated with the gateway entity.",
      method: "HEAD",
      path: GATEWAY_API,
      operationId: "GatewayApi_GetEntityTag",
      inputSchema: gatewayApiSchema,
      handler: (input) =>
        run(gatewayApiSchema, input, async (parsed): Promise<EntityTagResult> =>
          client.gatewayApiGetEntityTag(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
              apiId: parsed.apiId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "gateway_api_create_or_update",
      description: "Adds an API to the specified gateway.",
      method: "PUT",
      path: GATEWAY_API,
      operationId: "GatewayApi_CreateOrUpdate",
      inputSchema: gatewayApiSchema,
      handler: (input) =>
        run(gatewayApiSchema, input, async (parsed): Promise<ApiContract> =>
          client.gatewayApiCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
              apiId: parsed.apiId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "gateway_api_delete",
      description: "Deletes the specified API from the specified gateway.",
      method: "DELETE",
      path: GATEWAY_API,
      operationId: "GatewayApi_Delete",
      inputSchema: gatewayApiSchema,
      handler: (input) =>
        run(gatewayApiSchema, input, async (parsed): Promise<{ deleted: true }> => {
          await client.gatewayApiDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
              apiId: parsed.apiId,
            },
            { apiVersion: parsed.apiVersion }
          );
          return { deleted: true };
        }),
    },
    {
      name: "gateway_certificate_authority_list_by_service",
      description: "Lists the collection of certificate authorities for the specified gateway entity.",
      method: "GET",
      path: AUTHORITIES,
      operationId: "GatewayCertificateAuthority_ListByService",
      inputSchema: authorityListSchema,
      handler: (input) =>
        run(authorityListSchema, input, async (parsed): Promise<GatewayCertificateAuthorityCollection> =>
          client.gatewayCertificateAuthorityListByService(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "gateway_certificate_authority_get_entity_tag",
      description: "Checks if the certificate entity is assigned to the gateway entity as a certificate authority.",
      method: "HEAD",
      path: AUTHORITY,
      operationId: "GatewayCertificateAuthority_GetEntityTag",
      inputSchema: authoritySchema,
      handler: (input) =>
        run(authoritySchema, input, async (parsed): Promise<EntityTagResult> =>
          client.gatewayCertificateAuthorityGetEntityTag(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
              certificateId: parsed.certificateId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "gateway_certificate_authority_get",
      description: "Gets the assigned gateway certificate authority details.",
      method: "GET",
      path: AUTHORITY,
      operationId: "GatewayCertificateAuthority_Get",
      inputSchema: authoritySchema,
      handler: (input) =>
        run(authoritySchema, input, async (parsed): Promise<GatewayCertificateAuthorityContract> =>
          client.gatewayCertificateAuthorityGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
              certificateId: parsed.certificateId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "gateway_certificate_authority_create_or_update",
      description: "Assigns a certificate entity to the gateway entity as a certificate authority.",
      method: "PUT",
      path: AUTHORITY,
      operationId: "GatewayCertificateAuthority_CreateOrUpdate",
      inputSchema: authorityUpsertSchema,
      handler: (input) =>
        run(authorityUpsertSchema, input, async (parsed): Promise<GatewayCertificateAuthorityContract> =>
          client.gatewayCertificateAuthorityCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
              certificateId: parsed.certificateId,
              body: parsed.body,
            },
            { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "gateway_certificate_authority_delete",
      description: "Removes the relationship between the certificate authority and the gateway entity.",
      method: "DELETE",
      path: AUTHORITY,
      operationId: "GatewayCertificateAuthority_Delete",
      inputSchema: authoritySchema,
      handler: (input) =>
        run(authoritySchema, input, async (parsed): Promise<{ deleted: true }> => {
          await client.gatewayCertificateAuthorityDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
              certificateId: parsed.certificateId,
            },
            { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch }
          );
          return { deleted: true };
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
