/**
 * Semantic MCP (Model Context Protocol) server surface for the Azure API
 * Management Gateway API (`2021-04-01-preview`).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link GatewayClient}.
 */
import { z } from "zod";
import { GatewayClient } from "./client";

/** A single MCP tool exposing one gateway management operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: GatewayClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: GatewayClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: GatewayClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

/** Resource scope shared by every operation of this document. */
const SCOPE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

/** Gateway resource root. */
const GATEWAYS = `${SCOPE}/gateways`;

// ---- shared parameter schemas ---------------------------------------------

const gatewayId = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[A-Za-z0-9](?:[A-Za-z0-9-_.]{0,78}[A-Za-z0-9])?$/, "Gateway identifier must be alphanumeric with - _ .")
  .describe("Gateway identifier unique within the API Management service");
const hcId = z.string().min(1).max(256).describe("Gateway hostname configuration identifier");
const apiId = z.string().min(1).max(80).describe("API identifier associated with the gateway");
const certificateId = z.string().min(1).max(80).describe("Certificate identifier assigned to the gateway");
const ifMatch = z
  .string()
  .min(1)
  .describe("ETag of the entity, or * to force the operation regardless of current state");
const ifMatchOptional = z
  .string()
  .optional()
  .describe("Optional ETag; when supplied the request is conditional");

const listQueryFields = {
  $filter: z.string().optional().describe("OData filter expression, e.g. \"name eq 'gw1'\"."),
  $top: z.number().int().nonnegative().optional().describe("Maximum number of records to return."),
  $skip: z.number().int().nonnegative().optional().describe("Number of records to skip before returning results."),
};

const listQuerySchema = z.object(listQueryFields).strict();

const keyType = z.enum(["primary", "secondary"]).describe("Which gateway key to target");

const gatewayProperties = z
  .object({
    description: z.string().max(1000).optional().describe("Gateway description."),
    locationData: z
      .object({
        name: z.string().max(256).optional(),
        city: z.string().max(256).optional(),
        district: z.string().max(256).optional(),
        countryOrRegion: z.string().max(256).optional(),
      })
      .strict()
      .optional()
      .describe("Geographic location metadata of the gateway."),
  })
  .strict();

const gatewayContractBody = z
  .object({ properties: gatewayProperties.optional() })
  .strict()
  .describe("Gateway resource payload.");

const hostnameConfigurationProperties = z
  .object({
    hostname: z.string().min(1).max(253).optional().describe("Hostname value, e.g. gw.contoso.com."),
    certificateId: z.string().min(1).optional().describe("Identifier of the certificate used for TLS."),
    negotiateClientCertificate: z.boolean().optional().describe("Whether client certificate negotiation is enabled."),
    tls10Enabled: z.boolean().optional().describe("Whether TLS 1.0 is enabled."),
    tls11Enabled: z.boolean().optional().describe("Whether TLS 1.1 is enabled."),
    http2Enabled: z.boolean().optional().describe("Whether HTTP/2 is enabled."),
  })
  .strict();

const hostnameConfigurationBody = z
  .object({ properties: hostnameConfigurationProperties.optional() })
  .strict()
  .describe("Gateway hostname configuration payload.");

