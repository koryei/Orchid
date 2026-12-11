/**
 * Semantic MCP (Model Context Protocol) server surface for the Azure API
 * Management Gateway API (2023-03-01-preview).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link ApiManagementClient}.
 */
import { z } from "zod";
import { ApiManagementClient } from "./client";
import type {
  AssociationContract,
  GatewayCertificateAuthorityContract,
  GatewayContract,
  GatewayHostnameConfigurationContract,
  GatewayKeyRegenerationRequestContract,
  GatewayListDebugCredentialsContract,
  GatewayListTraceContract,
  GatewayTokenRequestContract,
} from "./client";
import { assertSafeArguments } from "./security";
import { safeETag, safeIdentifier, safeStringArray, safeText } from "./schemas";

/** A single MCP tool exposing one gateway-plane operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: ApiManagementClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: ApiManagementClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 *
 * Untrusted arguments are first walked by {@link assertSafeArguments}, which
 * refuses prototype-polluting keys and payloads nested beyond the supported
 * depth, and only then handed to the bounded Zod schema.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: ApiManagementClient): Promise<unknown> => {
      assertSafeArguments(args);
      return config.handler(config.inputSchema.parse(args), client);
    },
  };
}

// ---- shared parameter schemas ---------------------------------------------

const base =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways";

const subscriptionId = safeIdentifier("Azure subscription identifier (GUID)");
const resourceGroupName = safeIdentifier("Azure resource group name");
const serviceName = safeIdentifier("API Management service instance name");
const gatewayId = safeIdentifier("Gateway identifier");
const hcId = safeIdentifier("Gateway hostname configuration identifier");
const apiId = safeIdentifier("API identifier");
const certificateId = safeIdentifier("Certificate authority identifier");
const ifMatch = safeETag;

const collectionQuery = {
  filter: safeText("OData filter expression").optional(),
  top: z.number().int().nonnegative().max(1_000_000).optional().describe("Maximum number of records to return"),
  skip: z.number().int().nonnegative().max(1_000_000).optional().describe("Number of records to skip"),
  apiVersion: safeText("Override the api-version query parameter").optional(),
};

const pathParams = {
  subscriptionId,
  resourceGroupName,
  serviceName,
  gatewayId,
};

const gatewayLocation = z
  .object({
    name: safeText("Azure region name").optional(),
    city: safeText("city").optional(),
    district: safeText("district").optional(),
    country: safeText("country").optional(),
  })
  .strict();

const gatewayContractSchema = z
  .object({
    id: safeText("identifier").optional(),
    name: safeText("name").optional(),
    type: safeText("type").optional(),
    properties: z
      .object({
        description: safeText("Gateway description").optional(),
        locationData: gatewayLocation.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const hostnameConfigurationSchema = z
  .object({
    id: safeText("identifier").optional(),
    name: safeText("name").optional(),
    type: safeText("type").optional(),
    properties: z
      .object({
        hostname: safeText("Hostname served by the gateway").min(1),
        certificateId: safeText("Certificate resource identifier").optional(),
        negotiateClientCertificate: z.boolean().optional(),
        tls10Enabled: z.boolean().optional(),
        tls11Enabled: z.boolean().optional(),
        http2Enabled: z.boolean().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const certificateAuthoritySchema = z
  .object({
    id: safeText("identifier").optional(),
    name: safeText("name").optional(),
    type: safeText("type").optional(),
    properties: z.object({ isTrusted: z.boolean().optional() }).strict().optional(),
  })
  .strict();

const associationSchema = z
  .object({
    id: safeText("identifier").optional(),
    name: safeText("name").optional(),
    type: safeText("type").optional(),
    properties: z.object({ provisioningState: safeText("provisioning state").optional() }).strict().optional(),
  })
  .strict();

const keyType = z.enum(["primary", "secondary"]).describe("Which gateway key to use");

const keyRegenerationSchema: z.ZodType<GatewayKeyRegenerationRequestContract> = z
  .object({ keyType })
  .strict();

const tokenRequestSchema: z.ZodType<GatewayTokenRequestContract> = z
  .object({
    keyType,
    expiry: safeText("ISO-8601 token expiry").optional(),
  })
  .strict();

const debugCredentialsSchema: z.ZodType<GatewayListDebugCredentialsContract> = z
  .object({
    apiId: safeIdentifier("API identifier the credentials apply to").optional(),
    purposes: safeStringArray.optional(),
    credentialsExpireAfter: safeText("ISO-8601 duration").optional(),
  })
  .strict();

const traceSchema: z.ZodType<GatewayListTraceContract> = z
  .object({ traceId: safeText("Trace identifier to fetch").optional() })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "list_gateways",
    description: "Lists the gateways registered with an API Management service instance.",
    method: "GET",
    path: base,
    inputSchema: z.object({ subscriptionId, resourceGroupName, serviceName, ...collectionQuery }).strict(),
    handler: (input, client) =>
      client.listGateways(input.subscriptionId, input.resourceGroupName, input.serviceName, {
        filter: input.filter,
        top: input.top,
        skip: input.skip,
        apiVersion: input.apiVersion,
      }),
  }),
  defineTool({
    name: "get_gateway_entity_tag",
    description: "Reads the ETag of a gateway without transferring the entity body.",
    method: "HEAD",
    path: `${base}/{gatewayId}`,
    inputSchema: z.object({ ...pathParams }).strict(),
    handler: (input, client) =>
      client.getGatewayEntityTag(input.subscriptionId, input.resourceGroupName, input.serviceName, input.gatewayId),
  }),
  defineTool({
    name: "get_gateway",
    description: "Gets the details of a single gateway.",
    method: "GET",
    path: `${base}/{gatewayId}`,
    inputSchema: z.object({ ...pathParams }).strict(),
    handler: (input, client) =>
      client.getGateway(input.subscriptionId, input.resourceGroupName, input.serviceName, input.gatewayId),
  }),
  defineTool({
    name: "create_or_update_gateway",
    description: "Creates or updates a gateway used by an API Management instance.",
    method: "PUT",
    path: `${base}/{gatewayId}`,
    inputSchema: z.object({ ...pathParams, ifMatch: ifMatch.optional(), body: gatewayContractSchema }).strict(),
    handler: (input, client) =>
      client.createOrUpdateGateway(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.gatewayId,
        input.body as GatewayContract,
        input.ifMatch
      ),
  }),
  defineTool({
    name: "update_gateway",
    description: "Updates the details of an existing gateway.",
    method: "PATCH",
    path: `${base}/{gatewayId}`,
    inputSchema: z.object({ ...pathParams, ifMatch, body: gatewayContractSchema }).strict(),
    handler: (input, client) =>
      client.updateGateway(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.gatewayId,
        input.body as GatewayContract,
        input.ifMatch
      ),
  }),
  defineTool({
    name: "delete_gateway",
    description: "Deletes a gateway from the service instance.",
    method: "DELETE",
    path: `${base}/{gatewayId}`,
    inputSchema: z.object({ ...pathParams, ifMatch }).strict(),
    handler: (input, client) =>
      client.deleteGateway(input.subscriptionId, input.resourceGroupName, input.serviceName, input.gatewayId, input.ifMatch),
  }),
  defineTool({
    name: "list_gateway_keys",
    description: "Retrieves the primary and secondary keys of a gateway.",
    method: "POST",
    path: `${base}/{gatewayId}/listKeys`,
    inputSchema: z.object({ ...pathParams }).strict(),
    handler: (input, client) =>
      client.listGatewayKeys(input.subscriptionId, input.resourceGroupName, input.serviceName, input.gatewayId),
  }),
  defineTool({
    name: "regenerate_gateway_key",
    description: "Regenerates a gateway key, invalidating every token created with it.",
    method: "POST",
    path: `${base}/{gatewayId}/regenerateKey`,
    inputSchema: z.object({ ...pathParams, body: keyRegenerationSchema }).strict(),
    handler: (input, client) =>
      client.regenerateGatewayKey(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.gatewayId,
        input.body
      ),
  }),
  defineTool({
    name: "generate_gateway_token",
    description: "Gets a shared access authorization token for the gateway.",
    method: "POST",
    path: `${base}/{gatewayId}/generateToken`,
    inputSchema: z.object({ ...pathParams, body: tokenRequestSchema }).strict(),
    handler: (input, client) =>
      client.generateGatewayToken(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.gatewayId,
        input.body
      ),
  }),
  defineTool({
    name: "invalidate_debug_credentials",
    description: "Invalidates every debug credential previously issued for the gateway.",
    method: "POST",
    path: `${base}/{gatewayId}/invalidateDebugCredentials`,
    inputSchema: z.object({ ...pathParams }).strict(),
    handler: (input, client) =>
      client.invalidateDebugCredentials(input.subscriptionId, input.resourceGroupName, input.serviceName, input.gatewayId),
  }),
  defineTool({
    name: "list_debug_credentials",
    description: "Creates new debug credentials for the gateway.",
    method: "POST",
    path: `${base}/{gatewayId}/listDebugCredentials`,
    inputSchema: z.object({ ...pathParams, body: debugCredentialsSchema }).strict(),
    handler: (input, client) =>
      client.listDebugCredentials(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.gatewayId,
        input.body
      ),
  }),
  defineTool({
    name: "list_gateway_trace",
    description: "Fetches the trace collected by the gateway.",
    method: "POST",
    path: `${base}/{gatewayId}/listTrace`,
    inputSchema: z.object({ ...pathParams, body: traceSchema }).strict(),
    handler: (input, client) =>
      client.listGatewayTrace(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.gatewayId,
        input.body
      ),
  }),
  defineTool({
    name: "list_gateway_hostname_configurations",
    description: "Lists the hostname configurations of a gateway.",
    method: "GET",
    path: `${base}/{gatewayId}/hostnameConfigurations`,
    inputSchema: z.object({ ...pathParams, ...collectionQuery }).strict(),
    handler: (input, client) =>
      client.listHostnameConfigurations(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.gatewayId,
        { filter: input.filter, top: input.top, skip: input.skip, apiVersion: input.apiVersion }
      ),
  }),
  defineTool({
    name: "get_hostname_configuration_entity_tag",
    description: "Checks that a hostname configuration exists and returns its ETag.",
    method: "HEAD",
    path: `${base}/{gatewayId}/hostnameConfigurations/{hcId}`,
    inputSchema: z.object({ ...pathParams, hcId }).strict(),
    handler: (input, client) =>
      client.getHostnameConfigurationEntityTag(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.gatewayId,
        input.hcId
      ),
  }),
  defineTool({
    name: "get_hostname_configuration",
    description: "Gets the details of a gateway hostname configuration.",
    method: "GET",
    path: `${base}/{gatewayId}/hostnameConfigurations/{hcId}`,
    inputSchema: z.object({ ...pathParams, hcId }).strict(),
    handler: (input, client) =>
      client.getHostnameConfiguration(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.gatewayId,
        input.hcId
      ),
  }),
  defineTool({
    name: "create_or_update_hostname_configuration",
    description: "Creates or updates a hostname configuration for a gateway.",
    method: "PUT",
    path: `${base}/{gatewayId}/hostnameConfigurations/{hcId}`,
    inputSchema: z.object({ ...pathParams, hcId, ifMatch: ifMatch.optional(), body: hostnameConfigurationSchema }).strict(),
    handler: (input, client) =>
      client.createOrUpdateHostnameConfiguration(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.gatewayId,
        input.hcId,
        input.body as GatewayHostnameConfigurationContract,
        input.ifMatch
      ),
  }),
  defineTool({
    name: "delete_hostname_configuration",
    description: "Deletes a hostname configuration from a gateway.",
    method: "DELETE",
    path: `${base}/{gatewayId}/hostnameConfigurations/{hcId}`,
    inputSchema: z.object({ ...pathParams, hcId, ifMatch }).strict(),
    handler: (input, client) =>
      client.deleteHostnameConfiguration(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.gatewayId,
        input.hcId,
        input.ifMatch
      ),
  }),
  defineTool({
    name: "list_gateway_apis",
    description: "Lists the APIs associated with a gateway.",
    method: "GET",
    path: `${base}/{gatewayId}/apis`,
    inputSchema: z.object({ ...pathParams, ...collectionQuery }).strict(),
    handler: (input, client) =>
      client.listGatewayApis(input.subscriptionId, input.resourceGroupName, input.serviceName, input.gatewayId, {
        filter: input.filter,
        top: input.top,
        skip: input.skip,
        apiVersion: input.apiVersion,
      }),
  }),
  defineTool({
    name: "get_gateway_api_entity_tag",
    description: "Checks that an API is associated with the gateway and returns its ETag.",
    method: "HEAD",
    path: `${base}/{gatewayId}/apis/{apiId}`,
    inputSchema: z.object({ ...pathParams, apiId }).strict(),
    handler: (input, client) =>
      client.getGatewayApiEntityTag(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.gatewayId,
        input.apiId
      ),
  }),
  defineTool({
    name: "create_or_update_gateway_api",
    description: "Adds an API to the specified gateway.",
    method: "PUT",
    path: `${base}/{gatewayId}/apis/{apiId}`,
    inputSchema: z.object({ ...pathParams, apiId, body: associationSchema.optional() }).strict(),
    handler: (input, client) =>
      client.createOrUpdateGatewayApi(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.gatewayId,
        input.apiId,
        (input.body ?? {}) as AssociationContract
      ),
  }),
  defineTool({
    name: "delete_gateway_api",
    description: "Removes an API from the specified gateway.",
    method: "DELETE",
    path: `${base}/{gatewayId}/apis/{apiId}`,
    inputSchema: z.object({ ...pathParams, apiId }).strict(),
    handler: (input, client) =>
      client.deleteGatewayApi(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.gatewayId,
        input.apiId
      ),
  }),
  defineTool({
    name: "list_gateway_certificate_authorities",
    description: "Lists the certificate authorities assigned to a gateway.",
    method: "GET",
    path: `${base}/{gatewayId}/certificateAuthorities`,
    inputSchema: z.object({ ...pathParams, ...collectionQuery }).strict(),
    handler: (input, client) =>
      client.listCertificateAuthorities(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.gatewayId,
        { filter: input.filter, top: input.top, skip: input.skip, apiVersion: input.apiVersion }
      ),
  }),
  defineTool({
    name: "get_certificate_authority_entity_tag",
    description: "Checks that a certificate is assigned to the gateway as certificate authority.",
    method: "HEAD",
    path: `${base}/{gatewayId}/certificateAuthorities/{certificateId}`,
    inputSchema: z.object({ ...pathParams, certificateId }).strict(),
    handler: (input, client) =>
      client.getCertificateAuthorityEntityTag(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.gatewayId,
        input.certificateId
      ),
  }),
  defineTool({
    name: "get_certificate_authority",
    description: "Gets the details of an assigned gateway certificate authority.",
    method: "GET",
    path: `${base}/{gatewayId}/certificateAuthorities/{certificateId}`,
    inputSchema: z.object({ ...pathParams, certificateId }).strict(),
    handler: (input, client) =>
      client.getCertificateAuthority(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.gatewayId,
        input.certificateId
      ),
  }),
  defineTool({
    name: "create_or_update_certificate_authority",
    description: "Assigns a certificate to a gateway as certificate authority.",
    method: "PUT",
    path: `${base}/{gatewayId}/certificateAuthorities/{certificateId}`,
    inputSchema: z
      .object({ ...pathParams, certificateId, ifMatch: ifMatch.optional(), body: certificateAuthoritySchema })
      .strict(),
    handler: (input, client) =>
      client.createOrUpdateCertificateAuthority(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.gatewayId,
        input.certificateId,
        input.body as GatewayCertificateAuthorityContract,
        input.ifMatch
      ),
  }),
  defineTool({
    name: "delete_certificate_authority",
    description: "Removes the certificate authority assignment from a gateway.",
    method: "DELETE",
    path: `${base}/{gatewayId}/certificateAuthorities/{certificateId}`,
    inputSchema: z.object({ ...pathParams, certificateId, ifMatch }).strict(),
    handler: (input, client) =>
      client.deleteCertificateAuthority(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.gatewayId,
        input.certificateId,
        input.ifMatch
      ),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: ApiManagementClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