const certificateAuthorityBody = z
  .object({
    properties: z
      .object({ isTrusted: z.boolean().optional().describe("Whether the certificate is trusted by the gateway.") })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Gateway certificate authority payload.");

const associationBody = z
  .object({
    properties: z.object({ provisioningState: z.string().optional() }).strict().optional(),
  })
  .strict()
  .describe("Association payload used when attaching an API to a gateway.");

const regenerateKeyBody = z.object({ keyType }).strict().describe("Gateway key regeneration request.");

const tokenRequestBody = z
  .object({
    keyType,
    expiry: z.string().min(1).describe("Token expiry as an ISO-8601 date-time, e.g. 2030-01-01T00:00:00Z."),
  })
  .strict()
  .describe("Gateway shared access token request.");

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "gateway_list_by_service",
    description: "Lists the gateways registered with an API Management service instance.",
    method: "GET",
    path: GATEWAYS,
    inputSchema: listQuerySchema,
    handler: (input, client) => client.listGateways(input),
  }),
  defineTool({
    name: "gateway_get_entity_tag",
    description: "Gets the entity state (ETag) version of a gateway without returning the body.",
    method: "HEAD",
    path: `${GATEWAYS}/{gatewayId}`,
    inputSchema: z.object({ gatewayId }).strict(),
    handler: (input, client) => client.getGatewayEntityTag(input.gatewayId),
  }),
  defineTool({
    name: "gateway_get",
    description: "Gets the details of a single gateway by identifier.",
    method: "GET",
    path: `${GATEWAYS}/{gatewayId}`,
    inputSchema: z.object({ gatewayId }).strict(),
    handler: (input, client) => client.getGateway(input.gatewayId),
  }),
  defineTool({
    name: "gateway_create_or_update",
    description: "Creates a new gateway or updates an existing one in the service instance.",
    method: "PUT",
    path: `${GATEWAYS}/{gatewayId}`,
    inputSchema: z.object({ gatewayId, ifMatch: ifMatchOptional, body: gatewayContractBody }).strict(),
    handler: (input, client) => client.createOrUpdateGateway(input.gatewayId, input.body, input.ifMatch),
  }),
  defineTool({
    name: "gateway_update",
    description: "Updates the description or location metadata of an existing gateway.",
    method: "PATCH",
    path: `${GATEWAYS}/{gatewayId}`,
    inputSchema: z.object({ gatewayId, ifMatch, body: gatewayContractBody }).strict(),
    handler: (input, client) => client.updateGateway(input.gatewayId, input.body, input.ifMatch),
  }),
  defineTool({
    name: "gateway_delete",
    description: "Deletes a gateway from the API Management service instance.",
    method: "DELETE",
    path: `${GATEWAYS}/{gatewayId}`,
    inputSchema: z.object({ gatewayId, ifMatch }).strict(),
    handler: (input, client) => client.deleteGateway(input.gatewayId, input.ifMatch),
  }),
  defineTool({
    name: "gateway_list_keys",
    description: "Retrieves the primary and secondary keys of a gateway.",
    method: "POST",
    path: `${GATEWAYS}/{gatewayId}/listKeys`,
    inputSchema: z.object({ gatewayId }).strict(),
    handler: (input, client) => client.listGatewayKeys(input.gatewayId),
  }),
  defineTool({
    name: "gateway_regenerate_key",
    description: "Regenerates a gateway key, invalidating every token created with it.",
    method: "POST",
    path: `${GATEWAYS}/{gatewayId}/regenerateKey`,
    inputSchema: z.object({ gatewayId, body: regenerateKeyBody }).strict(),
    handler: (input, client) => client.regenerateGatewayKey(input.gatewayId, input.body),
  }),
  defineTool({
    name: "gateway_generate_token",
    description: "Generates a shared access authorization token for a gateway.",
    method: "POST",
    path: `${GATEWAYS}/{gatewayId}/generateToken`,
    inputSchema: z.object({ gatewayId, body: tokenRequestBody }).strict(),
    handler: (input, client) => client.generateGatewayToken(input.gatewayId, input.body),
  }),
  defineTool({
    name: "gateway_hostname_configuration_list_by_service",
    description: "Lists the hostname configurations of a gateway.",
    method: "GET",
    path: `${GATEWAYS}/{gatewayId}/hostnameConfigurations`,
    inputSchema: z.object({ gatewayId, ...listQueryFields }).strict(),
    handler: (input, client) =>
      client.listGatewayHostnameConfigurations(input.gatewayId, {
        $filter: input.$filter,
        $top: input.$top,
        $skip: input.$skip,
      }),
  }),
  defineTool({
    name: "gateway_hostname_configuration_get_entity_tag",
    description: "Checks that a hostname configuration entity exists for a gateway via its ETag.",
    method: "HEAD",
    path: `${GATEWAYS}/{gatewayId}/hostnameConfigurations/{hcId}`,
    inputSchema: z.object({ gatewayId, hcId }).strict(),
    handler: (input, client) => client.getGatewayHostnameConfigurationEntityTag(input.gatewayId, input.hcId),
  }),
  defineTool({
    name: "gateway_hostname_configuration_get",
    description: "Gets the details of one hostname configuration of a gateway.",
    method: "GET",
    path: `${GATEWAYS}/{gatewayId}/hostnameConfigurations/{hcId}`,
    inputSchema: z.object({ gatewayId, hcId }).strict(),
    handler: (input, client) => client.getGatewayHostnameConfiguration(input.gatewayId, input.hcId),
  }),
  defineTool({
    name: "gateway_hostname_configuration_create_or_update",
    description: "Creates or updates a hostname configuration for a gateway.",
    method: "PUT",
    path: `${GATEWAYS}/{gatewayId}/hostnameConfigurations/{hcId}`,
    inputSchema: z
      .object({ gatewayId, hcId, ifMatch: ifMatchOptional, body: hostnameConfigurationBody })
      .strict(),
    handler: (input, client) =>
      client.createOrUpdateGatewayHostnameConfiguration(input.gatewayId, input.hcId, input.body, input.ifMatch),
  }),
  defineTool({
    name: "gateway_hostname_configuration_delete",
    description: "Deletes a hostname configuration from a gateway.",
    method: "DELETE",
    path: `${GATEWAYS}/{gatewayId}/hostnameConfigurations/{hcId}`,
    inputSchema: z.object({ gatewayId, hcId, ifMatch }).strict(),
    handler: (input, client) => client.deleteGatewayHostnameConfiguration(input.gatewayId, input.hcId, input.ifMatch),
  }),
  defineTool({
    name: "gateway_api_list_by_service",
    description: "Lists the APIs associated with a gateway.",
    method: "GET",
    path: `${GATEWAYS}/{gatewayId}/apis`,
    inputSchema: z.object({ gatewayId, ...listQueryFields }).strict(),
    handler: (input, client) =>
      client.listGatewayApis(input.gatewayId, {
        $filter: input.$filter,
        $top: input.$top,
        $skip: input.$skip,
      }),
  }),
  defineTool({
    name: "gateway_api_get_entity_tag",
    description: "Checks that an API entity is associated with a gateway via its ETag.",
    method: "HEAD",
    path: `${GATEWAYS}/{gatewayId}/apis/{apiId}`,
    inputSchema: z.object({ gatewayId, apiId }).strict(),
    handler: (input, client) => client.getGatewayApiEntityTag(input.gatewayId, input.apiId),
  }),
  defineTool({
    name: "gateway_api_create_or_update",
    description: "Adds an API to a gateway.",
    method: "PUT",
    path: `${GATEWAYS}/{gatewayId}/apis/{apiId}`,
    inputSchema: z.object({ gatewayId, apiId, body: associationBody.optional() }).strict(),
    handler: (input, client) => client.createOrUpdateGatewayApi(input.gatewayId, input.apiId, input.body),
  }),
  defineTool({
    name: "gateway_api_delete",
    description: "Removes an API from a gateway.",
    method: "DELETE",
    path: `${GATEWAYS}/{gatewayId}/apis/{apiId}`,
    inputSchema: z.object({ gatewayId, apiId }).strict(),
    handler: (input, client) => client.deleteGatewayApi(input.gatewayId, input.apiId),
  }),
  defineTool({
    name: "gateway_certificate_authority_list_by_service",
    description: "Lists the certificate authorities assigned to a gateway.",
    method: "GET",
    path: `${GATEWAYS}/{gatewayId}/certificateAuthorities`,
    inputSchema: z.object({ gatewayId, ...listQueryFields }).strict(),
    handler: (input, client) =>
      client.listGatewayCertificateAuthorities(input.gatewayId, {
        $filter: input.$filter,
        $top: input.$top,
        $skip: input.$skip,
      }),
  }),
  defineTool({
    name: "gateway_certificate_authority_get_entity_tag",
    description: "Checks whether a certificate is assigned to a gateway as certificate authority.",
    method: "HEAD",
    path: `${GATEWAYS}/{gatewayId}/certificateAuthorities/{certificateId}`,
    inputSchema: z.object({ gatewayId, certificateId }).strict(),
    handler: (input, client) => client.getGatewayCertificateAuthorityEntityTag(input.gatewayId, input.certificateId),
  }),
  defineTool({
    name: "gateway_certificate_authority_get",
    description: "Gets the details of a certificate authority assigned to a gateway.",
    method: "GET",
    path: `${GATEWAYS}/{gatewayId}/certificateAuthorities/{certificateId}`,
    inputSchema: z.object({ gatewayId, certificateId }).strict(),
    handler: (input, client) => client.getGatewayCertificateAuthority(input.gatewayId, input.certificateId),
  }),
  defineTool({
    name: "gateway_certificate_authority_create_or_update",
    description: "Assigns a certificate to a gateway as certificate authority.",
    method: "PUT",
    path: `${GATEWAYS}/{gatewayId}/certificateAuthorities/{certificateId}`,
    inputSchema: z
      .object({ gatewayId, certificateId, ifMatch: ifMatchOptional, body: certificateAuthorityBody })
      .strict(),
    handler: (input, client) =>
      client.createOrUpdateGatewayCertificateAuthority(
        input.gatewayId,
        input.certificateId,
        input.body,
        input.ifMatch
      ),
  }),
  defineTool({
    name: "gateway_certificate_authority_delete",
    description: "Removes the certificate authority relationship between a certificate and a gateway.",
    method: "DELETE",
    path: `${GATEWAYS}/{gatewayId}/certificateAuthorities/{certificateId}`,
    inputSchema: z.object({ gatewayId, certificateId, ifMatch }).strict(),
    handler: (input, client) =>
      client.deleteGatewayCertificateAuthority(input.gatewayId, input.certificateId, input.ifMatch),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: GatewayClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
